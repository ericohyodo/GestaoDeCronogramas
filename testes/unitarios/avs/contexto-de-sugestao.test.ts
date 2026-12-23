/** Contexto que o módulo de AVs entrega à IA para sugerir uma seção (0.17.0). */
import { describe, expect, it, vi } from 'vitest';
import type {
  AvDetalheDTO,
  CatalogoCustoDTO,
  OperacaoDTO,
  SecaoCustoDTO,
  SecaoProcessoDTO,
  SecaoProdutoDTO,
} from '@contratos/avs.contrato';
import {
  type DependenciasContextoDeSugestao,
  MontarContextoDeSugestao,
} from '../../../electron/modulos/avs/aplicacao/casos-de-uso/contexto-de-sugestao';
import { ErroSemPermissaoNaArea } from '../../../electron/modulos/avs/dominio/erros-av';

const CROQUI = 'data:image/png;base64,AAAACROQUI';

function avDetalhe(id: string, numero: string): AvDetalheDTO {
  return {
    id,
    tipo: 'normal',
    itemPortfolioId: null,
    numero,
    cliente: 'Cliente X',
    descricao: `Suporte ${numero}`,
    codigo: 'PN-1',
    complexidade: 'Média',
    prazoCliente: null,
    etapaAtual: 3,
    membros: { comercial: { id: 'u9', nome: 'Fulano de Tal' } },
    propostaEnviada: false,
    criadoEm: '2026-12-01',
    grupo: null,
    historico: false,
    pasta: 'C:\\AVs\\segredo',
    solicitante: 'Beltrano Solicitante',
    desenhoClienteRef: null,
    contatoComercial: 'Ciclano Comercial',
    emailComercial: 'ciclano@cliente.com',
    foneComercial: '(11) 99999-0000',
    contatoTecnico: 'Técnico Fulano',
    dataFechamento: null,
    programa: 'P1',
    volumeAnual: 30000,
    anoSopEop: null,
    respAbertura: 'Responsável Abertura',
    linha: 'Linha L',
    origemProjeto: null,
    familia: 'Suportes',
    localEntrega: null,
    conceitoLogistico: null,
    respEmbalagem: 'Responsável Embalagem',
    infoComplementarComercial: null,
    dataProposta: null,
    cronogramaId: null,
    criadoPorNome: 'Criador Nome',
    camposPendentes: [],
    versaoComercial: 1,
  } as unknown as AvDetalheDTO;
}

function produto(atualizado: boolean, extra: Partial<SecaoProdutoDTO> = {}): SecaoProdutoDTO {
  return {
    escopoTecnico: atualizado ? 'Estampar e soldar' : null,
    riscosProjeto: null,
    premissasProjeto: null,
    recursosProjeto: null,
    restricoesProjeto: null,
    descritivoTecnicoLink: '\\\\servidor\\pasta-secreta',
    materialPrincipal: 'Aço carbono',
    processoPrincipal: 'Estampagem',
    complexidade: 'Média',
    estrutura: [
      { id: 'n1', paiId: null, tipo: 'componente', codigo: 'c-10', descricao: 'Suporte estampado', quantidade: 1, unidade: 'pç', pecasPorEmbalagem: null, qtdEmbalagens: null },
      { id: 'n2', paiId: 'n1', tipo: 'materia_prima', codigo: null, descricao: 'Chapa 2 mm', quantidade: 0.4, unidade: 'kg', pecasPorEmbalagem: null, qtdEmbalagens: null },
    ],
    investimentos: [],
    atualizadoEm: atualizado ? '2026-12-01' : null,
    ...extra,
  } as unknown as SecaoProdutoDTO;
}

function operacao(bloco: string, descricao: string): OperacaoDTO {
  return {
    id: descricao,
    bloco,
    descricao,
    maquina: 'PR-042',
    setor: 'Estamparia',
    indireta: false,
    qtdeOperadores: 1,
    pecasHora: 600,
    pecasHoraOrigem: null,
    pecasHoraReferencia: null,
    eficiencia: 61,
    eficienciaOrigem: 'safer',
    eficienciaLidaEm: null,
    investimentos: {} as OperacaoDTO['investimentos'],
    croqui: CROQUI,
  };
}

function processo(atualizado: boolean, operacoes: OperacaoDTO[] = []): SecaoProcessoDTO {
  return {
    prazoProducaoDias: null,
    layoutSemAlteracoes: false,
    blocos: [],
    operacoes,
    investimentos: [],
    investimentosPorOperacao: [],
    atualizadoEm: atualizado ? '2026-12-01' : null,
    versao: 1,
  };
}

const custoVazio: SecaoCustoDTO = { incoterm: null, observacoes: null, materiais: [], processo: [], atualizadoEm: null, versao: 0 };
const catalogo: CatalogoCustoDTO = { operacoes: ['Estampar'], maquinas: ['PR-042'], materiaPrima: [], embalagem: [] };

function montar(opcoes: { semPermissao?: boolean; similares?: string[]; comProcesso?: string[] } = {}) {
  const similares = opcoes.similares ?? [];
  const comProcesso = new Set(opcoes.comProcesso ?? similares);
  const exigir = vi.fn(async () => {
    if (opcoes.semPermissao) throw new ErroSemPermissaoNaArea();
    return { id: 'u1', nome: 'Erico', perfil: 'administrador' as const };
  });
  const deps: DependenciasContextoDeSugestao = {
    avs: { obterPorId: async (id: string) => (id === 'alvo' ? ({ id: 'alvo', itens: [] } as never) : null) },
    autorizacao: { exigirEdicaoDaArea: exigir },
    obterAv: { executar: async (id: string) => avDetalhe(id, id === 'alvo' ? 'AV 26-011' : `AV 26-${id}`) },
    produto: { executar: async (id: string) => produto(id !== 'alvo' || true) },
    processo: {
      executar: async (id: string) =>
        id === 'alvo' ? processo(false) : processo(comProcesso.has(id), comProcesso.has(id) ? [operacao('cod:C-10', `Estampar ${id}`)] : []),
    },
    custo: { executar: async () => custoVazio },
    similares: {
      executar: async () => ({
        ranking: [],
        porSecao: {
          produto: [],
          processo: similares.map((id, i) => ({ avId: id, numero: `AV 26-${id}`, descricao: '', pontos: 10 - i, motivos: ['mesma família'], etapaAtual: 6 })),
          pcp: [],
          custo: [],
        },
      }),
    },
    catalogo: { executar: async () => catalogo },
  };
  return { caso: new MontarContextoDeSugestao(deps), exigir };
}

describe('MontarContextoDeSugestao', () => {
  it('exige poder editar a área da seção', async () => {
    const { caso, exigir } = montar({ semPermissao: true });
    await expect(caso.executar({ avId: 'alvo', secao: 'processo' })).rejects.toBeInstanceOf(ErroSemPermissaoNaArea);
    expect(exigir).toHaveBeenCalledWith(expect.objectContaining({ id: 'alvo' }), 'processo');
  });

  it('não envia contatos, nomes de pessoas, cliente, pastas, links nem croquis', async () => {
    const { caso } = montar({ similares: ['a'] });
    const contexto = await caso.executar({ avId: 'alvo', secao: 'processo' });
    const enviado = JSON.stringify(contexto);
    for (const proibido of [
      'Ciclano',
      'ciclano@cliente.com',
      '99999',
      'Técnico Fulano',
      'Beltrano',
      'Fulano de Tal',
      'Responsável',
      'Criador Nome',
      'segredo',
      'pasta-secreta',
      'Cliente X',
      'CROQUI',
    ]) {
      expect(enviado).not.toContain(proibido);
    }
    expect(contexto.av).toMatchObject({ numero: 'AV 26-011', familia: 'Suportes', materialPrincipal: 'Aço carbono', volumeAnual: 30000 });
  });

  it('não envia "recursos do projeto" (costuma citar pessoas) nem preço de compra dos materiais', async () => {
    const { caso } = montar();
    const deps = (caso as unknown as { deps: DependenciasContextoDeSugestao }).deps;
    deps.produto = { executar: async () => produto(true, { recursosProjeto: 'João Silva da ferramentaria' }) };
    deps.custo = {
      executar: async () => ({
        ...custoVazio,
        materiais: [
          { id: 'm1', secao: 'materia_prima', codigoItem: 'MP-1', descricao: 'Chapa', qtdeBruta: 0.5, qtdeNet: 0.4, unidadeMedida: 'kg', custoUnitario: 8.75, custoTotal: 4.37 },
        ],
      } as unknown as SecaoCustoDTO),
    };
    const contexto = await caso.executar({ avId: 'alvo', secao: 'custo' });
    const enviado = JSON.stringify(contexto);
    expect(enviado).not.toContain('João Silva');
    expect(enviado).not.toContain('8.75');
    expect(enviado).not.toContain('custoUnitario');
  });

  it('usa até 5 parecidas com a seção gravada, na ordem do ranking', async () => {
    const { caso } = montar({ similares: ['a', 'b', 'c', 'd', 'e', 'f', 'g'], comProcesso: ['a', 'c', 'd', 'e', 'f', 'g'] });
    const contexto = await caso.executar({ avId: 'alvo', secao: 'processo' });
    expect(contexto.similares.map((s) => s.numero)).toEqual(['AV 26-a', 'AV 26-c', 'AV 26-d', 'AV 26-e', 'AV 26-f']);
    expect(contexto.similares[0]!.processo).toEqual([
      { peca: 'Suporte estampado', descricao: 'Estampar a', maquina: 'PR-042', setor: 'Estamparia', qtdeOperadores: 1, pecasHora: 600 },
    ]);
  });

  it('lista as peças da Eng. Processo com as mesmas chaves da tela', async () => {
    const { caso } = montar();
    const contexto = await caso.executar({ avId: 'alvo', secao: 'processo' });
    expect(contexto.pecas).toEqual([
      { chave: 'cod:C-10', tipo: 'componente', codigo: 'c-10', descricao: 'Suporte estampado' },
      { chave: 'raiz', tipo: 'raiz', codigo: 'PN-1', descricao: 'Suporte AV 26-011' },
    ]);
    expect(contexto.produto.estrutura).toEqual([
      { ref: 0, pai: null, tipo: 'componente', codigo: 'c-10', descricao: 'Suporte estampado', quantidade: 1, unidade: 'pç' },
      { ref: 1, pai: 0, tipo: 'materia_prima', codigo: null, descricao: 'Chapa 2 mm', quantidade: 0.4, unidade: 'kg' },
    ]);
  });

  it('Custo sem linhas de processo gravadas usa as operações da Eng. Processo, como a tela', async () => {
    const { caso } = montar();
    const deps = (caso as unknown as { deps: DependenciasContextoDeSugestao }).deps;
    deps.processo = { executar: async () => processo(true, [operacao('raiz', 'Estampar')]) };
    const contexto = await caso.executar({ avId: 'alvo', secao: 'custo' });
    expect(contexto.custo?.processo).toEqual([
      { processo: 'Estampar', maquina: 'PR-042', qtdeColaboradores: 1, taxaMod: null, taxaMoi: null, taxaGgf: null },
    ]);
  });

  it('operação indireta (rateio) fica fora das linhas de custo e vai marcada na lista de operações', async () => {
    const { caso } = montar();
    const deps = (caso as unknown as { deps: DependenciasContextoDeSugestao }).deps;
    deps.processo = {
      executar: async () =>
        processo(true, [{ ...operacao('raiz', 'Recebimento'), maquina: null, indireta: true }, operacao('raiz', 'Estampar')]),
    };
    const custo = await caso.executar({ avId: 'alvo', secao: 'custo' });
    expect(custo.custo?.processo.map((l) => l.processo)).toEqual(['Estampar']);
  });

  it('AV inexistente é recusada', async () => {
    const { caso } = montar();
    await expect(caso.executar({ avId: 'nao-existe', secao: 'produto' })).rejects.toThrow();
  });
});
