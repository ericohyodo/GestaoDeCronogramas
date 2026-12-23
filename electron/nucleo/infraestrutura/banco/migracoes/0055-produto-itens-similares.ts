import type { Migracao } from '../migrador';

// Item similar na seção Produto (bloco de anexos): a Eng. de Produto marca que a peça se parece com itens
// já existentes e lista quais são. A Eng. de Processo vê o aviso para puxar as operações desses itens.
// `itens_similares` guarda a lista como JSON (array de textos).
export const migracao0055: Migracao = {
  versao: 55,
  nome: '0055-produto-itens-similares',
  sql: `
    ALTER TABLE av_secao_produto ADD COLUMN item_similar INTEGER;
    ALTER TABLE av_secao_produto ADD COLUMN itens_similares TEXT;
  `,
};
