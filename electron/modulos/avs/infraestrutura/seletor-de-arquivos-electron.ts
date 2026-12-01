import { statSync } from 'node:fs';
import { EXTENSOES_DOCUMENTOS_DO_CLIENTE } from '../dominio/pasta-da-av';
import path from 'node:path';
import { BrowserWindow, dialog } from 'electron';
import type { ArquivoSelecionado, OpcoesSeletorDeArquivos, SeletorDeArquivos } from '../aplicacao/portas';
import { EXTENSOES_DE_DESENHO } from '../dominio/anexo';

export class SeletorDeArquivosElectron implements SeletorDeArquivos {
  async escolher(opcoes: OpcoesSeletorDeArquivos = {}): Promise<ArquivoSelecionado[] | null> {
    const modo = opcoes.modo ?? 'anexos';
    const anexos = modo === 'anexos';
    const configuracao: Electron.OpenDialogOptions = modo === 'pasta'
      ? { title: 'Escolher a pasta das AVs', properties: ['openDirectory', 'createDirectory'] }
      : modo === 'documentos'
      ? {
          title: 'Anexar documentos do cliente',
          properties: ['openFile', 'multiSelections'],
          filters: [{ name: 'E-mails, PDFs, planilhas e imagens', extensions: [...EXTENSOES_DOCUMENTOS_DO_CLIENTE] }],
        }
      : anexos
      ? {
          title: 'Selecionar desenhos e evidências',
          properties: ['openFile', 'multiSelections'],
          // Sem "Todos os arquivos": só os tipos aceitos (o caso de uso confere de novo no servidor).
          filters: [{ name: 'Desenhos e imagens', extensions: [...EXTENSOES_DE_DESENHO] }],
        }
      : {
          title: 'Selecionar arquivo de evidência',
          properties: ['openFile'],
          filters: [{ name: 'Todos os arquivos', extensions: ['*'] }],
        };
    const janela = BrowserWindow.getFocusedWindow();
    const resposta = janela
      ? await dialog.showOpenDialog(janela, configuracao)
      : await dialog.showOpenDialog(configuracao);
    if (resposta.canceled || resposta.filePaths.length === 0) return null;
    return resposta.filePaths.map((caminho) => ({
      caminhoOriginal: caminho,
      nomeArquivo: path.basename(caminho),
      tamanhoBytes: statSync(caminho).size,
    }));
  }
}
