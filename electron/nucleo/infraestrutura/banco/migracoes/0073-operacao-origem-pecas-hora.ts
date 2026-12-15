import type { Migracao } from '../migrador';

// Eng. Processo: de onde veio a pç/h de cada operação (padrão da máquina no SAFER, folha de processo de um
// item, template, outra AV, IA ou digitada) e a referência dela (ex.: "OEE vigente 07/2026", "AV 26-012").
// Operações antigas ficam sem origem.
export const migracao0073: Migracao = {
  versao: 73,
  nome: '0073-operacao-origem-pecas-hora',
  sql: `
    ALTER TABLE av_operacoes ADD COLUMN pecas_hora_origem TEXT
      CHECK (pecas_hora_origem IN ('manual', 'maquina', 'folha', 'template', 'av', 'ia'));
    ALTER TABLE av_operacoes ADD COLUMN pecas_hora_referencia TEXT;
  `,
};
