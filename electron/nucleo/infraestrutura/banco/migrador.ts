import type { BancoDeDados } from './conexao-sqlite';

export interface Migracao {
  versao: number;
  nome: string;
  sql: string;
}

/** Há migrações ainda não aplicadas? Usado para fazer backup antes de alterar o esquema. */
export function haMigracoesPendentes(db: BancoDeDados, migracoes: readonly Migracao[]): boolean {
  const existe = db
    .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'migracoes_aplicadas'")
    .get();
  if (!existe) return migracoes.length > 0;
  const aplicadas = new Set(db.prepare('SELECT versao FROM migracoes_aplicadas').pluck().all() as number[]);
  return migracoes.some((migracao) => !aplicadas.has(migracao.versao));
}

/**
 * O banco já recebeu migrações que este app não conhece (foi aberto por uma versão mais nova)?
 * Um app mais antigo gravando num esquema mais novo pode corromper dados: quem chama deve parar.
 */
export function bancoMaisNovoQueOApp(db: BancoDeDados, migracoes: readonly Migracao[]): boolean {
  const existe = db
    .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'migracoes_aplicadas'")
    .get();
  if (!existe) return false;
  const maiorDoBanco = (db.prepare('SELECT MAX(versao) FROM migracoes_aplicadas').pluck().get() as number | null) ?? 0;
  const maiorDoApp = Math.max(0, ...migracoes.map((migracao) => migracao.versao));
  return maiorDoBanco > maiorDoApp;
}

/** Aplica, em ordem e cada uma em sua transação, as migrações ainda não registradas. */
export function executarMigracoes(db: BancoDeDados, migracoes: readonly Migracao[]): string[] {
  db.exec(`
    CREATE TABLE IF NOT EXISTS migracoes_aplicadas (
      versao      INTEGER PRIMARY KEY,
      nome        TEXT NOT NULL,
      aplicada_em TEXT NOT NULL
    )
  `);

  const aplicadas = new Set(
    db.prepare('SELECT versao FROM migracoes_aplicadas').pluck().all() as number[],
  );
  const registrar = db.prepare(
    'INSERT INTO migracoes_aplicadas (versao, nome, aplicada_em) VALUES (?, ?, ?)',
  );

  const pendentes = [...migracoes]
    .sort((a, b) => a.versao - b.versao)
    .filter((migracao) => !aplicadas.has(migracao.versao));

  for (const migracao of pendentes) {
    db.transaction(() => {
      db.exec(migracao.sql);
      registrar.run(migracao.versao, migracao.nome, new Date().toISOString());
    })();
  }

  return pendentes.map((migracao) => migracao.nome);
}
