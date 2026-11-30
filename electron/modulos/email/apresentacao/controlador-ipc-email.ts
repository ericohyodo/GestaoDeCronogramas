import { CANAIS } from '@contratos/canais';
import { SEGURANCAS_SMTP } from '@contratos/email.contrato';
import { z } from 'zod';
import { esquemaSemEntrada } from '../../../nucleo/infraestrutura/ipc/esquemas';
import type { RegistradorIpc } from '../../../nucleo/infraestrutura/ipc/registrador-ipc';
import type { EnviarEmailDeTeste, ObterEstadoEmail, SalvarConfiguracaoEmail } from '../aplicacao/casos-de-uso';

export interface CasosDeUsoEmail {
  obterEstado: ObterEstadoEmail;
  salvar: SalvarConfiguracaoEmail;
  enviarTeste: EnviarEmailDeTeste;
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

const esquemaTeste = z.object({ para: z.string().max(254) });

/** Configuração de e-mail: só administrador (contém credenciais do servidor). */
export function registrarIpcEmail(ipc: RegistradorIpc, casos: CasosDeUsoEmail): void {
  ipc.registrar(CANAIS.email.estado, 'administracao', esquemaSemEntrada, () => casos.obterEstado.executar());
  ipc.registrar(CANAIS.email.salvar, 'administracao', esquemaSalvar, (entrada) => casos.salvar.executar(entrada));
  ipc.registrar(CANAIS.email.enviarTeste, 'administracao', esquemaTeste, (entrada) =>
    casos.enviarTeste.executar(entrada),
  );
}
