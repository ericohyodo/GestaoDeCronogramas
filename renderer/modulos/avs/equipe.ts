import {
  type AreaEquipeAvDTO,
  type CandidatoDaEquipeDTO,
  COMPETENCIA_DA_AREA,
  type PadraoDaEquipeDTO,
} from '@contratos/avs.contrato';

// =====================================================================================================
// Seletores de equipe da AV: cada área lista só quem tem a competência dela (Embalagem usa a de Produto).
// Quem já está designado continua na lista mesmo sem a competência, para não sumir da tela.
// =====================================================================================================

/** Áreas editáveis na equipe (o Comercial é quem abre a AV). */
export const AREAS_SELECIONAVEIS: readonly Exclude<AreaEquipeAvDTO, 'comercial'>[] = ['produto', 'processo', 'pcp', 'custo', 'embalagem'];

/**
 * Opções do seletor de uma área.
 * @param vazio rótulo da opção sem ninguém
 * @param atual id já escolhido (mantido na lista mesmo sem competência)
 */
export function opcoesDaArea(
  area: AreaEquipeAvDTO,
  candidatos: readonly CandidatoDaEquipeDTO[],
  vazio: string,
  atual?: string | null,
): { valor: string; rotulo: string }[] {
  const competencia = COMPETENCIA_DA_AREA[area];
  const aptos = candidatos.filter((candidato) => candidato.competencias.includes(competencia) || candidato.id === atual);
  return [{ valor: '', rotulo: vazio }, ...aptos.map((candidato) => ({ valor: candidato.id, rotulo: candidato.nome }))];
}

/** Padrão geral (sem linha) de cada área, para pré-preencher a Nova AV. */
export function padroesGerais(padroes: readonly PadraoDaEquipeDTO[]): Partial<Record<AreaEquipeAvDTO, string>> {
  return Object.fromEntries(padroes.filter((padrao) => !padrao.linha).map((padrao) => [padrao.area, padrao.usuarioId]));
}
