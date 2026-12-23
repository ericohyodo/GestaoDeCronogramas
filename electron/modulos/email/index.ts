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
  ListarLogDeEmails,
  ObterEmailDoLog,
  ObterEstadoEmail,
  SalvarConfiguracaoEmail,
  type UsuarioDoLog,
} from './aplicacao/casos-de-uso';
import { type MensagemDeEmail, SEGMENTOS_EMAIL, type SegmentoEmailDTO, type TransporteDeEmail } from './aplicacao/portas';
import {
  AvisarMensagensNaoLidas,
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
  /** Quem está logado (log de e-mails: admin vê todos, os demais só os próprios). */
  usuarios: UsuarioDoLog;
}

export interface ModuloEmail {
  comandos: {
    /** Fila de cada segmento (AV e Projetos têm tabelas e logs separados). */
    enfileirar: Record<SegmentoEmailDTO, EnfileirarEmail>;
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
  /** Aviso das mensagens do chat não lidas (`ativo` diz se o envio automático está ligado). */
  mensagensNaoLidas: Pick<AvisarMensagensNaoLidas, 'ativo' | 'executar'>;
  rotinas: {
    despachar(): Promise<number>;
    /** Junta os avisos de cada pessoa da janela de 30 min num e-mail. */
    processarAvisos(): Promise<number>;
    /** Resumo diário (seg–sex, 7h00): um PC gera para todos. */
    resumoDiario(): Promise<number>;
  };
}

/** Monta um objeto por segmento (AV e Projetos). */
function porSegmento<T>(criar: (segmento: SegmentoEmailDTO) => T): Record<SegmentoEmailDTO, T> {
  return Object.fromEntries(SEGMENTOS_EMAIL.map((segmento) => [segmento, criar(segmento)])) as Record<SegmentoEmailDTO, T>;
}

export function montarModuloEmail(deps: DependenciasModuloEmail): ModuloEmail {
  const configuracao = new ConfiguracaoEmailSqlite(deps.db);
  const filas = porSegmento((segmento) => new FilaEmailSqlite(deps.db, segmento));
  const transporte = deps.transporte ?? new TransporteSmtp();
  // Identifica esta instância do app nas reservas da fila.
  const instancia = deps.geradorDeId.gerar();

  const modelos = new ModelosAtivosSqlite(deps.db);
  const eventos = porSegmento((segmento) => new FilaDeEventosSqlite(deps.db, segmento));
  // A tela de Configurações vê a soma das duas filas.
  const filasSomadas = {
    async contar() {
      const [av, projetos] = await Promise.all([filas.av.contar(), filas.projetos.contar()]);
      return { pendentes: av.pendentes + projetos.pendentes, comErro: av.comErro + projetos.comErro };
    },
  };
  registrarIpcEmail(deps.ipc, {
    obterEstado: new ObterEstadoEmail(configuracao, filasSomadas),
    salvar: new SalvarConfiguracaoEmail(configuracao, filasSomadas),
    enviarTeste: new EnviarEmailDeTeste(configuracao, transporte, deps.relogio),
    modelos,
    listarLog: new ListarLogDeEmails(filas, deps.usuarios),
    obterDoLog: new ObterEmailDoLog(filas, deps.usuarios),
  });
  const enfileirar = porSegmento((segmento) => new EnfileirarEmail(filas[segmento], deps.relogio, deps.geradorDeId));
  const registrarEvento = new RegistrarEventoDeEmail(eventos, modelos, deps.relogio, deps.geradorDeId);
  const processarAvisos = porSegmento(
    (segmento) =>
      new ProcessarAvisosPorEmail(segmento, configuracao, eventos[segmento], deps.contatos, enfileirar[segmento], deps.relogio, deps.geradorDeId),
  );
  const despachar = porSegmento(
    (segmento) => new DespacharFilaDeEmail(configuracao, filas[segmento], transporte, deps.relogio, instancia),
  );
  /** Roda a rotina nos dois segmentos (um após o outro) e soma o resultado. */
  const nosDois = async (rodar: (segmento: SegmentoEmailDTO) => Promise<number>) => {
    let total = 0;
    for (const segmento of SEGMENTOS_EMAIL) total += await rodar(segmento);
    return total;
  };
  return {
    mensagensNaoLidas: new AvisarMensagensNaoLidas(configuracao, deps.contatos, enfileirar.av, deps.relogio),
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
      despachar: () => nosDois((segmento) => despachar[segmento].executar()),
      processarAvisos: () => nosDois((segmento) => processarAvisos[segmento].executar()),
      resumoDiario: async () => {
        const fonte = deps.fonteDePendencias();
        if (!fonte) return 0;
        return nosDois((segmento) =>
          new EnviarResumoDiario(
            segmento,
            configuracao,
            modelos,
            eventos[segmento],
            fonte,
            deps.contatos,
            enfileirar[segmento],
            deps.relogio,
            instancia,
          ).executar(),
        );
      },
    },
  };
}

export type { FonteDePendencias } from './aplicacao/notificacoes-por-email';
export type { PendenciasDoUsuario } from './aplicacao/modelos';
