import { ErroDeValidacao } from '../../../nucleo/dominio/erro-de-dominio';
import { normalizarTextoOpcional } from '../../../nucleo/dominio/texto';
import { normalizarBlocoDaOperacao } from './operacao';

// =====================================================================================================
// Bloco da Eng. Processo: uma peça (conjunto/componente da Estrutura de Produto, ou a peça principal),
// com o código Ferkoda, o croqui (print do desenho) e a origem da sequência de operações.
// =====================================================================================================

export interface BlocoProcesso {
  /** `raiz` ou a chave do conjunto/componente ("cod:<código>" / "desc:<descrição>"). */
  chave: string;
  codigoFerkoda: string | null;
  /** Imagem como data URL (PNG, JPEG ou WEBP). */
  croqui: string | null;
  /** De onde veio a sequência (ex.: "Item SUPORTE D27651 (SAFER, 18/11/2026)"). */
  baseOrigem: string | null;
}

/** Limite do croqui em caracteres do data URL (~3 MB de imagem). */
export const TAMANHO_MAXIMO_CROQUI = 4_000_000;
const PREFIXO_CROQUI = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

/**
 * Valida o croqui colado na tela.
 * @param croqui data URL da imagem ou vazio
 * @returns o data URL ou `null`
 * @throws ErroDeValidacao se não for imagem PNG/JPEG/WEBP em base64 ou passar do limite
 */
export function validarCroqui(croqui: string | null | undefined): string | null {
  if (!croqui) return null;
  if (croqui.length > TAMANHO_MAXIMO_CROQUI) throw new ErroDeValidacao('O croqui é grande demais (máximo de 3 MB).');
  if (!PREFIXO_CROQUI.test(croqui)) throw new ErroDeValidacao('O croqui deve ser uma imagem PNG, JPEG ou WEBP.');
  return croqui;
}

/**
 * Valida um bloco enviado pela tela.
 * @param entrada dados do bloco
 * @returns bloco normalizado
 */
export function validarBlocoProcesso(entrada: {
  chave: string;
  codigoFerkoda?: string | null;
  croqui?: string | null;
  baseOrigem?: string | null;
}): BlocoProcesso {
  const codigoFerkoda = normalizarTextoOpcional(entrada.codigoFerkoda);
  if (codigoFerkoda && codigoFerkoda.length > 60) throw new ErroDeValidacao('O código Ferkoda deve ter no máximo 60 caracteres.');
  const baseOrigem = normalizarTextoOpcional(entrada.baseOrigem);
  if (baseOrigem && baseOrigem.length > 200) throw new ErroDeValidacao('A origem da sequência deve ter no máximo 200 caracteres.');
  return {
    chave: normalizarBlocoDaOperacao(entrada.chave),
    codigoFerkoda,
    croqui: validarCroqui(entrada.croqui),
    baseOrigem,
  };
}
