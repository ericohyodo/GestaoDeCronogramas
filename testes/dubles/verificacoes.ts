/** Construtores de dados para os testes das verificações por regra das AVs. */
import { CONFIG_VERIFICACAO_PADRAO } from '../../electron/modulos/avs/aplicacao/verificacoes/config';
import type { ContextoDeVerificacao, MaquinaNoSafer, Referencia } from '../../electron/modulos/avs/aplicacao/verificacoes/tipos';
import type { NoEstrutura, TipoNoEstrutura } from '../../electron/modulos/avs/dominio/estrutura-produto';
import type { Operacao } from '../../electron/modulos/avs/dominio/operacao';
import type { DadosSecaoCusto } from '../../electron/modulos/avs/dominio/repositorio-secao-custo';
import type { DadosSecaoProcesso } from '../../electron/modulos/avs/dominio/repositorio-secao-processo';
import type { DadosSecaoProduto } from '../../electron/modulos/avs/dominio/repositorio-secao-produto';
import type { ItemCustoMaterial, ItemCustoProcesso } from '../../electron/modulos/avs/dominio/secao-custo';
import type { CargaMaquina, DadosSecaoPcp } from '../../electron/modulos/avs/dominio/secao-pcp';
import type { SecaoProduto } from '../../electron/modulos/avs/dominio/secao-produto';

let sequencia = 0;
const id = () => `id-${++sequencia}`;

const SEM_INVESTIMENTO = { valor: null, descricao: null, pagoPor: null };

export function operacao(descricao: string, maquina: string | null, extra: Partial<Operacao> = {}): Operacao {
  return {
    id: id(),
    avId: 'av',
    ordem: 0,
    bloco: 'raiz',
    descricao,
    maquina,
    setor: null,
    indireta: false,
    qtdeOperadores: 1,
    pecasHora: 100,
    pecasHoraOrigem: 'manual',
    pecasHoraReferencia: null,
    eficiencia: 70,
    eficienciaOrigem: 'manual',
    eficienciaLidaEm: null,
    investimentos: {
      acessorios: SEM_INVESTIMENTO,
      ferramental: SEM_INVESTIMENTO,
      maquina: SEM_INVESTIMENTO,
      dispositivo: SEM_INVESTIMENTO,
    },
    croqui: null,
    ...extra,
  };
}

/** Operação com investimento em "Máquina" (máquina em aquisição). */
export function operacaoComMaquinaNova(descricao: string, maquina: string, extra: Partial<Operacao> = {}): Operacao {
  const base = operacao(descricao, maquina, extra);
  return { ...base, investimentos: { ...base.investimentos, maquina: { valor: 250_000, descricao: 'Prensa nova', pagoPor: 'ferkoda' } } };
}

export function processo(operacoes: Operacao[]): DadosSecaoProcesso {
  return {
    secao: { avId: 'av', prazoProducaoDias: null, layoutSemAlteracoes: true, atualizadoEm: null, atualizadoPor: null },
    blocos: [],
    operacoes,
    investimentos: [],
  };
}

export function no(tipo: TipoNoEstrutura, descricao: string, extra: Partial<NoEstrutura> = {}): NoEstrutura {
  return {
    id: id(),
    avId: 'av',
    paiId: null,
    ordem: 0,
    tipo,
    codigo: null,
    descricao,
    quantidade: 1,
    unidade: 'pç',
    pecasPorEmbalagem: null,
    qtdEmbalagens: null,
    ...extra,
  };
}

export function produto(
  estrutura: NoEstrutura[],
  secao: { riscosProjeto?: string | null; premissasProjeto?: string | null } = {},
): DadosSecaoProduto {
  return {
    secao: { avId: 'av', riscosProjeto: 'Riscos', premissasProjeto: 'Premissas', ...secao } as SecaoProduto,
    estrutura,
    investimentos: [],
  };
}

export function carga(operacaoNome: string, maquina: string | null, extra: Partial<CargaMaquina> = {}): CargaMaquina {
  return {
    id: id(),
    avId: 'av',
    ordem: 0,
    operacao: operacaoNome,
    maquina,
    pecasHora: 100,
    conversao: 1,
    cargaAtualPecas: 0,
    eficiencia: null,
    oeeVigente: null,
    oeeVigenteReferencia: null,
    ...extra,
  };
}

export function pcp(cargas: CargaMaquina[]): DadosSecaoPcp {
  return {
    secao: {
      avId: 'av',
      observacoes: null,
      custosSemAlteracoes: true,
      observacoesSemAlteracoes: true,
      estourosAvisados: [],
      atualizadoEm: null,
      atualizadoPor: null,
    },
    cargas,
    custos: [],
  };
}

export function material(descricao: string, extra: Partial<ItemCustoMaterial> = {}): ItemCustoMaterial {
  return {
    id: id(),
    secao: 'materia_prima',
    codigoItem: null,
    descricao,
    qtdeBruta: 1,
    qtdeNet: 1,
    unidadeMedida: 'kg',
    custoUnitario: 10,
    custoTotal: 10,
    ordem: 0,
    ...extra,
  };
}

export function linhaDeProcesso(processoNome: string, maquina: string | null, extra: Partial<ItemCustoProcesso> = {}): ItemCustoProcesso {
  return {
    id: id(),
    ordem: 0,
    processo: processoNome,
    maquina,
    pecasHora: 100,
    eficiencia: 70,
    qtdeColaboradores: 1,
    taxaMod: 50,
    taxaMoi: 20,
    taxaGgf: 80,
    custoTotal: 2,
    ...extra,
  };
}

export function custo(materiais: ItemCustoMaterial[], linhas: ItemCustoProcesso[] = []): DadosSecaoCusto {
  return {
    secao: { avId: 'av', incoterm: null, observacoes: null, atualizadoEm: null, atualizadoPor: null },
    materiais,
    processo: linhas,
  };
}

export function referencia(numero: string, dados: Partial<Omit<Referencia, 'numero'>> = {}): Referencia {
  return { numero, produto: null, processo: null, pcp: null, custo: null, ...dados };
}

export function maquinaNoSafer(extra: Partial<MaquinaNoSafer> = {}): MaquinaNoSafer {
  return { pecasHora: null, eficiencia: 70, eficienciaOrigem: 'safer', ...extra };
}

/** Contexto vazio: sem seções, sem referências, SAFER indisponível, padrões de tolerância e 8 h × 22 dias. */
export function contexto(extra: Partial<ContextoDeVerificacao> = {}): ContextoDeVerificacao {
  return {
    volumeAnual: null,
    produto: null,
    processo: null,
    pcp: null,
    custo: null,
    referencias: { produto: [], processo: [], pcp: [], custo: [] },
    safer: null,
    capacidade: { horasPorTurno: 8, diasProdutivosMes: 22 },
    config: { ...CONFIG_VERIFICACAO_PADRAO },
    ...extra,
  };
}

/** As mesmas referências nas quatro seções. */
export function referenciasEmTodas(lista: Referencia[]): ContextoDeVerificacao['referencias'] {
  return { produto: lista, processo: lista, pcp: lista, custo: lista };
}
