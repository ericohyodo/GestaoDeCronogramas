import { ErroDeValidacao } from './erro-de-dominio';

// =====================================================================================================
// Imagens enviadas pelos usuários (prints): tipo conferido pela assinatura binária, nunca pelo nome.
// =====================================================================================================

export type TipoDeImagem = 'image/png' | 'image/jpeg' | 'image/bmp';

const EXTENSAO_DO_TIPO: Record<TipoDeImagem, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/bmp': '.bmp',
};

/**
 * Descobre o tipo da imagem pela assinatura binária (os primeiros bytes), sem confiar no nome do arquivo.
 * @param bytes conteúdo do arquivo
 * @returns o tipo MIME, ou `null` se não for PNG, JPEG nem BMP
 */
export function detectarTipoDeImagem(bytes: Uint8Array): TipoDeImagem | null {
  const comeca = (...assinatura: number[]) => assinatura.every((byte, indice) => bytes[indice] === byte);
  if (comeca(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png';
  if (comeca(0xff, 0xd8, 0xff)) return 'image/jpeg';
  if (comeca(0x42, 0x4d) && bytes.length > 26) return 'image/bmp';
  return null;
}

/**
 * Valida uma imagem recebida da tela (assinatura e tamanho) e devolve o tipo e o nome a gravar.
 * @param nomeArquivo nome original (só para exibição)
 * @param bytes conteúdo decodificado
 * @param limiteEmBytes tamanho máximo aceito
 * @returns tipo MIME detectado e um nome seguro com a extensão correta
 * @throws ErroDeValidacao se não for imagem aceita ou passar do limite
 */
export function validarImagem(
  nomeArquivo: string,
  bytes: Uint8Array,
  limiteEmBytes: number,
): { tipoMime: TipoDeImagem; nomeSeguro: string } {
  if (bytes.length === 0) throw new ErroDeValidacao(`"${nomeArquivo}" está vazio.`);
  if (bytes.length > limiteEmBytes) {
    throw new ErroDeValidacao(`"${nomeArquivo}" tem mais de ${limiteEmBytes / 1024 / 1024} MB.`);
  }
  const tipoMime = detectarTipoDeImagem(bytes);
  if (!tipoMime) throw new ErroDeValidacao(`"${nomeArquivo}" não é uma imagem PNG, JPG ou BMP.`);
  const base = nomeArquivo.replace(/\.[^.]*$/, '').replace(/[^\p{L}\p{N} _-]/gu, '_').trim().slice(0, 80) || 'print';
  return { tipoMime, nomeSeguro: `${base}${EXTENSAO_DO_TIPO[tipoMime]}` };
}
