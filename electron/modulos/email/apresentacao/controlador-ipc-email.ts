import { CANAIS } from '@contratos/canais';
import { MODELOS_DE_TESTE, SEGMENTOS_EMAIL, SEGURANCAS_SMTP, SITUACOES_EMAIL, TIPOS_EMAIL_DO_LOG } from '@contratos/email.contrato';
import { z } from 'zod';
import { esquemaData, esquemaSemEntrada } from '../../../nucleo/infraestrutura/ipc/esquemas';
import type { RegistradorIpc } from '../../../nucleo/infraestrutura/ipc/registrador-ipc';
import type {
  EnviarEmailDeTeste,
  ListarLogDeEmails,
  ObterEmailDoLog,
  ObterEstadoEmail,
  SalvarConfiguracaoEmail,
} from '../aplicacao/casos-de-uso';
import type { ModelosAtivos } from '../aplicacao/notificacoes-por-email';

export interface CasosDeUsoEmail {
  obterEstado: ObterEstadoEmail;
  salvar: SalvarConfiguracaoEmail;
  enviarTeste: EnviarEmailDeTeste;
  modelos: ModelosAtivos;
  listarLog: ListarLogDeEmails;
  obterDoLog: ObterEmailDoLog;
}

const esquemaSalvar = z.object({
  ativo: z.boolean(),
  servidor: z.string().max(253),
  porta: z.number().int(),
  seguranca: z.enum(SEGURANCAS_SMTP),
  remetente: z.string().max(254),
  nomeRemetente: z.string().max(100),
  usuario: z.string().max(254),
  senha: z.string().max(512).optional(),
});

const esquemaTeste = z.object({ para: z.string().max(254), modelo: z.enum(MODELOS_DE_TESTE).optional() });

/** Configuração de e-mail: só administrador (contém credenciais do servidor). */
export function registrarIpcEmail(ipc: RegistradorIpc, casos: CasosDeUsoEmail): void {
  ipc.registrar(CANAIS.email.estado, 'administracao', esquemaSemEntrada, () => casos.obterEstado.executar());
  ipc.registrar(CANAIS.email.salvar, 'administracao', esquemaSalvar, (entrada) => casos.salvar.executar(entrada));
  ipc.registrar(CANAIS.email.enviarTeste, 'administracao', esquemaTeste, (entrada) =>
    casos.enviarTeste.executar(entrada),
  );
  ipc.registrar(CANAIS.email.obterModelos, 'administracao', esquemaSemEntrada, () => casos.modelos.obter());
  ipc.registrar(
    CANAIS.email.salvarModelos,
    'administracao',
    z.object({ atribuicao: z.boolean(), prazos: z.boolean(), resumo_diario: z.boolean() }),
    async (modelos) => {
      await casos.modelos.salvar(modelos);
      return casos.modelos.obter();
    },
  );
  // Log de enviados: qualquer usuário logado; o caso de uso filtra (admin vê todos, os demais só os próprios).
  ipc.registrar(
    CANAIS.email.listarLog,
    'leitura',
    z.object({
      segmento: z.enum(SEGMENTOS_EMAIL),
      de: esquemaData.nullish(),
      ate: esquemaData.nullish(),
      tipo: z.enum(TIPOS_EMAIL_DO_LOG).nullish(),
      status: z.enum(SITUACOES_EMAIL).nullish(),
      para: z.string().max(254).nullish(),
      texto: z.string().max(100).nullish(),
      limite: z.number().int().min(1).max(500).optional(),
    }),
    (entrada) => casos.listarLog.executar(entrada),
  );
  ipc.registrar(
    CANAIS.email.obterDoLog,
    'leitura',
    z.object({ segmento: z.enum(SEGMENTOS_EMAIL), id: z.string().min(1).max(100) }),
    (entrada) => casos.obterDoLog.executar(entrada),
  );
}
