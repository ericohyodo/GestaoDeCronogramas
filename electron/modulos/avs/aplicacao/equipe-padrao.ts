import type { AreaEquipeAvDTO } from '@contratos/avs.contrato';

// =====================================================================================================
// Equipe padrão de uma AV nova. O Comercial é sempre quem abre a AV; as demais áreas vêm da tabela
// av_equipe_padrao, configurada pelo administrador (Configurações das AVs). Semeada em 01/12/2026:
// Eng. Produto Gleidson (Fogões) / Érico (demais), Eng. Processo Leandro Cruz, PCP Thiago, Custo André Navarro,
// Embalagem Anderson. Um padrão cujo usuário foi desativado é ignorado (a área fica vazia).
// =====================================================================================================

type Usuario = { id: string; nome: string };

/** Áreas com padrão configurável (o Comercial não entra: é quem abre a AV). */
export const AREAS_COM_PADRAO = ['produto', 'processo', 'pcp', 'custo', 'embalagem'] as const;
export type AreaComPadrao = (typeof AREAS_COM_PADRAO)[number];

/** Um padrão configurado. `linha` vazia vale para todas as linhas; uma linha específica vence a geral. */
export interface PadraoDaArea {
  area: AreaComPadrao;
  linha: string;
  usuarioId: string;
}

/** Minúsculo e sem acento, para comparar linhas ("Fogões" = "fogoes"). */
export function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/**
 * Responsável padrão de uma área para a linha informada.
 * @param linha linha de produto (`null`/vazia = usa só o padrão geral)
 * @returns id do usuário (ativo), ou `null` sem padrão
 */
export function padraoDaArea(
  padroes: PadraoDaArea[],
  area: AreaComPadrao,
  linha: string | null,
  ativos: Usuario[],
): string | null {
  const ativo = (id: string | undefined) => (id && ativos.some((usuario) => usuario.id === id) ? id : null);
  const daArea = padroes.filter((padrao) => padrao.area === area);
  const linhaNormalizada = linha?.trim() ? normalizar(linha) : null;
  const especifico = linhaNormalizada ? daArea.find((padrao) => padrao.linha && normalizar(padrao.linha) === linhaNormalizada) : undefined;
  return ativo(especifico?.usuarioId) ?? ativo(daArea.find((padrao) => !padrao.linha)?.usuarioId);
}

/**
 * Eng. de Produto padrão para a linha de produto. Sem linha não há padrão: ele entra quando o Comercial
 * escolhe a linha (a linha decide entre o padrão específico e o geral).
 */
export function produtoPadraoDaLinha(linha: string | null, ativos: Usuario[], padroes: PadraoDaArea[]): string | null {
  if (!linha?.trim()) return null;
  return padraoDaArea(padroes, 'produto', linha, ativos);
}

/**
 * Equipe padrão de uma AV nova (só áreas com alguém).
 * @param criadorId quem está abrindo a AV (vira o Comercial)
 * @param linha linha de produto já conhecida na criação (AV de portfólio herda do item)
 */
export function equipePadrao(
  criadorId: string | null,
  linha: string | null,
  ativos: Usuario[],
  padroes: PadraoDaArea[],
): Partial<Record<AreaEquipeAvDTO, string>> {
  const equipe: Partial<Record<AreaEquipeAvDTO, string | null>> = {
    comercial: criadorId && ativos.some((usuario) => usuario.id === criadorId) ? criadorId : null,
    produto: produtoPadraoDaLinha(linha, ativos, padroes),
    processo: padraoDaArea(padroes, 'processo', linha, ativos),
    pcp: padraoDaArea(padroes, 'pcp', linha, ativos),
    custo: padraoDaArea(padroes, 'custo', linha, ativos),
    embalagem: padraoDaArea(padroes, 'embalagem', linha, ativos),
  };
  return Object.fromEntries(Object.entries(equipe).filter(([, id]) => id)) as Partial<Record<AreaEquipeAvDTO, string>>;
}

/**
 * Completa a equipe escolhida na tela com a padrão: o que a pessoa escolheu prevalece.
 * @returns membros finais (áreas vazias na tela recebem o padrão)
 */
export function completarComPadrao(
  escolhidos: Partial<Record<AreaEquipeAvDTO, string | null>> | undefined,
  padrao: Partial<Record<AreaEquipeAvDTO, string>>,
): Partial<Record<AreaEquipeAvDTO, string>> {
  const resultado: Partial<Record<AreaEquipeAvDTO, string>> = { ...padrao };
  for (const [area, id] of Object.entries(escolhidos ?? {}) as [AreaEquipeAvDTO, string | null][]) {
    if (id) resultado[area] = id;
  }
  return resultado;
}
