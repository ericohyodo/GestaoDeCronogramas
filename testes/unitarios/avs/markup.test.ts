import { describe, expect, it } from 'vitest';
import { normalizarCenarios } from '../../../electron/modulos/avs/dominio/cenario-markup';
import { simularMarkup } from '../../../renderer/modulos/avs/markup';

describe('cenários de markup', () => {
  it('aplica o markup sobre o custo e mostra a margem equivalente sobre o preço', () => {
    const r = simularMarkup(10, 30, 1000)!;
    expect(r.preco).toBeCloseTo(13);
    expect(r.lucro).toBeCloseTo(3);
    expect(r.margem).toBeCloseTo(23.077, 3);
    expect(r.faturamentoAnual).toBeCloseTo(13000);
  });

  it('markup zero vende pelo custo; sem volume não há faturamento', () => {
    expect(simularMarkup(10, 0)).toEqual({ preco: 10, lucro: 0, margem: 0, faturamentoAnual: null });
  });

  it('sem custo ou sem markup não há resultado', () => {
    for (const [custo, markup] of [[null, 30], [0, 30], [10, null], [10, -1], [10, Number.NaN]] as const) {
      expect(simularMarkup(custo, markup)).toBeNull();
    }
  });

  it('valida nome, faixa, quantidade e um só escolhido', () => {
    const cenario = { nome: ' Base ', markup: 27.456, escolhido: true };
    expect(normalizarCenarios([cenario])).toEqual([{ nome: 'Base', markup: 27.46, escolhido: true }]);
    expect(() => normalizarCenarios([cenario, cenario])).toThrow(/Só um cenário/);
    expect(() => normalizarCenarios([{ ...cenario, nome: ' ' }])).toThrow();
    expect(() => normalizarCenarios([{ ...cenario, markup: -1 }])).toThrow(/entre 0%/);
    expect(() => normalizarCenarios([{ ...cenario, markup: 1001 }])).toThrow(/entre 0%/);
    expect(() => normalizarCenarios(Array(11).fill({ ...cenario, escolhido: false }))).toThrow(/no máximo 10/);
  });
});
