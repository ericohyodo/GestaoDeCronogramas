'use client';

import clsx from 'clsx';
import { Fragment, useCallback, useEffect, useState } from 'react';
import { type ConversaDoChatDTO, LIMITES_MENSAGEM, type MensagemDTO } from '@contratos/mensagens.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { dataLocal, formatarData, hojeIso, somarDias } from '@/compartilhado/formatacao';
import { Botao } from '@/compartilhado/ui/Botao';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { useMensagensStore } from '../store/use-mensagens-store';
import { BalaoDaMensagem } from './BalaoDaMensagem';
import { EscreverMensagem } from './EscreverMensagem';

/** Conversa aberta consulta mais rápido que o indicador da barra superior. */
const INTERVALO_MS = 5_000;
const MAXIMO = 500;

/** "Hoje", "Ontem" ou a data, para separar os dias da conversa. */
function rotuloDoDia(dia: string): string {
  const hoje = hojeIso();
  if (dia === hoje) return 'Hoje';
  return dia === somarDias(hoje, -1) ? 'Ontem' : formatarData(dia);
}

/**
 * Conversa com uma pessoa. Consulta enquanto a janela está visível e só marca como lida com a janela em foco
 * (janela aberta atrás de outra não conta como leitura).
 * @param contatoId a outra pessoa
 * @param avInicial AV já citada ao abrir (vinda da tela da AV)
 * @param online a pessoa está com o app aberto
 */
export function Conversa({
  contatoId,
  avInicial,
  online,
}: {
  contatoId: string;
  avInicial: string | null;
  online: boolean;
}) {
  const atualizarCaixa = useMensagensStore((estado) => estado.atualizar);
  const [conversa, setConversa] = useState<ConversaDoChatDTO | null>(null);
  const [limite, setLimite] = useState<number>(LIMITES_MENSAGEM.porPagina);
  const [erro, setErro] = useState<string | null>(null);

  /** Lê a conversa e, com a janela em foco, marca o que foi mostrado como lido. */
  const consultar = useCallback(
    async (cancelado: () => boolean) => {
      try {
        const lida = await clienteDesktop.mensagens.obterConversa({ contatoId, limite });
        if (cancelado()) return;
        setConversa(lida);
        setErro(null);
        const ultimaNaoLida = lida.mensagens.findLast((mensagem) => !mensagem.minha && !mensagem.lidaEm);
        if (ultimaNaoLida && document.hasFocus()) {
          await clienteDesktop.mensagens.marcarLida({ contatoId, ate: ultimaNaoLida.criadaEm });
          await atualizarCaixa();
        }
      } catch (falha) {
        if (!cancelado()) setErro(mensagemDeErro(falha));
      }
    },
    [contatoId, limite, atualizarCaixa],
  );

  useEffect(() => {
    let encerrado = false;
    const rodar = () => {
      if (document.visibilityState === 'visible') void consultar(() => encerrado);
    };
    rodar();
    const temporizador = window.setInterval(rodar, INTERVALO_MS);
    window.addEventListener('focus', rodar);
    return () => {
      encerrado = true;
      window.clearInterval(temporizador);
      window.removeEventListener('focus', rodar);
    };
  }, [consultar]);

  const aoEnviar = (mensagem: MensagemDTO) => {
    setConversa((atual) =>
      atual && !atual.mensagens.some(({ id }) => id === mensagem.id)
        ? { ...atual, mensagens: [...atual.mensagens, mensagem] }
        : atual,
    );
    void atualizarCaixa().catch(() => undefined);
  };

  if (!conversa) {
    return (
      <div className="flex-1 p-5">
        {erro ? <MensagemErro mensagem={erro} /> : <p className="text-sm text-texto-secundario">Carregando…</p>}
      </div>
    );
  }

  const { contato, mensagens, temAnteriores } = conversa;
  return (
    <section aria-label={`Conversa com ${contato.nome}`} className="flex min-w-0 flex-1 flex-col">
      <header className="flex items-baseline gap-2 border-b border-borda/60 px-5 py-3">
        <h2 className="truncate text-sm font-semibold">{contato.nome}</h2>
        <span className={clsx('text-xs', online ? 'text-sucesso' : 'text-texto-sutil')}>
          {!contato.ativo ? 'conta desativada' : online ? 'com o app aberto' : 'fora do app'}
        </span>
      </header>

      {/* Coluna invertida: a conversa abre no fim e fica lá quando chega mensagem; carregar as anteriores não pula. */}
      <div className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto">
        <div role="log" aria-live="polite" className="flex flex-col gap-2 px-5 py-4">
          {temAnteriores &&
            (limite < MAXIMO ? (
              <Botao
                variante="fantasma"
                tamanho="sm"
                className="self-center"
                onClick={() => setLimite((n) => Math.min(MAXIMO, n + LIMITES_MENSAGEM.porPagina))}
              >
                Carregar anteriores
              </Botao>
            ) : (
              <p className="text-center text-xs text-texto-sutil">Mostrando as {MAXIMO} mensagens mais recentes.</p>
            ))}
          {mensagens.length === 0 && (
            <p className="py-10 text-center text-sm text-texto-secundario">Nenhuma mensagem ainda. Escreva a primeira.</p>
          )}
          {mensagens.map((mensagem, indice) => {
            const dia = dataLocal(mensagem.criadaEm);
            const anterior = mensagens[indice - 1];
            return (
              <Fragment key={mensagem.id}>
                {(!anterior || dataLocal(anterior.criadaEm) !== dia) && (
                  <p className="my-2 text-center text-xs font-medium text-texto-sutil">{rotuloDoDia(dia)}</p>
                )}
                <BalaoDaMensagem mensagem={mensagem} />
              </Fragment>
            );
          })}
        </div>
      </div>

      {erro && (
        <div className="px-5 pb-2">
          <MensagemErro mensagem={erro} aoFechar={() => setErro(null)} />
        </div>
      )}
      {contato.ativo ? (
        <EscreverMensagem contato={contato} avInicial={avInicial} aoEnviar={aoEnviar} />
      ) : (
        <p className="border-t border-borda/60 px-5 py-4 text-sm text-texto-secundario">
          Esta conta foi desativada e não recebe mensagens.
        </p>
      )}
    </section>
  );
}
