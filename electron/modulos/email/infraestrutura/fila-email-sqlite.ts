// ─── Fila de saída de e-mails (email_saida_av / email_saida_projetos, migração 0065) ─────────

import type { BancoDeDados } from '../../../nucleo/infraestrutura/banco/conexao-sqlite';
import type { EmailDoLog, EmailReservado, FilaDeEmail, FiltroDoLog, NovoEmailNaFila, SegmentoEmailDTO } from '../aplicacao/portas';

/** Tabela de cada segmento: nome fixo no código (nunca vem da tela), por isso pode entrar no SQL. */
const TABELA_DO_SEGMENTO: Record<SegmentoEmailDTO, string> = {
  av: 'email_saida_av',
  projetos: 'email_saida_projetos',
};

interface LinhaDoLog {
  id: string;
  usuario_id: string | null;
  tipo: string;
  assunto: string;
  para: string;
  status: EmailDoLog['status'];
  tentativas: number;
  ultimo_erro: string | null;
  criado_em: string;
  enviado_em: string | null;
  corpo_html?: string;
}

const paraLog = (linha: LinhaDoLog): EmailDoLog => ({
  id: linha.id,
  usuarioId: linha.usuario_id,
  tipo: linha.tipo,
  assunto: linha.assunto,
  para: linha.para.split(';').filter(Boolean),
  status: linha.status,
  tentativas: linha.tentativas,
  ultimoErro: linha.ultimo_erro,
  criadoEm: new Date(linha.criado_em),
  enviadoEm: linha.enviado_em ? new Date(linha.enviado_em) : null,
  ...(linha.corpo_html !== undefined ? { html: linha.corpo_html } : {}),
});

const COLUNAS_DO_LOG = 'id, usuario_id, tipo, assunto, para, status, tentativas, ultimo_erro, criado_em, enviado_em';

interface ParametrosDoLog {
  usuario: string | null;
  desde: string | null;
  antesDe: string | null;
  tipo: string | null;
  status: string | null;
  para: string | null;
  texto: string | null;
}

// `para` guarda os endereços separados por ";": as bordas evitam casar pedaço de endereço.
const CONDICAO_DO_LOG = `
  (@usuario IS NULL OR usuario_id = @usuario)
  AND (@desde IS NULL OR criado_em >= @desde)
  AND (@antesDe IS NULL OR criado_em < @antesDe)
  AND (@tipo IS NULL OR tipo = @tipo)
  AND (@status IS NULL OR status = @status)
  AND (@para IS NULL OR instr(';' || lower(para) || ';', ';' || lower(@para) || ';') > 0)
  AND (@texto IS NULL OR instr(lower(assunto), lower(@texto)) > 0)
`;

interface LinhaReservada {
  id: string;
  tipo: string;
  tentativas: number;
  para: string;
  copia: string;
  assunto: string;
  corpo_html: string;
  corpo_texto: string;
}

const separar = (lista: string) => lista.split(';').filter(Boolean);

export class FilaEmailSqlite implements FilaDeEmail {
  private readonly sql;

  /** @param segmento AV ou Projetos: cada um tem a sua tabela */
  constructor(db: BancoDeDados, segmento: SegmentoEmailDTO) {
    const tabela = TABELA_DO_SEGMENTO[segmento];
    this.sql = {
      listar: db.prepare<[ParametrosDoLog & { limite: number }], LinhaDoLog>(
        `SELECT ${COLUNAS_DO_LOG} FROM ${tabela} WHERE ${CONDICAO_DO_LOG} ORDER BY criado_em DESC LIMIT @limite`,
      ),
      contarNoLog: db.prepare<[ParametrosDoLog], number>(`SELECT COUNT(*) FROM ${tabela} WHERE ${CONDICAO_DO_LOG}`).pluck(),
      destinatarios: db.prepare<[], string>(`SELECT DISTINCT para FROM ${tabela}`).pluck(),
      obter: db.prepare<[string], LinhaDoLog>(`SELECT ${COLUNAS_DO_LOG}, corpo_html FROM ${tabela} WHERE id = ?`),
      inserir: db.prepare(`
        INSERT INTO ${tabela} (id, usuario_id, para, copia, assunto, corpo_html, corpo_texto, tipo, proxima_tentativa_em, criado_em)
        VALUES (@id, @usuarioId, @para, @copia, @assunto, @html, @texto, @tipo, @criadoEm, @criadoEm)
      `),
      liberar: db.prepare<[string]>(`
        UPDATE ${tabela} SET status = 'pendente', reservado_por = NULL, reservado_em = NULL
        WHERE status = 'enviando' AND reservado_em < ?
      `),
      candidatos: db
        .prepare<[string, number], string>(`
          SELECT id FROM ${tabela}
          WHERE status = 'pendente' AND proxima_tentativa_em <= ?
          ORDER BY criado_em LIMIT ?
        `)
        .pluck(),
      // Reserva atômica: só um PC muda a linha de 'pendente' para 'enviando'.
      reservar: db.prepare<[string, string, string]>(`
        UPDATE ${tabela}
        SET status = 'enviando', reservado_por = ?, reservado_em = ?, tentativas = tentativas + 1
        WHERE id = ? AND status = 'pendente'
      `),
      ler: db.prepare<[string], LinhaReservada>(
        `SELECT id, tipo, tentativas, para, copia, assunto, corpo_html, corpo_texto FROM ${tabela} WHERE id = ?`,
      ),
      enviado: db.prepare<[string, string]>(`
        UPDATE ${tabela} SET status = 'enviado', enviado_em = ?, ultimo_erro = NULL, reservado_por = NULL
        WHERE id = ?
      `),
      falhou: db.prepare<[string | null, string, string | null, string]>(`
        UPDATE ${tabela}
        SET status = CASE WHEN ? IS NULL THEN 'erro' ELSE 'pendente' END,
            ultimo_erro = ?, proxima_tentativa_em = COALESCE(?, proxima_tentativa_em),
            reservado_por = NULL, reservado_em = NULL
        WHERE id = ?
      `),
      contar: db.prepare<[], { pendentes: number; comErro: number }>(`
        SELECT COALESCE(SUM(status IN ('pendente', 'enviando')), 0) AS pendentes,
               COALESCE(SUM(status = 'erro'), 0) AS comErro
        FROM ${tabela}
      `),
    };
  }

  async enfileirar(email: NovoEmailNaFila): Promise<void> {
    this.sql.inserir.run({
      id: email.id,
      usuarioId: email.usuarioId ?? null,
      para: email.mensagem.para.join(';'),
      copia: email.mensagem.copia.join(';'),
      assunto: email.mensagem.assunto,
      html: email.mensagem.html,
      texto: email.mensagem.texto,
      tipo: email.tipo,
      criadoEm: email.criadoEm.toISOString(),
    });
  }

  async liberarReservasVencidas(reservadasAntesDe: Date): Promise<number> {
    return this.sql.liberar.run(reservadasAntesDe.toISOString()).changes;
  }

  async reservar(instancia: string, agora: Date, limite: number): Promise<EmailReservado[]> {
    const quando = agora.toISOString();
    const reservados: EmailReservado[] = [];
    for (const id of this.sql.candidatos.all(quando, limite)) {
      if (this.sql.reservar.run(instancia, quando, id).changes !== 1) continue; // outro PC pegou antes
      const linha = this.sql.ler.get(id);
      if (!linha) continue;
      reservados.push({
        id: linha.id,
        tipo: linha.tipo,
        tentativas: linha.tentativas,
        mensagem: {
          para: separar(linha.para),
          copia: separar(linha.copia),
          assunto: linha.assunto,
          html: linha.corpo_html,
          texto: linha.corpo_texto,
        },
      });
    }
    return reservados;
  }

  async marcarEnviado(id: string, em: Date): Promise<void> {
    this.sql.enviado.run(em.toISOString(), id);
  }

  async marcarFalha(id: string, erro: string, proximaTentativaEm: Date | null): Promise<void> {
    const proxima = proximaTentativaEm?.toISOString() ?? null;
    this.sql.falhou.run(proxima, erro.slice(0, 500), proxima, id);
  }

  async contar(): Promise<{ pendentes: number; comErro: number }> {
    return this.sql.contar.get() ?? { pendentes: 0, comErro: 0 };
  }

  async listar(filtro: FiltroDoLog): Promise<{ itens: EmailDoLog[]; total: number }> {
    const parametros: ParametrosDoLog = {
      usuario: filtro.usuarioId,
      desde: filtro.desde?.toISOString() ?? null,
      antesDe: filtro.antesDe?.toISOString() ?? null,
      tipo: filtro.tipo ?? null,
      status: filtro.status ?? null,
      para: filtro.para ?? null,
      texto: filtro.texto ?? null,
    };
    return {
      itens: this.sql.listar.all({ ...parametros, limite: filtro.limite }).map(paraLog),
      total: this.sql.contarNoLog.get(parametros) ?? 0,
    };
  }

  async listarDestinatarios(): Promise<string[]> {
    return [...new Set(this.sql.destinatarios.all().flatMap(separar))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }

  async obter(id: string): Promise<EmailDoLog | null> {
    const linha = this.sql.obter.get(id);
    return linha ? paraLog(linha) : null;
  }
}
