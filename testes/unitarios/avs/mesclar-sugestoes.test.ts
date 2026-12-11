/** "Sugerir com IA" na tela (0.17.0): aceitar uma sugestão nunca sobrescreve o que a pessoa já preencheu. */
import { describe, expect, it } from 'vitest';
import type { EficienciaMaquinaDTO } from '@contratos/avs.contrato';
import type { SugestaoDeOperacaoDTO, SugestoesSecaoAvDTO } from '@contratos/ia.contrato';
import { blocoVazio, novaLinhaOperacao } from '../../../renderer/modulos/avs/processo/modelo';
import { novaLinhaMaterial } from '../../../renderer/modulos/avs/linha-de-material';
import { novaLinhaProcesso } from '../../../renderer/modulos/avs/linha-de-processo';
import {
  aceitarMateriais,
  aceitarOperacoes,
  aceitarTaxas,
  aceitarTexto,
  aplicarEficienciasNasSugeridas,
  estruturaDaSugestao,
  itensDasSugestoes,
  rotuloDaOrigem,
} from '../../../renderer/modulos/avs/sugestoes/mesclar';

function operacao(peca: string, descricao: string, extra: Partial<SugestaoDeOperacaoDTO> = {}): SugestaoDeOperacaoDTO {
  return {
    peca,
    descricao,
    maquina: 'PR-042',
    setor: 'Estamparia',
    qtdeOperadores: 1,
    pecasHora: 600,
    origem: { tipo: 'av', numero: 'AV 26-004' },
    justificativa: '',
    ...extra,
  };
}

describe('itens e rótulos', () => {
  it('cada sugestão vira um item com id próprio; origem por extenso', () => {
    const sugestoes: SugestoesSecaoAvDTO = {
      secao: 'processo',
      modelo: 'claude-opus-5-5',
      similares: ['AV 26-004'],
      observacao: null,
      operacoes: [operacao('raiz', 'Estampar'), operacao('raiz', 'Soldar')],
    };
    const itens = itensDasSugestoes(sugestoes);
    expect(itens.map((i) => i.tipo)).toEqual(['operacao', 'operacao']);
    expect(new Set(itens.map((i) => i.id)).size).toBe(2);
    expect(rotuloDaOrigem({ tipo: 'av', numero: 'AV 26-004' })).toBe('Baseado na AV 26-004');
    expect(rotuloDaOrigem({ tipo: 'catalogo' })).toBe('Catálogo');
    expect(rotuloDaOrigem({ tipo: 'ia' })).toBe('Sugestão da IA');
  });
});

describe('aceitarOperacoes', () => {
  it('acrescenta no fim do bloco, cria o bloco se faltar e não repete operação existente', () => {
    const existente = { ...novaLinhaOperacao('l1'), descricao: 'Estampar', maquina: 'PR-042' };
    const blocos = { raiz: { ...blocoVazio('raiz'), operacoes: [existente] } };

    const { blocos: novos, sugeridas } = aceitarOperacoes(blocos, [
      operacao('raiz', 'estampar '),
      operacao('raiz', 'Soldar', { maquina: 'SOL-1', pecasHora: 120 }),
      operacao('cod:C-10', 'Dobrar', { maquina: null, pecasHora: null, qtdeOperadores: null }),
    ]);

    expect(novos.raiz!.operacoes.map((l) => l.descricao)).toEqual(['Estampar', 'Soldar']);
    expect(novos.raiz!.operacoes[0]).toBe(existente);
    expect(novos.raiz!.operacoes[1]).toMatchObject({ maquina: 'SOL-1', pecasHora: '120', qtdeOperadores: '1', eficiencia: '', eficienciaOrigem: null });
    expect(novos['cod:C-10']!.operacoes[0]).toMatchObject({ descricao: 'Dobrar', maquina: '', pecasHora: '' });
    expect([...sugeridas.values()]).toEqual(['Baseado na AV 26-004', 'Baseado na AV 26-004']);
    expect(sugeridas.has(novos.raiz!.operacoes[1]!.chave)).toBe(true);
  });

  it('marca a origem da pç/h sugerida: número da AV de base, ou IA; sem pç/h, sem origem', () => {
    const { blocos: novos } = aceitarOperacoes({}, [
      operacao('raiz', 'Soldar', { maquina: 'SOL-1', pecasHora: 120 }),
      operacao('raiz', 'Lavar', { maquina: 'ML-05', pecasHora: 900, origem: { tipo: 'ia' } }),
      operacao('raiz', 'Dobrar', { pecasHora: null }),
    ]);
    expect(novos.raiz!.operacoes.map((l) => [l.pecasHoraOrigem, l.pecasHoraReferencia])).toEqual([
      ['av', 'AV 26-004'],
      ['ia', 'Sugestão da IA'],
      [null, null],
    ]);
  });
});

describe('aplicarEficienciasNasSugeridas', () => {
  it('só mexe nas linhas sugeridas; SAFER ou padrão de 65%', () => {
    const minha = { ...novaLinhaOperacao('minha'), descricao: 'Furar', maquina: 'PR-042', eficiencia: '50', eficienciaOrigem: 'manual' as const };
    const sugerida = { ...novaLinhaOperacao('sug'), descricao: 'Estampar', maquina: 'PR-042' };
    const outra = { ...novaLinhaOperacao('sug2'), descricao: 'Soldar', maquina: 'SOL-1' };
    const blocos = { raiz: { ...blocoVazio('raiz'), operacoes: [minha, sugerida, outra] } };
    const eficiencias: EficienciaMaquinaDTO[] = [
      { maquina: 'PR-042', eficiencia: 72, eficienciaOrigem: 'safer' } as EficienciaMaquinaDTO,
      { maquina: 'SOL-1', eficiencia: 65, eficienciaOrigem: 'padrao' } as EficienciaMaquinaDTO,
    ];

    const resultado = aplicarEficienciasNasSugeridas(blocos, new Set(['sug', 'sug2']), eficiencias, '2026-12-10T15:00:00.000Z');

    expect(resultado.raiz!.operacoes.map((l) => [l.eficiencia, l.eficienciaOrigem])).toEqual([
      ['50', 'manual'],
      ['72', 'safer'],
      ['65', 'padrao'],
    ]);
  });
});

describe('Produto', () => {
  it('texto sugerido só entra em campo vazio', () => {
    expect(aceitarTexto('Já escrito', 'Novo')).toBe('Já escrito');
    expect(aceitarTexto('   ', 'Novo')).toBe('Novo');
  });

  it('estrutura sugerida vira nós da árvore; embalagens ficam de fora (bloco próprio)', () => {
    let n = 0;
    const nos = estruturaDaSugestao(
      [
        { ref: 0, pai: null, tipo: 'componente', codigo: 'C-10', descricao: 'Suporte', quantidade: 1, unidade: 'pç' },
        { ref: 1, pai: 0, tipo: 'materia_prima', codigo: null, descricao: 'Chapa', quantidade: 0.4, unidade: 'kg' },
        { ref: 2, pai: null, tipo: 'embalagem', codigo: null, descricao: 'Caixa', quantidade: 1, unidade: 'pç' },
      ],
      () => `n${n++}`,
    );
    expect(nos).toEqual([
      { chave: 'n0', paiChave: null, tipo: 'componente', codigo: 'C-10', descricao: 'Suporte', quantidade: '1', unidade: 'pç', pecasPorEmbalagem: '', qtdEmbalagens: '' },
      { chave: 'n1', paiChave: 'n0', tipo: 'materia_prima', codigo: '', descricao: 'Chapa', quantidade: '0.4', unidade: 'kg', pecasPorEmbalagem: '', qtdEmbalagens: '' },
    ]);
  });
});

describe('Custo', () => {
  const origem = { tipo: 'catalogo' } as const;

  it('material: completa só o vazio da linha existente (mesmo código ou descrição); senão, linha nova', () => {
    const atual = { ...novaLinhaMaterial('m1'), descricao: 'Chapa 2 mm', qtdeBruta: '0.5', custoUnitario: '8' };
    const { porSecao, sugeridas } = aceitarMateriais(
      { materia_prima: [atual], outros_insumos: [], embalagem: [] },
      [
        { secao: 'materia_prima', codigoItem: 'MP-1', descricao: 'chapa 2 MM', qtdeBruta: 0.45, qtdeNet: 0.4, unidadeMedida: 'kg', origem, justificativa: '' },
        { secao: 'embalagem', codigoItem: null, descricao: 'Caixa', qtdeBruta: 0.01, qtdeNet: null, unidadeMedida: 'pç', origem, justificativa: '' },
      ],
      () => 'nova',
    );
    expect(porSecao.materia_prima).toEqual([{ ...atual, codigoItem: 'MP-1', qtdeNet: '0.4', unidadeMedida: 'kg' }]);
    expect(porSecao.embalagem).toEqual([{ ...novaLinhaMaterial('nova'), descricao: 'Caixa', qtdeBruta: '0.01', unidadeMedida: 'pç' }]);
    expect([...sugeridas.keys()]).toEqual(['m1', 'nova']);
  });

  it('material: linha existente sem nada vazio fica como está e não ganha selo', () => {
    const cheia = { ...novaLinhaMaterial('m1'), codigoItem: 'MP-1', descricao: 'Chapa', qtdeBruta: '0.5', qtdeNet: '0.4', unidadeMedida: 'kg' };
    const { porSecao, sugeridas } = aceitarMateriais(
      { materia_prima: [cheia], outros_insumos: [], embalagem: [] },
      [{ secao: 'materia_prima', codigoItem: 'MP-1', descricao: 'Chapa', qtdeBruta: 9, qtdeNet: 9, unidadeMedida: 'g', origem, justificativa: '' }],
      () => 'nova',
    );
    expect(porSecao.materia_prima).toEqual([cheia]);
    expect(sugeridas.size).toBe(0);
  });

  it('taxas: só nas linhas de mesmo processo e máquina, sem trocar taxa digitada; recalcula o custo', () => {
    const linha = { ...novaLinhaProcesso('p1'), processo: 'Estampar', maquina: 'PR-042', pecasHora: '100', taxaMod: '50' };
    const { linhas, sugeridas } = aceitarTaxas(
      [linha],
      [{ processo: 'Estampar', maquina: 'PR-042', taxaMod: 45, taxaMoi: 10, taxaGgf: 40, origem, justificativa: '' }],
    );
    expect(linhas[0]).toMatchObject({ taxaMod: '50', taxaMoi: '10', taxaGgf: '40', custoTotal: '1' });
    expect(sugeridas.has('p1')).toBe(true);
  });
});
