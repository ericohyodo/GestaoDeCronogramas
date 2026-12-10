import type { Migracao } from '../migrador';

// Verificações das AVs (versão 0.16.0):
// - av_verificacao_config: tolerâncias ajustáveis pelo administrador (chave/valor). Vazia de propósito: o código
//   usa os padrões quando a chave não existe, e assim um padrão novo não exige migração.
// - av_alertas_justificados: o motivo dado para seguir com um alerta de atenção. Vale enquanto a assinatura
//   (os valores medidos) for a mesma; se o valor mudar, é preciso justificar de novo.
export const migracao0070: Migracao = {
  versao: 70,
  nome: '0070-av-verificacoes',
  sql: `
    CREATE TABLE av_verificacao_config (
      chave TEXT PRIMARY KEY,
      valor REAL NOT NULL
    );

    CREATE TABLE av_alertas_justificados (
      av_id          TEXT NOT NULL REFERENCES av(id) ON DELETE CASCADE,
      chave          TEXT NOT NULL,
      assinatura     TEXT NOT NULL,
      motivo         TEXT NOT NULL,
      usuario_id     TEXT REFERENCES usuarios(id),
      justificado_em TEXT NOT NULL,
      PRIMARY KEY (av_id, chave)
    );
  `,
};
