import type { Migracao } from '../migrador';

// Notificações por e-mail (etapa 1 — motor):
// - email_configuracao: servidor SMTP, remetente e credenciais (senha cifrada), chave/valor.
// - email_saida: fila de saída. Vários PCs abrem o app; cada e-mail é reservado por um só
//   (UPDATE ... WHERE status = 'pendente') antes do envio, para não sair em duplicidade.
export const migracao0059: Migracao = {
  versao: 59,
  nome: '0059-email',
  sql: `
    CREATE TABLE email_configuracao (
      chave TEXT PRIMARY KEY,
      valor TEXT NOT NULL
    );

    CREATE TABLE email_saida (
      id TEXT PRIMARY KEY,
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

    CREATE INDEX idx_email_saida_fila ON email_saida (status, proxima_tentativa_em);
  `,
};
