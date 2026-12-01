import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { app } from 'electron';
import { ARGUMENTO_MODO_APRESENTACAO } from '../nucleo/infraestrutura/banco/caminho-do-banco';

// =====================================================================================================
// Cópia local: o app aberto pela pasta de rede copia o próprio .exe para o computador e reabre a cópia.
// Assim o .exe da rede fica preso só os poucos segundos da abertura, e a publicação de uma versão nova
// não esbarra em quem está com o app aberto. A pasta dos dados (banco, anexos, controle de atualização)
// continua sendo a da rede: a cópia recebe o caminho na variável de ambiente abaixo.
// =====================================================================================================

/** Pasta dos dados reais informada à cópia local (tem prioridade sobre a pasta do .exe). */
export const VARIAVEL_PASTA_DOS_DADOS = 'GND_PASTA_DOS_DADOS';
/** Versões guardadas no computador (a atual e a anterior). */
const VERSOES_MANTIDAS = 2;

/** Pasta das cópias locais: %LOCALAPPDATA%\GestaoNovosDesenvolvimentos\versoes. */
function pastaDasCopias(): string {
  const base = process.env.LOCALAPPDATA ?? app.getPath('userData');
  return path.join(base, 'GestaoNovosDesenvolvimentos', 'versoes');
}

/**
 * Copia o .exe para a pasta local (se ainda não estiver lá) e devolve o caminho da cópia.
 * Grava num temporário e renomeia: uma cópia interrompida nunca é executada.
 * @param origem .exe portátil aberto pela rede
 * @param versao versão deste app (entra no nome da cópia)
 */
function garantirCopia(origem: string, versao: string): string {
  const pasta = pastaDasCopias();
  mkdirSync(pasta, { recursive: true });
  const destino = path.join(pasta, `GestaoNovosDesenvolvimentos-${versao}.exe`);
  if (existsSync(destino) && statSync(destino).size === statSync(origem).size) return destino;
  const temporario = `${destino}.${process.pid}.tmp`;
  copyFileSync(origem, temporario);
  rmSync(destino, { force: true });
  renameSync(temporario, destino);
  return destino;
}

/** Apaga cópias antigas, mantendo as mais recentes. Falha aqui (cópia em uso) é ignorada. */
function limparCopiasAntigas(): void {
  try {
    const pasta = pastaDasCopias();
    const copias = readdirSync(pasta)
      .filter((nome) => nome.endsWith('.exe'))
      .map((nome) => ({ caminho: path.join(pasta, nome), em: statSync(path.join(pasta, nome)).mtimeMs }))
      .sort((a, b) => b.em - a.em);
    for (const copia of copias.slice(VERSOES_MANTIDAS)) rmSync(copia.caminho, { force: true });
    for (const sobra of readdirSync(pasta).filter((nome) => nome.endsWith('.tmp'))) {
      rmSync(path.join(pasta, sobra), { force: true });
    }
  } catch {
    // cópia antiga ainda aberta: fica para a próxima
  }
}

/**
 * Se este app foi aberto pela pasta de rede, reabre a partir da cópia local e devolve `true` (quem chamou
 * deve encerrar este processo). Em qualquer falha devolve `false` e o app segue rodando da rede, como antes.
 * Não age em desenvolvimento, no modo apresentação nem quando já é a cópia local.
 */
export function reabrirPelaCopiaLocal(): boolean {
  const exeDaRede = process.env.PORTABLE_EXECUTABLE_FILE;
  const pastaDaRede = process.env.PORTABLE_EXECUTABLE_DIR;
  if (!app.isPackaged || !exeDaRede || !pastaDaRede) return false;
  if (process.env[VARIAVEL_PASTA_DOS_DADOS]) return false;
  if (process.argv.includes(ARGUMENTO_MODO_APRESENTACAO)) return false;
  if (path.resolve(pastaDaRede).toLowerCase().startsWith(path.resolve(pastaDasCopias()).toLowerCase())) return false;

  try {
    const copia = garantirCopia(exeDaRede, app.getVersion());
    limparCopiasAntigas();
    const filho = spawn(copia, process.argv.slice(1), {
      detached: true,
      stdio: 'ignore',
      env: { ...process.env, [VARIAVEL_PASTA_DOS_DADOS]: pastaDaRede },
    });
    filho.unref();
    return true;
  } catch (erro) {
    console.error('[copia-local] não foi possível abrir pela cópia local; seguindo pela rede:', erro);
    return false;
  }
}
