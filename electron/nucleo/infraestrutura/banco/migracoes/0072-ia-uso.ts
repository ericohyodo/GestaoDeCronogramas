import type { Migracao } from '../migrador';

// Registro de uso da IA (0.17.0): uma linha por chamada, com função, modelo, tokens e custo estimado, para
// acompanhar o gasto do mês nas Configurações. Não guarda o conteúdo das perguntas nem das respostas.
// Quem chamou fica nulo se o usuário for excluído: o gasto continua contando.
export const migracao0072: Migracao = {
  versao: 72,
  nome: '0072-ia-uso',
  sql: `
    CREATE TABLE ia_uso (
      id                   TEXT PRIMARY KEY,
      data                 TEXT NOT NULL,
      usuario_id           TEXT REFERENCES usuarios(id) ON DELETE SET NULL,
      funcao               TEXT NOT NULL,
      modelo               TEXT NOT NULL,
      tokens_entrada       INTEGER NOT NULL DEFAULT 0,
      tokens_cache_leitura INTEGER NOT NULL DEFAULT 0,
      tokens_cache_escrita INTEGER NOT NULL DEFAULT 0,
      tokens_saida         INTEGER NOT NULL DEFAULT 0,
      custo_estimado_usd   REAL
    );
    CREATE INDEX idx_ia_uso_data ON ia_uso (data);
  `,
};
