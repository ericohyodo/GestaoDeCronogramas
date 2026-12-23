import type { Anexo } from './anexo';

export interface RepositorioAnexos {
  listar(avId: string): Promise<Anexo[]>;
  obterPorId(id: string): Promise<Anexo | null>;
  inserir(anexo: Anexo): Promise<void>;
  /** Muda o código a que o arquivo pertence. */
  definirDesenho(id: string, desenho: string): Promise<void>;
  excluir(id: string): Promise<void>;
}
