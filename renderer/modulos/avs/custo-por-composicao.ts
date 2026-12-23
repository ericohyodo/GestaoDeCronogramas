// =====================================================================================================
// Custo conforme o tipo da AV (funções puras, sem React, testadas):
// - múltiplos itens: cada produto soma os seus materiais ao processo, que é o mesmo para todos;
// - conjunto: cada peça tem os seus materiais e as suas operações (já vezes a quantidade por conjunto), e a
//   soma das peças com a montagem é o custo do conjunto.
// As linhas do Mapa de Custo dizem a que grupo pertencem: o id do item ou a chave do bloco da Eng. Processo.
// =====================================================================================================
import { BLOCO_PROCESSO_RAIZ, type AvDetalheDTO, type NoEstruturaDTO } from '@contratos/avs.contrato';
import { chaveDoNo, definirBlocos } from './processo/modelo';

type AvDoCusto = Pick<AvDetalheDTO, 'composicao' | 'codigo' | 'descricao' | 'itens'>;

/** Grupo em que as linhas do Mapa de Custo são separadas (um item ou uma peça do conjunto). */
export interface GrupoDeCusto {
  chave: string;
  codigo: string | null;
  descricao: string | null;
}

/** Linha de custo com o grupo a que pertence. */
export interface CustoDoGrupo {
  grupo: string;
  custoTotal: number | null;
}

export interface LinhaDeCusto extends GrupoDeCusto {
  /** Só em múltiplos itens. */
  volumeAnual: number | null;
  materiais: number;
  processo: number;
  custo: number;
}

/** Nome do grupo para a tela e o Excel: "B10 — Base estampada". */
export const nomeDoGrupo = (grupo: Pick<GrupoDeCusto, 'codigo' | 'descricao'>): string =>
  [grupo.codigo, grupo.descricao].map((parte) => parte?.trim()).filter(Boolean).join(' — ');

/**
 * Grupos do Mapa de Custo.
 * @param av AV aberta
 * @param estrutura estrutura do produto gravada
 * @param usados grupos que já têm linhas (peça que saiu da estrutura continua aparecendo, para nada sumir)
 * @returns itens, ou peças do conjunto com a montagem no fim; vazio na AV de item único
 */
export function gruposDoCusto(av: AvDoCusto, estrutura: readonly NoEstruturaDTO[], usados: Iterable<string> = []): GrupoDeCusto[] {
  if (av.composicao === 'multiplo') return av.itens.map(({ id, codigo, descricao }) => ({ chave: id, codigo, descricao }));
  if (av.composicao !== 'conjunto') return [];
  return definirBlocos(estrutura, av, [...usados].filter(Boolean)).map((bloco) => ({
    chave: bloco.chave,
    codigo: bloco.tipo === 'raiz' ? 'Montagem' : bloco.codigoCliente,
    descricao: bloco.tipo === 'raiz' ? null : bloco.tipo === 'avulso' ? `${bloco.descricao ?? ''} (fora da estrutura)`.trim() : bloco.descricao,
  }));
}

/**
 * Peças de cada componente por conjunto: a quantidade dele vezes a dos itens em que está dentro. O mesmo
 * componente em dois lugares da árvore soma.
 * @param estrutura estrutura do produto gravada
 * @returns chave do bloco → quantidade (a montagem não está na lista: vale 1)
 */
export function quantidadesPorBloco(estrutura: readonly NoEstruturaDTO[]): Map<string, number> {
  const porId = new Map(estrutura.map((no) => [no.id, no]));
  const quantidades = new Map<string, number>();
  for (const no of estrutura) {
    if (no.tipo !== 'componente' && no.tipo !== 'conjunto') continue;
    let total = 1;
    const vistos = new Set<string>();
    for (let atual: NoEstruturaDTO | undefined = no; atual && !vistos.has(atual.id); atual = atual.paiId ? porId.get(atual.paiId) : undefined) {
      vistos.add(atual.id);
      total *= atual.quantidade ?? 1;
    }
    const chave = chaveDoNo(no);
    quantidades.set(chave, (quantidades.get(chave) ?? 0) + total);
  }
  return quantidades;
}

const somar = (linhas: readonly { custoTotal: number | null }[]): number => {
  const total = linhas.reduce((soma, linha) => soma + (linha.custoTotal ?? 0), 0);
  return Math.round(total * 10_000) / 10_000;
};

/**
 * Custo de cada item ou de cada peça do conjunto.
 * @param av AV aberta
 * @param grupos resultado de `gruposDoCusto`
 * @param materiais linhas de material com o grupo
 * @param processo linhas de processo com o grupo (em múltiplos itens, todas valem para todos)
 */
export function custosPorGrupo(
  av: AvDoCusto,
  grupos: readonly GrupoDeCusto[],
  materiais: readonly CustoDoGrupo[],
  processo: readonly CustoDoGrupo[],
): LinhaDeCusto[] {
  const multiplo = av.composicao === 'multiplo';
  const volumes = new Map(av.itens.map((item) => [item.id, item.volumeAnual]));
  return grupos.map((grupo) => {
    const custoMateriais = somar(materiais.filter((linha) => linha.grupo === grupo.chave));
    const custoProcesso = somar(multiplo ? processo : processo.filter((linha) => linha.grupo === grupo.chave));
    return {
      ...grupo,
      volumeAnual: volumes.get(grupo.chave) ?? null,
      materiais: custoMateriais,
      processo: custoProcesso,
      custo: somar([{ custoTotal: custoMateriais }, { custoTotal: custoProcesso }]),
    };
  });
}

/** Soma das peças e da montagem: o custo do conjunto. */
export function somaDoConjunto(linhas: readonly LinhaDeCusto[]): Pick<LinhaDeCusto, 'materiais' | 'processo' | 'custo'> {
  const de = (campo: 'materiais' | 'processo' | 'custo') => somar(linhas.map((linha) => ({ custoTotal: linha[campo] })));
  return { materiais: de('materiais'), processo: de('processo'), custo: de('custo') };
}

/**
 * Grupo de um material gravado: o item, a peça do conjunto (sem peça = montagem) ou nenhum.
 * @param av AV aberta
 * @param linha material ou operação como veio do banco
 */
export const grupoDaLinha = (av: Pick<AvDetalheDTO, 'composicao'>, linha: { itemId?: string | null; bloco?: string | null }): string =>
  av.composicao === 'multiplo' ? (linha.itemId ?? '') : av.composicao === 'conjunto' ? (linha.bloco ?? BLOCO_PROCESSO_RAIZ) : '';
