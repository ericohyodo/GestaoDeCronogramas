import type { Migracao } from '../migrador';

// Exclusão de AV: etapa final "Excluída" e o registro da justificativa, de quem excluiu e da etapa em que a AV
// estava (para o administrador restaurar). Nenhum dado da AV é apagado.
// Cenários de markup da Finalização Comercial: percentual sobre o custo por peça; no máximo um escolhido por AV.
export const migracao0076: Migracao = {
  versao: 76,
  nome: '0076-exclusao-de-av-e-cenarios-de-markup',
  sql: `
    INSERT INTO etapas_av (numero, chave, nome, area, terminal) VALUES (12, 'excluida', 'Excluída', NULL, 1);

    CREATE TABLE av_exclusoes (
      av_id         TEXT PRIMARY KEY REFERENCES av(id) ON DELETE CASCADE,
      justificativa TEXT NOT NULL,
      etapa_origem  INTEGER NOT NULL REFERENCES etapas_av(numero),
      excluida_por  TEXT NOT NULL REFERENCES usuarios(id),
      excluida_em   TEXT NOT NULL
    );

    CREATE TABLE av_cenarios_markup (
      id        TEXT PRIMARY KEY,
      av_id     TEXT NOT NULL REFERENCES av(id) ON DELETE CASCADE,
      ordem     INTEGER NOT NULL,
      nome      TEXT NOT NULL,
      markup    REAL NOT NULL CHECK (markup >= 0),
      escolhido INTEGER NOT NULL DEFAULT 0 CHECK (escolhido IN (0, 1))
    );
    CREATE INDEX idx_av_cenarios_markup_av ON av_cenarios_markup (av_id, ordem);
    CREATE UNIQUE INDEX idx_av_cenarios_markup_escolhido ON av_cenarios_markup (av_id) WHERE escolhido = 1;
  `,
};
