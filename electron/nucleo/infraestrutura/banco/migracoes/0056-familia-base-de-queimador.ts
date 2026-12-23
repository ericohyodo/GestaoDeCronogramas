import type { Migracao } from '../migrador';

// A família "Base" passa a se chamar "Base de Queimador" na lista da aba Comercial. AVs e itens de portfólio
// já gravados com "Base" acompanham o novo nome (senão a lista mostraria a família em branco).
export const migracao0056: Migracao = {
  versao: 56,
  nome: '0056-familia-base-de-queimador',
  sql: `
    UPDATE av SET familia = 'Base de Queimador' WHERE familia = 'Base';
    UPDATE portfolio_itens SET familia = 'Base de Queimador' WHERE familia = 'Base';
  `,
};
