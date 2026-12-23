import { ErroDeValidacao } from '../../../nucleo/dominio/erro-de-dominio';
import type { TipoDeImagem } from '../../../nucleo/dominio/imagem';

// =====================================================================================================
// Mensagem entre dois usuários, com AV citada (opcional) e prints
// =====================================================================================================

export const LIMITE_TEXTO_MENSAGEM = 2000;
export const LIMITE_IMAGENS_MENSAGEM = 3;
export const LIMITE_BYTES_IMAGEM_MENSAGEM = 10 * 1024 * 1024;

export interface ImagemDaMensagem {
  id: string;
  nomeArquivo: string;
  /** Pasta completa no Windows em que o print foi gravado. */
  pasta: string;
  nomeArmazenado: string;
  tipoMime: TipoDeImagem;
  tamanhoBytes: number;
}

export interface Mensagem {
  id: string;
  remetenteId: string;
  destinatarioId: string;
  texto: string;
  av: { id: string | null; numero: string } | null;
  imagens: ImagemDaMensagem[];
  criadaEm: Date;
  lidaEm: Date | null;
}

/** Resumo da conversa com uma pessoa: a última mensagem e quantas dela ainda não foram lidas. */
export interface ResumoDaConversa {
  contatoId: string;
  naoLidas: number;
  ultima: { id: string; remetenteId: string; texto: string; temImagem: boolean; criadaEm: Date };
}

/** Mensagens não lidas de uma pessoa, para o aviso por e-mail. */
export interface NaoLidasDoDestinatario {
  destinatarioId: string;
  remetentes: { remetenteId: string; quantas: number }[];
}

export interface RepositorioMensagens {
  /** Grava a mensagem e as imagens numa transação. */
  inserir(mensagem: Mensagem): Promise<void>;
  resumirConversas(usuarioId: string): Promise<ResumoDaConversa[]>;
  /** As `limite` mais recentes entre as duas pessoas, da mais antiga para a mais nova. */
  listarConversa(usuarioId: string, contatoId: string, limite: number): Promise<Mensagem[]>;
  /** Marca como lidas as recebidas do contato até o instante informado. */
  marcarLidas(usuarioId: string, contatoId: string, ate: Date, agora: Date): Promise<void>;
  /** Imagem só para quem enviou ou recebeu a mensagem; `null` para os demais. */
  obterImagem(imagemId: string, participanteId: string): Promise<ImagemDaMensagem | null>;
  /** Reserva atômica: devolve as não lidas do intervalo ainda não avisadas e já as marca como avisadas. */
  reservarNaoLidas(desde: Date, ate: Date, agora: Date): Promise<NaoLidasDoDestinatario[]>;
}

/**
 * Valida o texto da mensagem.
 * @param texto conteúdo digitado
 * @param quantidadeDeImagens com imagem, o texto pode ficar vazio
 * @returns o texto sem espaços nas pontas
 * @throws ErroDeValidacao se a mensagem ficar vazia ou longa demais
 */
export function validarTextoDaMensagem(texto: string, quantidadeDeImagens: number): string {
  const limpo = texto.trim();
  if (!limpo && quantidadeDeImagens === 0) throw new ErroDeValidacao('Escreva a mensagem ou cole um print.');
  if (limpo.length > LIMITE_TEXTO_MENSAGEM) {
    throw new ErroDeValidacao(`A mensagem pode ter no máximo ${LIMITE_TEXTO_MENSAGEM} caracteres.`);
  }
  return limpo;
}

/**
 * Nome do print na pasta Chat: "2026-12-23 08h10 - Fabiana - print.png" (quem abre a pasta sabe o que é).
 * @param instante quando foi enviado
 * @param remetente nome de quem enviou
 * @param nomeSeguro nome já validado, com a extensão certa
 */
export function nomeDoPrint(instante: Date, remetente: string, nomeSeguro: string): string {
  const p = (n: number) => String(n).padStart(2, '0');
  const dia = `${instante.getFullYear()}-${p(instante.getMonth() + 1)}-${p(instante.getDate())}`;
  const nome = remetente.replace(/[^\p{L}\p{N} _-]/gu, '_').trim().slice(0, 40) || 'usuário';
  return `${dia} ${p(instante.getHours())}h${p(instante.getMinutes())} - ${nome} - ${nomeSeguro}`;
}
