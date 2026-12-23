'use client';

import clsx from 'clsx';
import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { ConteudoDaImagemDTO, ImagemDaMensagemDTO, MensagemDTO } from '@contratos/mensagens.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { formatarDataHora } from '@/compartilhado/formatacao';
import { Modal } from '@/compartilhado/ui/Modal';

/** Uma mensagem: as minhas à direita, as recebidas à esquerda, com atalho para a AV citada. */
export function BalaoDaMensagem({ mensagem }: { mensagem: MensagemDTO }) {
  const { minha, texto, av, imagens, criadaEm, lidaEm } = mensagem;
  return (
    <article
      className={clsx(
        'flex max-w-[75%] flex-col gap-1.5 rounded-xl px-3.5 py-2.5',
        minha ? 'self-end bg-primaria/12' : 'self-start border border-borda/60 bg-superficie-solida',
      )}
    >
      {av &&
        (av.id ? (
          <Link
            href={`/avs/detalhe/?id=${av.id}`}
            className="inline-flex w-fit items-center gap-1 text-xs font-semibold tabular-nums text-primaria hover:text-primaria-hover"
          >
            AV {av.numero}
            <ArrowUpRight aria-hidden className="size-3.5" />
          </Link>
        ) : (
          <span className="text-xs font-semibold tabular-nums text-texto-secundario">AV {av.numero}</span>
        ))}
      {imagens.map((imagem) => (
        <PrintDaMensagem key={imagem.id} imagem={imagem} />
      ))}
      {texto && <p className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{texto}</p>}
      <p className="self-end text-[11px] tabular-nums text-texto-secundario">
        <time dateTime={criadaEm} title={formatarDataHora(criadaEm)}>
          {new Date(criadaEm).toLocaleTimeString('pt-BR', { timeStyle: 'short' })}
        </time>
        {minha && (lidaEm ? <span title={`Lida em ${formatarDataHora(lidaEm)}`}> · Lida</span> : ' · Enviada')}
      </p>
    </article>
  );
}

/** Print da mensagem: só é lido da rede quando aparece na tela; clicar amplia. */
function PrintDaMensagem({ imagem }: { imagem: ImagemDaMensagemDTO }) {
  const referencia = useRef<HTMLDivElement>(null);
  const [conteudo, setConteudo] = useState<ConteudoDaImagemDTO | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [ampliada, setAmpliada] = useState(false);

  useEffect(() => {
    const elemento = referencia.current;
    if (!elemento) return;
    let cancelado = false;
    const observador = new IntersectionObserver(([entrada]) => {
      if (!entrada?.isIntersecting) return;
      observador.disconnect();
      clienteDesktop.mensagens
        .obterImagem(imagem.id)
        .then((lida) => !cancelado && setConteudo(lida))
        .catch((falha: unknown) => !cancelado && setErro(mensagemDeErro(falha)));
    });
    observador.observe(elemento);
    return () => {
      cancelado = true;
      observador.disconnect();
    };
  }, [imagem.id]);

  const url = conteudo && `data:${conteudo.tipoMime};base64,${conteudo.base64}`;
  return (
    <div ref={referencia} className="overflow-hidden rounded-lg border border-borda/60">
      {url ? (
        <button
          type="button"
          onClick={() => setAmpliada(true)}
          title={`Ampliar ${imagem.nomeArquivo}`}
          className="block h-44 w-72 max-w-full bg-texto/3"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- data: URI local, sem loader de otimização */}
          <img src={url} alt={imagem.nomeArquivo} className="size-full object-contain" />
        </button>
      ) : (
        <p className="grid h-44 w-72 max-w-full place-items-center bg-texto/3 px-3 text-center text-xs text-texto-secundario">
          {erro ?? 'Carregando imagem…'}
        </p>
      )}
      <Modal aberto={ampliada} aoFechar={() => setAmpliada(false)} titulo={imagem.nomeArquivo} largura="visualizador">
        {url && (
          // eslint-disable-next-line @next/next/no-img-element -- data: URI local, sem loader de otimização
          <img src={url} alt={imagem.nomeArquivo} className="size-full object-contain" />
        )}
      </Modal>
    </div>
  );
}
