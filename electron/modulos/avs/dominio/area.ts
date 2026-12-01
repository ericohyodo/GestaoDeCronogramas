// Vocabulário próprio do domínio de AVs — não importa de `contratos` (a camada de domínio não
// conhece DTOs; a conversão acontece na camada de aplicação, em `mapeador-dto.ts`).
export const AREAS_AV = ['comercial', 'produto', 'processo', 'pcp', 'custo'] as const;
export type Area = (typeof AREAS_AV)[number];

/**
 * Quem pode ser designado numa AV: as áreas do fluxo mais a Embalagem, que não é etapa do fluxo — é o
 * responsável pelo bloco Embalagem da estrutura do produto (escolhido entre quem tem a competência Produto).
 */
export const AREAS_EQUIPE = [...AREAS_AV, 'embalagem'] as const;
export type AreaEquipe = (typeof AREAS_EQUIPE)[number];
