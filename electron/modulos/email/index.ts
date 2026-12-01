/**
 * API pública do módulo E-mail (notificações por e-mail — etapa 1: motor).
 * Expõe a fila (`enfileirar`) para os relatórios das próximas etapas e o despachante como rotina.
 */
import type { GeradorDeId } from '../../nucleo/aplicacao/portas/gerador-de-id';
import type { Relogio } from '../../nucleo/aplicacao/portas/relogio';
import type { BancoDeDados } from '../../nucleo/infraestrutura/banco/conexao-sqlite';
import type { RegistradorIpc } from '../../nucleo/infraestrutura/ipc/registrador-ipc';
import {
  DespacharFilaDeEmail,
  EnfileirarEmail,
  EnviarEmailDeTeste,
  ObterEstadoEmail,
  SalvarConfiguracaoEmail,
} from './aplicacao/casos-de-uso';
import type { MensagemDeEmail, TransporteDeEmail } from './aplicacao/portas';
import {
  type ContatosDosUsuarios,
  EnviarResumoDiario,
  type FonteDePendencias,
  ProcessarAvisosPorEmail,
  RegistrarEventoDeEmail,
} from './aplicacao/notificacoes-por-email';
import { FilaDeEventosSqlite, ModelosAtivosSqlite } from './infraestrutura/fila-eventos-sqlite';
import { registrarIpcEmail } from './apresentacao/controlador-ipc-email';
import { ConfiguracaoEmailSqlite } from './infraestrutura/configuracao-email-sqlite';
import { FilaEmailSqlite } from './infraestrutura/fila-email-sqlite';
import { TransporteSmtp } from './infraestrutura/transporte-smtp';

export interface DependenciasModuloEmail {
  db: BancoDeDados;
  ipc: RegistradorIpc;
  relogio: Relogio;
  geradorDeId: GeradorDeId;
  /** Substituível nos testes; padrão: SMTP real. */
  transporte?: TransporteDeEmail;
  /** Nome e e-mail dos usuários (módulo de usuários). */
  contatos: ContatosDosUsuarios;
  /** Pendências do resumo diário; ligada depois (AVs e tarefas são montadas depois do e-mail). */
  fonteDePendencias: () => FonteDePendencias | null;
}

export interface ModuloEmail {
  comandos: {
    enfileirar: EnfileirarEmail;
    /**
     * Envia na hora, fora da fila (e-mails de segurança, como o código de "esqueci minha senha"). Vale mesmo
     * com os envios automáticos desligados.
     * @returns falso se o SMTP ainda não foi configurado
     */
    enviarAgora(mensagem: MensagemDeEmail): Promise<boolean>;
    /** Notificação do app que pode virar e-mail (chamado pelo Notificador, depois do sino). */
    registrarEvento(
      evento: { tipo: string; titulo: string; mensagem: string; chave?: string | null },
      destinatarios: string[],
    ): Promise<void>;
  };
  rotinas: {
    despachar(): Promise<number>;
    /** Junta os avisos de cada pessoa da janela de 30 min num e-mail. */
    processarAvisos(): Promise<number>;
    /** Resumo diário (seg–sex, 7h00): um PC gera para todos. */
    resumoDiario(): Promise<number>;
  };
}

export function montarModuloEmail(deps: DependenciasModuloEmail): ModuloEmail {
  const configuracao = new ConfiguracaoEmailSqlite(deps.db);
  const fila = new FilaEmailSqlite(deps.db);
  const transporte = deps.transporte ?? new TransporteSmtp();
  // Identifica esta instância do app nas reservas da fila.
  const instancia = deps.geradorDeId.gerar();

  const modelos = new ModelosAtivosSqlite(deps.db);
  const eventos = new FilaDeEventosSqlite(deps.db);
  registrarIpcEmail(deps.ipc, {
    obterEstado: new ObterEstadoEmail(configuracao, fila),
    salvar: new SalvarConfiguracaoEmail(configuracao, fila),
    enviarTeste: new EnviarEmailDeTeste(configuracao, transporte, deps.relogio),
    modelos,
  });
  const enfileirar = new EnfileirarEmail(fila, deps.relogio, deps.geradorDeId);
  const registrarEvento = new RegistrarEventoDeEmail(eventos, modelos, deps.relogio, deps.geradorDeId);
  const processarAvisos = new ProcessarAvisosPorEmail(configuracao, eventos, deps.contatos, enfileirar, deps.relogio, deps.geradorDeId);

  const despachar = new DespacharFilaDeEmail(configuracao, fila, transporte, deps.relogio, instancia);
  return {
    comandos: {
      enfileirar,
      registrarEvento: (evento, destinatarios) => registrarEvento.executar(evento, destinatarios),
      async enviarAgora(mensagem) {
        const config = await configuracao.obter();
        if (!config) return false;
        await transporte.enviar(config, mensagem);
        return true;
      },
    },
    rotinas: {
      despachar: () => despachar.executar(),
      processarAvisos: () => processarAvisos.executar(),
      resumoDiario: async () => {
        const fonte = deps.fonteDePendencias();
        if (!fonte) return 0;
        return new EnviarResumoDiario(configuracao, modelos, eventos, fonte, deps.contatos, enfileirar, deps.relogio, instancia).executar();
      },
    },
  };
}

export type { FonteDePendencias } from './aplicacao/notificacoes-por-email';
export type { PendenciasDoUsuario } from './aplicacao/modelos';
