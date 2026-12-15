import type { BancoDeDados } from '../../../nucleo/infraestrutura/banco/conexao-sqlite';
import type {
  CodigoDeRedefinicao,
  RepositorioCodigos,
} from '../aplicacao/casos-de-uso/redefinir-por-codigo';

interface Linha {
  usuario_id: string;
  codigo_hash: string;
  expira_em: string;
  tentativas: number;
  criado_em: string;
}

/** Códigos de "esqueci minha senha" (tabela da migração 0060). */
export class RepositorioCodigosSqlite implements RepositorioCodigos {
  constructor(private readonly db: BancoDeDados) {}

  async obter(usuarioId: string): Promise<CodigoDeRedefinicao | null> {
    const linha = this.db.prepare('SELECT * FROM codigos_redefinicao WHERE usuario_id = ?').get(usuarioId) as Linha | undefined;
    if (!linha) return null;
    return {
      usuarioId: linha.usuario_id,
      codigoHash: linha.codigo_hash,
      expiraEm: new Date(linha.expira_em),
      tentativas: linha.tentativas,
      criadoEm: new Date(linha.criado_em),
    };
  }

  async salvar(codigo: CodigoDeRedefinicao): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO codigos_redefinicao (usuario_id, codigo_hash, expira_em, tentativas, criado_em)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (usuario_id) DO UPDATE SET
           codigo_hash = excluded.codigo_hash, expira_em = excluded.expira_em,
           tentativas = excluded.tentativas, criado_em = excluded.criado_em`,
      )
      .run(codigo.usuarioId, codigo.codigoHash, codigo.expiraEm.toISOString(), codigo.tentativas, codigo.criadoEm.toISOString());
  }

  async apagar(usuarioId: string): Promise<void> {
    this.db.prepare('DELETE FROM codigos_redefinicao WHERE usuario_id = ?').run(usuarioId);
  }
}
