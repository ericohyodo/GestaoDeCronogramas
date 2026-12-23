// Estrutura do produto → linhas do Mapa de Custo (0.18.1): uma linha por item, na ordem da árvore, cada um
// com a sua quantidade (o custo por kg da matéria-prima compõe item a item).
import { describe, expect, it } from 'vitest';
import type { TipoNoEstruturaDTO } from '@contratos/avs.contrato';
import { itensDaEstruturaParaCusto, mesclarItensDaEstrutura, type NoDaEstrutura } from '../../../renderer/modulos/avs/estrutura-para-custo';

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
  // Caso do print: tubos, cada um com o seu AL 1070, e uma porca.
  const arvore = [
    no('raiz', null, 'conjunto', 'A24778501', 'Conjunto', '1', 'un'),
    no('t1', 'raiz', 'componente', 'A18069001', 'TUBO MESA DE 4Q', '1', 'un'),
    no('m1', 't1', 'materia_prima', 'AL 1070', 'TUBO AL 1070', '0.018', 'kg'),
    no('t2', 'raiz', 'componente', 'A18069101', 'TUBO MESA TD 4Q', '1', 'un'),
    no('m2', 't2', 'materia_prima', 'AL 1070', 'TUBO AL 1070', '0.009', 'KG'),
    no('p1', 'raiz', 'componente', 'A31589303', 'PORCA', '2', 'un'),
  ];

  it('traz cada tubo seguido da sua matéria-prima, cada um com a sua quantidade, sem somar os iguais', () => {
    expect(itensDaEstruturaParaCusto(arvore, MP)).toEqual([
      { codigo: 'A18069001', descricao: 'TUBO MESA DE 4Q', quantidade: 1, unidade: 'un' },
      { codigo: 'AL 1070', descricao: 'TUBO AL 1070', quantidade: 0.018, unidade: 'kg' },
      { codigo: 'A18069101', descricao: 'TUBO MESA TD 4Q', quantidade: 1, unidade: 'un' },
      { codigo: 'AL 1070', descricao: 'TUBO AL 1070', quantidade: 0.009, unidade: 'KG' },
      { codigo: 'A31589303', descricao: 'PORCA', quantidade: 2, unidade: 'un' },
    ]);
  });

  it('segue a árvore mesmo quando a lista vem fora de ordem (filho antes do pai)', () => {
    const foraDeOrdem = [arvore[2]!, arvore[0]!, arvore[4]!, arvore[1]!, arvore[3]!, arvore[5]!];
    expect(itensDaEstruturaParaCusto(foraDeOrdem, MP).map((item) => item.descricao)).toEqual([
      'TUBO MESA DE 4Q', 'TUBO AL 1070', 'TUBO MESA TD 4Q', 'TUBO AL 1070', 'PORCA',
    ]);
    expect(itensDaEstruturaParaCusto(foraDeOrdem, MP).map((item) => item.quantidade)).toEqual([1, 0.018, 1, 0.009, 2]);
  });

  it('multiplica pela quantidade dos pais (conjunto ×2 com componente ×3)', () => {
    const nos = [
      no('raiz', null, 'conjunto', '', 'Conjunto'),
      no('sub', 'raiz', 'conjunto', '', 'Subconjunto', '2'),
      no('c', 'sub', 'componente', 'C-1', 'Suporte', '3'),
      no('m', 'c', 'materia_prima', 'AÇO', 'Aço 1020', '0.5', 'kg'),
    ];
    expect(itensDaEstruturaParaCusto(nos, MP)).toEqual([
      { codigo: 'C-1', descricao: 'Suporte', quantidade: 6, unidade: '' },
      { codigo: 'AÇO', descricao: 'Aço 1020', quantidade: 3, unidade: 'kg' },
    ]);
  });

  it('cada seção pega só os seus tipos e ignora item sem descrição', () => {
    const nos = [
      no('raiz', null, 'conjunto', '', 'Conjunto'),
      no('c1', 'raiz', 'componente', 'C-1', 'Parafuso', '4', 'un'),
      no('e1', 'c1', 'embalagem', 'CX', 'Caixa', '1', 'un'),
      no('i1', 'raiz', 'insumo', 'OL', 'Óleo', '0.01', 'l'),
      no('v', 'raiz', 'materia_prima', 'X', '  ', '1', 'kg'),
    ];
    expect(itensDaEstruturaParaCusto(nos, ['insumo'])).toEqual([{ codigo: 'OL', descricao: 'Óleo', quantidade: 0.01, unidade: 'l' }]);
    expect(itensDaEstruturaParaCusto(nos, ['embalagem'])).toEqual([{ codigo: 'CX', descricao: 'Caixa', quantidade: 4, unidade: 'un' }]);
    expect(itensDaEstruturaParaCusto(nos, MP).map((item) => item.codigo)).toEqual(['C-1']);
  });
});

describe('mesclar os itens da estrutura nas linhas do custo', () => {
  type Linha = { chave: string; codigoItem: string; descricao: string; qtdeBruta: string; unidadeMedida: string; custoUnitario: string };
  const nova = (indice: number): Linha => ({ chave: `n${indice}`, codigoItem: '', descricao: '', qtdeBruta: '', unidadeMedida: '', custoUnitario: '' });
  const itens = [
    { codigo: 'A18069001', descricao: 'TUBO MESA DE 4Q', quantidade: 1, unidade: 'un' },
    { codigo: 'AL 1070', descricao: 'TUBO AL 1070', quantidade: 0.018, unidade: 'kg' },
    { codigo: 'A18069101', descricao: 'TUBO MESA TD 4Q', quantidade: 1, unidade: 'un' },
    { codigo: 'AL 1070', descricao: 'TUBO AL 1070', quantidade: 0.009, unidade: 'kg' },
  ];

  it('lista vazia recebe uma linha por item, na ordem', () => {
    const linhas = mesclarItensDaEstrutura<Linha>([], itens, nova);
    expect(linhas.map((l) => [l.codigoItem, l.qtdeBruta])).toEqual([
      ['A18069001', '1'], ['AL 1070', '0.018'], ['A18069101', '1'], ['AL 1070', '0.009'],
    ]);
  });

  it('trazer de novo casa as linhas repetidas uma a uma e mantém o custo digitado de cada uma', () => {
    const primeira = mesclarItensDaEstrutura<Linha>([], itens, nova).map((l, i) =>
      l.codigoItem === 'AL 1070' ? { ...l, custoUnitario: i === 1 ? '45.5' : '46' } : l,
    );
    const mudado = itens.map((item, i) => (i === 3 ? { ...item, quantidade: 0.011 } : item));
    const segunda = mesclarItensDaEstrutura<Linha>(primeira, mudado, nova);
    expect(segunda).toHaveLength(4);
    expect(segunda.map((l) => [l.codigoItem, l.qtdeBruta, l.custoUnitario])).toEqual([
      ['A18069001', '1', ''], ['AL 1070', '0.018', '45.5'], ['A18069101', '1', ''], ['AL 1070', '0.011', '46'],
    ]);
  });
});
