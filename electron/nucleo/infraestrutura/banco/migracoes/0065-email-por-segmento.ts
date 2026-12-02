import type { Migracao } from '../migrador';

// E-mails separados por segmento (decisão de 02/12/2026): AV (AVs e SDs) e Projetos (atividades de projeto)
// têm fila de saída, avisos e controle do resumo diário em tabelas próprias. `email_saida_*` guarda também
// quem recebe (`usuario_id`), para o log de enviados de cada módulo. As tabelas antigas (0059/0063) ficam
// só como histórico.
export const migracao0065: Migracao = {
  versao: 65,
  nome: '0065-email-por-segmento',
  sql: `
    CREATE TABLE email_saida_av (
      id TEXT PRIMARY KEY,
      usuario_id TEXT,
      para TEXT NOT NULL,
      copia TEXT NOT NULL DEFAULT '',
      assunto TEXT NOT NULL,
      corpo_html TEXT NOT NULL,
      corpo_texto TEXT NOT NULL,
      tipo TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pendente'
        CHECK (status IN ('pendente', 'enviando', 'enviado', 'erro')),
      tentativas INTEGER NOT NULL DEFAULT 0,
      proxima_tentativa_em TEXT NOT NULL,
      reservado_por TEXT,
      reservado_em TEXT,
      ultimo_erro TEXT,
      criado_em TEXT NOT NULL,
      enviado_em TEXT
    );
    CREATE INDEX idx_email_saida_av_fila ON email_saida_av (status, proxima_tentativa_em);
    CREATE INDEX idx_email_saida_av_log ON email_saida_av (usuario_id, criado_em);

    CREATE TABLE email_eventos_av (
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
    CREATE UNIQUE INDEX ux_email_eventos_av_chave ON email_eventos_av (usuario_id, tipo, chave) WHERE chave IS NOT NULL;
    CREATE INDEX idx_email_eventos_av_lote ON email_eventos_av (lote, usuario_id, criado_em);

    CREATE TABLE email_resumo_diario_av (
      dia         TEXT PRIMARY KEY,
      iniciado_em TEXT NOT NULL,
      instancia   TEXT NOT NULL
    );
    INSERT INTO email_resumo_diario_av SELECT dia, iniciado_em, instancia FROM email_resumo_diario;

    CREATE TABLE email_saida_projetos (
      id TEXT PRIMARY KEY,
      usuario_id TEXT,
      para TEXT NOT NULL,
      copia TEXT NOT NULL DEFAULT '',
      assunto TEXT NOT NULL,
      corpo_html TEXT NOT NULL,
      corpo_texto TEXT NOT NULL,
      tipo TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pendente'
        CHECK (status IN ('pendente', 'enviando', 'enviado', 'erro')),
      tentativas INTEGER NOT NULL DEFAULT 0,
      proxima_tentativa_em TEXT NOT NULL,
      reservado_por TEXT,
      reservado_em TEXT,
      ultimo_erro TEXT,
      criado_em TEXT NOT NULL,
      enviado_em TEXT
    );
    CREATE INDEX idx_email_saida_projetos_fila ON email_saida_projetos (status, proxima_tentativa_em);
    CREATE INDEX idx_email_saida_projetos_log ON email_saida_projetos (usuario_id, criado_em);

    CREATE TABLE email_eventos_projetos (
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
    CREATE UNIQUE INDEX ux_email_eventos_projetos_chave ON email_eventos_projetos (usuario_id, tipo, chave) WHERE chave IS NOT NULL;
    CREATE INDEX idx_email_eventos_projetos_lote ON email_eventos_projetos (lote, usuario_id, criado_em);

    CREATE TABLE email_resumo_diario_projetos (
      dia         TEXT PRIMARY KEY,
      iniciado_em TEXT NOT NULL,
      instancia   TEXT NOT NULL
    );
    INSERT INTO email_resumo_diario_projetos SELECT dia, iniciado_em, instancia FROM email_resumo_diario;

    -- Avisos ainda não agrupados vão para o segmento do tipo (tarefa.* = Projetos; o resto = AV).
    INSERT INTO email_eventos_projetos SELECT * FROM email_eventos WHERE lote IS NULL AND tipo LIKE 'tarefa.%';
    INSERT INTO email_eventos_av SELECT * FROM email_eventos WHERE lote IS NULL AND tipo NOT LIKE 'tarefa.%';
    DELETE FROM email_eventos WHERE lote IS NULL;

    -- E-mails antigos (consolidados) ainda não enviados saem pela fila de AV; o histórico fica em email_saida.
    INSERT INTO email_saida_av (id, para, copia, assunto, corpo_html, corpo_texto, tipo, status, tentativas,
      proxima_tentativa_em, ultimo_erro, criado_em)
    SELECT id, para, copia, assunto, corpo_html, corpo_texto, tipo, 'pendente', tentativas,
      proxima_tentativa_em, ultimo_erro, criado_em
    FROM email_saida WHERE status IN ('pendente', 'enviando');
    DELETE FROM email_saida WHERE status IN ('pendente', 'enviando');
  `,
};
