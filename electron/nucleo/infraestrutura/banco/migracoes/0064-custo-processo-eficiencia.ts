import type { Migracao } from '../migrador';

// Mapa de Custo → mão de obra por processo: eficiência (OEE, %) da operação, trazida da Eng. Processo junto
// com a pç/h. A tela mostra a "Pç/h OEE" (pç/h × eficiência) ao lado da pç/h. Linhas antigas ficam sem.
export const migracao0064: Migracao = {
  versao: 64,
  nome: '0064-custo-processo-eficiencia',
  sql: `
    ALTER TABLE av_custo_processo ADD COLUMN eficiencia REAL;
  `,
};
