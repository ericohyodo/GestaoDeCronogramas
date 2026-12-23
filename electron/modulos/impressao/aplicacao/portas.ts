/** Desenha uma página de impressão do renderer e devolve o PDF. */
export interface GeradorDePdf {
  /** `rota`: caminho do renderer com a busca (ex.: `/impressao/?id=…`). `titulo` vai no rodapé. */
  gerar(rota: string, titulo: string): Promise<Uint8Array>;
}

/** Onde o PDF vai parar (porta comum do núcleo). */
export type { DestinoDoArquivo } from '../../../nucleo/aplicacao/portas/destino-do-arquivo';

/** O módulo não conhece Cronogramas: a raiz de composição liga esta porta à API pública dele. */
export interface ConsultaDeCronogramas {
  obterNome(cronogramaId: string): Promise<string | null>;
}

/** Porta para o arquivo de análises do módulo IA. */
export interface ConsultaDeAnalises {
  obterResumo(analiseId: string): Promise<{ titulo: string; geradaEm: string } | null>;
}
