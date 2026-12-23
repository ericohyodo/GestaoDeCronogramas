import type { BancoDeDados } from './conexao-sqlite';

// =====================================================================================================
// Manutenção do banco: integridade, limpeza de dados operacionais antigos e VACUUM controlado.
// -----------------------------------------------------------------------------------------------------
// Roda na abertura do app, no máximo uma vez por dia (junto do backup diário). Nada de dado de negócio é
// apagado: só e-mails já enviados e avisos já agrupados, que existem apenas para o log e a fila.
// =====================================================================================================

/** E-mails com status `enviado` ficam no log por este período. Os com `erro` nunca são apagados. */
export const MESES_DE_LOG_DE_EMAIL = 12;
/** Avisos já agrupados num e-mail (com `lote`) ficam por este período. */
export const DIAS_DE_EVENTOS_AGRUPADOS = 90;
/** Fração de páginas livres a partir da qual o VACUUM compensa. */
const FRACAO_LIVRE_PARA_VACUUM = 0.2;
/** Abaixo disso o arquivo é pequeno demais para valer o bloqueio do VACUUM. */
const PAGINAS_MINIMAS_PARA_VACUUM = 2_000;

const SEGMENTOS = ['av', 'projetos'] as const;

/**
 * Verificação rápida de integridade (`PRAGMA quick_check`).
 * @param db conexão aberta
 * @returns `null` se o banco está íntegro; senão, o primeiro problema relatado pelo SQLite
 */
export function verificarIntegridade(db: BancoDeDados): string | null {
  const linhas = db.pragma('quick_check(1)') as { quick_check: string }[];
  const resultado = linhas[0]?.quick_check ?? 'sem resposta do quick_check';
  return resultado === 'ok' ? null : resultado;
}

export interface ResultadoDaLimpeza {
  emailsApagados: number;
  eventosApagados: number;
}

/**
 * Apaga e-mails enviados e avisos agrupados mais antigos que a retenção, nos dois segmentos.
 * @param db conexão aberta (com as tabelas da migração 0065)
 * @param agora relógio (injetado para testes)
 * @returns quantidades apagadas
 */
export function limparDadosOperacionais(db: BancoDeDados, agora: Date): ResultadoDaLimpeza {
  const limiteEmails = new Date(agora);
  limiteEmails.setMonth(limiteEmails.getMonth() - MESES_DE_LOG_DE_EMAIL);
  const limiteEventos = new Date(agora.getTime() - DIAS_DE_EVENTOS_AGRUPADOS * 86_400_000);

  const resultado: ResultadoDaLimpeza = { emailsApagados: 0, eventosApagados: 0 };
  db.transaction(() => {
    for (const s of SEGMENTOS) {
      resultado.emailsApagados += db
        .prepare(`DELETE FROM email_saida_${s} WHERE status = 'enviado' AND criado_em < ?`)
        .run(limiteEmails.toISOString()).changes;
      resultado.eventosApagados += db
        .prepare(`DELETE FROM email_eventos_${s} WHERE lote IS NOT NULL AND criado_em < ?`)
        .run(limiteEventos.toISOString()).changes;
    }
  })();
  return resultado;
}

/**
 * Roda VACUUM só quando há muito espaço livre no arquivo (evita bloquear o banco à toa na rede).
 * @param db conexão aberta, fora de transação
 * @returns `true` se o VACUUM rodou
 */
export function compactarSeNecessario(db: BancoDeDados): boolean {
  const paginas = db.pragma('page_count', { simple: true }) as number;
  const livres = db.pragma('freelist_count', { simple: true }) as number;
  if (paginas < PAGINAS_MINIMAS_PARA_VACUUM || livres / paginas < FRACAO_LIVRE_PARA_VACUUM) return false;
  db.exec('VACUUM');
  return true;
}
