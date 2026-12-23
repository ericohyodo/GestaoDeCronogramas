import type { Migracao } from '../migrador';

// Desenhos por código (0.24.0): nas AVs de múltiplos itens e de conjunto, cada anexo, aceite do desenho do cliente e
// proposta Ferkoda de design pertence a um código. `desenho` guarda a chave (id do item, chave do componente, ou vazio
// para o conjunto e para as AVs de item único). O que já existe fica com a chave vazia; nada é apagado.
export const migracao0079: Migracao = {
  versao: 79,
  nome: '0079-avs-desenhos-por-codigo',
  sql: `
    ALTER TABLE av_anexos ADD COLUMN desenho TEXT NOT NULL DEFAULT '';

    -- A chave primária passa de "uma proposta por AV" para "uma por AV e desenho": o SQLite exige recriar a tabela.
    CREATE TABLE av_proposta_design_nova (
      av_id              TEXT NOT NULL REFERENCES av(id) ON DELETE CASCADE,
      desenho            TEXT NOT NULL DEFAULT '',
      ha_proposta        INTEGER NOT NULL DEFAULT 0,
      justificativa      TEXT,
      status             TEXT NOT NULL DEFAULT 'rascunho'
                         CHECK (status IN ('rascunho', 'pendente', 'aprovada', 'reprovada')),
      enviada_em         TEXT,
      enviada_por        TEXT REFERENCES usuarios(id),
      decidida_em        TEXT,
      decidida_por       TEXT REFERENCES usuarios(id),
      motivo_reprovacao  TEXT,
      desenho_aceito_em  TEXT,
      desenho_aceito_por TEXT REFERENCES usuarios(id),
      atualizado_em      TEXT NOT NULL,
      PRIMARY KEY (av_id, desenho)
    );
    INSERT INTO av_proposta_design_nova (av_id, desenho, ha_proposta, justificativa, status, enviada_em, enviada_por,
      decidida_em, decidida_por, motivo_reprovacao, desenho_aceito_em, desenho_aceito_por, atualizado_em)
    SELECT av_id, '', ha_proposta, justificativa, status, enviada_em, enviada_por, decidida_em, decidida_por,
      motivo_reprovacao, desenho_aceito_em, desenho_aceito_por, atualizado_em
    FROM av_proposta_design;
    DROP TABLE av_proposta_design;
    ALTER TABLE av_proposta_design_nova RENAME TO av_proposta_design;
  `,
};
