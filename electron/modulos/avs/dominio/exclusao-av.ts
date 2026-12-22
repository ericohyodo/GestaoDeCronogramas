import { ErroDeValidacao } from '../../../nucleo/dominio/erro-de-dominio';

// =====================================================================================================
// Exclusão da AV: não apaga nada. A AV vai para a etapa final "Excluída" com justificativa obrigatória.
// Difere do declínio, que é a AV analisada e considerada inviável (pelo cliente ou internamente).
// =====================================================================================================

/** Número da etapa "Excluída" (ver `ETAPAS_AV`). */
export const ETAPA_EXCLUIDA = 12;

const TAMANHO_MINIMO_JUSTIFICATIVA = 10;
const TAMANHO_MAXIMO_JUSTIFICATIVA = 500;

export interface ExclusaoAv {
  avId: string;
  justificativa: string;
  /** Etapa em que a AV estava: é para onde ela volta se for restaurada. */
  etapaOrigem: number;
  excluidaPor: string;
  excluidaEm: Date;
}

export interface RepositorioExclusoesAv {
  obter(avId: string): Promise<ExclusaoAv | null>;
  listar(): Promise<ExclusaoAv[]>;
  registrar(exclusao: ExclusaoAv): Promise<void>;
  /** Apaga o registro ao restaurar; a justificativa continua no histórico de etapas. */
  remover(avId: string): Promise<void>;
}

/**
 * Valida a justificativa da exclusão (ou da restauração).
 * @param texto texto digitado
 * @returns o texto sem espaços nas pontas
 */
export function normalizarJustificativa(texto: string): string {
  const valor = texto.trim();
  if (valor.length < TAMANHO_MINIMO_JUSTIFICATIVA || valor.length > TAMANHO_MAXIMO_JUSTIFICATIVA) {
    throw new ErroDeValidacao(
      `Informe a justificativa (de ${TAMANHO_MINIMO_JUSTIFICATIVA} a ${TAMANHO_MAXIMO_JUSTIFICATIVA} caracteres).`,
    );
  }
  return valor;
}
