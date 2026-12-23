import type { Migracao } from '../migrador';

// Mensagens entre usuários (chat um a um), com vínculo opcional a uma AV e prints gravados em arquivo.
// `email_em`: quando a mensagem não lida entrou no aviso por e-mail (cada uma é avisada uma vez só).
// `av_numero` fica gravado para a mensagem continuar dizendo de qual AV falava.
export const migracao0077: Migracao = {
  versao: 77,
  nome: '0077-mensagens',
  sql: `
    CREATE TABLE mensagens (
      id              TEXT PRIMARY KEY,
      remetente_id    TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
      destinatario_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
      texto           TEXT NOT NULL,
      av_id           TEXT REFERENCES av(id) ON DELETE SET NULL,
      av_numero       TEXT,
      criada_em       TEXT NOT NULL,
      lida_em         TEXT,
      email_em        TEXT,
      CHECK (remetente_id <> destinatario_id)
    );
    CREATE INDEX idx_mensagens_enviadas ON mensagens (remetente_id, destinatario_id, criada_em);
    CREATE INDEX idx_mensagens_recebidas ON mensagens (destinatario_id, remetente_id, criada_em);
    CREATE INDEX idx_mensagens_nao_lidas ON mensagens (criada_em) WHERE lida_em IS NULL AND email_em IS NULL;

    CREATE TABLE mensagem_imagens (
      id               TEXT PRIMARY KEY,
      mensagem_id      TEXT NOT NULL REFERENCES mensagens(id) ON DELETE CASCADE,
      ordem            INTEGER NOT NULL,
      nome_arquivo     TEXT NOT NULL,
      pasta            TEXT NOT NULL,
      nome_armazenado  TEXT NOT NULL,
      tipo_mime        TEXT NOT NULL,
      tamanho_bytes    INTEGER NOT NULL
    );
    CREATE INDEX idx_mensagem_imagens_mensagem ON mensagem_imagens (mensagem_id, ordem);
  `,
};
