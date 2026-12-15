// Regras puras do OEE vigente do SAFER na Carga Máquina (faixa aceita e aplicação na linha). Testadas.

import { normalizarNome, type OeeVigente } from "@contratos/capacidade-pcp";
import { EFICIENCIA_MAXIMA } from "./capacidade";

/** O que a linha da carga precisa ter para receber o OEE. */
export interface LinhaComOee {
  maquina: string;
  oeeVigente?: number | null;
  oeeVigenteReferencia?: string | null;
}

/**
 * Leitura do SAFER aceita como OEE vigente.
 * @param eficiencia eficiência em %
 * @param origem `safer` (robusta) ou `padrao` (65%)
 */
export function oeeValido(
  eficiencia: number,
  origem: "safer" | "padrao",
): boolean {
  return (
    origem === "safer" &&
    Number.isFinite(eficiencia) &&
    eficiencia > 0 &&
    eficiencia <= EFICIENCIA_MAXIMA
  );
}

/**
 * Linha com o OEE vigente da máquina dela (sem OEE válido no SAFER, fica sem). Devolve a mesma linha quando
 * nada muda, para não marcar a aba como alterada à toa.
 * @param linha linha da carga
 * @param oee leitura do SAFER por máquina normalizada
 */
export function comOeeVigente<L extends LinhaComOee>(
  linha: L,
  oee: ReadonlyMap<string, OeeVigente>,
): L {
  const lido = oee.get(normalizarNome(linha.maquina));
  const oeeVigente = lido?.eficiencia ?? null;
  const oeeVigenteReferencia = lido?.referencia ?? null;
  if (
    (linha.oeeVigente ?? null) === oeeVigente &&
    (linha.oeeVigenteReferencia ?? null) === oeeVigenteReferencia
  )
    return linha;
  return { ...linha, oeeVigente, oeeVigenteReferencia };
}
