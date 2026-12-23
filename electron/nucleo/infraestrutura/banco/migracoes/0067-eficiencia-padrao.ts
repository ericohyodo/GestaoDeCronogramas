import type { Migracao } from '../migrador';

// Eficiência padrão (decisão de 10/12/2026, versão 0.15.0): quando o SAFER não tem eficiência de custo robusta
// para a máquina (sem valor, zero ou máquina que ele não conhece), a operação usa 65%, marcada com a origem
// `padrao`. SQLite não altera CHECK: `av_operacoes` é recriada com os mesmos dados e o mesmo índice (nenhuma
// tabela aponta para ela; ela aponta para `av` com ON DELETE CASCADE).
export const migracao0067: Migracao = {
  versao: 67,
  nome: '0067-eficiencia-padrao',
  sql: `
    CREATE TABLE av_operacoes_nova (
      id                 TEXT PRIMARY KEY,
      av_id              TEXT NOT NULL REFERENCES av(id) ON DELETE CASCADE,
      ordem              INTEGER NOT NULL,
      descricao          TEXT NOT NULL,
      maquina            TEXT,
      pecas_hora         REAL,
      bloco              TEXT NOT NULL DEFAULT 'raiz',
      setor              TEXT,
      qtde_operadores    REAL,
      eficiencia         REAL,
      eficiencia_origem  TEXT CHECK (eficiencia_origem IN ('safer', 'manual', 'padrao')),
      eficiencia_lida_em TEXT,
      investimentos      TEXT,
      croqui             TEXT
    );
    INSERT INTO av_operacoes_nova (id, av_id, ordem, descricao, maquina, pecas_hora, bloco, setor, qtde_operadores,
                                   eficiencia, eficiencia_origem, eficiencia_lida_em, investimentos, croqui)
      SELECT id, av_id, ordem, descricao, maquina, pecas_hora, bloco, setor, qtde_operadores,
             eficiencia, eficiencia_origem, eficiencia_lida_em, investimentos, croqui
      FROM av_operacoes;
    DROP TABLE av_operacoes;
    ALTER TABLE av_operacoes_nova RENAME TO av_operacoes;
    CREATE INDEX idx_av_operacoes ON av_operacoes (av_id, ordem);
  `,
};
