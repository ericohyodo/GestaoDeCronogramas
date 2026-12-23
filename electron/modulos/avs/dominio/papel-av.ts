import type { Area } from './area';

export const PAPEIS_AV = ['padrao', 'visualizador'] as const;
export type PapelAv = (typeof PAPEIS_AV)[number];

/** Espelha o perfil global de `contratos/sessao.contrato.ts`, sem importar daquele módulo. */
export type PerfilGlobalAv = 'administrador' | 'gestor' | 'usuario' | 'visualizador';

export const PAPEIS_ESPECIAIS = ['gerente_engenharia', 'gestor_programa'] as const;
/** Papel organizacional, além da área: quem pode dar o aceite da SD. */
export type PapelEspecial = (typeof PAPEIS_ESPECIAIS)[number];

export interface PerfilAvUsuario {
  usuarioId: string;
  papelAv: PapelAv;
  competencias: Area[];
  papeisEspeciais: PapelEspecial[];
}

export function perfilAvPadraoSemCompetencias(usuarioId: string): PerfilAvUsuario {
  return { usuarioId, papelAv: 'padrao', competencias: [], papeisEspeciais: [] };
}

/** Só o Gerente de Engenharia e os Gestores de Programa dão (ou recusam) o aceite da SD. */
export function podeDarAceiteDaSd(perfilAv: PerfilAvUsuario): boolean {
  return perfilAv.papeisEspeciais.length > 0;
}

/**
 * Quem edita a área nesta AV (e libera a etapa dela): administrador global sempre; `papel_av` "visualizador" nunca; os demais se
 * forem a pessoa designada ou tiverem a competência da área (desde a 0.25.0 em todas as áreas; antes, só no
 * Comercial). A pessoa designada não precisa da competência: basta a designação. O que um colega altera fica
 * assinalado na AV (ver `MarcadorDeAlteracoes`).
 */
export function podeEditarArea(
  perfilGlobal: PerfilGlobalAv,
  perfilAv: PerfilAvUsuario,
  membroDaArea: string | undefined,
  area: Area,
): boolean {
  if (perfilGlobal === 'administrador') return true;
  if (perfilAv.papelAv === 'visualizador') return false;
  return perfilAv.competencias.includes(area) || membroDaArea === perfilAv.usuarioId;
}
