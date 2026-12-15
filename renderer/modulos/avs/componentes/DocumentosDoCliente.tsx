'use client';

import clsx from 'clsx';
import { FileText, FolderOpen, Mail, Paperclip } from 'lucide-react';
import { type DragEvent, useCallback, useEffect, useState } from 'react';
import type { DocumentoDoClienteDTO } from '@contratos/avs.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { Ajuda } from '@/compartilhado/ui/Ajuda';
import { Botao, BotaoIcone } from '@/compartilhado/ui/Botao';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { TituloSecao } from './SecaoAv';

// =====================================================================================================
// Documentos do cliente (aba Comercial): e-mails, cotações e PDFs gravados na subpasta "Comercial" da pasta
// da AV. A lista é lida da própria pasta, então o que alguém salvar direto nela (pelo ícone da pasta)
// também aparece aqui.
// =====================================================================================================

/** Lê um arquivo arrastado como base64 (o processo principal grava os bytes na pasta). */
async function paraBase64(arquivo: File): Promise<string> {
  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  let binario = '';
  const PEDACO = 0x8000;
  for (let i = 0; i < bytes.length; i += PEDACO) binario += String.fromCharCode(...bytes.subarray(i, i + PEDACO));
  return btoa(binario);
}

/** Tamanho legível (KB/MB). */
function tamanho(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function DocumentosDoCliente({ avId, podeEditar }: { avId: string; podeEditar: boolean }) {
  const [documentos, setDocumentos] = useState<DocumentoDoClienteDTO[] | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const recarregar = useCallback(() => {
    clienteDesktop.avs
      .listarDocumentosDoCliente(avId)
      .then(setDocumentos)
      .catch((falha: unknown) => setErro(mensagemDeErro(falha)));
  }, [avId]);

  useEffect(recarregar, [recarregar]);

  /** Grava os arquivos (arrastados) ou abre o diálogo (sem arquivos). */
  const anexar = async (arquivos?: File[]) => {
    setEnviando(true);
    setErro(null);
    try {
      const conteudo = arquivos
        ? await Promise.all(arquivos.map(async (arquivo) => ({ nome: arquivo.name, base64: await paraBase64(arquivo) })))
        : undefined;
      setDocumentos(await clienteDesktop.avs.anexarDocumentosDoCliente({ avId, arquivos: conteudo }));
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setEnviando(false);
    }
  };

  const soltar = (evento: DragEvent) => {
    evento.preventDefault();
    setArrastando(false);
    if (!podeEditar) return;
    const arquivos = [...evento.dataTransfer.files];
    if (arquivos.length === 0) {
      setErro('Não foi possível ler o que foi arrastado. No Outlook, salve o e-mail (Arquivo › Salvar como, .msg) e anexe o arquivo.');
      return;
    }
    void anexar(arquivos);
  };

  const abrir = (caminhoRelativo?: string) =>
    clienteDesktop.avs.abrirDaPasta({ avId, caminhoRelativo: caminhoRelativo ?? null }).catch((falha: unknown) => setErro(mensagemDeErro(falha)));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <TituloSecao>Documentos do cliente</TituloSecao>
          <Ajuda texto="E-mails, cotações e outros documentos recebidos do cliente. Ficam na pasta da AV, em Comercial. Arraste os arquivos (ou o e-mail do Outlook) para cá, use 'Anexar' ou salve direto na pasta pelo ícone da pasta. Aceita MSG, EML, PDF, Excel, Word, TXT e imagens, até 25 MB cada." />
        </div>
        <div className="flex items-center gap-1">
          <BotaoIcone icone={FolderOpen} rotulo="Abrir a pasta da AV" onClick={() => void abrir()} />
          {podeEditar && (
            <Botao tamanho="xs" icone={Paperclip} disabled={enviando} onClick={() => void anexar()}>
              Anexar
            </Botao>
          )}
        </div>
      </div>

      <div
        onDragOver={(evento) => {
          if (!podeEditar) return;
          evento.preventDefault();
          setArrastando(true);
        }}
        onDragLeave={() => setArrastando(false)}
        onDrop={soltar}
        className={clsx(
          'rounded-xl border border-dashed px-3 py-3 transition-colors',
          arrastando ? 'border-primaria bg-primaria/5' : 'border-borda',
        )}
      >
        {documentos === null ? (
          <p className="text-sm text-texto-secundario">Carregando…</p>
        ) : documentos.length === 0 ? (
          <p className="py-2 text-center text-sm text-texto-secundario">
            {enviando ? 'Gravando…' : podeEditar ? 'Arraste e-mails e documentos do cliente para cá.' : 'Nenhum documento do cliente.'}
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-borda/60">
            {documentos.map((documento) => {
              const Icone = /\.(msg|eml)$/i.test(documento.nome) ? Mail : FileText;
              return (
                <li key={documento.caminhoRelativo}>
                  <button
                    type="button"
                    onClick={() => void abrir(documento.caminhoRelativo)}
                    className="flex w-full items-center gap-2 rounded-md px-1 py-1.5 text-left text-sm hover:bg-borda/30"
                    title="Abrir no programa padrão do Windows"
                  >
                    <Icone aria-hidden className="size-4 shrink-0 text-texto-secundario" />
                    <span className="min-w-0 flex-1 truncate">{documento.nome}</span>
                    <span className="shrink-0 text-xs tabular-nums text-texto-sutil">
                      {tamanho(documento.tamanhoBytes)} · {new Date(documento.modificadoEm).toLocaleDateString('pt-BR')}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {erro && <MensagemErro mensagem={erro} aoFechar={() => setErro(null)} />}
    </div>
  );
}
