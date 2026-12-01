import type { AreaAvDTO } from '@contratos/avs.contrato';

// =====================================================================================================
// Equipe multifuncional padrão de uma AV nova (combinado com o Érico em 27/11/2026):
// - Comercial: quem abriu a AV;
// - Eng. Produto: Gleidson quando a linha é Fogões; nas demais linhas, Érico;
// - PCP: Thiago; Mapa de Custo: André Navarro.
// As pessoas são achadas pelo nome entre os usuários ativos. Nome não encontrado (ou ambíguo, ex.: dois
// "Thiago") deixa a área sem ninguém — nunca designa a pessoa errada. Quem abre a AV pode trocar tudo.
// =====================================================================================================

type Usuario = { id: string; nome: string };

/** Nomes procurados (sem acento, minúsculos); todas as palavras precisam aparecer no nome do usuário. */
const NOMES_PADRAO = {
  produtoFogoes: 'gleidson',
  produtoDemais: 'erico',
  pcp: 'thiago',
  custo: 'andre navarro',
} as const;

const LINHA_FOGOES = 'fogoes';

/** Minúsculo e sem acento, para comparar nomes e linhas. */
function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/**
 * Acha um único usuário ativo cujo nome contém todas as palavras procuradas.
 * @returns o id, ou `null` se ninguém (ou mais de um) casar
 */
export function acharUsuarioPorNome(ativos: Usuario[], procurado: string): string | null {
  const palavras = normalizar(procurado).split(/\s+/);
  const encontrados = ativos.filter((usuario) => {
    const nome = normalizar(usuario.nome).split(/\s+/);
    return palavras.every((palavra) => nome.includes(palavra));
  });
  return encontrados.length === 1 ? encontrados[0]!.id : null;
}

/**
 * Eng. de Produto padrão para a linha de produto.
 * @param linha linha da aba Comercial (`null` = ainda não escolhida)
 * @returns id do usuário, ou `null` sem linha ou sem usuário correspondente
 */
export function produtoPadraoDaLinha(linha: string | null, ativos: Usuario[]): string | null {
  if (!linha?.trim()) return null;
  const nome = normalizar(linha) === LINHA_FOGOES ? NOMES_PADRAO.produtoFogoes : NOMES_PADRAO.produtoDemais;
  return acharUsuarioPorNome(ativos, nome);
}

/**
 * Equipe padrão de uma AV nova (só áreas com alguém encontrado).
 * @param criadorId quem está abrindo a AV (vira o Comercial)
 * @param linha linha de produto já conhecida na criação (AV de portfólio herda do item)
 */
export function equipePadrao(
  criadorId: string | null,
  linha: string | null,
  ativos: Usuario[],
): Partial<Record<AreaAvDTO, string>> {
  const equipe: Partial<Record<AreaAvDTO, string | null>> = {
    comercial: criadorId && ativos.some((usuario) => usuario.id === criadorId) ? criadorId : null,
    produto: produtoPadraoDaLinha(linha, ativos),
    pcp: acharUsuarioPorNome(ativos, NOMES_PADRAO.pcp),
    custo: acharUsuarioPorNome(ativos, NOMES_PADRAO.custo),
  };
  return Object.fromEntries(Object.entries(equipe).filter(([, id]) => id)) as Partial<Record<AreaAvDTO, string>>;
}

/**
 * Completa a equipe escolhida na tela com a padrão: o que a pessoa escolheu prevalece.
 * @returns membros finais (áreas vazias na tela recebem o padrão)
 */
export function completarComPadrao(
  escolhidos: Partial<Record<AreaAvDTO, string | null>> | undefined,
  padrao: Partial<Record<AreaAvDTO, string>>,
): Partial<Record<AreaAvDTO, string>> {
  const resultado: Partial<Record<AreaAvDTO, string>> = { ...padrao };
  for (const [area, id] of Object.entries(escolhidos ?? {}) as [AreaAvDTO, string | null][]) {
    if (id) resultado[area] = id;
  }
  return resultado;
}
