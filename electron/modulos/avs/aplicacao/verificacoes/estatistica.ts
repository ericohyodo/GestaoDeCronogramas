/** Estatística mínima das regras que comparam com as AVs similares. */

/**
 * Mediana (resiste a uma similar fora da curva melhor que a média).
 * @returns `null` para lista vazia
 */
export function mediana(valores: number[]): number | null {
  if (valores.length === 0) return null;
  const ordenados = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(ordenados.length / 2);
  return ordenados.length % 2 ? (ordenados[meio] as number) : ((ordenados[meio - 1] as number) + (ordenados[meio] as number)) / 2;
}

/**
 * O valor se afasta da referência mais que a tolerância?
 * @param valor número da AV
 * @param referencia mediana das similares ou valor do SAFER (> 0)
 * @param toleranciaPct afastamento aceito, em %
 * @returns `false` quando a referência não é positiva (nada a comparar)
 */
export function foraDaFaixa(valor: number, referencia: number, toleranciaPct: number): boolean {
  if (!(referencia > 0)) return false;
  return (Math.abs(valor - referencia) / referencia) * 100 > toleranciaPct;
}
