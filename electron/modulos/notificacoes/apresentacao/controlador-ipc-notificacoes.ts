import { z } from 'zod';
import { CANAIS } from '@contratos/canais';
import { CATEGORIAS_NOTIFICACAO } from '@contratos/notificacoes.contrato';
import { esquemaData, esquemaId, esquemaSemEntrada } from '../../../nucleo/infraestrutura/ipc/esquemas';
import type { RegistradorIpc } from '../../../nucleo/infraestrutura/ipc/registrador-ipc';
import type {
  ListarNotificacoes,
  MarcarNotificacaoLida,
  MarcarTodasNotificacoesLidas,
  ObterCaixaDeNotificacoes,
} from '../aplicacao/casos-de-uso';

export interface CasosDeUsoNotificacoes {
  obterCaixa: ObterCaixaDeNotificacoes;
  listar: ListarNotificacoes;
  marcarLida: MarcarNotificacaoLida;
  marcarTodasLidas: MarcarTodasNotificacoesLidas;
}

const esquemaListar = z.object({
  de: esquemaData.nullish(),
  ate: esquemaData.nullish(),
  categoria: z.enum(CATEGORIAS_NOTIFICACAO).nullish(),
  situacao: z.enum(['lidas', 'nao_lidas']).nullish(),
  texto: z.string().max(100).nullish(),
  limite: z.number().int().min(1).max(500).optional(),
});

/** Todo usuário logado lê e marca só as próprias notificações (o caso de uso usa a sessão). */
export function registrarIpcNotificacoes(ipc: RegistradorIpc, casos: CasosDeUsoNotificacoes): void {
  ipc.registrar(CANAIS.notificacoes.obterCaixa, 'leitura', esquemaSemEntrada, () => casos.obterCaixa.executar());
  ipc.registrar(CANAIS.notificacoes.listar, 'leitura', esquemaListar, (entrada) => casos.listar.executar(entrada));
  ipc.registrar(CANAIS.notificacoes.marcarLida, 'leitura', esquemaId, (id) => casos.marcarLida.executar(id));
  ipc.registrar(CANAIS.notificacoes.marcarTodasLidas, 'leitura', esquemaSemEntrada, () =>
    casos.marcarTodasLidas.executar(),
  );
}
