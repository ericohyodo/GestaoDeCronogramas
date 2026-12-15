// =====================================================================================================
// "Salvar como" do Electron + gravação e abertura do arquivo. Usado pelo PDF (impressão) e pelo Excel (AVs).
// =====================================================================================================
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { app, BrowserWindow, dialog, shell } from 'electron';
import { ErroDeDominio } from '../dominio/erro-de-dominio';
import type { DestinoDoArquivo } from '../aplicacao/portas/destino-do-arquivo';

/** Tipo de arquivo que o destino oferece no "Salvar como". */
export interface OpcoesDestinoDoArquivo {
  /** Título da janela (ex.: "Salvar PDF do cronograma"). */
  titulo: string;
  /** Nome do filtro (ex.: "PDF", "Planilha do Excel"). */
  nomeDoFiltro: string;
  /** Extensão sem ponto (ex.: "pdf", "xlsx"). */
  extensao: string;
  /** Como o arquivo é chamado nas mensagens (ex.: "o PDF", "a planilha"). */
  artigoENome: string;
  /** Prefixo dos logs (ex.: "[impressao]"). */
  prefixoDoLog: string;
}

/** Falha esperada ao gravar: a mensagem chega intacta à tela. */
export class ErroAoGravarArquivo extends ErroDeDominio {
  constructor(mensagem: string) {
    super('ARQUIVO', mensagem);
    this.name = 'ErroAoGravarArquivo';
  }
}

export class DestinoDoArquivoElectron implements DestinoDoArquivo {
  /** @param opcoes título, filtro e textos do tipo de arquivo */
  constructor(private readonly opcoes: OpcoesDestinoDoArquivo) {}

  /** Abre o "Salvar como" na pasta Documentos. @returns caminho ou `null` se cancelado */
  async escolher(nomeSugerido: string): Promise<string | null> {
    const opcoes: Electron.SaveDialogOptions = {
      title: this.opcoes.titulo,
      defaultPath: path.join(app.getPath('documents'), nomeSugerido),
      filters: [{ name: this.opcoes.nomeDoFiltro, extensions: [this.opcoes.extensao] }],
    };
    const janela = BrowserWindow.getFocusedWindow();
    const resposta = janela ? await dialog.showSaveDialog(janela, opcoes) : await dialog.showSaveDialog(opcoes);
    return resposta.canceled || !resposta.filePath ? null : resposta.filePath;
  }

  /** Grava e abre; sem programa para abrir, o arquivo continua salvo (só registra no log). */
  async gravarEAbrir(caminho: string, conteudo: Uint8Array): Promise<void> {
    const { artigoENome, prefixoDoLog } = this.opcoes;
    try {
      await writeFile(caminho, conteudo);
    } catch (erro) {
      console.error(`${prefixoDoLog} falha ao gravar ${artigoENome}:`, erro);
      throw new ErroAoGravarArquivo(
        `Não foi possível salvar ${artigoENome}. Se um arquivo com esse nome estiver aberto em outro programa, feche-o e tente de novo.`,
      );
    }
    const falha = await shell.openPath(caminho);
    if (falha) console.warn(`${prefixoDoLog} arquivo salvo, mas não foi possível abri-lo:`, falha);
  }
}
