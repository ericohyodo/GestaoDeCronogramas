import type { TipoNoEstruturaDTO } from '@contratos/avs.contrato';

// =====================================================================================================
// Estrutura do produto → linhas do Mapa de Custo. Vai para o custo só o que se compra: matéria-prima,
// insumo, embalagem e componente sem nada fabricado dentro. Itens iguais (mesmo código, ou mesma descrição
// sem código, e mesma unidade) viram uma linha só, com as quantidades somadas.
// =====================================================================================================

/** O que a conversão usa de um nó da árvore da tela. */
export interface NoDaEstrutura {
  chave: string;
  paiChave: string | null;
  tipo: TipoNoEstruturaDTO;
  codigo: string;
  descricao: string;
  /** Texto da tela; vazio = 1. */
  quantidade: string;
  unidade: string;
}

/** Linha que vai para o Mapa de Custo. */
export interface ItemDaEstruturaParaCusto {
  codigo: string;
  descricao: string;
  quantidade: number | null;
  unidade: string;
}

/** Tipos que, dentro de um componente, mostram que ele é fabricado aqui (o custo vem deles e do processo). */
const TIPOS_QUE_FABRICAM: readonly TipoNoEstruturaDTO[] = ['componente', 'materia_prima', 'insumo'];

// 8 casas: embalagens viram frações pequenas (1/30 000 pç/cx) que 4 casas zerariam.
const arredondar = (valor: number) => Math.round(valor * 100_000_000) / 100_000_000;

const normalizar = (texto: string) => texto.trim().toLowerCase();

/**
 * Itens da estrutura que vão para uma seção do Mapa de Custo, com a quantidade por conjunto principal (a do
 * item vezes a dos itens em que ele está dentro) e os iguais somados.
 * @param nos árvore da Eng. Produto
 * @param tipos tipos de nó da seção (ex.: componente e matéria-prima para "Matéria-prima")
 * @returns linhas na ordem da 1ª ocorrência; componente fabricado (com componente, matéria-prima ou insumo
 *   dentro) não entra
 */
export function itensDaEstruturaParaCusto(
  nos: readonly NoDaEstrutura[],
  tipos: readonly TipoNoEstruturaDTO[],
): ItemDaEstruturaParaCusto[] {
  const porChave = new Map(nos.map((no) => [no.chave, no]));
  const fabricados = new Set(
    nos.filter((no) => no.paiChave && TIPOS_QUE_FABRICAM.includes(no.tipo)).map((no) => no.paiChave as string),
  );
  const acumulada = (no: NoDaEstrutura, visitados = new Set<string>()): number => {
    const propria = no.quantidade.trim() === '' ? 1 : Number(no.quantidade) || 0;
    const pai = no.paiChave ? porChave.get(no.paiChave) : undefined;
    // Árvore com ciclo (dado corrompido) não trava a tela.
    if (!pai || visitados.has(no.chave)) return propria;
    visitados.add(no.chave);
    return propria * acumulada(pai, visitados);
  };

  const somados = new Map<string, ItemDaEstruturaParaCusto>();
  for (const no of nos) {
    if (!tipos.includes(no.tipo) || !no.descricao.trim()) continue;
    if (no.tipo === 'componente' && fabricados.has(no.chave)) continue;
    const codigo = no.codigo.trim();
    const chave = `${codigo ? `c:${normalizar(codigo)}` : `d:${normalizar(no.descricao)}`}|${normalizar(no.unidade)}`;
    const quantidade = acumulada(no);
    const existente = somados.get(chave);
    if (existente) existente.quantidade = (existente.quantidade ?? 0) + quantidade;
    else somados.set(chave, { codigo, descricao: no.descricao.trim(), quantidade, unidade: no.unidade.trim() });
  }
  return [...somados.values()].map((item) => ({ ...item, quantidade: item.quantidade == null ? null : arredondar(item.quantidade) }));
}
