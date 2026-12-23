import { describe, expect, it } from 'vitest';
import { CASAS_MINIMAS_MOEDA, formatarNumeroBr, lerNumeroBr } from '../../../renderer/compartilhado/numero';

describe('formatarNumeroBr', () => {
  it('valor em R$: sempre ao menos 2 casas, até o máximo quando existem', () => {
    const moeda = { minimas: CASAS_MINIMAS_MOEDA };
    expect(formatarNumeroBr('0', 2, moeda)).toBe('0,00');
    expect(formatarNumeroBr('1.5', 2, moeda)).toBe('1,50');
    expect(formatarNumeroBr('1234', 4, moeda)).toBe('1.234,00');
    expect(formatarNumeroBr('0.0234', 4, moeda)).toBe('0,0234');
    expect(formatarNumeroBr('22.125', 4, moeda)).toBe('22,125');
    expect(formatarNumeroBr('', 4, moeda)).toBe('');
    // Mínimo maior que o máximo não quebra: vale o máximo.
    expect(formatarNumeroBr('3', 0, moeda)).toBe('3');
  });

  it('separa o milhar com ponto e o decimal com vírgula', () => {
    expect(formatarNumeroBr('500000', 0)).toBe('500.000');
    expect(formatarNumeroBr('1234.56', 2)).toBe('1.234,56');
    expect(formatarNumeroBr('38.96', 2)).toBe('38,96');
  });

  it('só mostra as casas que existem, salvo se forem fixas', () => {
    expect(formatarNumeroBr('1.5', 2)).toBe('1,5');
    expect(formatarNumeroBr('1', 3, { fixas: true })).toBe('1,000');
    expect(formatarNumeroBr('0.065', 3, { fixas: true })).toBe('0,065');
  });

  it('aceita número e devolve vazio para vazio ou inválido', () => {
    expect(formatarNumeroBr(16667, 0)).toBe('16.667');
    expect(formatarNumeroBr('', 2)).toBe('');
    expect(formatarNumeroBr(null, 2)).toBe('');
    expect(formatarNumeroBr('abc', 2)).toBe('');
  });
});

describe('lerNumeroBr', () => {
  it('lê o que a pessoa digita em pt-BR e devolve o texto canônico (ponto decimal, sem milhar)', () => {
    expect(lerNumeroBr('500000', 0)).toBe('500000');
    expect(lerNumeroBr('500.000', 0)).toBe('500000');
    expect(lerNumeroBr('1,5', 2)).toBe('1.5');
    expect(lerNumeroBr('1.234,56', 2)).toBe('1234.56');
    expect(lerNumeroBr('1.234.567', 0)).toBe('1234567');
  });

  it('um ponto seguido de 3 dígitos é milhar; com outra quantidade de dígitos é decimal', () => {
    expect(lerNumeroBr('15.900', 2)).toBe('15900');
    expect(lerNumeroBr('38.96', 2)).toBe('38.96');
    expect(lerNumeroBr('0.065', 3)).toBe('0.065');
    expect(lerNumeroBr('.5', 2)).toBe('0.5');
  });

  it('aceita estados intermediários da digitação', () => {
    expect(lerNumeroBr('', 2)).toBe('');
    expect(lerNumeroBr('1,', 2)).toBe('1');
    expect(lerNumeroBr(',5', 2)).toBe('0.5');
    expect(lerNumeroBr(' 12 ', 0)).toBe('12');
  });

  it('recusa o que não é número, casas demais e negativos não permitidos', () => {
    expect(lerNumeroBr('abc', 2)).toBeNull();
    expect(lerNumeroBr('1,234', 2)).toBeNull();
    expect(lerNumeroBr('1,5', 0)).toBeNull();
    expect(lerNumeroBr('1,2,3', 2)).toBeNull();
    expect(lerNumeroBr('1.23.4', 0)).toBeNull();
    expect(lerNumeroBr(',', 2)).toBeNull();
    expect(lerNumeroBr('-5', 0)).toBeNull();
  });

  it('com negativo permitido, aceita o sinal', () => {
    expect(lerNumeroBr('-5', 0, { negativo: true })).toBe('-5');
    expect(lerNumeroBr('-1.234,5', 2, { negativo: true })).toBe('-1234.5');
    expect(lerNumeroBr('-', 0, { negativo: true })).toBe('');
  });

  it('respeita o máximo', () => {
    expect(lerNumeroBr('150', 2, { maximo: 150 })).toBe('150');
    expect(lerNumeroBr('151', 2, { maximo: 150 })).toBeNull();
  });
});
