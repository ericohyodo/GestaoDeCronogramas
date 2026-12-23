// =====================================================================================================
// Mapa de Custo: encontra outras linhas do mesmo material (ex.: o AL 1070 repetido em cada componente) para
// oferecer o custo unitário recém-digitado a todas. Prioridade: código; sem código, descrição — tolerando
// pequenos erros de digitação nas LETRAS, mas nunca nos NÚMEROS ("AL 1070" ≠ "AL 1050").
// =====================================================================================================
import type { SecaoCustoMaterialDTO } from '@contratos/avs.contrato';
import { calcularCustoTotal, type LinhaMaterialEditavel } from './linha-de-material';

export type LinhasPorSecao = Record<SecaoCustoMaterialDTO, LinhaMaterialEditavel[]>;

/** Linha encontrada em alguma tabela de materiais. */
export interface LinhaSimilar {
  secao: SecaoCustoMaterialDTO;
  linha: LinhaMaterialEditavel;
}

// ----------------------------------------------------------------------------------------------------
// Normalização
// ----------------------------------------------------------------------------------------------------

/** Código sem diferença de caixa, espaços, hífens ou pontos ("mp-1070" = "MP 1070"). */
export function normalizarCodigo(codigo: string): string {
  return codigo.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/** Descrição em maiúsculas, sem acentos e sem pontuação, com espaços únicos. */
export function normalizarDescricao(descricao: string): string {
  return descricao
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim();
}

/**
 * Distância de edição (inserção, remoção, troca e inversão de letras vizinhas).
 * @returns número mínimo de edições para transformar `a` em `b`
 */
export function distanciaDeEdicao(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const custo = a[i - 1] === b[j - 1] ? 0 : 1;
      let melhor = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + custo);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) melhor = Math.min(melhor, d[i - 2]![j - 2]! + 1);
      d[i]![j] = melhor;
    }
  }
  return d[a.length]![b.length]!;
}

/** Erros de digitação tolerados conforme o tamanho do texto (só letras): curto exige igualdade. */
const toleranciaPara = (tamanho: number): number => (tamanho >= 10 ? 2 : tamanho >= 5 ? 1 : 0);

/**
 * Duas descrições são do mesmo material? Os números (liga, espessura, bitola) precisam ser idênticos e na
 * mesma ordem; as letras, sem espaços, podem ter pequenos erros de digitação.
 */
export function descricoesEquivalentes(a: string, b: string): boolean {
  const na = normalizarDescricao(a);
  const nb = normalizarDescricao(b);
  if (!na || !nb) return false;
  const numeros = (texto: string) => (texto.match(/\d+/g) ?? []).join('|');
  if (numeros(na) !== numeros(nb)) return false;
  const letras = (texto: string) => texto.replace(/[\d ]/g, '');
  const la = letras(na);
  const lb = letras(nb);
  return distanciaDeEdicao(la, lb) <= toleranciaPara(Math.min(la.length, lb.length));
}

/**
 * Mesmo material? Com código nas duas linhas, vale só o código; senão, a descrição.
 * @param a uma linha
 * @param b outra linha
 */
export function mesmoMaterial(a: LinhaMaterialEditavel, b: LinhaMaterialEditavel): boolean {
  const ca = normalizarCodigo(a.codigoItem);
  const cb = normalizarCodigo(b.codigoItem);
  if (ca && cb) return ca === cb;
  return descricoesEquivalentes(a.descricao, b.descricao);
}

// ----------------------------------------------------------------------------------------------------
// Busca e aplicação
// ----------------------------------------------------------------------------------------------------

/**
 * Outras linhas do mesmo material, em qualquer tabela de materiais, que ainda não têm este custo unitário.
 * @param porSecao linhas das três tabelas
 * @param chave linha em que o custo foi digitado
 * @returns as linhas a oferecer (vazio se nenhuma)
 */
export function encontrarSimilares(porSecao: LinhasPorSecao, chave: string): LinhaSimilar[] {
  const todas = (Object.keys(porSecao) as SecaoCustoMaterialDTO[]).flatMap((secao) =>
    porSecao[secao].map((linha) => ({ secao, linha })),
  );
  const origem = todas.find((item) => item.linha.chave === chave)?.linha;
  const custo = origem ? Number(origem.custoUnitario) : NaN;
  if (!origem || origem.custoUnitario.trim() === '' || !Number.isFinite(custo)) return [];
  return todas.filter(
    ({ linha }) =>
      linha.chave !== chave &&
      (linha.custoUnitario.trim() === '' || Number(linha.custoUnitario) !== custo) &&
      mesmoMaterial(origem, linha),
  );
}

/**
 * Aplica o custo unitário nas linhas indicadas e recalcula o custo total de cada uma pela sua própria
 * quantidade bruta (sem quantidade, o custo total digitado é mantido).
 * @param porSecao linhas das três tabelas
 * @param chaves linhas que recebem o custo
 * @param custoUnitario texto canônico do custo
 * @returns novas linhas por seção
 */
export function aplicarCustoUnitario(porSecao: LinhasPorSecao, chaves: ReadonlySet<string>, custoUnitario: string): LinhasPorSecao {
  const aplicar = (linhas: LinhaMaterialEditavel[]) =>
    linhas.map((linha) => (chaves.has(linha.chave) ? calcularCustoTotal({ ...linha, custoUnitario }) : linha));
  return {
    materia_prima: aplicar(porSecao.materia_prima),
    outros_insumos: aplicar(porSecao.outros_insumos),
    embalagem: aplicar(porSecao.embalagem),
  };
}
