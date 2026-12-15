import type { Migracao } from '../migrador';

// Proposta Ferkoda de design (aba Produto): quando o desenho do cliente precisa mudar por causa dos nossos
// processos, o Eng. Produto anexa a versão Ferkoda, justifica as alterações e envia para aprovação do
// Comercial. Enquanto não for aprovada, a AV não sai da etapa de Eng. Produto.
export const migracao0062: Migracao = {
  versao: 62,
  nome: '0062-proposta-design-ferkoda',
  sql: `
    CREATE TABLE av_proposta_design (
      av_id             TEXT PRIMARY KEY REFERENCES av(id) ON DELETE CASCADE,
      ha_proposta       INTEGER NOT NULL DEFAULT 0,
      justificativa     TEXT,
      status            TEXT NOT NULL DEFAULT 'rascunho'
                        CHECK (status IN ('rascunho', 'pendente', 'aprovada', 'reprovada')),
      enviada_em        TEXT,
      enviada_por       TEXT REFERENCES usuarios(id),
      decidida_em       TEXT,
      decidida_por      TEXT REFERENCES usuarios(id),
      motivo_reprovacao TEXT,
      atualizado_em     TEXT NOT NULL
    );
  `,
};
