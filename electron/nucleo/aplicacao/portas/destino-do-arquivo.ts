// =====================================================================================================
// Destino de um arquivo exportado (PDF, Excel): a pessoa escolhe onde salvar, e ele é gravado e aberto.
// =====================================================================================================

/** Onde o arquivo exportado vai parar. */
export interface DestinoDoArquivo {
  /**
   * Abre o "Salvar como".
   * @param nomeSugerido nome do arquivo, com a extensão
   * @returns o caminho escolhido, ou `null` quando a escolha é cancelada
   */
  escolher(nomeSugerido: string): Promise<string | null>;
  /**
   * Grava o conteúdo no caminho e abre o arquivo no programa padrão (abrir é conveniência: se falhar, o
   * arquivo continua salvo).
   * @param caminho caminho escolhido em `escolher`
   * @param conteudo bytes do arquivo
   */
  gravarEAbrir(caminho: string, conteudo: Uint8Array): Promise<void>;
}

/**
 * Tira os caracteres que o Windows não aceita em nomes de arquivo.
 * @param nome nome desejado (sem extensão)
 * @param padrao nome usado quando não sobra nada
 * @returns nome seguro para o Windows
 */
export function nomeDeArquivo(nome: string, padrao = 'Cronograma'): string {
  const limpo = nome
    .replace(/[<>:"/\\|?*]/g, '-')
    .replace(/[\u0000-\u001f]/g, '')
    .replace(/[. ]+$/, '')
    .trim();
  return limpo || padrao;
}
