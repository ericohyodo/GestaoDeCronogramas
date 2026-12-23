import type { SugestaoItemDTO } from '@contratos/avs.contrato';

// =====================================================================================================
// Auto-sugestão do campo "Template item similar" (funções puras, sem React).
// =====================================================================================================

/** Texto comparável: maiúsculas, sem acento e sem espaços nas pontas. */
export function normalizar(texto: string | null | undefined): string {
  return (texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .trim();
}

/** Rótulo da sugestão no formato pedido: "CÓDIGO - Descrição". */
export function rotuloDaSugestao(sugestao: Pick<SugestaoItemDTO, 'codigo' | 'descricao'>): string {
  const descricao = sugestao.descricao.trim();
  return descricao ? `${sugestao.codigo} - ${descricao}` : sugestao.codigo;
}

/**
 * Sugestões para o texto digitado: primeiro os códigos que começam pelo texto, depois os que o contêm, depois
 * código do cliente / código do SAFER e por último a descrição. Empate: SAFER antes de AV, e ordem do código.
 * @param lista todas as sugestões carregadas
 * @param termo texto digitado (mínimo de 2 caracteres)
 * @param limite quantas mostrar
 */
export function filtrarSugestoes(lista: readonly SugestaoItemDTO[], termo: string, limite = 8): SugestaoItemDTO[] {
  const busca = normalizar(termo);
  if (busca.length < 2) return [];
  const pontuadas: { sugestao: SugestaoItemDTO; nota: number }[] = [];
  for (const sugestao of lista) {
    const codigo = normalizar(sugestao.codigo);
    let nota: number | null = null;
    if (codigo.startsWith(busca)) nota = 0;
    else if (codigo.includes(busca)) nota = 1;
    else if (normalizar(sugestao.codigoCliente).includes(busca) || normalizar(sugestao.codigoSafer).includes(busca)) nota = 2;
    else if (normalizar(sugestao.descricao).includes(busca)) nota = 3;
    if (nota !== null) pontuadas.push({ sugestao, nota });
  }
  return pontuadas
    .sort(
      (a, b) =>
        a.nota - b.nota ||
        (a.sugestao.origem === b.sugestao.origem ? 0 : a.sugestao.origem === 'safer' ? -1 : 1) ||
        a.sugestao.codigo.localeCompare(b.sugestao.codigo, 'pt-BR'),
    )
    .slice(0, limite)
    .map((item) => item.sugestao);
}

/**
 * Completa no campo o final do código da primeira sugestão (ex.: "d232" → "D23295").
 * @param termo texto digitado
 * @param primeira melhor sugestão
 * @returns o código completo, ou `null` se a sugestão não começa pelo texto digitado
 */
export function completarCodigo(termo: string, primeira: SugestaoItemDTO | undefined): string | null {
  if (!primeira || !termo) return null;
  const codigo = primeira.codigo;
  if (codigo.length <= termo.length || !normalizar(codigo).startsWith(normalizar(termo))) return null;
  // Mantém o que a pessoa digitou e acrescenta só o final.
  return termo + codigo.slice(termo.length);
}
