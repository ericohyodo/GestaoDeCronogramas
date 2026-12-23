'use client';

import { ImagePlus, Maximize2, Trash2, Upload } from 'lucide-react';
import { type ClipboardEvent, type DragEvent, useRef, useState } from 'react';
import { BotaoIcone } from '@/compartilhado/ui/Botao';
import { Modal } from '@/compartilhado/ui/Modal';

/** Maior lado da imagem guardada (px): suficiente para ler cotas de um print de desenho. */
const LADO_MAXIMO = 1600;
/** Acima disso (caracteres do data URL), tenta JPEG para caber no limite do servidor (~3 MB). */
const TAMANHO_ALVO = 1_500_000;
const TIPOS_ACEITOS = ['image/png', 'image/jpeg', 'image/webp'];

/**
 * Lê a imagem, reduz para no máximo 1600 px no maior lado e devolve um data URL (PNG; JPEG se ficar grande).
 * @param arquivo imagem colada, arrastada ou escolhida
 * @returns data URL pronto para gravar
 */
async function prepararImagem(arquivo: Blob): Promise<string> {
  const url = URL.createObjectURL(arquivo);
  try {
    const imagem = await new Promise<HTMLImageElement>((resolver, rejeitar) => {
      const elemento = new Image();
      elemento.onload = () => resolver(elemento);
      elemento.onerror = () => rejeitar(new Error('Não foi possível ler a imagem.'));
      elemento.src = url;
    });
    const escala = Math.min(1, LADO_MAXIMO / Math.max(imagem.naturalWidth, imagem.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(imagem.naturalWidth * escala));
    canvas.height = Math.max(1, Math.round(imagem.naturalHeight * escala));
    const contexto = canvas.getContext('2d');
    if (!contexto) throw new Error('Não foi possível preparar a imagem.');
    // Fundo branco: prints com transparência viram JPEG sem ficar pretos.
    contexto.fillStyle = '#ffffff';
    contexto.fillRect(0, 0, canvas.width, canvas.height);
    contexto.drawImage(imagem, 0, 0, canvas.width, canvas.height);
    const png = canvas.toDataURL('image/png');
    if (png.length <= TAMANHO_ALVO) return png;
    const jpeg = canvas.toDataURL('image/jpeg', 0.85);
    if (jpeg.length > 3_900_000) throw new Error('A imagem é grande demais, mesmo reduzida. Use um print menor.');
    return jpeg;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Área do croqui da peça, à esquerda do bloco: cole um print (Ctrl+V com a área selecionada), arraste
 * uma imagem ou escolha um arquivo. Clique na imagem para ampliar.
 */
export function CroquiDaPeca({
  croqui,
  titulo,
  aoMudar,
  compacto = false,
}: {
  croqui: string | null;
  /** Versão menor, para a célula do croqui de cada operação. */
  compacto?: boolean;
  /** Nome da peça, para o título do modal e a descrição da imagem. */
  titulo: string;
  aoMudar: (croqui: string | null) => void;
}) {
  const [erro, setErro] = useState<string | null>(null);
  const [arrastando, setArrastando] = useState(false);
  const [ampliado, setAmpliado] = useState(false);
  const entrada = useRef<HTMLInputElement>(null);

  const receber = async (arquivo: Blob | null | undefined) => {
    setErro(null);
    if (!arquivo) return;
    if (!TIPOS_ACEITOS.includes(arquivo.type)) {
      setErro('Use uma imagem PNG, JPEG ou WEBP.');
      return;
    }
    try {
      aoMudar(await prepararImagem(arquivo));
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível usar a imagem.');
    }
  };

  const aoColar = (evento: ClipboardEvent<HTMLDivElement>) => {
    const item = [...evento.clipboardData.items].find((dado) => dado.kind === 'file' && dado.type.startsWith('image/'));
    if (!item) return;
    evento.preventDefault();
    void receber(item.getAsFile());
  };

  const aoSoltar = (evento: DragEvent<HTMLDivElement>) => {
    evento.preventDefault();
    setArrastando(false);
    void receber(evento.dataTransfer.files[0]);
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div
        tabIndex={0}
        role="button"
        aria-label={croqui ? `Croqui de ${titulo}. Cole outro print para trocar.` : `Croqui de ${titulo}: cole um print com Ctrl+V`}
        onPaste={aoColar}
        onDragOver={(evento) => {
          evento.preventDefault();
          setArrastando(true);
        }}
        onDragLeave={() => setArrastando(false)}
        onDrop={aoSoltar}
        onClick={() => croqui && setAmpliado(true)}
        onKeyDown={(evento) => {
          if (evento.key === 'Enter' && croqui) setAmpliado(true);
        }}
        className={
          (compacto ? 'flex min-h-24 ' : 'flex min-h-48 ') +
          'cursor-pointer items-center justify-center overflow-hidden rounded-lg border-2 border-dashed ' +
          'bg-superficie-solida/60 p-2 text-center transition-colors focus:border-primaria focus:outline-none focus:ring-2 focus:ring-primaria/20 ' +
          (arrastando ? 'border-primaria bg-primaria/5' : 'border-borda')
        }
      >
        {croqui ? (
          // eslint-disable-next-line @next/next/no-img-element -- data URL local, sem otimização do Next
          <img src={croqui} alt={`Croqui de ${titulo}`} className={compacto ? "max-h-28 w-full object-contain" : "max-h-64 w-full object-contain"} />
        ) : (
          <span className="flex flex-col items-center gap-2 text-xs text-texto-sutil">
            <ImagePlus aria-hidden className="size-6" />
            {compacto ? 'Clique e cole (Ctrl+V) ou arraste' : 'Clique aqui e cole o print do desenho (Ctrl+V), ou arraste a imagem'}
          </span>
        )}
      </div>
      <div className="flex items-center justify-center gap-1">
        <BotaoIcone icone={Upload} rotulo="Escolher imagem do croqui" tamanho="xs" onClick={() => entrada.current?.click()} />
        {croqui && (
          <>
            <BotaoIcone icone={Maximize2} rotulo="Ampliar croqui" tamanho="xs" onClick={() => setAmpliado(true)} />
            <BotaoIcone icone={Trash2} rotulo="Remover croqui" tamanho="xs" onClick={() => aoMudar(null)} />
          </>
        )}
      </div>
      <input
        ref={entrada}
        type="file"
        accept={TIPOS_ACEITOS.join(',')}
        className="hidden"
        onChange={(evento) => {
          void receber(evento.target.files?.[0]);
          evento.target.value = '';
        }}
      />
      {erro && <p className="text-xs text-perigo">{erro}</p>}
      <Modal aberto={ampliado} titulo={`Croqui · ${titulo}`} largura="visualizador" aoFechar={() => setAmpliado(false)}>
        {croqui && (
          // eslint-disable-next-line @next/next/no-img-element -- data URL local
          <img src={croqui} alt={`Croqui de ${titulo}`} className="mx-auto max-h-[75vh] w-auto object-contain" />
        )}
      </Modal>
    </div>
  );
}
