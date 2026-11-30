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
import type { TransporteDeEmail } from './aplicacao/portas';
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
}

export interface ModuloEmail {
  comandos: { enfileirar: EnfileirarEmail };
  rotinas: { despachar(): Promise<number> };
}

export function montarModuloEmail(deps: DependenciasModuloEmail): ModuloEmail {
  const configuracao = new ConfiguracaoEmailSqlite(deps.db);
  const fila = new FilaEmailSqlite(deps.db);
  const transporte = deps.transporte ?? new TransporteSmtp();
  // Identifica esta instância do app nas reservas da fila.
  const instancia = deps.geradorDeId.gerar();

  registrarIpcEmail(deps.ipc, {
    obterEstado: new ObterEstadoEmail(configuracao, fila),
    salvar: new SalvarConfiguracaoEmail(configuracao, fila),
    enviarTeste: new EnviarEmailDeTeste(configuracao, transporte, deps.relogio),
  });

  const despachar = new DespacharFilaDeEmail(configuracao, fila, transporte, deps.relogio, instancia);
  return {
    comandos: { enfileirar: new EnfileirarEmail(fila, deps.relogio, deps.geradorDeId) },
    rotinas: { despachar: () => despachar.executar() },
  };
}
