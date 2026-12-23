import { BLOCO_PROCESSO_RAIZ, type ComposicaoAvDTO, type TipoNoEstruturaDTO } from '@contratos/avs.contrato';
import { chaveDoNo } from './processo/modelo';

// =====================================================================================================
// Estrutura do produto → linhas do Mapa de Custo. Cada item da estrutura vira uma linha, na ordem da árvore
// (o componente e logo abaixo a matéria-prima dele), com a quantidade por conjunto principal. Itens iguais em
// componentes diferentes NÃO são somados: o custo por kg da matéria-prima compõe o custo item a item.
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
  itemId?: string | null;
}

/** Linha que vai para o Mapa de Custo. */
export interface ItemDaEstruturaParaCusto {
  codigo: string;
  descricao: string;
  quantidade: number | null;
  unidade: string;
  /** Item ou peça a que a linha pertence (AVs de múltiplos itens e de conjunto). */
  grupo?: string;
}

// 8 casas: embalagens viram frações pequenas (1/30 000 pç/cx) que 4 casas zerariam.
const arredondar = (valor: number) => Math.round(valor * 100_000_000) / 100_000_000;

const quantidadePropria = (no: NoDaEstrutura) => (no.quantidade.trim() === '' ? 1 : Number(no.quantidade) || 0);

/**
 * Itens da estrutura que vão para uma seção do Mapa de Custo, um por linha.
 * @param nos árvore da Eng. Produto (em qualquer ordem; a ordem entre irmãos é a da lista)
 * @param tipos tipos de nó da seção (ex.: componente e matéria-prima para "Matéria-prima")
 * @returns linhas na ordem da árvore (pai, depois os filhos), com a quantidade do item vezes a dos itens em
 *   que ele está dentro
 */
export function itensDaEstruturaParaCusto(
  nos: readonly NoDaEstrutura[],
  tipos: readonly TipoNoEstruturaDTO[],
  /** Como agrupar: por produto, pela peça mais próxima (conjunto) ou sem grupo (item único). */
  composicao: ComposicaoAvDTO = 'unico',
): ItemDaEstruturaParaCusto[] {
  const chaves = new Set(nos.map((no) => no.chave));
  const filhos = new Map<string | null, NoDaEstrutura[]>();
  for (const no of nos) {
    // Pai que não está na lista: trata como raiz, para o item não sumir.
    const pai = no.paiChave && chaves.has(no.paiChave) ? no.paiChave : null;
    filhos.set(pai, [...(filhos.get(pai) ?? []), no]);
  }

  const resultado: ItemDaEstruturaParaCusto[] = [];
  const visitados = new Set<string>();
  const visitar = (no: NoDaEstrutura, multiplicador: number, pecaDoPai: string) => {
    // Árvore com ciclo (dado corrompido) não trava a tela.
    if (visitados.has(no.chave)) return;
    visitados.add(no.chave);
    const quantidade = quantidadePropria(no) * multiplicador;
    const peca = no.tipo === 'componente' || no.tipo === 'conjunto' ? chaveDoNo(no) : pecaDoPai;
    const grupo = composicao === 'multiplo' ? (no.itemId ?? undefined) : composicao === 'conjunto' ? peca : undefined;
    // No conjunto, componente com itens dentro é fabricado: o custo dele são os materiais e as operações da peça.
    // Uma linha para ele mesmo contaria duas vezes. Sem nada dentro, é comprado e tem a sua linha.
    const fabricado = composicao === 'conjunto' && no.tipo === 'componente' && filhos.has(no.chave);
    if (tipos.includes(no.tipo) && no.descricao.trim() && !fabricado) {
      resultado.push({ codigo: no.codigo.trim(), descricao: no.descricao.trim(), quantidade: arredondar(quantidade), unidade: no.unidade.trim(), ...(grupo ? { grupo } : {}) });
    }
    for (const filho of filhos.get(no.chave) ?? []) visitar(filho, quantidade, peca);
  };
  for (const raiz of filhos.get(null) ?? []) visitar(raiz, 1, BLOCO_PROCESSO_RAIZ);
  return resultado;
}

/** O que a mescla usa de uma linha de material do Mapa de Custo. */
interface LinhaDeMaterial {
  codigoItem: string;
  descricao: string;
  qtdeBruta: string;
  unidadeMedida: string;
  grupo?: string;
}

const igual = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Traz os itens da estrutura para as linhas de uma seção do custo. Cada item casa com uma linha que já existe
 * (mesmo código ou mesma descrição), uma a uma e na ordem: o 2º AL 1070 da estrutura cai no 2º AL 1070 da
 * tabela. A linha casada tem a quantidade e a U.M. trocadas pelas da estrutura e mantém os custos digitados;
 * item sem linha entra no fim. Trazer de novo dá o mesmo resultado.
 * @param linhas linhas atuais da seção
 * @param itens itens da estrutura (de `itensDaEstruturaParaCusto`)
 * @param novaLinha cria uma linha em branco (recebe o índice do item)
 * @returns as linhas atualizadas
 */
export function mesclarItensDaEstrutura<L extends LinhaDeMaterial>(
  linhas: readonly L[],
  itens: readonly ItemDaEstruturaParaCusto[],
  novaLinha: (indice: number) => L,
): L[] {
  const resultado = [...linhas];
  const usadas = new Set<number>();
  itens.forEach((item, indiceDoItem) => {
    const existente = resultado.findIndex(
      (linha, indice) =>
        !usadas.has(indice) &&
        (linha.grupo ?? '') === (item.grupo ?? '') &&
        ((item.codigo !== '' && linha.codigoItem.trim() !== '' && igual(linha.codigoItem, item.codigo)) ||
          igual(linha.descricao, item.descricao)),
    );
    const quantidade = item.quantidade != null ? String(item.quantidade) : '';
    if (existente >= 0) {
      usadas.add(existente);
      const atual = resultado[existente]!;
      resultado[existente] = { ...atual, qtdeBruta: quantidade, unidadeMedida: item.unidade || atual.unidadeMedida };
    } else {
      usadas.add(resultado.length);
      resultado.push({
        ...novaLinha(indiceDoItem),
        ...(item.grupo ? { grupo: item.grupo } : {}),
        codigoItem: item.codigo,
        descricao: item.descricao,
        qtdeBruta: quantidade,
        unidadeMedida: item.unidade,
      });
    }
  });
  return resultado;
}
