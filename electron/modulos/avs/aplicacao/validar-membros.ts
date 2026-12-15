import { type AreaEquipeAvDTO, COMPETENCIA_DA_AREA } from '@contratos/avs.contrato';
import { ErroDeValidacao } from '../../../nucleo/dominio/erro-de-dominio';
import type { RepositorioPerfisAv } from '../dominio/repositorio-perfis-av';

/** Competência exigida para ser designado em cada área (Embalagem usa a de Produto). */
export const COMPETENCIA_POR_AREA = COMPETENCIA_DA_AREA;

const ROTULO: Record<AreaEquipeAvDTO, string> = {
  comercial: 'Comercial',
  produto: 'Eng. Produto',
  processo: 'Eng. Processo',
  pcp: 'PCP',
  custo: 'Mapa de Custo',
  embalagem: 'Embalagem',
};

/**
 * Confere que todo id de responsável indicado existe entre os usuários ativos, antes de gravar —
 * sem isso, um id inválido só falharia como violação de chave estrangeira do SQLite, um erro
 * interno sem sentido para quem está preenchendo o formulário.
 */
export function validarMembros(
  membros: Partial<Record<AreaEquipeAvDTO, string | null>> | undefined,
  ativos: { id: string; nome: string }[],
): void {
  if (!membros) return;
  const idsValidos = new Set(ativos.map((usuario) => usuario.id));
  for (const id of Object.values(membros)) {
    if (id && !idsValidos.has(id)) {
      throw new ErroDeValidacao('Responsável indicado não existe ou está inativo.');
    }
  }
}

/**
 * Só quem tem a competência da área pode ser designado nela. Confere apenas as designações novas
 * (o que já estava na AV antes desta regra continua valendo).
 * @param escolhidos designações vindas da tela
 * @param atuais designações atuais da AV (vazio na criação)
 */
export async function validarCompetencias(
  escolhidos: Partial<Record<AreaEquipeAvDTO, string | null>> | undefined,
  atuais: Partial<Record<AreaEquipeAvDTO, string>>,
  ativos: { id: string; nome: string }[],
  perfis: Pick<RepositorioPerfisAv, 'obterPerfil'>,
): Promise<void> {
  for (const [area, id] of Object.entries(escolhidos ?? {}) as [AreaEquipeAvDTO, string | null][]) {
    if (!id || atuais[area] === id || area === 'comercial') continue;
    const competencias = (await perfis.obterPerfil(id))?.competencias ?? [];
    if (!competencias.includes(COMPETENCIA_POR_AREA[area])) {
      const nome = ativos.find((usuario) => usuario.id === id)?.nome ?? 'A pessoa escolhida';
      throw new ErroDeValidacao(`${nome} não tem a atribuição de ${ROTULO[area]}. Escolha outra pessoa ou ajuste em Usuários.`);
    }
  }
}
