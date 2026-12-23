// =====================================================================================================
// Capacidade do PCP: carga futura (peças/mês) e turnos necessários. Funções puras (sem React), testadas.
//
// Unidades: peças/hora e carga atual estão na unidade da OPERAÇÃO (ex.: placas na fundição). A conversão diz
// quantas peças do produto final saem de uma unidade da operação; por isso a demanda do item novo (volume
// anual ÷ 12, em peças do produto) é dividida pela conversão.
// =====================================================================================================

import {
  eficienciaEfetiva,
  type ParametrosCapacidade,
  TURNOS_MAXIMOS_POR_DIA,
  turnosPorDia,
} from '@contratos/capacidade-pcp';

export { TURNOS_MAXIMOS_POR_DIA, type ParametrosCapacidade };

/** Eficiência aceita na carga do PCP (%): maior que zero e no máximo 150. */
export const EFICIENCIA_MAXIMA = 150;

const numero = (texto: string): number | null => {
  if (texto.trim() === '') return null;
  const valor = Number(texto);
  return Number.isFinite(valor) ? valor : null;
};

/**
 * Demanda mensal do item novo na unidade da operação.
 * @param volumeAnual peças do produto final por ano (aba Comercial)
 * @param conversao peças do produto por unidade da operação (texto; vazio = 1)
 * @returns unidades da operação por mês, ou `null` sem volume ou com conversão inválida
 */
export function cargaFuturaMensal(volumeAnual: number | null | undefined, conversao: string): number | null {
  if (volumeAnual == null || volumeAnual <= 0) return null;
  const fator = conversao.trim() === '' ? 1 : numero(conversao);
  if (fator === null || fator <= 0) return null;
  return volumeAnual / 12 / fator;
}

/**
 * Turnos por dia necessários para produzir a carga mensal.
 * @param cargaMensal unidades da operação por mês
 * @param pecasHora texto de peças/hora da operação
 * @param parametros horas por turno e dias produtivos por mês
 * @param eficienciaPct eficiência efetiva em % (padrão 100)
 * @returns turnos (decimal), ou `null` sem peças/hora válidas
 */
export function turnosNecessarios(
  cargaMensal: number,
  pecasHora: string,
  parametros: ParametrosCapacidade,
  eficienciaPct = 100,
): number | null {
  return turnosPorDia(cargaMensal, numero(pecasHora), eficienciaPct, parametros);
}

/**
 * Turnos de hoje e com o item novo, para a coluna "Turnos" da carga de máquina.
 * @param linha textos da linha (peças/hora, conversão, carga atual e eficiência própria)
 * @param volumeAnual volume anual da AV
 * @param parametros horas por turno e dias produtivos por mês
 * @param eficienciaReferencia eficiência da Eng. Processo (%), usada quando a própria está vazia
 * @returns carga futura (unidades/mês) e turnos antes/depois; campos `null` quando faltam dados
 */
export function capacidadeDaLinha(
  linha: { pecasHora: string; conversao: string; cargaAtual: string; eficiencia?: string },
  volumeAnual: number | null | undefined,
  parametros: ParametrosCapacidade,
  eficienciaReferencia: number | null = null,
): { cargaFutura: number | null; turnosAtuais: number | null; turnosComItem: number | null } {
  const cargaFutura = cargaFuturaMensal(volumeAnual, linha.conversao);
  const atual = numero(linha.cargaAtual);
  const eficiencia = eficienciaEfetiva(numero(linha.eficiencia ?? ''), eficienciaReferencia);
  const turnosAtuais = atual === null ? null : turnosNecessarios(atual, linha.pecasHora, parametros, eficiencia);
  const turnosComItem =
    atual === null || cargaFutura === null
      ? null
      : turnosNecessarios(atual + cargaFutura, linha.pecasHora, parametros, eficiencia);
  return { cargaFutura, turnosAtuais, turnosComItem };
}

/**
 * O que fica travado numa linha da carga.
 * @param daEngenharia a linha veio da Eng. Processo ("Trazer operações" ou já ligada ao abrir a aba)
 * @param situacao ligação com a Eng. Processo e máquina em aquisição
 * @returns `identidade`: operação e máquina só leitura (só em linha vinda da Eng. Processo, para não travar
 *   quem digita uma linha à mão); `valores`: pç/h, eficiência, conversão e carga desabilitados (máquina nova)
 */
export function travasDaLinha(
  daEngenharia: boolean,
  situacao: { ligadaAoProcesso: boolean; maquinaNova: boolean },
): { identidade: boolean; valores: boolean } {
  return { identidade: daEngenharia, valores: situacao.maquinaNova };
}

/**
 * Eficiência própria do PCP válida: vazia (usa a referência) ou maior que zero e no máximo 150%.
 * @param texto eficiência digitada
 */
export function eficienciaDaCargaValida(texto: string | undefined): boolean {
  if (!texto || texto.trim() === '') return true;
  const valor = numero(texto);
  return valor !== null && valor > 0 && valor <= EFICIENCIA_MAXIMA;
}

/**
 * Linha da carga completa: operação com peças/hora > 0, conversão > 0, carga atual informada e eficiência
 * própria vazia ou válida.
 * @param linha textos da linha
 */
export function linhaDeCargaCompleta(linha: {
  pecasHora: string;
  conversao: string;
  cargaAtual: string;
  eficiencia?: string;
}): boolean {
  const porHora = numero(linha.pecasHora);
  const conversao = linha.conversao.trim() === '' ? 1 : numero(linha.conversao);
  const atual = numero(linha.cargaAtual);
  return (
    porHora !== null &&
    porHora > 0 &&
    conversao !== null &&
    conversao > 0 &&
    atual !== null &&
    atual >= 0 &&
    eficienciaDaCargaValida(linha.eficiencia)
  );
}

/**
 * Número para leitura em pt-BR.
 * @param valor número ou `null`
 * @param casas casas decimais máximas
 */
export function formatarNumero(valor: number | null, casas = 0): string {
  return valor === null ? '—' : valor.toLocaleString('pt-BR', { maximumFractionDigits: casas });
}
