import type { AreaEquipe } from './area';
import type { Av } from './av';

/** Última alteração que alguém, sem ser o responsável, fez numa área da AV. */
export interface AlteracaoDeOutro {
  avId: string;
  area: AreaEquipe;
  usuarioId: string;
  alteradoEm: Date;
}

export interface RepositorioAlteracoesDeOutros {
  /** Grava a alteração; a anterior da mesma pessoa na mesma área é substituída. */
  registrar(alteracao: AlteracaoDeOutro): Promise<void>;
  /** Alterações da AV com o nome de quem alterou (mesmo inativo), da mais recente para a mais antiga. */
  listar(avId: string): Promise<(AlteracaoDeOutro & { usuarioNome: string })[]>;
}

/**
 * Quem responde pela área nesta AV. Sem responsável pela Embalagem, vale o do Eng. Produto.
 * @returns id do usuário, ou `undefined` quando ninguém foi designado
 */
export function responsavelDaArea(av: Av, area: AreaEquipe): string | undefined {
  return area === 'embalagem' ? (av.membros.embalagem ?? av.membros.produto) : av.membros[area];
}
