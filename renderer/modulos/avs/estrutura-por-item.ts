// =====================================================================================================
// Estrutura e embalagem na AV de múltiplos itens: cada nó diz de qual produto é (`itemId`). Copiar a árvore ou
// a embalagem de um item para os outros e adaptar a estrutura clonada de outra AV. Funções puras, testadas.
// =====================================================================================================

/** O que estas funções usam de um nó da árvore da tela. */
export interface NoComItem {
  chave: string;
  paiChave: string | null;
  tipo: string;
  codigo: string;
  descricao: string;
  itemId?: string | null;
}

/** Só os nós de um produto. */
export const nosDoItem = <N extends NoComItem>(nos: readonly N[], itemId: string): N[] => nos.filter((no) => no.itemId === itemId);

/**
 * Copia a árvore de um item para outros, substituindo a que eles tiverem.
 * @param nos árvores de todos os itens (sem embalagens)
 * @param origem item copiado
 * @param destinos itens que recebem a cópia
 * @param novaChave gera a chave local de cada nó copiado
 * @returns a lista completa, com os outros itens intactos
 */
export function copiarEstrutura<N extends NoComItem>(
  nos: readonly N[],
  origem: string,
  destinos: readonly string[],
  novaChave: () => string,
): N[] {
  const base = nosDoItem(nos, origem);
  const alvos = new Set(destinos.filter((id) => id !== origem));
  const mantidos = nos.filter((no) => !alvos.has(no.itemId ?? ''));
  const copias = [...alvos].flatMap((itemId) => {
    const chaves = new Map(base.map((no) => [no.chave, novaChave()]));
    return base.map((no) => ({
      ...no,
      chave: chaves.get(no.chave)!,
      paiChave: no.paiChave === null ? null : (chaves.get(no.paiChave) ?? null),
      itemId,
    }));
  });
  return [...mantidos, ...copias];
}

const mesmoNo = (a: NoComItem, b: NoComItem): boolean =>
  a.tipo === b.tipo &&
  a.codigo.trim().toUpperCase() === b.codigo.trim().toUpperCase() &&
  a.descricao.trim().toUpperCase() === b.descricao.trim().toUpperCase();

/**
 * Copia as embalagens de um item para outros, substituindo as deles. A embalagem que entra num componente vai
 * para o componente igual do outro item; se ele não tiver, entra direto no produto.
 * @param embalagens embalagens de todos os itens
 * @param materiais estrutura gravada (onde as embalagens entram)
 * @param origem item copiado
 * @param destinos itens que recebem a cópia
 * @param novaChave gera a chave local de cada embalagem copiada
 */
export function copiarEmbalagens<N extends NoComItem>(
  embalagens: readonly N[],
  materiais: readonly NoComItem[],
  origem: string,
  destinos: readonly string[],
  novaChave: () => string,
): N[] {
  const alvos = new Set(destinos.filter((id) => id !== origem));
  const copias = [...alvos].flatMap((itemId) =>
    nosDoItem(embalagens, origem).map((no) => {
      const pai = materiais.find((material) => material.chave === no.paiChave);
      const equivalente = pai && nosDoItem(materiais, itemId).find((material) => mesmoNo(material, pai));
      return { ...no, chave: novaChave(), paiChave: equivalente?.chave ?? null, itemId };
    }),
  );
  return [...embalagens.filter((no) => !alvos.has(no.itemId ?? '')), ...copias];
}

/**
 * Estrutura clonada de outra AV, adaptada aos itens desta. Entre AVs de múltiplos itens, o 1º item recebe a
 * árvore do 1º, e assim por diante (o que sobrar fica de fora). De uma AV de um produto só, vai para o 1º item.
 * Para uma AV de um produto só, vem a árvore do 1º item da outra.
 * @param nos nós da AV clonada
 * @param itensDaOrigem ids dos itens da AV clonada, na ordem (vazio se ela for de um produto só)
 * @param itensDoDestino ids dos itens desta AV, na ordem (vazio se for de um produto só)
 */
export function adaptarEstruturaClonada<N extends NoComItem>(
  nos: readonly N[],
  itensDaOrigem: readonly string[],
  itensDoDestino: readonly string[],
): N[] {
  const destinos: readonly (string | null)[] = itensDoDestino.length > 0 ? itensDoDestino : [null];
  return nos.flatMap((no) => {
    const posicao = itensDaOrigem.length > 0 ? itensDaOrigem.indexOf(no.itemId ?? '') : 0;
    const itemId = destinos[posicao];
    return itemId === undefined ? [] : [{ ...no, itemId }];
  });
}
