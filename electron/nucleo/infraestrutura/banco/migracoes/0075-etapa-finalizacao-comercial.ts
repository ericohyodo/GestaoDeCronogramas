import type { Migracao } from '../migrador';

// A etapa 6 da AV deixa de se chamar "Proposta Enviada" e vira "Finalização Comercial" (a chave fica
// `proposta_enviada`). A proposta só conta como enviada quando o Comercial informa a data na aba nova.
// As AVs que já estão na etapa mantêm a data gravada pelo app; o Comercial pode corrigi-la.
export const migracao0075: Migracao = {
  versao: 75,
  nome: '0075-etapa-finalizacao-comercial',
  sql: `
    UPDATE etapas_av SET nome = 'Finalização Comercial' WHERE chave = 'proposta_enviada';
  `,
};
