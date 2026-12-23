import { z } from 'zod';
import { CANAIS } from '@contratos/canais';
import { LIMITES_MENSAGEM } from '@contratos/mensagens.contrato';
import { esquemaId, esquemaSemEntrada } from '../../../nucleo/infraestrutura/ipc/esquemas';
import type { RegistradorIpc } from '../../../nucleo/infraestrutura/ipc/registrador-ipc';
import type {
  EnviarMensagem,
  MarcarConversaLida,
  ObterCaixaDeMensagens,
  ObterConversa,
  ObterImagemDaMensagem,
} from '../aplicacao/casos-de-uso';

export interface CasosDeUsoMensagens {
  obterCaixa: ObterCaixaDeMensagens;
  obterConversa: ObterConversa;
  enviar: EnviarMensagem;
  marcarLida: MarcarConversaLida;
  obterImagem: ObterImagemDaMensagem;
}

// Base64: 4 caracteres para cada 3 bytes (com a folga do preenchimento).
const MAXIMO_BASE64 = Math.ceil(LIMITES_MENSAGEM.bytesPorImagem / 3) * 4;

const esquemaEnviar = z.object({
  destinatarioId: esquemaId,
  texto: z.string().max(LIMITES_MENSAGEM.texto + 200),
  avId: esquemaId.nullish(),
  imagens: z
    .array(
      z.object({
        nomeArquivo: z.string().trim().min(1).max(200),
        base64: z
          .string()
          .min(1)
          .max(MAXIMO_BASE64, 'Imagem com mais de 10 MB.')
          .regex(/^[A-Za-z0-9+/]+={0,2}$/, 'Imagem em formato inválido.'),
      }),
    )
    .max(LIMITES_MENSAGEM.imagens),
});

/** Qualquer pessoa logada conversa; os casos de uso só alcançam as conversas de quem está na sessão. */
export function registrarIpcMensagens(ipc: RegistradorIpc, casos: CasosDeUsoMensagens): void {
  ipc.registrar(CANAIS.mensagens.obterCaixa, 'leitura', esquemaSemEntrada, () => casos.obterCaixa.executar());
  ipc.registrar(
    CANAIS.mensagens.obterConversa,
    'leitura',
    z.object({ contatoId: esquemaId, limite: z.number().int().min(1).max(500).optional() }),
    (entrada) => casos.obterConversa.executar(entrada),
  );
  ipc.registrar(CANAIS.mensagens.enviar, 'leitura', esquemaEnviar, (entrada) => casos.enviar.executar(entrada));
  ipc.registrar(
    CANAIS.mensagens.marcarLida,
    'leitura',
    z.object({ contatoId: esquemaId, ate: z.iso.datetime() }),
    (entrada) => casos.marcarLida.executar(entrada),
  );
  ipc.registrar(CANAIS.mensagens.obterImagem, 'leitura', esquemaId, (id) => casos.obterImagem.executar(id));
}
