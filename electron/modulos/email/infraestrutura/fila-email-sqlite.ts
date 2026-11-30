// ─── Fila de saída de e-mails (tabela email_saida) ────────────────────────────────────────────

import type { BancoDeDados } from '../../../nucleo/infraestrutura/banco/conexao-sqlite';
import type { EmailReservado, FilaDeEmail, NovoEmailNaFila } from '../aplicacao/portas';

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

  constructor(db: BancoDeDados) {
    this.sql = {
      inserir: db.prepare(`
        INSERT INTO email_saida (id, para, copia, assunto, corpo_html, corpo_texto, tipo, proxima_tentativa_em, criado_em)
        VALUES (@id, @para, @copia, @assunto, @html, @texto, @tipo, @criadoEm, @criadoEm)
      `),
      liberar: db.prepare<[string]>(`
        UPDATE email_saida SET status = 'pendente', reservado_por = NULL, reservado_em = NULL
        WHERE status = 'enviando' AND reservado_em < ?
      `),
      candidatos: db
        .prepare<[string, number], string>(`
          SELECT id FROM email_saida
          WHERE status = 'pendente' AND proxima_tentativa_em <= ?
          ORDER BY criado_em LIMIT ?
        `)
        .pluck(),
      // Reserva atômica: só um PC muda a linha de 'pendente' para 'enviando'.
      reservar: db.prepare<[string, string, string]>(`
        UPDATE email_saida
        SET status = 'enviando', reservado_por = ?, reservado_em = ?, tentativas = tentativas + 1
        WHERE id = ? AND status = 'pendente'
      `),
      ler: db.prepare<[string], LinhaReservada>(
        'SELECT id, tipo, tentativas, para, copia, assunto, corpo_html, corpo_texto FROM email_saida WHERE id = ?',
      ),
      enviado: db.prepare<[string, string]>(`
        UPDATE email_saida SET status = 'enviado', enviado_em = ?, ultimo_erro = NULL, reservado_por = NULL
        WHERE id = ?
      `),
      falhou: db.prepare<[string | null, string, string | null, string]>(`
        UPDATE email_saida
        SET status = CASE WHEN ? IS NULL THEN 'erro' ELSE 'pendente' END,
            ultimo_erro = ?, proxima_tentativa_em = COALESCE(?, proxima_tentativa_em),
            reservado_por = NULL, reservado_em = NULL
        WHERE id = ?
      `),
      contar: db.prepare<[], { pendentes: number; comErro: number }>(`
        SELECT COALESCE(SUM(status IN ('pendente', 'enviando')), 0) AS pendentes,
               COALESCE(SUM(status = 'erro'), 0) AS comErro
        FROM email_saida
      `),
    };
  }

  async enfileirar(email: NovoEmailNaFila): Promise<void> {
    this.sql.inserir.run({
      id: email.id,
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
}
