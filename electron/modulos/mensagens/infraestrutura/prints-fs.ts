import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ErroDeDominio } from '../../../nucleo/dominio/erro-de-dominio';
import type { ArmazenamentoDePrints } from '../aplicacao/portas';

const MAXIMO_DE_NOMES = 100;

/** Prints das mensagens na pasta "Chat" (da AV citada ou da raiz das AVs). */
export class ArmazenamentoDePrintsFs implements ArmazenamentoDePrints {
  async gravar(pasta: string, nome: string, bytes: Uint8Array): Promise<string> {
    const { name, ext } = path.parse(path.basename(nome));
    try {
      await mkdir(pasta, { recursive: true });
      for (let tentativa = 1; tentativa <= MAXIMO_DE_NOMES; tentativa++) {
        const final = tentativa === 1 ? `${name}${ext}` : `${name} (${tentativa})${ext}`;
        try {
          // `wx`: nunca sobrescreve um arquivo existente.
          await writeFile(path.join(pasta, final), bytes, { flag: 'wx' });
          return final;
        } catch (erro) {
          if ((erro as NodeJS.ErrnoException).code !== 'EEXIST') throw erro;
        }
      }
    } catch (erro) {
      console.error('[mensagens] falha ao gravar o print:', erro);
    }
    throw new ErroDeDominio('PRINT_NAO_GRAVADO', 'Não foi possível salvar o print na pasta Chat. Confira o acesso à rede e tente de novo.');
  }

  async ler(pasta: string, nome: string): Promise<Uint8Array | null> {
    try {
      return await readFile(path.join(pasta, path.basename(nome)));
    } catch (erro) {
      if ((erro as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw erro;
    }
  }

  async excluir(pasta: string, nome: string): Promise<void> {
    await rm(path.join(pasta, path.basename(nome)), { force: true });
  }
}
