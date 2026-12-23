// =====================================================================================================
// Mensagens entre usuários (chat um a um). Só os dois participantes leem pelo app.
// =====================================================================================================

export const LIMITES_MENSAGEM = {
  texto: 2000,
  imagens: 3,
  bytesPorImagem: 10 * 1024 * 1024,
  /** Mensagens carregadas por vez na conversa. */
  porPagina: 50,
} as const;

/** Pessoa na lista de conversas (todos os usuários ativos, e os inativos com quem já houve conversa). */
export interface ContatoDTO {
  id: string;
  nome: string;
  /** Conta desativada: a conversa continua visível, mas não recebe mensagens. */
  ativo: boolean;
  naoLidas: number;
  ultima: {
    id: string;
    /** Enviada pelo usuário logado. */
    minha: boolean;
    texto: string;
    temImagem: boolean;
    criadaEm: string;
  } | null;
}

export interface CaixaDeMensagensDTO {
  naoLidas: number;
  /** Conversas mais recentes primeiro; depois quem ainda não tem conversa, em ordem alfabética. */
  contatos: ContatoDTO[];
}

export interface ImagemDaMensagemDTO {
  id: string;
  nomeArquivo: string;
  tamanhoBytes: number;
}

export interface MensagemDTO {
  id: string;
  minha: boolean;
  texto: string;
  /** AV citada; `numero` fica gravado na mensagem. `id` nulo se a AV não existe mais. */
  av: { id: string | null; numero: string } | null;
  imagens: ImagemDaMensagemDTO[];
  criadaEm: string;
  /** Quando o destinatário leu; `null` se ainda não leu. */
  lidaEm: string | null;
}

export interface ObterConversaEntrada {
  contatoId: string;
  /** Quantas mensagens trazer, contando da mais recente (padrão 50, máximo 500). */
  limite?: number;
}

export interface ConversaDoChatDTO {
  contato: { id: string; nome: string; ativo: boolean };
  /** Da mais antiga para a mais recente. */
  mensagens: MensagemDTO[];
  temAnteriores: boolean;
}

export interface ImagemDaMensagemEntrada {
  nomeArquivo: string;
  /** Conteúdo em base64, sem o prefixo `data:`. */
  base64: string;
}

export interface EnviarMensagemEntrada {
  destinatarioId: string;
  /** Pode ficar vazio quando há imagem. */
  texto: string;
  avId?: string | null;
  imagens: ImagemDaMensagemEntrada[];
}

export interface MarcarConversaLidaEntrada {
  contatoId: string;
  /** Instante (ISO) da última mensagem mostrada: o que chegar depois continua não lido. */
  ate: string;
}

export interface ConteudoDaImagemDTO {
  nomeArquivo: string;
  tipoMime: string;
  base64: string;
}
