/** Mapa de Custo: linhas do mesmo material para replicar o custo unitário. */
import { describe, expect, it } from 'vitest';
import { novaLinhaMaterial, type LinhaMaterialEditavel } from '../../../renderer/modulos/avs/linha-de-material';
import {
  aplicarCustoUnitario,
  descricoesEquivalentes,
  encontrarSimilares,
  mesmoMaterial,
  type LinhasPorSecao,
} from '../../../renderer/modulos/avs/materiais-similares';

const linha = (chave: string, codigoItem: string, descricao: string, extra: Partial<LinhaMaterialEditavel> = {}) => ({
  ...novaLinhaMaterial(chave),
  codigoItem,
  descricao,
  ...extra,
});

describe('descricoesEquivalentes', () => {
  it.each([
    ['AL 1070', 'al1070'],
    ['Alumínio 1070', 'ALUMINIO 1070'],
    ['Aluminio 1070', 'Aluminoi 1070'],
    ['Chapa aço 1020 2mm', 'Chapa aco 1020 - 2 mm'],
    ['Fluxo de brasagem', 'Fluxo de brasgem'],
  ])('"%s" ≈ "%s"', (a, b) => expect(descricoesEquivalentes(a, b)).toBe(true));

  it.each([
    ['AL 1070', 'AL 1050'],
    ['Chapa aço 1020 2mm', 'Chapa aço 1020 3mm'],
    ['Tubo 10', 'Tubo 1 0'],
    ['Cola', 'Mola'],
    ['Fluxo de brasagem', 'Tubo de brasagem'],
    ['', ''],
  ])('"%s" ≠ "%s"', (a, b) => expect(descricoesEquivalentes(a, b)).toBe(false));
});

describe('mesmoMaterial', () => {
  it('com código nas duas linhas vale só o código (sem diferença de caixa e pontuação)', () => {
    expect(mesmoMaterial(linha('a', 'MP-1070', 'AL 1070'), linha('b', 'mp 1070', 'Outro nome'))).toBe(true);
    expect(mesmoMaterial(linha('a', 'MP1070', 'AL 1070'), linha('b', 'MP1050', 'AL 1070'))).toBe(false);
  });

  it('sem código em uma delas, compara a descrição', () => {
    expect(mesmoMaterial(linha('a', 'MP1070', 'AL 1070'), linha('b', '', 'Al 1070'))).toBe(true);
  });
});

describe('encontrarSimilares e aplicarCustoUnitario', () => {
  const porSecao = (): LinhasPorSecao => ({
    materia_prima: [
      linha('t1', '', 'Tubo achatado'),
      linha('a1', 'MP1070', 'AL 1070', { qtdeBruta: '0.125', custoUnitario: '22.5' }),
      linha('t2', '', 'Tubo redondo'),
      linha('a2', '', 'AL 1070', { qtdeBruta: '0.2', custoUnitario: '20', custoTotal: '4' }),
      linha('a3', 'MP1070', 'AL 1070', { custoUnitario: '22.5' }),
      linha('a4', '', 'AL 1070', { custoTotal: '9' }),
    ],
    outros_insumos: [linha('i1', 'MP-1070', 'Alumínio', { qtdeBruta: '1' })],
    embalagem: [linha('e1', '', 'AL 1050')],
  });

  it('acha as linhas iguais em todas as tabelas, menos as que já têm o mesmo custo', () => {
    const chaves = encontrarSimilares(porSecao(), 'a1').map((item) => `${item.secao}:${item.linha.chave}`);
    expect(chaves).toEqual(['materia_prima:a2', 'materia_prima:a4', 'outros_insumos:i1']);
  });

  it('sem custo unitário na linha de origem não oferece nada', () => {
    expect(encontrarSimilares(porSecao(), 't1')).toEqual([]);
  });

  it('aplica o custo e recalcula o total pela quantidade de cada linha; sem quantidade mantém o total', () => {
    const novas = aplicarCustoUnitario(porSecao(), new Set(['a2', 'a4', 'i1']), '22.5');
    const a2 = novas.materia_prima.find((l) => l.chave === 'a2');
    const a4 = novas.materia_prima.find((l) => l.chave === 'a4');
    expect([a2?.custoUnitario, a2?.custoTotal]).toEqual(['22.5', '4.5']);
    expect([a4?.custoUnitario, a4?.custoTotal]).toEqual(['22.5', '9']);
    expect(novas.outros_insumos[0]?.custoTotal).toBe('22.5');
    expect(novas.embalagem[0]?.custoUnitario).toBe('');
  });
});
