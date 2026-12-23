import type { BancoDeDados } from '../../../nucleo/infraestrutura/banco/conexao-sqlite';
import type { AreaEquipe } from '../dominio/area';
import type { AlteracaoDeOutro, RepositorioAlteracoesDeOutros } from '../dominio/alteracao-de-outro';

interface LinhaAlteracao {
  av_id: string;
  area: AreaEquipe;
  usuario_id: string;
  alterado_em: string;
}

/** Alterações feitas por quem não é o responsável da área (tabela `av_alteracoes_de_outros`). */
export class RepositorioAlteracoesDeOutrosSqlite implements RepositorioAlteracoesDeOutros {
  private readonly sql;

  constructor(db: BancoDeDados) {
    this.sql = {
      registrar: db.prepare<[LinhaAlteracao]>(`
        INSERT INTO av_alteracoes_de_outros (av_id, area, usuario_id, alterado_em)
        VALUES (@av_id, @area, @usuario_id, @alterado_em)
        ON CONFLICT (av_id, area, usuario_id) DO UPDATE SET alterado_em = excluded.alterado_em
      `),
      listar: db.prepare<[string], LinhaAlteracao & { usuario_nome: string }>(`
        SELECT a.*, u.nome AS usuario_nome
        FROM av_alteracoes_de_outros a JOIN usuarios u ON u.id = a.usuario_id
        WHERE a.av_id = ?
        ORDER BY a.alterado_em DESC
      `),
    };
  }

  async registrar(alteracao: AlteracaoDeOutro): Promise<void> {
    this.sql.registrar.run({
      av_id: alteracao.avId,
      area: alteracao.area,
      usuario_id: alteracao.usuarioId,
      alterado_em: alteracao.alteradoEm.toISOString(),
    });
  }

  async listar(avId: string): Promise<(AlteracaoDeOutro & { usuarioNome: string })[]> {
    return this.sql.listar.all(avId).map((linha) => ({
      avId: linha.av_id,
      area: linha.area,
      usuarioId: linha.usuario_id,
      usuarioNome: linha.usuario_nome,
      alteradoEm: new Date(linha.alterado_em),
    }));
  }
}
