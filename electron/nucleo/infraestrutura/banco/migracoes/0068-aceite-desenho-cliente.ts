import type { Migracao } from '../migrador';

// Aceite do desenho do cliente (aba Eng. Produto, decisão de 10/12/2026, versão 0.15.0): a Eng. Produto aceita o
// desenho enviado pelo Comercial como veio. Fica junto da proposta Ferkoda de design (as duas são exclusivas):
// quem aceitou e quando; sem aceite, as duas colunas ficam vazias.
export const migracao0068: Migracao = {
  versao: 68,
  nome: '0068-aceite-desenho-cliente',
  sql: `
    ALTER TABLE av_proposta_design ADD COLUMN desenho_aceito_em TEXT;
    ALTER TABLE av_proposta_design ADD COLUMN desenho_aceito_por TEXT REFERENCES usuarios(id);
  `,
};
