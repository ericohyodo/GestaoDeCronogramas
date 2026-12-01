import type { Migracao } from '../migrador';

// Embalagem na estrutura: além das peças, a pessoa informa quantas embalagens levam essas peças
// (ex.: 2 caixas para 100 peças → 0,02 cx por peça). Nulo = 1 embalagem (registros antigos).
export const migracao0058: Migracao = {
  versao: 58,
  nome: '0058-estrutura-qtd-embalagens',
  sql: `
    ALTER TABLE av_estrutura_produto ADD COLUMN qtd_embalagens INTEGER CHECK (qtd_embalagens IS NULL OR qtd_embalagens >= 1);
    ALTER TABLE portfolio_estrutura ADD COLUMN qtd_embalagens INTEGER CHECK (qtd_embalagens IS NULL OR qtd_embalagens >= 1);
  `,
};
