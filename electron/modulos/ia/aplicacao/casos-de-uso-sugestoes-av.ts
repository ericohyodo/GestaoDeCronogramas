import {
  type ContextoDeSugestaoAvDTO,
  FILHOS_PERMITIDOS_NA_ESTRUTURA,
  type SecaoComSugestaoDTO,
} from '@contratos/avs.contrato';
import { normalizarNome } from '@contratos/capacidade-pcp';
import {
  CAMPOS_DE_TEXTO_SUGERIVEIS,
  type FuncaoIaDTO,
  type OrigemSugestaoDTO,
  type SugerirSecaoAvEntrada,
  type SugestaoDeEstruturaDTO,
  type SugestaoDeMaterialDTO,
  type SugestaoDeNoDTO,
  type SugestaoDeOperacaoDTO,
  type SugestaoDeTaxasDTO,
  type SugestaoDeTextoDTO,
  type SugestoesSecaoAvDTO,
} from '@contratos/ia.contrato';
import type { CasoDeUso } from '../../../nucleo/aplicacao/caso-de-uso';
import { type DependenciasDaAnalise, modeloEChave, registrarUso } from './casos-de-uso';
import { montarInstrucoesDaSugestao } from './instrucoes-sugestoes-av';
import type { ConsultaParaSugestoesAv, SugestoesBrutas } from './portas';

/** Limites do que volta para a tela, mesmo que o modelo mande mais. */
const LIMITES = { textos: CAMPOS_DE_TEXTO_SUGERIVEIS.length, estrutura: 60, operacoes: 60, materiais: 40, taxas: 40 };
const LIMITE_DO_TEXTO = 2000;
/** Limites do Salvar: descrições até 200; máquina e setor da operação até 100. */
const LIMITE_DO_NOME = 200;
const LIMITE_DO_TEXTO_CURTO = 100;
const LIMITE_DA_JUSTIFICATIVA = 300;

const FUNCAO_DA_SECAO: Record<SecaoComSugestaoDTO, FuncaoIaDTO> = {
  produto: 'sugerir_produto',
  processo: 'sugerir_processo',
  custo: 'sugerir_custo',
};

export type DependenciasDaSugestao = DependenciasDaAnalise & { sugestoesAv: ConsultaParaSugestoesAv };

type Bruto<T> = Omit<T, 'origem'> & { origem: string };

/**
 * "Sugerir com IA" numa aba da AV. O módulo de AVs confere a permissão da área e monta o contexto (sem dados
 * pessoais); aqui a resposta do modelo é conferida: origem só pode citar AV enviada, peça e linha de custo
 * precisam existir, campo preenchido não recebe sugestão e números inválidos viram vazio. Nada é gravado.
 */
export class SugerirSecaoAv implements CasoDeUso<SugerirSecaoAvEntrada, SugestoesSecaoAvDTO> {
  constructor(private readonly deps: DependenciasDaSugestao) {}

  /**
   * @param entrada AV e aba
   * @returns as sugestões da aba, prontas para o painel de sugestões
   */
  async executar(entrada: SugerirSecaoAvEntrada): Promise<SugestoesSecaoAvDTO> {
    // Primeiro o contexto: sem permissão na área, nem chega a gastar com a IA.
    const contexto = await this.deps.sugestoesAv.contexto(entrada.avId, entrada.secao);
    const { modelo, chave } = await modeloEChave(this.deps, 'avs');
    const resultado = await this.deps.modelo.sugerirSecao({
      chave,
      modelo,
      secao: entrada.secao,
      instrucoes: montarInstrucoesDaSugestao(entrada.secao),
      contexto,
    });
    await registrarUso(this.deps, FUNCAO_DA_SECAO[entrada.secao], resultado.modelo, resultado.uso);
    return conferirSugestoes(entrada.secao, contexto, resultado.sugestoes, resultado.modelo);
  }
}

/**
 * Confere e limpa a resposta do modelo contra o contexto que foi enviado.
 * @param secao aba pedida
 * @param contexto o que o modelo recebeu
 * @param brutas resposta do modelo (já no formato do esquema)
 * @param modelo modelo que respondeu
 */
export function conferirSugestoes(
  secao: SecaoComSugestaoDTO,
  contexto: ContextoDeSugestaoAvDTO,
  brutas: SugestoesBrutas,
  modelo: string,
): SugestoesSecaoAvDTO {
  const numerosDasSimilares = contexto.similares.map((s) => s.numero);
  const origemDe = (texto: string): OrigemSugestaoDTO => conferirOrigem(texto, numerosDasSimilares);
  const base = { modelo, similares: numerosDasSimilares, observacao: cortar(brutas.observacao, LIMITE_DA_JUSTIFICATIVA) };

  if (secao === 'produto') {
    return {
      ...base,
      secao,
      textos: conferirTextos(brutas.textos, contexto, origemDe),
      // Embalagens são do bloco Embalagem: só elas salvas ainda deixam a estrutura vazia para a tela.
      estrutura: contexto.produto.estrutura.every((no) => no.tipo === 'embalagem')
        ? conferirEstrutura(brutas.estrutura, origemDe)
        : null,
    };
  }
  if (secao === 'processo') {
    return { ...base, secao, operacoes: conferirOperacoes(brutas.operacoes, contexto, origemDe) };
  }
  return {
    ...base,
    secao,
    materiais: conferirMateriais(brutas.materiais, origemDe),
    taxas: conferirTaxas(brutas.taxas, contexto, origemDe),
  };
}

/** "AV 26-012" (de qualquer jeito escrito) só vale se a AV foi enviada; "catalogo" vale; o resto é "ia". */
function conferirOrigem(texto: string, similares: readonly string[]): OrigemSugestaoDTO {
  const limpo = normalizarNome(texto).replace(/\s+/g, ' ');
  if (limpo === 'catalogo' || limpo === 'catálogo') return { tipo: 'catalogo' };
  const numero = similares.find((n) => normalizarNome(n).replace(/\s+/g, ' ') === limpo);
  return numero ? { tipo: 'av', numero } : { tipo: 'ia' };
}

/** Texto aparado e cortado no limite (as reticências contam no limite); vazio vira `null`. */
function cortar(valor: string | null | undefined, limite: number): string | null {
  const limpo = valor?.trim();
  if (!limpo) return null;
  return limpo.length > limite ? `${limpo.slice(0, limite - 1).trimEnd()}…` : limpo;
}

/** Número finito e positivo (ou zero, se `aceitaZero`); senão, vazio. */
function positivo(valor: number | null | undefined, aceitaZero = false): number | null {
  if (valor === null || valor === undefined || !Number.isFinite(valor)) return null;
  return valor > 0 || (aceitaZero && valor === 0) ? valor : null;
}

function conferirTextos(
  brutos: readonly Bruto<SugestaoDeTextoDTO>[],
  contexto: ContextoDeSugestaoAvDTO,
  origemDe: (texto: string) => OrigemSugestaoDTO,
): SugestaoDeTextoDTO[] {
  const vistos = new Set<string>();
  const textos: SugestaoDeTextoDTO[] = [];
  for (const bruto of brutos) {
    if (!CAMPOS_DE_TEXTO_SUGERIVEIS.includes(bruto.campo) || vistos.has(bruto.campo)) continue;
    if (contexto.produto[bruto.campo]?.trim()) continue; // já preenchido: nunca sobrescreve
    const valor = cortar(bruto.valor, LIMITE_DO_TEXTO);
    if (!valor) continue;
    vistos.add(bruto.campo);
    textos.push({ campo: bruto.campo, valor, origem: origemDe(bruto.origem), justificativa: cortar(bruto.justificativa, LIMITE_DA_JUSTIFICATIVA) ?? '' });
    if (textos.length >= LIMITES.textos) break;
  }
  return textos;
}

/** Itens com descrição (sem embalagens), refs renumeradas na ordem e pai só se for conjunto/componente anterior. */
function conferirEstrutura(
  bruta: Bruto<SugestaoDeEstruturaDTO> | null,
  origemDe: (texto: string) => OrigemSugestaoDTO,
): SugestaoDeEstruturaDTO | null {
  if (!bruta) return null;
  const novaRef = new Map<number, SugestaoDeNoDTO>();
  const itens: SugestaoDeNoDTO[] = [];
  for (const item of bruta.itens) {
    if (itens.length >= LIMITES.estrutura) break;
    const descricao = cortar(item.descricao, LIMITE_DO_NOME);
    if (!descricao || item.tipo === 'embalagem') continue;
    const pai = item.pai === null ? undefined : novaRef.get(item.pai);
    const paiValido = pai && FILHOS_PERMITIDOS_NA_ESTRUTURA[pai.tipo].includes(item.tipo) ? pai.ref : null;
    const no: SugestaoDeNoDTO = {
      ref: itens.length,
      pai: paiValido,
      tipo: item.tipo,
      codigo: cortar(item.codigo, LIMITE_DO_NOME),
      descricao,
      quantidade: positivo(item.quantidade),
      unidade: cortar(item.unidade, 20),
    };
    novaRef.set(item.ref, no);
    itens.push(no);
  }
  if (itens.length === 0) return null;
  return { itens, origem: origemDe(bruta.origem), justificativa: cortar(bruta.justificativa, LIMITE_DA_JUSTIFICATIVA) ?? '' };
}

function conferirOperacoes(
  brutas: readonly Bruto<SugestaoDeOperacaoDTO>[],
  contexto: ContextoDeSugestaoAvDTO,
  origemDe: (texto: string) => OrigemSugestaoDTO,
): SugestaoDeOperacaoDTO[] {
  const pecas = new Set(contexto.pecas.map((p) => p.chave));
  const operacoes: SugestaoDeOperacaoDTO[] = [];
  for (const bruta of brutas) {
    if (operacoes.length >= LIMITES.operacoes) break;
    const descricao = cortar(bruta.descricao, LIMITE_DO_NOME);
    if (!descricao || !pecas.has(bruta.peca)) continue;
    operacoes.push({
      peca: bruta.peca,
      descricao,
      maquina: cortar(bruta.maquina, LIMITE_DO_TEXTO_CURTO),
      setor: cortar(bruta.setor, LIMITE_DO_TEXTO_CURTO),
      qtdeOperadores: positivo(bruta.qtdeOperadores, true),
      pecasHora: positivo(bruta.pecasHora),
      origem: origemDe(bruta.origem),
      justificativa: cortar(bruta.justificativa, LIMITE_DA_JUSTIFICATIVA) ?? '',
    });
  }
  return operacoes;
}

function conferirMateriais(
  brutos: readonly Bruto<SugestaoDeMaterialDTO>[],
  origemDe: (texto: string) => OrigemSugestaoDTO,
): SugestaoDeMaterialDTO[] {
  const materiais: SugestaoDeMaterialDTO[] = [];
  for (const bruto of brutos) {
    if (materiais.length >= LIMITES.materiais) break;
    const descricao = cortar(bruto.descricao, LIMITE_DO_NOME);
    if (!descricao) continue;
    materiais.push({
      secao: bruto.secao,
      codigoItem: cortar(bruto.codigoItem, LIMITE_DO_NOME),
      descricao,
      qtdeBruta: positivo(bruto.qtdeBruta),
      qtdeNet: positivo(bruto.qtdeNet),
      unidadeMedida: cortar(bruto.unidadeMedida, 20),
      origem: origemDe(bruto.origem),
      justificativa: cortar(bruto.justificativa, LIMITE_DA_JUSTIFICATIVA) ?? '',
    });
  }
  return materiais;
}

/** Só para linhas de processo que existem no custo da AV; devolve o nome exato da linha. */
function conferirTaxas(
  brutas: readonly Bruto<SugestaoDeTaxasDTO>[],
  contexto: ContextoDeSugestaoAvDTO,
  origemDe: (texto: string) => OrigemSugestaoDTO,
): SugestaoDeTaxasDTO[] {
  const chave = (processo: string | null, maquina: string | null) => `${normalizarNome(processo)}|${normalizarNome(maquina)}`;
  const linhas = new Map((contexto.custo?.processo ?? []).map((l) => [chave(l.processo, l.maquina), l]));
  const vistas = new Set<string>();
  const taxas: SugestaoDeTaxasDTO[] = [];
  for (const bruta of brutas) {
    if (taxas.length >= LIMITES.taxas) break;
    const k = chave(bruta.processo, bruta.maquina);
    const linha = linhas.get(k);
    if (!linha || vistas.has(k)) continue;
    // Só as taxas vazias da linha: a digitada nunca é trocada (e não aparece como sugestão).
    const valores = {
      taxaMod: linha.taxaMod === null ? positivo(bruta.taxaMod) : null,
      taxaMoi: linha.taxaMoi === null ? positivo(bruta.taxaMoi) : null,
      taxaGgf: linha.taxaGgf === null ? positivo(bruta.taxaGgf) : null,
    };
    if (valores.taxaMod === null && valores.taxaMoi === null && valores.taxaGgf === null) continue;
    vistas.add(k);
    taxas.push({
      processo: linha.processo,
      maquina: linha.maquina,
      ...valores,
      origem: origemDe(bruta.origem),
      justificativa: cortar(bruta.justificativa, LIMITE_DA_JUSTIFICATIVA) ?? '',
    });
  }
  return taxas;
}
