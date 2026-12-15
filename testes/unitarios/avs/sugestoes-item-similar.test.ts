/** Auto-sugestão do campo "Template item similar": ordem, formato e completar o código. */
import { describe, expect, it } from 'vitest';
import type { SugestaoItemDTO } from '@contratos/avs.contrato';
import { completarCodigo, filtrarSugestoes, rotuloDaSugestao } from '../../../renderer/modulos/avs/processo/sugestoes';

const sugestao = (codigo: string, descricao: string, extra: Partial<SugestaoItemDTO> = {}): SugestaoItemDTO => ({
  origem: 'safer',
  codigo,
  descricao,
  cliente: 'FERKODA',
  codigoCliente: null,
  quantidadeOperacoes: 5,
  codigoSafer: `X ${codigo}`,
  av: null,
  ...extra,
});

const lista = [
  sugestao('D23295', 'VENTURI XYZ'),
  sugestao('PD2320', 'BASE'),
  sugestao('A33127702', 'SUPORTE', { cliente: 'ELECTROLUX', codigoCliente: 'A33127702' }),
  sugestao('D23295', 'Venturi da AV', { origem: 'av', codigoSafer: null }),
  sugestao('D99999', 'Venturi grande'),
];

describe('Sugestões do item similar', () => {
  it('formata como CÓDIGO - Descrição', () => {
    expect(rotuloDaSugestao({ codigo: 'D23295', descricao: 'Venturi XYZ' })).toBe('D23295 - Venturi XYZ');
    expect(rotuloDaSugestao({ codigo: 'D23295', descricao: ' ' })).toBe('D23295');
  });

  it('começa por, depois contém, depois descrição; SAFER antes de AV no empate', () => {
    expect(filtrarSugestoes(lista, 'd232').map((s) => [s.codigo, s.origem])).toEqual([
      ['D23295', 'safer'],
      ['D23295', 'av'],
      ['PD2320', 'safer'],
    ]);
    expect(filtrarSugestoes(lista, 'venturi').map((s) => s.codigo)).toEqual(['D23295', 'D99999', 'D23295']);
    expect(filtrarSugestoes(lista, 'd')).toEqual([]);
    expect(filtrarSugestoes(lista, 'd2', 1)).toHaveLength(1);
  });

  it('completa o final do código mantendo o que foi digitado', () => {
    expect(completarCodigo('d232', lista[0])).toBe('d23295');
    expect(completarCodigo('D23295', lista[0])).toBeNull();
    expect(completarCodigo('xyz', lista[0])).toBeNull();
  });
});
