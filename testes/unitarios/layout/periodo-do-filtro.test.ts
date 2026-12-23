import { describe, expect, it } from 'vitest';
import {
  agruparPorData,
  intervaloDoPeriodo,
  periodoInvertido,
  rotuloDoGrupo,
} from '../../../renderer/compartilhado/periodo-do-filtro';

const HOJE = '2026-12-23'; // quarta-feira

describe('período do filtro', () => {
  it('converte os atalhos em datas, contando hoje', () => {
    const datas = (periodo: Parameters<typeof intervaloDoPeriodo>[0]['periodo'], de = '', ate = '') =>
      intervaloDoPeriodo({ periodo, de, ate }, HOJE);
    expect(datas('tudo', '2026-01-01')).toEqual({ de: null, ate: null });
    expect(datas('hoje')).toEqual({ de: HOJE, ate: HOJE });
    expect(datas('7')).toEqual({ de: '2026-12-17', ate: HOJE });
    expect(datas('30')).toEqual({ de: '2026-11-24', ate: HOJE });
    expect(datas('personalizado', '2026-12-01')).toEqual({ de: '2026-12-01', ate: null });
  });

  it('avisa quando o fim vem antes do início, só no personalizado', () => {
    expect(periodoInvertido({ periodo: 'personalizado', de: '2026-12-02', ate: '2026-12-01' })).toBe(true);
    expect(periodoInvertido({ periodo: 'personalizado', de: '2026-12-02', ate: '' })).toBe(false);
    expect(periodoInvertido({ periodo: 'hoje', de: '2026-12-02', ate: '2026-12-01' })).toBe(false);
  });

  it('nomeia os grupos: hoje, ontem, semana (desde segunda), mês e meses anteriores', () => {
    expect(rotuloDoGrupo(HOJE, HOJE)).toBe('Hoje');
    expect(rotuloDoGrupo('2026-12-22', HOJE)).toBe('Ontem');
    expect(rotuloDoGrupo('2026-12-21', HOJE)).toBe('Nesta semana');
    expect(rotuloDoGrupo('2026-12-20', HOJE)).toBe('Neste mês');
    expect(rotuloDoGrupo('2026-11-30', HOJE)).toBe('novembro de 2026');
    // Domingo ainda é da semana que começou na segunda.
    expect(rotuloDoGrupo('2026-12-14', '2026-12-20')).toBe('Nesta semana');
  });

  it('agrupa pelo dia local sem mudar a ordem', () => {
    const instante = (dia: number, hora: number) => new Date(2026, 11, dia, hora).toISOString();
    const grupos = agruparPorData([instante(23, 8), instante(22, 23), instante(22, 0), instante(2, 9)], (i) => i, HOJE);
    expect(grupos.map(({ rotulo, itens }) => [rotulo, itens.length])).toEqual([
      ['Hoje', 1],
      ['Ontem', 2],
      ['Neste mês', 1],
    ]);
  });
});
