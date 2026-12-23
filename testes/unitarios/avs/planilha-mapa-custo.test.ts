/** Blocos do Mapa de Custo → tabelas da exportação em Excel. */
import { describe, expect, it } from 'vitest';
import type { InvestimentoOperacaoDTO, OperacaoDTO } from '@contratos/avs.contrato';
import { novaLinhaMaterial } from '../../../renderer/modulos/avs/linha-de-material';
import { novaLinhaProcesso } from '../../../renderer/modulos/avs/linha-de-processo';
import { montarExportacaoDoMapaDeCusto, type DadosDaExportacao } from '../../../renderer/modulos/avs/planilha-mapa-custo';

const vazio: InvestimentoOperacaoDTO = { valor: null, descricao: null, pagoPor: null };

function operacao(parcial: Partial<OperacaoDTO>): OperacaoDTO {
  return {
    id: 'op',
    bloco: 'raiz',
    descricao: 'Dobrar',
    maquina: 'DOB-01',
    setor: null,
    indireta: false,
    qtdeOperadores: 1,
    pecasHora: 100,
    pecasHoraOrigem: null,
    pecasHoraReferencia: null,
    eficiencia: null,
    eficienciaOrigem: null,
    eficienciaLidaEm: null,
    investimentos: { acessorios: vazio, ferramental: vazio, maquina: vazio, dispositivo: vazio },
    croqui: null,
    ...parcial,
  };
}

function dados(parcial: Partial<DadosDaExportacao> = {}): DadosDaExportacao {
  return {
    avId: 'av1',
    av: { composicao: 'unico', codigo: 'PN-1', descricao: 'Tubo', itens: [] },
    grupos: [],
    incoterm: 'FOB',
    observacoes: '  ',
    materiais: {
      materia_prima: [
        { ...novaLinhaMaterial('a'), codigoItem: 'MP1', descricao: 'AL 1070', qtdeBruta: '0.125', unidadeMedida: 'kg', custoUnitario: '20', custoTotal: '2.5' },
        { ...novaLinhaMaterial('b'), descricao: '   ', custoTotal: '99' },
      ],
      outros_insumos: [{ ...novaLinhaMaterial('c'), descricao: 'Solda', custoTotal: '0.1234' }],
      embalagem: [],
    },
    processo: [
      { ...novaLinhaProcesso('p'), processo: 'Corte', maquina: 'SERRA', pecasHora: '200', eficiencia: '65', qtdeColaboradores: '1', taxaMod: '40', custoTotal: '0.2' },
      novaLinhaProcesso('vazia'),
    ],
    produto: {
      estrutura: [{ id: 'n1', paiId: null, tipo: 'componente', codigo: 'C-1', descricao: 'Aleta', quantidade: 1, unidade: null, pecasPorEmbalagem: null, qtdEmbalagens: null }],
      investimentos: [{ id: 'i1', descricao: 'Protótipo', classificacao: 'capex', valor: 1500 }],
    },
    processoSalvo: {
      blocos: [],
      operacoes: [
        operacao({ bloco: 'raiz', investimentos: { acessorios: vazio, ferramental: { valor: 8000, descricao: 'Matriz', pagoPor: 'cliente' }, maquina: vazio, dispositivo: vazio } }),
        operacao({ bloco: 'cod:C-1', descricao: 'Estampar', investimentos: { acessorios: vazio, ferramental: vazio, maquina: { valor: 0, descricao: null, pagoPor: 'ferkoda' }, dispositivo: vazio } }),
      ],
      investimentos: [{ id: 'old', descricao: 'Antigo', classificacao: 'cliente', valor: 300 }],
    },
    pcp: { custos: [{ id: 'l1', descricao: 'Estante', valor: 1200 }] },
    ...parcial,
  };
}

describe('montarExportacaoDoMapaDeCusto', () => {
  it('monta as tabelas na ordem da tela, com subtotal, e ignora linhas sem descrição', () => {
    const saida = montarExportacaoDoMapaDeCusto(dados());

    expect(saida.tabelas.map((tabela) => tabela.titulo)).toEqual([
      'Matéria-prima',
      'Outros insumos',
      'Embalagem',
      'Mão de obra por processo',
      'Investimentos — Eng. Produto',
      'Investimentos — Eng. Processo',
      'Custos logísticos / investimentos — PCP',
    ]);
    const [materiaPrima, , embalagem, processo] = saida.tabelas;
    expect(materiaPrima?.linhas).toEqual([['MP1', 'AL 1070', 0.125, null, 'kg', 20, 2.5]]);
    expect(materiaPrima?.subtotal).toBe(2.5);
    expect(embalagem?.linhas).toEqual([]);
    expect(embalagem?.subtotal).toBe(0);
    // Pç/h OEE = 200 × 65% = 130; linha vazia fica de fora.
    expect(processo?.linhas).toEqual([['Corte', 'SERRA', 200, 130, 1, 40, null, null, 0.2]]);
    expect(saida.incoterm).toBe('FOB');
    expect(saida.observacoes).toBeNull();
  });

  it('cada linha tem uma célula por coluna', () => {
    for (const tabela of montarExportacaoDoMapaDeCusto(dados()).tabelas) {
      for (const linha of tabela.linhas) expect(linha).toHaveLength(tabela.colunas.length);
    }
  });

  it('investimentos do processo: componentes antes da montagem final, valor zero entra, existente não, formato anterior no fim', () => {
    const tabela = montarExportacaoDoMapaDeCusto(dados()).tabelas[5];
    expect(tabela?.linhas).toEqual([
      ['Componente 1 · C-1 · Aleta', 'Estampar', 'DOB-01', 'Máquina / equipamento', null, 'Ferkoda', 0],
      ['Conjunto · montagem final · PN-1 · Tubo', 'Dobrar', 'DOB-01', 'Ferramental', 'Matriz', 'Cliente', 8000],
      ['Formato anterior', null, null, 'Cliente', 'Antigo', null, 300],
    ]);
    expect(tabela?.subtotal).toBe(8300);
  });

  it('múltiplos itens: coluna do item, materiais sem subtotal, custo de cada item e resumo sem custo único', () => {
    const itens = [
      { id: 'i1', codigo: 'A10', descricao: 'Menor', volumeAnual: 1000 },
      { id: 'i2', codigo: 'A12', descricao: 'Maior', volumeAnual: null },
    ];
    const saida = montarExportacaoDoMapaDeCusto(
      dados({
        av: { composicao: 'multiplo', codigo: 'A10 / A12', descricao: 'Suportes', itens },
        grupos: itens.map(({ id, codigo, descricao }) => ({ chave: id, codigo, descricao })),
        materiais: {
          materia_prima: [
            { ...novaLinhaMaterial('b', 'i2'), descricao: 'Chapa', custoTotal: '3' },
            { ...novaLinhaMaterial('a', 'i1'), descricao: 'Chapa', custoTotal: '2' },
          ],
          outros_insumos: [],
          embalagem: [],
        },
      }),
    );
    expect(saida.tabelas[0]?.linhas.map((linha) => [linha[0], linha[7]])).toEqual([['A10 — Menor', 2], ['A12 — Maior', 3]]);
    expect(saida.tabelas[0]?.subtotal).toBeNull();
    const porItem = saida.tabelas.find((tabela) => tabela.titulo === 'Custo por item');
    expect(porItem?.linhas).toEqual([['A10', 'Menor', 1000, 2, 0.2, 2.2], ['A12', 'Maior', null, 3, 0.2, 3.2]]);
    expect(porItem?.subtotal).toBeNull();
    expect(saida.resumo[0]?.rotulo).toBe('Investimento — Eng. Produto');
    for (const tabela of saida.tabelas) for (const linha of tabela.linhas) expect(linha).toHaveLength(tabela.colunas.length);
  });

  it('conjunto: peça e quantidade nas operações, e a soma do conjunto embaixo da listagem', () => {
    const saida = montarExportacaoDoMapaDeCusto(
      dados({
        av: { composicao: 'conjunto', codigo: 'C500', descricao: 'Suporte montado', itens: [] },
        grupos: [
          { chave: 'cod:C-1', codigo: 'C-1', descricao: 'Aleta' },
          { chave: 'raiz', codigo: 'Montagem', descricao: null },
        ],
        materiais: { materia_prima: [{ ...novaLinhaMaterial('a', 'cod:C-1'), descricao: 'Chapa', custoTotal: '2' }], outros_insumos: [], embalagem: [] },
        processo: [
          { ...novaLinhaProcesso('p2', 'raiz'), processo: 'Montar', custoTotal: '0.5' },
          { ...novaLinhaProcesso('p1', 'cod:C-1'), processo: 'Corte', quantidade: '2', custoTotal: '0.4' },
        ],
      }),
    );
    const doConjunto = saida.tabelas.find((tabela) => tabela.titulo === 'Custo do conjunto');
    expect(doConjunto?.linhas).toEqual([['C-1', 'Aleta', 2, 0.4, 2.4], ['Montagem', null, 0, 0.5, 0.5]]);
    expect(doConjunto?.subtotal).toBe(2.9);
    expect(saida.resumo[0]).toEqual({ rotulo: 'Custo por conjunto (materiais + mão de obra)', valor: 2.9, tipo: 'moeda_peca' });
    for (const tabela of saida.tabelas) for (const linha of tabela.linhas) expect(linha).toHaveLength(tabela.colunas.length);
  });

  it('resumo: custo por peça igual à soma dos blocos de custo, separado de investimentos e logística', () => {
    expect(montarExportacaoDoMapaDeCusto(dados()).resumo).toEqual([
      { rotulo: 'Custo por peça (materiais + mão de obra)', valor: 2.8234, tipo: 'moeda_peca' },
      { rotulo: 'Investimento — Eng. Produto', valor: 1500, tipo: 'moeda' },
      { rotulo: 'Investimento — Eng. Processo', valor: 8300, tipo: 'moeda' },
      { rotulo: 'Investimento total', valor: 9800, tipo: 'moeda' },
      { rotulo: 'Custos logísticos / investimentos — PCP', valor: 1200, tipo: 'moeda' },
    ]);
  });
});
