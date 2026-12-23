import type { BancoDeDados } from '../../../nucleo/infraestrutura/banco/conexao-sqlite';
import type { FiltroDeNotificacoes, Notificacao, RepositorioNotificacoes } from '../dominio/notificacao';

interface LinhaNotificacao {
  id: string;
  usuario_id: string;
  tipo: string;
  titulo: string;
  mensagem: string;
  link: string | null;
  chave: string | null;
  criada_em: string;
  lida_em: string | null;
}

/** Parâmetros do filtro; as listas de tipos vão como JSON (lidas com `json_each`). */
interface ParametrosDoFiltro {
  usuario: string;
  desde: string | null;
  antesDe: string | null;
  tipos: string | null;
  excluidos: string | null;
  lida: number | null;
  texto: string | null;
}

const CONDICAO_DO_FILTRO = `
  usuario_id = @usuario
  AND (@desde IS NULL OR criada_em >= @desde)
  AND (@antesDe IS NULL OR criada_em < @antesDe)
  AND (@tipos IS NULL OR tipo IN (SELECT value FROM json_each(@tipos)))
  AND (@excluidos IS NULL OR tipo NOT IN (SELECT value FROM json_each(@excluidos)))
  AND (@lida IS NULL OR (lida_em IS NOT NULL) = @lida)
  AND (@texto IS NULL OR instr(lower(titulo || ' ' || mensagem), lower(@texto)) > 0)
`;

const paraEntidade = (linha: LinhaNotificacao): Notificacao => ({
  id: linha.id,
  usuarioId: linha.usuario_id,
  tipo: linha.tipo,
  titulo: linha.titulo,
  mensagem: linha.mensagem,
  link: linha.link,
  chave: linha.chave ?? null,
  criadaEm: new Date(linha.criada_em),
  lidaEm: linha.lida_em ? new Date(linha.lida_em) : null,
});

export class RepositorioNotificacoesSqlite implements RepositorioNotificacoes {
  private readonly sql;

  constructor(private readonly db: BancoDeDados) {
    this.sql = {
      // Só insere se o usuário existe: um destinatário excluído não derruba a operação que notificou.
      inserir: db.prepare<[LinhaNotificacao]>(`
        INSERT INTO notificacoes (id, usuario_id, tipo, titulo, mensagem, link, chave, criada_em, lida_em)
        SELECT @id, @usuario_id, @tipo, @titulo, @mensagem, @link, @chave, @criada_em, NULL
        WHERE EXISTS (SELECT 1 FROM usuarios WHERE id = @usuario_id)
          AND (@chave IS NULL OR NOT EXISTS (
            SELECT 1 FROM notificacoes WHERE usuario_id = @usuario_id AND tipo = @tipo AND chave = @chave
          ))
      `),
      listar: db.prepare<[string, number], LinhaNotificacao>(
        'SELECT * FROM notificacoes WHERE usuario_id = ? ORDER BY criada_em DESC LIMIT ?',
      ),
      filtrar: db.prepare<[ParametrosDoFiltro & { limite: number }], LinhaNotificacao>(
        `SELECT * FROM notificacoes WHERE ${CONDICAO_DO_FILTRO} ORDER BY criada_em DESC LIMIT @limite`,
      ),
      contarFiltradas: db
        .prepare<[ParametrosDoFiltro], number>(`SELECT COUNT(*) FROM notificacoes WHERE ${CONDICAO_DO_FILTRO}`)
        .pluck(),
      contar: db
        .prepare<[string], number>('SELECT COUNT(*) FROM notificacoes WHERE usuario_id = ? AND lida_em IS NULL')
        .pluck(),
      marcarLida: db.prepare<[string, string, string]>(
        'UPDATE notificacoes SET lida_em = ? WHERE id = ? AND usuario_id = ? AND lida_em IS NULL',
      ),
      marcarTodas: db.prepare<[string, string]>(
        'UPDATE notificacoes SET lida_em = ? WHERE usuario_id = ? AND lida_em IS NULL',
      ),
    };
  }

  async inserir(notificacoes: Notificacao[]): Promise<void> {
    this.db.transaction(() => {
      for (const n of notificacoes) {
        this.sql.inserir.run({
          id: n.id,
          usuario_id: n.usuarioId,
          tipo: n.tipo,
          titulo: n.titulo,
          mensagem: n.mensagem,
          link: n.link,
          chave: n.chave,
          criada_em: n.criadaEm.toISOString(),
          lida_em: null,
        });
      }
    })();
  }

  async listarDoUsuario(usuarioId: string, limite: number): Promise<Notificacao[]> {
    return this.sql.listar.all(usuarioId, limite).map(paraEntidade);
  }

  async filtrarDoUsuario(usuarioId: string, filtro: FiltroDeNotificacoes): Promise<{ itens: Notificacao[]; total: number }> {
    const parametros: ParametrosDoFiltro = {
      usuario: usuarioId,
      desde: filtro.desde?.toISOString() ?? null,
      antesDe: filtro.antesDe?.toISOString() ?? null,
      tipos: filtro.tipos ? JSON.stringify(filtro.tipos) : null,
      excluidos: filtro.tiposExcluidos ? JSON.stringify(filtro.tiposExcluidos) : null,
      lida: filtro.lida === null ? null : Number(filtro.lida),
      texto: filtro.texto,
    };
    return {
      itens: this.sql.filtrar.all({ ...parametros, limite: filtro.limite }).map(paraEntidade),
      total: this.sql.contarFiltradas.get(parametros) ?? 0,
    };
  }

  async contarNaoLidas(usuarioId: string): Promise<number> {
    return this.sql.contar.get(usuarioId) ?? 0;
  }

  async marcarLida(id: string, usuarioId: string, agora: Date): Promise<void> {
    this.sql.marcarLida.run(agora.toISOString(), id, usuarioId);
  }

  async marcarTodasLidas(usuarioId: string, agora: Date): Promise<void> {
    this.sql.marcarTodas.run(agora.toISOString(), usuarioId);
  }
}
