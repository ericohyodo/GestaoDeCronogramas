// =====================================================================================================
// Cenários de markup (Finalização Comercial): contas puras, sem React, testadas.
// =====================================================================================================

export interface ResultadoDoMarkup {
  /** Preço de venda por peça: custo × (1 + markup / 100). */
  preco: number;
  /** Lucro bruto por peça: preço − custo. */
  lucro: number;
  /** Margem sobre o preço, em %: lucro ÷ preço (30% de markup = 23,08% de margem). */
  margem: number;
  /** Preço × volume anual; `null` sem volume. */
  faturamentoAnual: number | null;
}

/**
 * Preço e margem de um cenário.
 * @param custo custo por peça (R$)
 * @param markup percentual sobre o custo (30 = 30%)
 * @param volumeAnual peças por ano, se informado
 * @returns o resultado, ou `null` quando não há custo ou markup válido
 */
export function simularMarkup(
  custo: number | null,
  markup: number | null,
  volumeAnual: number | null = null,
): ResultadoDoMarkup | null {
  if (!custo || custo <= 0 || markup === null || !Number.isFinite(markup) || markup < 0) return null;
  const preco = custo * (1 + markup / 100);
  const lucro = preco - custo;
  return {
    preco,
    lucro,
    margem: (lucro / preco) * 100,
    faturamentoAnual: volumeAnual ? preco * volumeAnual : null,
  };
}

/**
 * Faturamento anual de um cenário na AV de múltiplos itens: soma de preço × volume de cada item.
 * @param itens custo e volume de cada item
 * @param markup percentual sobre o custo, o mesmo para todos
 * @returns a soma, ou `null` se faltar custo ou volume de algum item (a soma parcial enganaria)
 */
export function faturamentoDosItens(
  itens: readonly { custo: number; volumeAnual: number | null }[],
  markup: number | null,
): number | null {
  let total = 0;
  for (const item of itens) {
    const faturamento = simularMarkup(item.custo, markup, item.volumeAnual)?.faturamentoAnual ?? null;
    if (faturamento === null) return null;
    total += faturamento;
  }
  return itens.length > 0 ? total : null;
}
