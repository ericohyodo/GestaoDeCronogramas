import type { Migracao } from '../migrador';

// Material principal e processo principal da peça (aba Eng. Produto, versão 0.16.0): servem para achar AVs de
// produtos parecidos na verificação da AV. Listas fixas no contrato; aqui, texto livre e opcional.
export const migracao0069: Migracao = {
  versao: 69,
  nome: '0069-av-material-processo-principal',
  sql: `
    ALTER TABLE av_secao_produto ADD COLUMN material_principal TEXT;
    ALTER TABLE av_secao_produto ADD COLUMN processo_principal TEXT;
  `,
};
