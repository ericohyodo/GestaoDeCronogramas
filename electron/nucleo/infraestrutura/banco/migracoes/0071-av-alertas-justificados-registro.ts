import type { Migracao } from '../migrador';

// Registro das justificativas (versão 0.16.0): guarda a seção e o texto do alerta no momento da justificativa,
// para o Resumo listar o que foi decidido mesmo quando o alerta deixar de aparecer (valor corrigido, medianas
// das similares mudaram, tolerâncias alteradas, SAFER fora do ar).
export const migracao0071: Migracao = {
  versao: 71,
  nome: '0071-av-alertas-justificados-registro',
  sql: `
    ALTER TABLE av_alertas_justificados ADD COLUMN secao TEXT;
    ALTER TABLE av_alertas_justificados ADD COLUMN mensagem TEXT;
  `,
};
