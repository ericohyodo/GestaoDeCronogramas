'use client';

import clsx from 'clsx';
import { Check, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import type { SugestoesSecaoAvDTO } from '@contratos/ia.contrato';
import { Botao, BotaoIcone } from '@/compartilhado/ui/Botao';
import { PainelVidro } from '@/compartilhado/ui/PainelVidro';
import { type ItemDeSugestao, itensDasSugestoes, rotuloDaOrigem } from '../../sugestoes/mesclar';

/** Como cada item aparece no painel: onde vai e o que entra. */
export interface DescricaoDoItem {
  alvo: string;
  valor: string;
}

/**
 * Painel das sugestões da IA de uma aba: cada item com o alvo, o valor, o selo de origem e a justificativa,
 * para aceitar ou descartar. Aceitar só muda o formulário (campos vazios); gravar continua sendo o "Salvar".
 * @param sugestoes resposta do "Sugerir com IA"
 * @param descrever texto do alvo e do valor de cada item (depende da aba)
 * @param aoAceitar aplica os itens aceitos no formulário
 * @param aoFechar fecha o painel (os itens pendentes são descartados)
 */
export function PainelDeSugestoes({
  sugestoes,
  descrever,
  aoAceitar,
  aoFechar,
}: {
  sugestoes: SugestoesSecaoAvDTO;
  descrever: (item: ItemDeSugestao) => DescricaoDoItem;
  aoAceitar: (itens: ItemDeSugestao[]) => void;
  aoFechar: () => void;
}) {
  const [pendentes, setPendentes] = useState<ItemDeSugestao[]>(() => itensDasSugestoes(sugestoes));
  const [aceitos, setAceitos] = useState(0);

  const aceitar = (itens: ItemDeSugestao[]) => {
    if (itens.length === 0) return;
    aoAceitar(itens);
    setAceitos((atual) => atual + itens.length);
    const ids = new Set(itens.map((item) => item.id));
    setPendentes((atual) => atual.filter((item) => !ids.has(item.id)));
  };
  const descartar = (id: string) => setPendentes((atual) => atual.filter((item) => item.id !== id));

  const comparadoCom =
    sugestoes.similares.length > 0
      ? `Comparado com ${sugestoes.similares.length === 1 ? 'a AV' : `${sugestoes.similares.length} AVs`} ${sugestoes.similares.join(', ')}.`
      : 'Nenhuma AV parecida com esta aba preenchida: sugestões só pelo catálogo e pela estrutura.';

  return (
    <PainelVidro forte className="flex flex-col gap-3 border border-primaria/30 p-4" aria-label="Sugestões da IA">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2">
          <Sparkles aria-hidden className="mt-0.5 size-4 shrink-0 text-primaria" />
          <div>
            <p className="text-sm font-semibold text-texto">Sugestões da IA</p>
            <p className="text-xs text-texto-secundario">
              {comparadoCom} Só os campos vazios são preenchidos; revise e clique em Salvar para gravar.
            </p>
            {sugestoes.observacao && <p className="mt-1 text-xs text-texto-secundario">{sugestoes.observacao}</p>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {pendentes.length > 1 && (
            <Botao tamanho="sm" variante="primario" icone={Check} onClick={() => aceitar(pendentes)}>
              Aceitar todas
            </Botao>
          )}
          <BotaoIcone rotulo="Fechar as sugestões" icone={X} onClick={aoFechar} />
        </div>
      </div>

      {pendentes.length === 0 ? (
        <p className="text-xs text-texto-secundario">
          {aceitos > 0
            ? `${aceitos} ${aceitos === 1 ? 'sugestão aceita' : 'sugestões aceitas'}. Revise na aba e salve.`
            : 'A IA não encontrou o que sugerir para os campos vazios desta aba.'}
        </p>
      ) : (
        <ul className="flex max-h-96 flex-col gap-2 overflow-y-auto pr-1">
          {pendentes.map((item) => {
            const { alvo, valor } = descrever(item);
            const origem = item.sugestao.origem;
            return (
              <li key={item.id} className="flex items-start gap-3 rounded-lg border border-dashed border-primaria/40 bg-primaria/4 px-3 py-2">
                <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-texto">{alvo}</span>
                    <span
                      className={clsx(
                        'rounded px-1.5 text-[10px] font-semibold',
                        origem.tipo === 'av' ? 'bg-primaria/10 text-primaria' : 'bg-texto/8 text-texto-secundario',
                      )}
                    >
                      {rotuloDaOrigem(origem)}
                    </span>
                  </div>
                  <p className="mt-0.5 whitespace-pre-line text-sm text-texto">{valor}</p>
                  {item.sugestao.justificativa && (
                    <p className="mt-0.5 text-[11px] text-texto-sutil">{item.sugestao.justificativa}</p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Botao tamanho="xs" icone={Check} onClick={() => aceitar([item])}>
                    Aceitar
                  </Botao>
                  <Botao tamanho="xs" variante="fantasma" onClick={() => descartar(item.id)}>
                    Descartar
                  </Botao>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </PainelVidro>
  );
}
