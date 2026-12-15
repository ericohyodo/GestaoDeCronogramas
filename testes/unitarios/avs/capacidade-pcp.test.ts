import { describe, expect, it } from 'vitest';
import {
  classificarLinha,
  EFICIENCIA_PADRAO,
  eficienciaDeReferenciaDaLinha,
  eficienciaEfetiva,
  estourosDaCarga,
  estourosNovos,
  type LinhaDeCarga,
  referenciaDoProcesso,
  turnosPorDia,
} from '@contratos/capacidade-pcp';

const P = { horasPorTurno: 8, diasProdutivosMes: 22 };

const linha = (dados: Partial<LinhaDeCarga>): LinhaDeCarga => ({
  operacao: 'Estampar',
  maquina: 'Prensa',
  pecasHora: 100,
  conversao: 1,
  cargaAtual: 0,
  eficiencia: null,
  ...dados,
});

describe('capacidade do PCP (módulo compartilhado)', () => {
  it('operação indireta (rateio) fica fora da referência: não liga linha nem empresta eficiência', () => {
    const referencia = referenciaDoProcesso([
      { descricao: 'Recebimento', maquina: null, eficiencia: 80, investimentoMaquina: null, indireta: true },
      { descricao: 'Estampar', maquina: 'Prensa', eficiencia: 70, investimentoMaquina: null },
    ]);
    expect(classificarLinha({ operacao: 'Recebimento', maquina: null }, referencia)).toMatchObject({
      ligadaAoProcesso: false,
      eficienciaReferencia: null,
    });
    expect(classificarLinha({ operacao: 'Estampar', maquina: 'Prensa' }, referencia).ligadaAoProcesso).toBe(true);
  });

  it('referência da linha: o OEE vigente gravado vence a eficiência da Eng. Processo', () => {
    expect(eficienciaDeReferenciaDaLinha({ oeeVigente: 72 }, { eficienciaReferencia: 90 })).toBe(72);
    expect(eficienciaDeReferenciaDaLinha({ oeeVigente: null }, { eficienciaReferencia: 90 })).toBe(90);
    expect(eficienciaDeReferenciaDaLinha({}, { eficienciaReferencia: null })).toBeNull();
    // 15.000/mês a 100 pç/h × 8 h × 22 d: com 25% de OEE vigente estoura; com os 90% da Eng. Processo, não.
    const referencia = referenciaDoProcesso([{ descricao: 'Estampar', maquina: 'Prensa', eficiencia: 90, investimentoMaquina: null }]);
    expect(estourosDaCarga([linha({ oeeVigente: 25 })], 180_000, P, referencia)).toHaveLength(1);
    expect(estourosDaCarga([linha({})], 180_000, P, referencia)).toEqual([]);
  });

  it('máquina nova vale para todas as linhas da máquina, ignorando caixa e espaços', () => {
    const referencia = referenciaDoProcesso([
      { descricao: 'Furação', maquina: 'Centro CNC 2', eficiencia: null, investimentoMaquina: 250_000 },
    ]);
    expect(classificarLinha({ operacao: 'Rosca', maquina: 'centro cnc 2 ' }, referencia)).toEqual({
      ligadaAoProcesso: false,
      maquinaNova: true,
      eficienciaReferencia: null,
      eficienciaReferenciaZerada: false,
    });
  });

  it('linha sem máquina nunca é máquina nova', () => {
    const referencia = referenciaDoProcesso([
      { descricao: 'Montagem', maquina: null, eficiencia: null, investimentoMaquina: 10_000 },
    ]);
    expect(classificarLinha({ operacao: 'Montagem', maquina: null }, referencia).maquinaNova).toBe(false);
  });

  it('ligação por operação + máquina e eficiência de referência é a primeira maior que zero', () => {
    const referencia = referenciaDoProcesso([
      { descricao: 'Corte', maquina: 'Serra', eficiencia: 0, investimentoMaquina: null },
      { descricao: 'corte', maquina: 'SERRA', eficiencia: 72.5, investimentoMaquina: null },
    ]);
    expect(classificarLinha({ operacao: ' Corte', maquina: 'Serra' }, referencia)).toEqual({
      ligadaAoProcesso: true,
      maquinaNova: false,
      eficienciaReferencia: 72.5,
      eficienciaReferenciaZerada: false,
    });
  });

  it('sem referência, nada é ligado', () => {
    expect(classificarLinha({ operacao: 'Corte', maquina: 'Serra' }, null)).toEqual({
      ligadaAoProcesso: false,
      maquinaNova: false,
      eficienciaReferencia: null,
      eficienciaReferenciaZerada: false,
    });
  });

  it('eficiência 0 na Eng. Processo é sinalizada (a conta usa o padrão de 65%)', () => {
    const zerada = referenciaDoProcesso([{ descricao: 'Corte', maquina: 'Serra', eficiencia: 0, investimentoMaquina: null }]);
    expect(classificarLinha({ operacao: 'Corte', maquina: 'Serra' }, zerada)).toMatchObject({
      eficienciaReferencia: null,
      eficienciaReferenciaZerada: true,
    });
    const comValor = referenciaDoProcesso([
      { descricao: 'Corte', maquina: 'Serra', eficiencia: 0, investimentoMaquina: null },
      { descricao: 'Corte', maquina: 'Serra', eficiencia: 70, investimentoMaquina: null },
    ]);
    expect(classificarLinha({ operacao: 'Corte', maquina: 'Serra' }, comValor).eficienciaReferenciaZerada).toBe(false);
  });

  it('eficiência efetiva: própria, senão referência, senão o padrão de 65%', () => {
    expect(EFICIENCIA_PADRAO).toBe(65);
    expect(eficienciaEfetiva(80, 70)).toBe(80);
    expect(eficienciaEfetiva(null, 70)).toBe(70);
    expect(eficienciaEfetiva(null, null)).toBe(65);
    expect(eficienciaEfetiva(null, 0)).toBe(65);
  });

  it('turnos consideram a eficiência', () => {
    expect(turnosPorDia(17_600, 100, 100, P)).toBe(1);
    expect(turnosPorDia(8_800, 100, 50, P)).toBe(1);
    expect(turnosPorDia(8_800, 0, 100, P)).toBeNull();
    expect(turnosPorDia(8_800, null, 100, P)).toBeNull();
  });

  it('estouro agrupa por máquina ficando o maior número de turnos', () => {
    const estouros = estourosDaCarga(
      [linha({ cargaAtual: 30_000, eficiencia: 100 }), linha({ operacao: 'Dobrar', maquina: 'prensa ', cargaAtual: 20_000, eficiencia: 100 })],
      480_000,
      P,
      null,
    );
    expect(estouros).toHaveLength(1);
    expect(estouros[0]!.identificador).toBe('prensa');
    expect(estouros[0]!.rotulo).toBe('Prensa');
    expect(estouros[0]!.turnos).toBeCloseTo(70_000 / 17_600);
  });

  it('linha de máquina nova fica fora do estouro', () => {
    const referencia = referenciaDoProcesso([
      { descricao: 'Outra', maquina: 'Prensa', eficiencia: null, investimentoMaquina: 1 },
    ]);
    expect(estourosDaCarga([linha({ cargaAtual: 30_000 })], 480_000, P, referencia)).toEqual([]);
  });

  it('eficiência de referência faz estourar o que a 100% não estoura', () => {
    const referencia = referenciaDoProcesso([
      { descricao: 'Estampar', maquina: 'Prensa', eficiencia: 50, investimentoMaquina: null },
    ]);
    const a100 = referenciaDoProcesso([{ descricao: 'Estampar', maquina: 'Prensa', eficiencia: 100, investimentoMaquina: null }]);
    const linhas = [linha({ cargaAtual: 10_000 })];
    expect(estourosDaCarga(linhas, 480_000, P, a100)).toEqual([]);
    expect(estourosDaCarga(linhas, 480_000, P, referencia)).toHaveLength(1);
  });

  it('sem volume anual ou sem dados da linha, nenhum estouro', () => {
    expect(estourosDaCarga([linha({ cargaAtual: 300_000 })], null, P, null)).toEqual([]);
    expect(estourosDaCarga([linha({ cargaAtual: 300_000, pecasHora: null })], 480_000, P, null)).toEqual([]);
    expect(estourosDaCarga([linha({ cargaAtual: null })], 4_800_000, P, null)).toEqual([]);
  });

  it('linha sem máquina é identificada pela operação', () => {
    const [estouro] = estourosDaCarga([linha({ maquina: null, cargaAtual: 60_000 })], 480_000, P, null);
    expect(estouro).toMatchObject({ identificador: 'estampar', rotulo: 'Estampar' });
  });

  it('estouros novos são os atuais ainda não avisados', () => {
    expect(estourosNovos(['a', 'b'], ['b'])).toEqual(['a']);
    expect(estourosNovos(['a'], [])).toEqual(['a']);
    expect(estourosNovos([], ['a'])).toEqual([]);
  });
});
