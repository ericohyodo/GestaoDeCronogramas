#!/usr/bin/env node
/**
 * Limpeza das AVs e SDs (inclusive as de histórico "H-"): apaga todas e preserva os Projetos (PRO).
 *
 * Uso (simulação, não altera nada):
 *   node scripts/limpar-avs-e-sds.mjs --banco "<pasta>\gestao-cronogramas.db"
 * Uso (aplica de verdade):
 *   node scripts/limpar-avs-e-sds.mjs --banco "<pasta>\gestao-cronogramas.db" --executar
 *
 * Segurança:
 *  - ANTES de apagar, copia o banco para <pasta>/backups/antes-da-limpeza-<data>.db.
 *  - Os anexos das AVs e SDs não são excluídos: as pastas anexos-avs e anexos-sds são MOVIDAS para
 *    <pasta>/backups/antes-da-limpeza-<data>-anexos/.
 *  - Tudo acontece em uma transação: se algo falhar, nada é apagado.
 *  - FECHE o aplicativo em todos os computadores antes de executar no banco de produção.
 *
 * O que é apagado: av e tudo que depende dela (cascata), sd e anexos, avisos de AV/SD, grupos de AV e
 * análises de IA das AVs. O que é preservado: Projetos (cronogramas, fases, tarefas), usuários, catálogos,
 * templates e configurações. Projetos que apontavam para uma SD perdem apenas esse vínculo.
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Database = require('better-sqlite3');

/** Lê um argumento `--nome valor` da linha de comando. */
function argumento(nome) {
  const indice = process.argv.indexOf(nome);
  return indice >= 0 ? process.argv[indice + 1] : undefined;
}

const caminhoDoBanco = argumento('--banco');
const executar = process.argv.includes('--executar');

if (!caminhoDoBanco || !existsSync(caminhoDoBanco)) {
  console.error('Informe o banco existente com --banco "<caminho>\\gestao-cronogramas.db".');
  process.exit(1);
}

const pasta = path.dirname(path.resolve(caminhoDoBanco));
const db = new Database(caminhoDoBanco);
db.pragma('foreign_keys = ON');

/** Conta linhas de uma consulta (usada no resumo). */
const contar = (sql) => db.prepare(sql).pluck().get();

const resumo = () => ({
  avs: contar('SELECT COUNT(*) FROM av'),
  sds: contar('SELECT COUNT(*) FROM sd'),
  projetos: contar('SELECT COUNT(*) FROM cronogramas'),
  tarefas: contar('SELECT COUNT(*) FROM tarefas'),
  avisosDeAvESd: contar("SELECT COUNT(*) FROM notificacoes WHERE tipo LIKE 'av.%' OR tipo LIKE 'sd.%'"),
  gruposDeAv: contar('SELECT COUNT(*) FROM av_grupo'),
  analisesDeAvs: contar("SELECT COUNT(*) FROM ia_analises WHERE tipo = 'avs'"),
});

const antes = resumo();
console.log(`Banco: ${path.resolve(caminhoDoBanco)}`);
console.log('Antes:', antes);

if (!executar) {
  console.log('\nSimulação: nada foi alterado. Acrescente --executar para aplicar.');
  process.exit(0);
}

// --- Backup do banco e dos anexos ---------------------------------------------------------------------
const carimbo = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const pastaBackup = path.join(pasta, 'backups');
mkdirSync(pastaBackup, { recursive: true });
const arquivoBackup = path.join(pastaBackup, `antes-da-limpeza-${carimbo}.db`);
await db.backup(arquivoBackup);
console.log(`Backup do banco: ${arquivoBackup}`);

// --- Exclusão (transação única) -----------------------------------------------------------------------
const limpar = db.transaction(() => {
  db.prepare('UPDATE cronogramas SET sd_id = NULL WHERE sd_id IS NOT NULL').run();
  db.prepare('DELETE FROM sd').run();
  db.prepare('DELETE FROM av').run();
  db.prepare("DELETE FROM notificacoes WHERE tipo LIKE 'av.%' OR tipo LIKE 'sd.%'").run();
  db.prepare('DELETE FROM av_grupo').run();
  db.prepare("DELETE FROM ia_analises WHERE tipo = 'avs'").run();
  const orfas = db.pragma('foreign_key_check');
  if (orfas.length > 0) throw new Error(`Referências quebradas após a limpeza: ${JSON.stringify(orfas.slice(0, 5))}`);
});
limpar();

const depois = resumo();
console.log('Depois:', depois);
if (depois.projetos !== antes.projetos || depois.tarefas !== antes.tarefas) {
  console.error('ATENÇÃO: a contagem de projetos ou tarefas mudou. Restaure o backup acima.');
  process.exit(2);
}
db.close();

// --- Anexos: move para a pasta de backup (nada é excluído) --------------------------------------------
const pastaAnexosBackup = path.join(pastaBackup, `antes-da-limpeza-${carimbo}-anexos`);
for (const nome of ['anexos-avs', 'anexos-sds']) {
  const origem = path.join(pasta, nome);
  if (!existsSync(origem) || readdirSync(origem).length === 0) continue;
  mkdirSync(pastaAnexosBackup, { recursive: true });
  renameSync(origem, path.join(pastaAnexosBackup, nome));
  console.log(`Anexos movidos: ${nome} -> ${pastaAnexosBackup}`);
}
console.log('Concluído. O aplicativo recria as pastas de anexos quando precisar.');
