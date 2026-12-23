import type { AlertaDTO } from '@contratos/avs.contrato';

export interface AlertasAgrupados {
  /** Atenção sem justificativa: travam a liberação da etapa. */
  abertos: AlertaDTO[];
  /** Atenção com justificativa válida. */
  justificados: AlertaDTO[];
  /** Informativos: nunca travam. */
  info: AlertaDTO[];
}

/** Ordem natural por regra (K2 antes de K10) e, na mesma regra, pela chave. */
const porRegra = (a: AlertaDTO, b: AlertaDTO) =>
  a.regra.localeCompare(b.regra, 'pt-BR', { numeric: true }) || a.chave.localeCompare(b.chave, 'pt-BR');

/**
 * Separa os alertas da verificação nas três listas do painel.
 * @param alertas alertas devolvidos por `avs.verificar`
 * @returns abertos, justificados e informativos, cada lista ordenada por regra
 */
export function agruparAlertas(alertas: readonly AlertaDTO[]): AlertasAgrupados {
  const atencao = alertas.filter((a) => a.gravidade === 'atencao');
  return {
    abertos: atencao.filter((a) => a.justificativa === null).sort(porRegra),
    justificados: atencao.filter((a) => a.justificativa !== null).sort(porRegra),
    info: alertas.filter((a) => a.gravidade === 'info').sort(porRegra),
  };
}
