import type { Migracao } from '../migrador';

// "Esqueci minha senha": código de 6 dígitos enviado ao e-mail cadastrado. Só o hash do código é guardado;
// um código por usuário (um pedido novo substitui o anterior), com validade e limite de tentativas.
export const migracao0060: Migracao = {
  versao: 60,
  nome: '0060-codigos-de-redefinicao',
  sql: `
    CREATE TABLE codigos_redefinicao (
      usuario_id  TEXT PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
      codigo_hash TEXT NOT NULL,
      expira_em   TEXT NOT NULL,
      tentativas  INTEGER NOT NULL DEFAULT 0,
      criado_em   TEXT NOT NULL
    );
  `,
};
