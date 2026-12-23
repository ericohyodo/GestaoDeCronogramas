export type TipoNoEstrutura = 'conjunto' | 'componente' | 'materia_prima' | 'embalagem' | 'insumo';

/** Um item da estrutura do produto (conjunto, nível, embalagem ou insumo) e o seu pai na árvore. */
export interface NoEstrutura {
  id: string;
  avId: string;
  paiId: string | null;
  ordem: number;
  tipo: TipoNoEstrutura;
  codigo: string | null;
  descricao: string;
  quantidade: number | null;
  unidade: string | null;
  /** Só embalagens: peças por embalagem (a quantidade é 1/peças). */
  pecasPorEmbalagem: number | null;
  /** Só embalagens: quantas embalagens levam as peças (quantidade = embalagens/peças). */
  qtdEmbalagens: number | null;
  /** Múltiplos itens: produto dono da árvore; `null` nas demais AVs. */
  itemId?: string | null;
}
