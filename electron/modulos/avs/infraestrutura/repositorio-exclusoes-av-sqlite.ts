import type { BancoDeDados } from '../../../nucleo/infraestrutura/banco/conexao-sqlite';
import type { ExclusaoAv, RepositorioExclusoesAv } from '../dominio/exclusao-av';

interface LinhaExclusao {
  av_id: string;
  justificativa: string;
  etapa_origem: number;
  excluida_por: string;
  excluida_em: string;
}

/** Converte a linha do banco na exclusão do domínio. */
const paraExclusao = (linha: LinhaExclusao): ExclusaoAv => ({
  avId: linha.av_id,
  justificativa: linha.justificativa,
  etapaOrigem: linha.etapa_origem,
  excluidaPor: linha.excluida_por,
  excluidaEm: new Date(linha.excluida_em),
});

/** AVs excluídas (tabela `av_exclusoes`). */
export class RepositorioExclusoesAvSqlite implements RepositorioExclusoesAv {
  private readonly sql;

  constructor(db: BancoDeDados) {
    this.sql = {
      obter: db.prepare<[string], LinhaExclusao>('SELECT * FROM av_exclusoes WHERE av_id = ?'),
      listar: db.prepare<[], LinhaExclusao>('SELECT * FROM av_exclusoes ORDER BY excluida_em DESC'),
      registrar: db.prepare<[LinhaExclusao]>(`
        INSERT INTO av_exclusoes (av_id, justificativa, etapa_origem, excluida_por, excluida_em)
        VALUES (@av_id, @justificativa, @etapa_origem, @excluida_por, @excluida_em)
      `),
      remover: db.prepare<[string]>('DELETE FROM av_exclusoes WHERE av_id = ?'),
    };
  }

  async obter(avId: string): Promise<ExclusaoAv | null> {
    const linha = this.sql.obter.get(avId);
    return linha ? paraExclusao(linha) : null;
  }

  async listar(): Promise<ExclusaoAv[]> {
    return this.sql.listar.all().map(paraExclusao);
  }

  async registrar(exclusao: ExclusaoAv): Promise<void> {
    this.sql.registrar.run({
      av_id: exclusao.avId,
      justificativa: exclusao.justificativa,
      etapa_origem: exclusao.etapaOrigem,
      excluida_por: exclusao.excluidaPor,
      excluida_em: exclusao.excluidaEm.toISOString(),
    });
  }

  async remover(avId: string): Promise<void> {
    this.sql.remover.run(avId);
  }
}
