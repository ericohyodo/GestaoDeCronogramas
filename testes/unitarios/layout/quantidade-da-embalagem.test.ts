import { describe, expect, it } from 'vitest';
import {
  embalagensParaEnvio,
  formatarQuantidade,
  pecasValidas,
  quantidadeDasPecas,
} from '../../../renderer/modulos/avs/quantidade-da-embalagem';

describe('quantidade da embalagem na estrutura', () => {
  it('só aceita peças inteiras e positivas', () => {
    expect(pecasValidas('50')).toBe(50);
    for (const texto of ['', ' ', '0', '-3', '2.5', 'abc']) expect(pecasValidas(texto)).toBeNull();
  });

  it('a quantidade é 1/peças', () => {
    expect(Number(quantidadeDasPecas('50'))).toBeCloseTo(0.02, 12);
    expect(Number(quantidadeDasPecas('1'))).toBe(1);
    expect(quantidadeDasPecas('0')).toBe('');
  });

  it('formata sempre com 3 casas em pt-BR', () => {
    expect(formatarQuantidade(quantidadeDasPecas('50'))).toBe('0,020');
    expect(formatarQuantidade(quantidadeDasPecas('30'))).toBe('0,033');
    expect(formatarQuantidade('')).toBe('');
  });
});

describe('embalagens para gravar', () => {
  const linha = {
    chave: 'emb-1',
    paiChave: null as string | null,
    codigo: ' CX-01 ',
    descricao: 'CAIXA',
    quantidade: '0.02',
    unidade: 'cx',
    pecasPorEmbalagem: '100',
    qtdEmbalagens: '2',
  };

  it('mantém a embalagem que entra num componente (o pai não está na lista)', () => {
    const [enviada, ...resto] = embalagensParaEnvio([{ ...linha, paiChave: 'id-do-componente' }]);
    expect(resto).toHaveLength(0);
    expect(enviada).toEqual({
      chave: 'emb-1',
      paiChave: 'id-do-componente',
      tipo: 'embalagem',
      codigo: 'CX-01',
      descricao: 'CAIXA',
      quantidade: 0.02,
      unidade: 'cx',
      pecasPorEmbalagem: 100,
      qtdEmbalagens: 2,
    });
  });

  it('deixa de fora linha sem descrição; sem peças válidas não leva peças nem embalagens', () => {
    const enviadas = embalagensParaEnvio([
      { ...linha, descricao: '  ' },
      { ...linha, chave: 'emb-2', pecasPorEmbalagem: '', qtdEmbalagens: '', quantidade: '' },
    ]);
    expect(enviadas.map((e) => e.chave)).toEqual(['emb-2']);
    expect(enviadas[0]).toMatchObject({ pecasPorEmbalagem: null, qtdEmbalagens: null, quantidade: null });
  });
});
