import { ErroDeValidacao } from '../../../nucleo/dominio/erro-de-dominio';
import { normalizarTextoOpcional } from '../../../nucleo/dominio/texto';
import type { Area } from './area';

export type SecaoCustoMaterial = 'materia_prima' | 'outros_insumos' | 'embalagem';
export type Incoterm =
  | 'EXW'
  | 'FOB'
  | 'CIF'
  | 'DDP'
  | 'FCA'
  | 'CPT'
  | 'CIP'
  | 'DAT'
  | 'DAP'
  | 'FAS'
  | 'CFR';

export const AREA_MAPA_DE_CUSTO: Area = 'custo';

export interface ItemCustoMaterial {
  id: string;
  secao: SecaoCustoMaterial;
  codigoItem: string | null;
  descricao: string;
  qtdeBruta: number | null;
  qtdeNet: number | null;
  unidadeMedida: string | null;
  custoUnitario: number | null;
  custoTotal: number | null;
  ordem: number;
  /** Múltiplos itens: produto a que o material pertence. */
  itemId?: string | null;
  /** Conjunto: peça a que o material pertence (chave dos blocos da Eng. Processo). */
  bloco?: string | null;
}

export interface ItemCustoProcesso {
  id: string;
  ordem: number;
  processo: string | null;
  maquina: string | null;
  pecasHora: number | null;
  /** Eficiência (OEE, %) da operação, vinda da Eng. Processo; `null` quando não informada. */
  eficiencia: number | null;
  qtdeColaboradores: number | null;
  taxaMod: number | null;
  taxaMoi: number | null;
  taxaGgf: number | null;
  /** Por peça; no conjunto, por conjunto (já multiplicado por `quantidade`). */
  custoTotal: number | null;
  /** Conjunto: peça a que a operação pertence. */
  bloco?: string | null;
  /** Conjunto: peças do componente em cada conjunto (padrão 1). */
  quantidade?: number;
}

export interface SecaoCusto {
  avId: string;
  incoterm: Incoterm | null;
  observacoes: string | null;
  atualizadoEm: Date | null;
  atualizadoPor: string | null;
}

const TAMANHO_MAXIMO_DESCRICAO_ITEM = 200;

export function validarDescricaoDoItem(descricao: string): string {
  const texto = descricao.trim();
  if (!texto) throw new ErroDeValidacao('A descrição do item de custo é obrigatória.');
  if (texto.length > TAMANHO_MAXIMO_DESCRICAO_ITEM) {
    throw new ErroDeValidacao(
      `A descrição do item deve ter no máximo ${TAMANHO_MAXIMO_DESCRICAO_ITEM} caracteres.`,
    );
  }
  return texto;
}

export function normalizarTextoDoItem(valor: string | null | undefined): string | null {
  return normalizarTextoOpcional(valor);
}

/**
 * Custo por peça do Mapa de Custo: soma dos custos totais de materiais e de processo. Em múltiplos itens, cada
 * produto tem o seu custo (materiais dele + o processo, igual para todos): aqui vale a média simples deles.
 * @param dados listas do Mapa de Custo (ou `null` quando ainda não gravado)
 * @returns a soma, ou `null` quando nenhuma linha tem custo total
 */
export function custoPorPeca(
  dados: { materiais: readonly ItemCustoMaterial[]; processo: readonly ItemCustoProcesso[] } | null,
): number | null {
  if (!dados) return null;
  const valoresDe = (itens: readonly { custoTotal: number | null }[]) =>
    itens.map((item) => item.custoTotal).filter((valor): valor is number => valor != null);
  const somar = (valores: number[]) => valores.reduce((total, valor) => total + valor, 0);
  const materiais = valoresDe(dados.materiais);
  const processo = valoresDe(dados.processo);
  if (materiais.length + processo.length === 0) return null;
  const produtos = new Set(dados.materiais.flatMap((item) => (item.itemId ? [item.itemId] : []))).size;
  return somar(materiais) / Math.max(1, produtos) + somar(processo);
}
