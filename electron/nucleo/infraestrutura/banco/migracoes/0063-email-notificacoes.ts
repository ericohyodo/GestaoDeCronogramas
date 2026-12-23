import type { Migracao } from '../migrador';

// Notificações por e-mail (etapa 2):
// - email_eventos: avisos que viram e-mail (atribuição, prazo, aprovação). Os de uma pessoa ficam juntos por
//   30 min a partir do primeiro e saem num e-mail só. `lote` é preenchido por um único PC (reserva atômica).
//   Avisos de rotina repetidos (mesmo tipo e chave) entram uma vez só, como no sino do app.
// - email_resumo_diario: um registro por dia útil; quem grava primeiro gera o resumo das 7h00 para todos.
export const migracao0063: Migracao = {
  versao: 63,
  nome: '0063-email-notificacoes',
  sql: `
    CREATE TABLE email_eventos (
      id         TEXT PRIMARY KEY,
      usuario_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
      categoria  TEXT NOT NULL CHECK (categoria IN ('atribuicao', 'prazo', 'aprovacao')),
      tipo       TEXT NOT NULL,
      titulo     TEXT NOT NULL,
      mensagem   TEXT NOT NULL,
      situacao   TEXT CHECK (situacao IN ('atrasada', 'vencendo', 'no_prazo')),
      chave      TEXT,
      criado_em  TEXT NOT NULL,
      lote       TEXT
    );
    CREATE UNIQUE INDEX ux_email_eventos_chave ON email_eventos (usuario_id, tipo, chave) WHERE chave IS NOT NULL;
    CREATE INDEX idx_email_eventos_lote ON email_eventos (lote, usuario_id, criado_em);

    CREATE TABLE email_resumo_diario (
      dia         TEXT PRIMARY KEY,
      iniciado_em TEXT NOT NULL,
      instancia   TEXT NOT NULL
    );
  `,
};
