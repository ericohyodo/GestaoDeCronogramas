/** "Sugerir com IA" nas abas das AVs (0.17.0): o caso de uso confere a resposta do modelo antes de devolver. */
import { beforeEach, describe, expect, it } from 'vitest';
import type { ContextoDeSugestaoAvDTO, SecaoComSugestaoDTO } from '@contratos/avs.contrato';
import type { ProvedorIaDTO } from '@contratos/ia.contrato';
import {
  type DependenciasDaSugestao,
  SugerirSecaoAv,
} from '../../../electron/modulos/ia/aplicacao/casos-de-uso-sugestoes-av';
import type {
  ModeloDeAnalise,
  PedidoDeSugestao,
  RegistroDeUsoIaEntrada,
  SugestoesBrutas,
} from '../../../electron/modulos/ia/aplicacao/portas';
import { GeradorDeIdSequencial, RelogioFixo } from '../../dubles/dubles';

const vazias: SugestoesBrutas = { observacao: null, textos: [], estrutura: null, operacoes: [], materiais: [], taxas: [] };

function contexto(secao: SecaoComSugestaoDTO, extra: Partial<ContextoDeSugestaoAvDTO> = {}): ContextoDeSugestaoAvDTO {
  return {
    secao,
    av: { numero: 'AV 26-011', descricao: 'Suporte', familia: 'Suportes', linha: null, programa: null, volumeAnual: 30000, complexidade: null, materialPrincipal: null, processoPrincipal: null },
    produto: { escopoTecnico: 'Já escrito', riscosProjeto: null, premissasProjeto: null, restricoesProjeto: null, estrutura: [] },
    pecas: [
      { chave: 'cod:C-10', tipo: 'componente', codigo: 'C-10', descricao: 'Suporte estampado' },
      { chave: 'raiz', tipo: 'raiz', codigo: null, descricao: 'Suporte' },
    ],
    processo: [],
    custo: { materiais: [], processo: [{ processo: 'Estampar', maquina: 'PR-042', qtdeColaboradores: 1, taxaMod: null, taxaMoi: null, taxaGgf: null }] },
    similares: [
      { numero: 'AV 26-004', motivos: ['mesma família'], av: { numero: 'AV 26-004', descricao: 'Suporte B', familia: 'Suportes', linha: null, programa: null, volumeAnual: null, complexidade: null, materialPrincipal: null, processoPrincipal: null }, produto: null, processo: [], custo: null },
    ],
    catalogo: { operacoes: [], maquinas: [], materiaPrima: [], embalagem: [] },
    ...extra,
  };
}

describe('SugerirSecaoAv', () => {
  let resposta: SugestoesBrutas;
  let pedidos: PedidoDeSugestao[];
  let registros: RegistroDeUsoIaEntrada[];
  let ctx: ContextoDeSugestaoAvDTO;
  let deps: DependenciasDaSugestao;
  const chaves: Record<ProvedorIaDTO, string | null> = { anthropic: 'sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123' };

  beforeEach(() => {
    resposta = vazias;
    pedidos = [];
    registros = [];
    ctx = contexto('processo');
    const modelo = {
      sugerirSecao: async (pedido: PedidoDeSugestao) => {
        pedidos.push(pedido);
        return { sugestoes: resposta, modelo: pedido.modelo, uso: { entrada: 10_000, saida: 1_000, cacheLeitura: 0, cacheEscrita: 0 } };
      },
    } as unknown as ModeloDeAnalise;
    deps = {
      cofre: { obter: async (p: ProvedorIaDTO) => chaves[p], salvar: async () => {}, remover: async () => {} },
      configuracao: { obterModelo: async () => 'claude-opus-5-5', salvarModelo: async () => {} },
      modelo,
      sugestoesAv: { contexto: async () => ctx },
      quemEstaUsando: {
        nomeDoUsuarioAtual: () => 'Érico',
        perfilDoUsuarioAtual: async () => ({ id: 'u1', nome: 'Érico', perfil: 'administrador', papeis: [], recursos: [] }),
      },
      geradorDeId: new GeradorDeIdSequencial('id'),
      relogio: new RelogioFixo(new Date('2026-12-10T15:00:00')),
      usoIa: { registrar: async (r: RegistroDeUsoIaEntrada) => void registros.push(r), gastoPorFuncao: async () => [] },
    } as unknown as DependenciasDaSugestao;
  });

  it('origem que cita AV fora das parecidas vira "ia"; catálogo e AV enviada ficam', async () => {
    resposta = {
      ...vazias,
      operacoes: [
        { peca: 'cod:C-10', descricao: 'Estampar', maquina: 'PR-042', setor: null, qtdeOperadores: 1, pecasHora: 600, origem: 'av 26-004', justificativa: 'igual à AV 26-004' },
        { peca: 'raiz', descricao: 'Soldar', maquina: null, setor: null, qtdeOperadores: 1, pecasHora: 120, origem: 'AV 99-999', justificativa: 'inventada' },
        { peca: 'raiz', descricao: 'Embalar', maquina: null, setor: null, qtdeOperadores: 1, pecasHora: null, origem: 'catalogo', justificativa: 'operação usual' },
      ],
    };
    const sugestoes = await new SugerirSecaoAv(deps).executar({ avId: 'av1', secao: 'processo' });
    if (sugestoes.secao !== 'processo') throw new Error('seção errada');
    expect(sugestoes.operacoes.map((o) => o.origem)).toEqual([
      { tipo: 'av', numero: 'AV 26-004' },
      { tipo: 'ia' },
      { tipo: 'catalogo' },
    ]);
    expect(sugestoes.similares).toEqual(['AV 26-004']);
  });

  it('descarta operação de peça que não existe e números inválidos', async () => {
    resposta = {
      ...vazias,
      operacoes: [
        { peca: 'cod:NAO-EXISTE', descricao: 'Furar', maquina: null, setor: null, qtdeOperadores: 1, pecasHora: 100, origem: 'ia', justificativa: '' },
        { peca: 'raiz', descricao: '  Montar  ', maquina: null, setor: null, qtdeOperadores: -2, pecasHora: 0, origem: 'ia', justificativa: '' },
        { peca: 'raiz', descricao: '   ', maquina: null, setor: null, qtdeOperadores: 1, pecasHora: 10, origem: 'ia', justificativa: '' },
      ],
    };
    const sugestoes = await new SugerirSecaoAv(deps).executar({ avId: 'av1', secao: 'processo' });
    if (sugestoes.secao !== 'processo') throw new Error('seção errada');
    expect(sugestoes.operacoes).toHaveLength(1);
    expect(sugestoes.operacoes[0]).toMatchObject({ peca: 'raiz', descricao: 'Montar', qtdeOperadores: null, pecasHora: null });
  });

  it('Produto: não sugere texto já preenchido nem repete campo; estrutura só se vazia, com pais válidos', async () => {
    ctx = contexto('produto');
    resposta = {
      ...vazias,
      textos: [
        { campo: 'escopoTecnico', valor: 'Outro escopo', origem: 'ia', justificativa: '' },
        { campo: 'riscosProjeto', valor: 'Trinca na dobra', origem: 'AV 26-004', justificativa: '' },
        { campo: 'riscosProjeto', valor: 'Repetido', origem: 'ia', justificativa: '' },
      ],
      estrutura: {
        itens: [
          { ref: 0, pai: null, tipo: 'componente', codigo: null, descricao: 'Suporte', quantidade: 1, unidade: 'pç' },
          { ref: 1, pai: 0, tipo: 'materia_prima', codigo: null, descricao: 'Chapa', quantidade: 0.4, unidade: 'kg' },
          { ref: 2, pai: 1, tipo: 'insumo', codigo: null, descricao: 'Pai é folha', quantidade: 1, unidade: 'pç' },
          { ref: 3, pai: 9, tipo: 'embalagem', codigo: null, descricao: 'Pai inexistente', quantidade: 1, unidade: 'pç' },
        ],
        origem: 'AV 26-004',
        justificativa: 'mesma família',
      },
    };
    const sugestoes = await new SugerirSecaoAv(deps).executar({ avId: 'av1', secao: 'produto' });
    if (sugestoes.secao !== 'produto') throw new Error('seção errada');
    expect(sugestoes.textos.map((t) => [t.campo, t.valor])).toEqual([['riscosProjeto', 'Trinca na dobra']]);
    // Embalagem é do bloco Embalagem (gravação própria): não entra na estrutura sugerida.
    expect(sugestoes.estrutura?.itens.map((i) => [i.descricao, i.pai])).toEqual([['Suporte', null], ['Chapa', 0], ['Pai é folha', null]]);

    ctx = contexto('produto', {
      produto: { ...ctx.produto, estrutura: [{ ref: 0, pai: null, tipo: 'componente', codigo: null, descricao: 'X', quantidade: 1, unidade: null }] },
    });
    const comEstrutura = await new SugerirSecaoAv(deps).executar({ avId: 'av1', secao: 'produto' });
    if (comEstrutura.secao !== 'produto') throw new Error('seção errada');
    expect(comEstrutura.estrutura).toBeNull();
  });

  it('Produto: só embalagem salva ainda conta como estrutura vazia; "recursos" nunca é sugerido (cita pessoas)', async () => {
    ctx = contexto('produto', {
      produto: { ...contexto('produto').produto, estrutura: [{ ref: 0, pai: null, tipo: 'embalagem', codigo: null, descricao: 'Caixa', quantidade: 1, unidade: 'pç' }] },
    });
    resposta = {
      ...vazias,
      textos: [{ campo: 'recursosProjeto' as never, valor: 'João da ferramentaria', origem: 'ia', justificativa: '' }],
      estrutura: { itens: [{ ref: 0, pai: null, tipo: 'componente', codigo: null, descricao: 'Suporte', quantidade: 1, unidade: 'pç' }], origem: 'ia', justificativa: '' },
    };
    const sugestoes = await new SugerirSecaoAv(deps).executar({ avId: 'av1', secao: 'produto' });
    if (sugestoes.secao !== 'produto') throw new Error('seção errada');
    expect(sugestoes.textos).toEqual([]);
    expect(sugestoes.estrutura?.itens).toHaveLength(1);
  });

  it('cortes cabem nos limites do Salvar (descrição 200, máquina 100)', async () => {
    resposta = {
      ...vazias,
      operacoes: [{ peca: 'raiz', descricao: 'D'.repeat(300), maquina: 'M'.repeat(150), setor: null, qtdeOperadores: 1, pecasHora: 10, origem: 'ia', justificativa: '' }],
    };
    const sugestoes = await new SugerirSecaoAv(deps).executar({ avId: 'av1', secao: 'processo' });
    if (sugestoes.secao !== 'processo') throw new Error('seção errada');
    expect(sugestoes.operacoes[0]!.descricao.length).toBeLessThanOrEqual(200);
    expect(sugestoes.operacoes[0]!.maquina!.length).toBeLessThanOrEqual(100);
  });

  it('Custo: taxa já preenchida na linha não volta; linha toda preenchida some', async () => {
    ctx = contexto('custo', {
      custo: {
        materiais: [],
        processo: [
          { processo: 'Estampar', maquina: 'PR-042', qtdeColaboradores: 1, taxaMod: 50, taxaMoi: null, taxaGgf: null },
          { processo: 'Soldar', maquina: 'SD-1', qtdeColaboradores: 1, taxaMod: 1, taxaMoi: 2, taxaGgf: 3 },
        ],
      },
    });
    resposta = {
      ...vazias,
      taxas: [
        { processo: 'Estampar', maquina: 'PR-042', taxaMod: 45, taxaMoi: 12, taxaGgf: 30, origem: 'ia', justificativa: '' },
        { processo: 'Soldar', maquina: 'SD-1', taxaMod: 9, taxaMoi: 9, taxaGgf: 9, origem: 'ia', justificativa: '' },
      ],
    };
    const sugestoes = await new SugerirSecaoAv(deps).executar({ avId: 'av1', secao: 'custo' });
    if (sugestoes.secao !== 'custo') throw new Error('seção errada');
    expect(sugestoes.taxas).toEqual([expect.objectContaining({ processo: 'Estampar', taxaMod: null, taxaMoi: 12, taxaGgf: 30 })]);
  });

  it('Custo: taxas só para linhas de processo que existem (por processo + máquina)', async () => {
    ctx = contexto('custo');
    resposta = {
      ...vazias,
      taxas: [
        { processo: 'estampar ', maquina: 'pr-042', taxaMod: 45, taxaMoi: 12, taxaGgf: 30, origem: 'AV 26-004', justificativa: '' },
        { processo: 'Pintar', maquina: null, taxaMod: 40, taxaMoi: null, taxaGgf: null, origem: 'ia', justificativa: '' },
      ],
      materiais: [
        { secao: 'materia_prima', codigoItem: 'MP-1', descricao: 'Chapa 2 mm', qtdeBruta: 0.45, qtdeNet: 0.4, unidadeMedida: 'kg', origem: 'catalogo', justificativa: '' },
      ],
    };
    const sugestoes = await new SugerirSecaoAv(deps).executar({ avId: 'av1', secao: 'custo' });
    if (sugestoes.secao !== 'custo') throw new Error('seção errada');
    // Volta com o nome exato da linha da AV, para o renderer casar sem ambiguidade.
    expect(sugestoes.taxas.map((t) => [t.processo, t.maquina])).toEqual([['Estampar', 'PR-042']]);
    expect(sugestoes.materiais).toHaveLength(1);
  });

  it('envia as instruções da seção, registra o uso e não chama a IA sem permissão', async () => {
    await new SugerirSecaoAv(deps).executar({ avId: 'av1', secao: 'processo' });
    expect(pedidos[0]).toMatchObject({ secao: 'processo', modelo: 'claude-opus-5-5' });
    expect(pedidos[0]!.instrucoes).toContain('eficiência');
    expect(registros[0]).toMatchObject({ funcao: 'sugerir_processo', usuarioId: 'u1' });

    deps.sugestoesAv = { contexto: async () => { throw new Error('sem permissão'); } };
    await expect(new SugerirSecaoAv(deps).executar({ avId: 'av1', secao: 'processo' })).rejects.toThrow('sem permissão');
    expect(pedidos).toHaveLength(1);
  });
});
