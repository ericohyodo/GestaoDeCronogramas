// Estrutura do produto → linhas do Mapa de Custo (0.18.1): só o que se compra, com os iguais somados.
import { describe, expect, it } from 'vitest';
import type { TipoNoEstruturaDTO } from '@contratos/avs.contrato';
import { itensDaEstruturaParaCusto, type NoDaEstrutura } from '../../../renderer/modulos/avs/estrutura-para-custo';

const no = (
  chave: string,
  paiChave: string | null,
  tipo: TipoNoEstruturaDTO,
  codigo: string,
  descricao: string,
  quantidade = '',
  unidade = '',
): NoDaEstrutura => ({ chave, paiChave, tipo, codigo, descricao, quantidade, unidade });

const MP = ['componente', 'materia_prima'] as const;

describe('itens da estrutura para o Mapa de Custo', () => {
  // Caso do print: tubos fabricados, cada um com AL 1070 dentro, e uma porca comprada.
  const arvore = [
    no('raiz', null, 'conjunto', 'A24778501', 'Conjunto', '1', 'un'),
    no('t1', 'raiz', 'componente', 'A18069001', 'TUBO MESA DE 4Q', '1', 'un'),
    no('m1', 't1', 'materia_prima', 'AL 1070', 'TUBO AL 1070', '0.018', 'kg'),
    no('t2', 'raiz', 'componente', 'A18069101', 'TUBO MESA TD 4Q', '1', 'un'),
    no('m2', 't2', 'materia_prima', 'AL 1070', 'TUBO AL 1070', '0.009', 'KG'),
    no('t3', 'raiz', 'componente', 'A18069201', 'TUBO MESA TE 4Q', '1', 'un'),
    no('m3', 't3', 'materia_prima', 'AL 1070', 'TUBO AL 1070', '0.024', 'KG'),
    no('p1', 'raiz', 'componente', 'A31589303', 'PORCA', '2', 'un'),
  ];

  it('soma a mesma matéria-prima de todos os componentes e deixa de fora os componentes fabricados', () => {
    expect(itensDaEstruturaParaCusto(arvore, MP)).toEqual([
      { codigo: 'AL 1070', descricao: 'TUBO AL 1070', quantidade: 0.051, unidade: 'kg' },
      { codigo: 'A31589303', descricao: 'PORCA', quantidade: 2, unidade: 'un' },
    ]);
  });

  it('unidades diferentes ficam em linhas separadas; sem código, soma pela descrição', () => {
    const nos = [
      no('raiz', null, 'conjunto', '', 'Conjunto'),
      no('a', 'raiz', 'materia_prima', '', 'Chapa aço', '2', 'kg'),
      no('b', 'raiz', 'materia_prima', '', 'chapa AÇO', '3', 'kg'),
      no('c', 'raiz', 'materia_prima', '', 'Chapa aço', '1', 'm'),
    ];
    expect(itensDaEstruturaParaCusto(nos, MP)).toEqual([
      { codigo: '', descricao: 'Chapa aço', quantidade: 5, unidade: 'kg' },
      { codigo: '', descricao: 'Chapa aço', quantidade: 1, unidade: 'm' },
    ]);
  });

  it('multiplica pela quantidade dos pais (conjunto ×2 com componente ×3)', () => {
    const nos = [
      no('raiz', null, 'conjunto', '', 'Conjunto'),
      no('sub', 'raiz', 'conjunto', '', 'Subconjunto', '2'),
      no('c', 'sub', 'componente', 'C-1', 'Suporte', '3'),
      no('m', 'c', 'materia_prima', 'AÇO', 'Aço 1020', '0.5', 'kg'),
    ];
    expect(itensDaEstruturaParaCusto(nos, MP)).toEqual([{ codigo: 'AÇO', descricao: 'Aço 1020', quantidade: 3, unidade: 'kg' }]);
  });

  it('componente com só embalagem dentro continua sendo comprado; insumo dentro o torna fabricado', () => {
    const nos = [
      no('raiz', null, 'conjunto', '', 'Conjunto'),
      no('c1', 'raiz', 'componente', 'C-1', 'Parafuso', '4', 'un'),
      no('e1', 'c1', 'embalagem', 'CX', 'Caixa', '1', 'un'),
      no('c2', 'raiz', 'componente', 'C-2', 'Mola', '1', 'un'),
      no('i2', 'c2', 'insumo', 'OL', 'Óleo', '0.01', 'l'),
    ];
    expect(itensDaEstruturaParaCusto(nos, MP).map((item) => item.codigo)).toEqual(['C-1']);
    expect(itensDaEstruturaParaCusto(nos, ['insumo'])).toEqual([{ codigo: 'OL', descricao: 'Óleo', quantidade: 0.01, unidade: 'l' }]);
    expect(itensDaEstruturaParaCusto(nos, ['embalagem'])).toEqual([{ codigo: 'CX', descricao: 'Caixa', quantidade: 4, unidade: 'un' }]);
  });
});
