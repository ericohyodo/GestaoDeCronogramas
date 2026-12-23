import type { UsoDeTokensIa } from './portas';

/** Preço em US$ por milhão de tokens. */
interface PrecoDoModelo {
  entrada: number;
  saida: number;
  cacheLeitura: number;
}

/**
 * Preços da API da Anthropic (primeira parte), tabela de 03/11/2026. A escrita de cache (5 min) custa 1,25× a
 * entrada. Onde a tabela não traz a leitura de cache, vale a regra geral de 0,1× a entrada. Atualizar aqui
 * quando os preços mudarem: o valor gravado é só uma estimativa para acompanhar o gasto.
 */
const PRECOS: Record<string, PrecoDoModelo> = {
  'claude-opus-5-5': { entrada: 4, saida: 20, cacheLeitura: 0.2 },
  'claude-opus-5': { entrada: 5, saida: 25, cacheLeitura: 0.5 },
  'claude-sonnet-5-5': { entrada: 2, saida: 10, cacheLeitura: 0.1 },
  'claude-sonnet-5': { entrada: 2, saida: 10, cacheLeitura: 0.2 },
  'claude-haiku-5-5': { entrada: 0.1, saida: 0.5, cacheLeitura: 0.01 },
};
const FATOR_DA_ESCRITA_DE_CACHE = 1.25;

/**
 * Preço do modelo pelo ID; um ID com data no fim (ex.: `claude-opus-5-5-20261101`) usa o do modelo-base.
 * @param modelo ID devolvido pela API
 */
function precoDo(modelo: string): PrecoDoModelo | undefined {
  return PRECOS[modelo] ?? PRECOS[modelo.replace(/-\d{8}$/, '')];
}

/**
 * Custo estimado de uma chamada.
 * @param modelo modelo que de fato respondeu (pode ser o de fallback)
 * @param uso tokens informados pela API
 * @returns US$ estimados, ou `null` para um modelo fora da tabela
 */
export function custoEstimadoUsd(modelo: string, uso: UsoDeTokensIa): number | null {
  const preco = precoDo(modelo);
  if (!preco) return null;
  const porMilhao =
    uso.entrada * preco.entrada +
    uso.saida * preco.saida +
    uso.cacheLeitura * preco.cacheLeitura +
    uso.cacheEscrita * preco.entrada * FATOR_DA_ESCRITA_DE_CACHE;
  return porMilhao / 1_000_000;
}
