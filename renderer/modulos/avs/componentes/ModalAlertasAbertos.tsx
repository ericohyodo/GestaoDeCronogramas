'use client';

import { AlertTriangle } from 'lucide-react';
import { useState } from 'react';
import type { AlertaDTO, ItemJustificativaEntrada } from '@contratos/avs.contrato';
import { Botao } from '@/compartilhado/ui/Botao';
import { AreaTexto } from '@/compartilhado/ui/Campos';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { Modal, RodapeModal } from '@/compartilhado/ui/Modal';

/** Mesma faixa que o processo principal aceita (JustificarAlertas). */
const MOTIVO_MIN = 5;
const MOTIVO_MAX = 500;

interface Props {
  /** Alertas de atenção sem justificativa; `null` fecha o modal. */
  alertas: AlertaDTO[] | null;
  enviando: boolean;
  erro: string | null;
  aoFechar: () => void;
  /** Recebe um item por alerta, todos com motivo válido. */
  aoConfirmar: (itens: ItemJustificativaEntrada[]) => void;
}

/**
 * "Alertas abertos": aparece no "Salvar e Liberar" quando a seção tem alerta de atenção sem justificativa.
 * Um motivo por alerta, de propósito (sem "justificar todos" com o mesmo texto). Quem monta deve trocar a `key`
 * quando a lista muda, para os motivos recomeçarem vazios.
 */
export function ModalAlertasAbertos({ alertas, enviando, erro, aoFechar, aoConfirmar }: Props) {
  const [motivos, setMotivos] = useState<Record<string, string>>({});
  const lista = alertas ?? [];
  const valido = (chave: string) => {
    const tamanho = (motivos[chave] ?? '').trim().length;
    return tamanho >= MOTIVO_MIN && tamanho <= MOTIVO_MAX;
  };
  const todosValidos = lista.length > 0 && lista.every((alerta) => valido(alerta.chave));

  return (
    <Modal
      aberto={alertas !== null}
      aoFechar={aoFechar}
      titulo="Alertas abertos"
      descricao="Esta seção tem alertas de atenção. Revise os valores ou explique por que seguem assim: o motivo fica registrado na AV e aparece na aba Finalização Comercial."
      largura="lg"
    >
      {erro && <MensagemErro className="mb-3" mensagem={erro} />}
      <ol className="flex max-h-[55dvh] flex-col gap-4 overflow-y-auto pr-1">
        {lista.map((alerta) => {
          const texto = motivos[alerta.chave] ?? '';
          const curto = texto.trim().length > 0 && texto.trim().length < MOTIVO_MIN;
          return (
            <li key={alerta.chave} className="flex flex-col gap-2 rounded-lg border border-alerta/40 bg-alerta/5 p-3">
              <div className="flex gap-2 text-sm">
                <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-alerta" />
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <p>{alerta.mensagem}</p>
                  {alerta.referencias.length > 0 && (
                    <p className="text-xs text-texto-sutil">Referência: {alerta.referencias.join(', ')}</p>
                  )}
                </div>
              </div>
              <AreaTexto
                rotulo="Motivo"
                rows={2}
                maxLength={MOTIVO_MAX}
                placeholder="Ex.: peça mais simples que as similares; pç/h confirmada com a produção."
                value={texto}
                erro={curto ? `Escreva pelo menos ${MOTIVO_MIN} caracteres.` : undefined}
                disabled={enviando}
                onChange={(e) => setMotivos((atual) => ({ ...atual, [alerta.chave]: e.target.value }))}
              />
            </li>
          );
        })}
      </ol>
      <RodapeModal>
        <Botao onClick={aoFechar} disabled={enviando}>
          Revisar valores
        </Botao>
        <Botao
          variante="primario"
          disabled={enviando || !todosValidos}
          onClick={() =>
            aoConfirmar(
              lista.map((alerta) => ({
                chave: alerta.chave,
                assinatura: alerta.assinatura,
                motivo: (motivos[alerta.chave] ?? '').trim(),
              })),
            )
          }
        >
          {enviando ? 'Liberando…' : 'Justificar e liberar'}
        </Botao>
      </RodapeModal>
    </Modal>
  );
}
