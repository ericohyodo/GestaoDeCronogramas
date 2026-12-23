import { describe, expect, it } from 'vitest';
import type { AvDetalheDTO, NoEstruturaDTO, OperacaoDTO } from '../../../contratos/avs.contrato';
import { codigosDosItens, montarItensDaAv, volumeDosItens } from '../../../electron/modulos/avs/dominio/composicao-av';
import { casarComOperacoes } from '../../../renderer/modulos/avs/casar-operacoes';
import { custosPorGrupo, gruposDoCusto, quantidadesPorBloco, somaDoConjunto } from '../../../renderer/modulos/avs/custo-por-composicao';
import { itensDaEstruturaParaCusto } from '../../../renderer/modulos/avs/estrutura-para-custo';
import { adaptarEstruturaClonada, copiarEmbalagens, copiarEstrutura } from '../../../renderer/modulos/avs/estrutura-por-item';
import { colarLinhas, linhasEmBranco, novaLinhaDeItem, prepararItens, separarCodigos } from '../../../renderer/modulos/avs/itens-da-av';
import { alterarLinhaProcesso, novaLinhaProcesso } from '../../../renderer/modulos/avs/linha-de-processo';
import { faturamentoDosItens } from '../../../renderer/modulos/avs/markup';
import { definirBlocos } from '../../../renderer/modulos/avs/processo/modelo';

let contador = 0;
const gerar = () => `n${++contador}`;

const no = (parcial: Partial<NoEstruturaDTO>): NoEstruturaDTO => ({
  id: 'x', paiId: null, tipo: 'componente', codigo: '', descricao: '', quantidade: 1, unidade: 'un',
  pecasPorEmbalagem: null, qtdEmbalagens: null, ...parcial,
});
const noDaTela = (parcial: { chave: string; paiChave?: string | null; tipo?: string; codigo?: string; itemId?: string }) => ({
  paiChave: null, tipo: 'materia_prima', codigo: '', descricao: '', ...parcial,
});

const conjunto: Pick<AvDetalheDTO, 'composicao' | 'codigo' | 'descricao' | 'itens'> = {
  composicao: 'conjunto', codigo: 'C500', descricao: 'Suporte montado', itens: [],
};
const estrutura = [
  no({ id: 'b10', codigo: 'B10', descricao: 'Base', quantidade: 2 }),
  no({ id: 'sub', paiId: 'b10', codigo: 'S1', descricao: 'Presilha', quantidade: 3 }),
];

describe('itens da AV (servidor)', () => {
  it('exige de 2 itens em diante, sem código repetido, e deriva código e volume', () => {
    const item = (codigo: string, volumeAnual: number | null = null) => ({ codigo, descricao: 'Suporte', volumeAnual });
    expect(() => montarItensDaAv([item('A10')], [], gerar)).toThrow();
    expect(() => montarItensDaAv([item('A10'), item(' a10 ')], [], gerar)).toThrow();
    const itens = montarItensDaAv([item('A10', 1000), item('A12', 500)], [], gerar);
    expect(codigosDosItens(itens)).toBe('A10 / A12');
    expect(volumeDosItens(itens)).toBe(1500);
  });
});

describe('itens da AV (tela)', () => {
  it('ignora linhas em branco e aponta a linha incompleta', () => {
    const linhas = [novaLinhaDeItem('A10', 'Um'), ...linhasEmBranco(2), novaLinhaDeItem('A12', 'Dois')];
    expect(prepararItens(linhas, 'item').itens?.map((item) => item.codigo)).toEqual(['A10', 'A12']);
    expect(prepararItens([...linhas, novaLinhaDeItem('A14')], 'item').erro).toContain('Linha 5');
    expect(prepararItens([novaLinhaDeItem('A10', 'Um')], 'item').erro).toContain('2 itens');
    expect(prepararItens([novaLinhaDeItem('B10', 'Um')], 'componente').erro).toBeNull();
    expect(prepararItens([novaLinhaDeItem('A', 'x'), novaLinhaDeItem('a', 'y')], 'item').erro).toContain('repetido');
  });

  it('separa os códigos do campo antigo, sem repetir; um código só não vira lista', () => {
    expect(separarCodigos('A10 / A12/a10 ; A14')).toEqual(['A10', 'A12', 'A14']);
    expect(separarCodigos('A10')).toEqual([]);
  });

  it('cola linhas do Excel a partir da linha do cursor; texto simples segue a colagem normal', () => {
    const coladas = colarLinhas(linhasEmBranco(2), 1, 'A10\tUm\t12.000\r\nA12\tDois\t1 500\r\n');
    expect(coladas?.map((linha) => [linha.codigo, linha.descricao, linha.volumeAnual])).toEqual([
      ['', '', ''], ['A10', 'Um', '12000'], ['A12', 'Dois', '1500'],
    ]);
    expect(colarLinhas(linhasEmBranco(1), 0, 'A10')).toBeNull();
  });
});

describe('estrutura por item', () => {
  const nos = [
    noDaTela({ chave: 'c', tipo: 'componente', codigo: 'P1', itemId: 'i1' }),
    noDaTela({ chave: 'm', paiChave: 'c', codigo: 'MP', itemId: 'i1' }),
    noDaTela({ chave: 'velho', codigo: 'X', itemId: 'i2' }),
    noDaTela({ chave: 'i3', codigo: 'Y', itemId: 'i3' }),
  ];

  it('copia a árvore com pais novos, substitui a do destino e não mexe nos outros', () => {
    const copia = copiarEstrutura(nos, 'i1', ['i2'], gerar);
    const doDestino = copia.filter((item) => item.itemId === 'i2');
    expect(doDestino.map((item) => item.codigo)).toEqual(['P1', 'MP']);
    expect(doDestino[1]?.paiChave).toBe(doDestino[0]?.chave);
    expect(new Set(copia.map((item) => item.chave)).size).toBe(copia.length);
    expect(copia.some((item) => item.chave === 'i3')).toBe(true);
  });

  it('a embalagem copiada entra no componente igual, ou no produto se ele não existir', () => {
    const materiais = [nos[0]!, noDaTela({ chave: 'c2', tipo: 'componente', codigo: 'p1', itemId: 'i2' })];
    const copia = copiarEmbalagens([noDaTela({ chave: 'e', paiChave: 'c', tipo: 'embalagem', itemId: 'i1' })], materiais, 'i1', ['i1', 'i2', 'i3'], gerar);
    expect(copia.map((item) => [item.itemId, item.paiChave])).toEqual([['i1', 'c'], ['i2', 'c2'], ['i3', null]]);
  });

  it('adapta a estrutura clonada pela posição do item', () => {
    expect(adaptarEstruturaClonada(nos, ['i1', 'i2', 'i3'], ['a', 'b']).map((item) => item.itemId)).toEqual(['a', 'a', 'b']);
    expect(adaptarEstruturaClonada(nos, ['i1', 'i2', 'i3'], []).map((item) => item.itemId)).toEqual([null, null]);
    expect(adaptarEstruturaClonada([noDaTela({ chave: 'z' })], [], ['a', 'b'])[0]?.itemId).toBe('a');
  });
});

describe('roteiro e custo por tipo', () => {
  it('múltiplos itens têm um bloco só, mesmo com componente dentro de um item', () => {
    const blocos = definirBlocos(estrutura, { codigo: 'A10 / A12', descricao: 'Suportes', composicao: 'multiplo' }, []);
    expect(blocos.map((bloco) => bloco.titulo)).toEqual(['Todos os itens']);
  });

  it('quantidade por conjunto multiplica a dos pais', () => {
    expect([...quantidadesPorBloco(estrutura)]).toEqual([['cod:B10', 2], ['cod:S1', 6]]);
  });

  it('a quantidade por conjunto multiplica o custo automático, e não o digitado à mão', () => {
    const base = { ...novaLinhaProcesso('p', 'cod:B10'), pecasHora: '100', taxaMod: '50' };
    expect(alterarLinhaProcesso(base, 'quantidade', '2').custoTotal).toBe('1');
    expect(alterarLinhaProcesso({ ...base, custoManual: true, custoTotal: '9' }, 'quantidade', '2').custoTotal).toBe('9');
  });

  it('a mesma operação em duas peças casa cada uma com a sua linha', () => {
    const operacao = (bloco: string) => ({ bloco, descricao: 'Corte', maquina: 'SERRA', indireta: false }) as OperacaoDTO;
    const linhas = [
      { id: 'da-b20', grupo: 'cod:B20' },
      { id: 'da-b10', grupo: 'cod:B10' },
    ];
    const { pares, sobras } = casarComOperacoes(linhas, [operacao('cod:B10'), operacao('cod:B20'), operacao('cod:B30')], (linha) => ({
      operacao: 'Corte', maquina: 'SERRA', bloco: linha.grupo,
    }));
    expect(pares.map((par) => par.base?.id)).toEqual(['da-b10', 'da-b20', undefined]);
    expect(sobras).toEqual([]);
  });

  it('material da árvore vai para a peça mais próxima, já vezes a quantidade dela', () => {
    const arvore = [
      { chave: 'b', paiChave: null, tipo: 'componente' as const, codigo: 'B10', descricao: 'Base', quantidade: '2', unidade: 'un' },
      { chave: 'm', paiChave: 'b', tipo: 'materia_prima' as const, codigo: 'MP', descricao: 'Chapa', quantidade: '0.5', unidade: 'kg' },
      { chave: 't', paiChave: null, tipo: 'materia_prima' as const, codigo: 'TINTA', descricao: 'Tinta', quantidade: '1', unidade: 'kg' },
    ];
    const itens = itensDaEstruturaParaCusto(arvore, ['materia_prima'], 'conjunto');
    expect(itens.map((item) => [item.codigo, item.quantidade, item.grupo])).toEqual([['MP', 1, 'cod:B10'], ['TINTA', 1, 'raiz']]);
    expect(itensDaEstruturaParaCusto(arvore, ['materia_prima'])[0]).not.toHaveProperty('grupo');
  });

  it('componente fabricado não vira linha de material no conjunto; o comprado vira', () => {
    const arvore = [
      { chave: 'b', paiChave: null, tipo: 'componente' as const, codigo: 'B10', descricao: 'Base', quantidade: '1', unidade: 'un' },
      { chave: 'm', paiChave: 'b', tipo: 'materia_prima' as const, codigo: 'MP', descricao: 'Chapa', quantidade: '1', unidade: 'kg' },
      { chave: 'p', paiChave: null, tipo: 'componente' as const, codigo: 'PORCA', descricao: 'Porca', quantidade: '4', unidade: 'un' },
    ];
    const codigos = (composicao: 'unico' | 'conjunto') =>
      itensDaEstruturaParaCusto(arvore, ['componente', 'materia_prima'], composicao).map((item) => item.codigo);
    expect(codigos('conjunto')).toEqual(['MP', 'PORCA']);
    expect(codigos('unico')).toEqual(['B10', 'MP', 'PORCA']);
  });

  it('conjunto: soma das peças com a montagem', () => {
    const grupos = gruposDoCusto(conjunto, estrutura);
    expect(grupos.map((grupo) => grupo.codigo)).toEqual(['B10', 'S1', 'Montagem']);
    const linhas = custosPorGrupo(
      conjunto, grupos,
      [{ grupo: 'cod:B10', custoTotal: 4 }, { grupo: 'raiz', custoTotal: 0.5 }],
      [{ grupo: 'cod:S1', custoTotal: 0.3 }, { grupo: 'raiz', custoTotal: 1 }],
    );
    expect(linhas.map((linha) => linha.custo)).toEqual([4, 0.3, 1.5]);
    expect(somaDoConjunto(linhas)).toEqual({ materiais: 4.5, processo: 1.3, custo: 5.8 });
  });

  it('peça que saiu da estrutura continua na soma', () => {
    const grupos = gruposDoCusto(conjunto, [], ['cod:B10', 'raiz']);
    const linhas = custosPorGrupo(conjunto, grupos, [{ grupo: 'cod:B10', custoTotal: 4 }], []);
    expect(somaDoConjunto(linhas).custo).toBe(4);
  });

  it('múltiplos itens: o processo inteiro vale para cada um', () => {
    const av = { ...conjunto, composicao: 'multiplo' as const, itens: [
      { id: 'i1', codigo: 'A10', descricao: 'Um', volumeAnual: 1000 },
      { id: 'i2', codigo: 'A12', descricao: 'Dois', volumeAnual: 100 },
    ] };
    const linhas = custosPorGrupo(av, gruposDoCusto(av, []), [{ grupo: 'i1', custoTotal: 2 }, { grupo: 'i2', custoTotal: 3 }], [{ grupo: '', custoTotal: 1 }]);
    expect(linhas.map((linha) => linha.custo)).toEqual([3, 4]);
    expect(faturamentoDosItens(linhas, 10)).toBeCloseTo(3.3 * 1000 + 4.4 * 100);
    expect(faturamentoDosItens([{ custo: 3, volumeAnual: null }], 10)).toBeNull();
  });
});
