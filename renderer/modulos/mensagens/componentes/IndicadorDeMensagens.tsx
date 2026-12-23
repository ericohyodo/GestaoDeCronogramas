'use client';

import { MessagesSquare } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import type { ContatoDTO } from '@contratos/mensagens.contrato';
import { useMensagensStore } from '../store/use-mensagens-store';

/** Intervalo da consulta ao banco compartilhado. */
const INTERVALO_MS = 20_000;

/** A conversa com esta pessoa está aberta e à vista? Então o aviso do Windows só atrapalharia. */
function conversaAVista(contatoId: string): boolean {
  return (
    document.hasFocus() &&
    window.location.pathname.startsWith('/mensagens') &&
    new URLSearchParams(window.location.search).get('para') === contatoId
  );
}

/**
 * Aviso do Windows para quem acabou de escrever. Mostra só o nome: o texto pode aparecer para quem estiver
 * olhando a tela (reunião, projetor).
 * @param contatos quem mandou mensagem desde a última consulta
 * @param abrir leva à conversa
 */
function avisarNoWindows(contatos: ContatoDTO[], abrir: (contatoId: string) => void): void {
  if (typeof Notification === 'undefined') return;
  for (const contato of contatos.filter(({ id }) => !conversaAVista(id)).slice(0, 3)) {
    const aviso = new Notification(`Mensagem de ${contato.nome}`, { body: 'Clique para ler.', silent: false });
    aviso.onclick = () => {
      window.focus();
      abrir(contato.id);
    };
  }
}

/** Ícone da barra superior: ponto vermelho com mensagens não lidas. Também consulta o banco periodicamente. */
export function IndicadorDeMensagens() {
  const router = useRouter();
  const naoLidas = useMensagensStore((estado) => estado.naoLidas);
  const atualizar = useMensagensStore((estado) => estado.atualizar);

  // Referência estável para o intervalo usar sempre a navegação atual.
  const abrirRef = useRef<(contatoId: string) => void>(() => undefined);
  useEffect(() => {
    abrirRef.current = (contatoId) => router.push(`/mensagens/?para=${contatoId}`);
  });

  useEffect(() => {
    const consultar = () =>
      atualizar()
        .then((novas) => avisarNoWindows(novas, (id) => abrirRef.current(id)))
        .catch(() => undefined); // sem rede/banco ocupado: tenta de novo no próximo ciclo
    void consultar();
    const temporizador = window.setInterval(consultar, INTERVALO_MS);
    return () => window.clearInterval(temporizador);
  }, [atualizar]);

  const rotulo = naoLidas > 0 ? `Mensagens: ${naoLidas} não lida${naoLidas > 1 ? 's' : ''}` : 'Mensagens';
  return (
    <Link
      href="/mensagens/"
      aria-label={rotulo}
      title={rotulo}
      className="relative grid size-8 place-items-center rounded-lg text-texto-secundario transition-colors hover:bg-texto/6 hover:text-texto"
    >
      <MessagesSquare aria-hidden className="size-4" />
      {naoLidas > 0 && (
        <span aria-hidden className="absolute right-1 top-1.5 size-2 rounded-full bg-perigo ring-2 ring-superficie-solida" />
      )}
    </Link>
  );
}
