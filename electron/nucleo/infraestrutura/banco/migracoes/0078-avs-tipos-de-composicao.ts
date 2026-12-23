import type { Migracao } from '../migrador';

// Tipo de composição da AV: item único (todas as anteriores), múltiplos itens (vários produtos parecidos com o
// mesmo roteiro) ou conjunto (um produto montado com componentes, cada um com o seu roteiro).
// - `av_itens`: os produtos da AV de múltiplos itens. Árvore, embalagem e materiais apontam para o item; ao
//   remover o item, o que era só dele sai junto.
// - `bloco` no custo: a peça do conjunto a que a linha pertence (a mesma chave dos blocos da Eng. Processo).
// - `quantidade` no custo de processo: peças do componente por conjunto (já embutida no custo_total).
export const migracao0078: Migracao = {
  versao: 78,
  nome: '0078-avs-tipos-de-composicao',
  sql: `
    ALTER TABLE av ADD COLUMN composicao TEXT NOT NULL DEFAULT 'unico'
      CHECK (composicao IN ('unico', 'multiplo', 'conjunto'));

    CREATE TABLE av_itens (
      id            TEXT PRIMARY KEY,
      av_id         TEXT NOT NULL REFERENCES av(id) ON DELETE CASCADE,
      ordem         INTEGER NOT NULL,
      codigo        TEXT NOT NULL,
      descricao     TEXT NOT NULL,
      volume_anual  REAL
    );
    CREATE INDEX idx_av_itens_av ON av_itens (av_id, ordem);

    ALTER TABLE av_estrutura_produto ADD COLUMN item_id TEXT REFERENCES av_itens(id) ON DELETE CASCADE;
    CREATE INDEX idx_av_estrutura_item ON av_estrutura_produto (item_id) WHERE item_id IS NOT NULL;

    ALTER TABLE av_custo_materiais ADD COLUMN item_id TEXT REFERENCES av_itens(id) ON DELETE CASCADE;
    CREATE INDEX idx_av_custo_materiais_item ON av_custo_materiais (item_id) WHERE item_id IS NOT NULL;
    ALTER TABLE av_custo_materiais ADD COLUMN bloco TEXT;

    ALTER TABLE av_custo_processo ADD COLUMN bloco TEXT;
    ALTER TABLE av_custo_processo ADD COLUMN quantidade REAL NOT NULL DEFAULT 1;
  `,
};
