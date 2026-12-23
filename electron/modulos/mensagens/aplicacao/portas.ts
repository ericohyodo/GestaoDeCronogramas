// Portas do módulo de mensagens: o que ele precisa dos usuários, das AVs e do disco, sem conhecer os outros
// módulos. As implementações são ligadas na raiz de composição.

/** Pessoas do sistema (módulo de usuários). */
export interface PessoasDoChat {
  usuarioAtual(): { id: string; nome: string } | null;
  listarAtivos(): Promise<{ id: string; nome: string }[]>;
  contato(id: string): Promise<{ nome: string; ativo: boolean } | null>;
}

/** AVs citadas nas mensagens (módulo de AVs). */
export interface AvsDoChat {
  /** Número da AV; `null` se não existir. */
  numeroDaAv(avId: string): Promise<string | null>;
  /**
   * Pasta "Chat" onde os prints são gravados: dentro da pasta da AV citada ou, sem AV, dentro da pasta raiz
   * das AVs.
   * @throws ErroDeDominio se a pasta das AVs não estiver configurada ou acessível
   */
  pastaDoChat(avId: string | null): Promise<string>;
}

/** Prints gravados como arquivos. */
export interface ArmazenamentoDePrints {
  /** Grava sem sobrescrever e devolve o nome final. */
  gravar(pasta: string, nome: string, bytes: Uint8Array): Promise<string>;
  /** Conteúdo do arquivo; `null` se foi movido ou apagado. */
  ler(pasta: string, nome: string): Promise<Uint8Array | null>;
  excluir(pasta: string, nome: string): Promise<void>;
}
