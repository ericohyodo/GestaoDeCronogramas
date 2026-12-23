import type { Migracao } from '../migrador';

// Eng. Processo: operação de mão de obra indireta (ex.: Recebimento), que vai para o rateio. Ela fica fora da
// conta: não exige máquina nem pç/h, não vai para a Carga Máquina do PCP nem para o Mapa de Custo.
// Operações antigas continuam diretas.
// PCP: cada linha da Carga Máquina guarda o OEE vigente da máquina no SAFER (lido ao abrir a aba, gravado ao
// salvar), que a conta de turnos usa no lugar da eficiência da Eng. Processo. Linhas antigas ficam sem.
export const migracao0074: Migracao = {
  versao: 74,
  nome: '0074-operacao-indireta-e-oee-vigente',
  sql: `
    ALTER TABLE av_operacoes ADD COLUMN indireta INTEGER NOT NULL DEFAULT 0 CHECK (indireta IN (0, 1));
    ALTER TABLE av_pcp_cargas ADD COLUMN oee_vigente REAL;
    ALTER TABLE av_pcp_cargas ADD COLUMN oee_vigente_referencia TEXT;
  `,
};
