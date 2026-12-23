import type { Migracao } from '../migrador';

// PCP (decisões de 10/12/2026, versão 0.15.0):
// - Eficiência própria do PCP em cada carga (vazia = a da Eng. Processo) e lista das máquinas já avisadas por
//   estouro de 3 turnos (JSON), para avisar só estouro novo.
// - Layout da fábrica sai do PCP e vai para a Eng. Processo: anexos `pcp` viram `processo` (hoje o único uso
//   de anexos do PCP é o layout) e a declaração "sem alterações" é copiada. A coluna antiga do PCP fica sem uso.
// - E-mail: categoria `alerta` (estouro de capacidade). SQLite não altera CHECK: a tabela de eventos de AV é
//   recriada com os mesmos dados e índices.
export const migracao0066: Migracao = {
  versao: 66,
  nome: '0066-pcp-eficiencia-layout-alertas',
  sql: `
    ALTER TABLE av_pcp_cargas ADD COLUMN eficiencia REAL;
    ALTER TABLE av_secao_pcp ADD COLUMN estouros_avisados TEXT;
    ALTER TABLE av_secao_processo ADD COLUMN layout_sem_alteracoes INTEGER NOT NULL DEFAULT 0;

    UPDATE av_anexos SET secao = 'processo' WHERE secao = 'pcp';
    INSERT INTO av_secao_processo (av_id, layout_sem_alteracoes)
      SELECT av_id, 1 FROM av_secao_pcp WHERE layout_sem_alteracoes = 1
      ON CONFLICT(av_id) DO UPDATE SET layout_sem_alteracoes = 1;

    CREATE TABLE email_eventos_av_nova (
      id         TEXT PRIMARY KEY,
      usuario_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
      categoria  TEXT NOT NULL CHECK (categoria IN ('atribuicao', 'prazo', 'aprovacao', 'alerta')),
      tipo       TEXT NOT NULL,
      titulo     TEXT NOT NULL,
      mensagem   TEXT NOT NULL,
      situacao   TEXT CHECK (situacao IN ('atrasada', 'vencendo', 'no_prazo')),
      chave      TEXT,
      criado_em  TEXT NOT NULL,
      lote       TEXT
    );
    INSERT INTO email_eventos_av_nova (id, usuario_id, categoria, tipo, titulo, mensagem, situacao, chave, criado_em, lote)
      SELECT id, usuario_id, categoria, tipo, titulo, mensagem, situacao, chave, criado_em, lote FROM email_eventos_av;
    DROP TABLE email_eventos_av;
    ALTER TABLE email_eventos_av_nova RENAME TO email_eventos_av;
    CREATE UNIQUE INDEX ux_email_eventos_av_chave ON email_eventos_av (usuario_id, tipo, chave) WHERE chave IS NOT NULL;
    CREATE INDEX idx_email_eventos_av_lote ON email_eventos_av (lote, usuario_id, criado_em);
  `,
};
