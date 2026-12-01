'use client';

// =====================================================================================================
// Item similar (aba Produto, bloco de anexos): a Eng. de Produto indica itens já existentes parecidos
// com a peça. A lista segue para a Eng. de Processo como referência para puxar as operações.
// =====================================================================================================

import { Plus, Trash2 } from 'lucide-react';
import { Botao, BotaoIcone } from '@/compartilhado/ui/Botao';
import { CampoTexto } from '@/compartilhado/ui/Campos';

const MAX_ITENS = 50;

/**
 * Checkbox "Item similar" + uma linha de texto por item indicado.
 * @param marcado se a peça tem item similar
 * @param itens textos digitados (pode conter linhas vazias enquanto edita)
 * @param aoMudar devolve o novo estado (marcado e itens)
 */
export function ItensSimilares({
  marcado,
  itens,
  aoMudar,
}: {
  marcado: boolean;
  itens: string[];
  aoMudar: (marcado: boolean, itens: string[]) => void;
}) {
  const alternar = (valor: boolean) => aoMudar(valor, valor && itens.length === 0 ? [''] : itens);
  const alterarItem = (indice: number, texto: string) =>
    aoMudar(marcado, itens.map((item, i) => (i === indice ? texto : item)));
  const removerItem = (indice: number) => aoMudar(marcado, itens.filter((_, i) => i !== indice));

  return (
    <div className="mt-4 flex flex-col gap-2 border-t border-borda/60 pt-4">
      <label className="flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          className="size-4 accent-primaria"
          checked={marcado}
          onChange={(e) => alternar(e.target.checked)}
        />
        Item similar
      </label>
      {marcado && (
        <>
          <p className="text-xs text-texto-secundario">
            Indique os itens já existentes parecidos com esta peça (código e/ou descrição). A Eng. de Processo verá
            esta lista para puxar as operações deles.
          </p>
          {itens.map((item, indice) => (
            <div key={indice} className="flex items-end gap-2">
              <CampoTexto
                rotulo={`Item similar ${indice + 1}`}
                classeContainer="flex-1"
                maxLength={200}
                placeholder="Ex.: 12345 — Suporte do queimador modelo Y"
                value={item}
                onChange={(e) => alterarItem(indice, e.target.value)}
              />
              <BotaoIcone icone={Trash2} rotulo={`Remover item similar ${indice + 1}`} onClick={() => removerItem(indice)} />
            </div>
          ))}
          {itens.length < MAX_ITENS && (
            <Botao
              tamanho="sm"
              variante="fantasma"
              icone={Plus}
              className="self-start"
              onClick={() => aoMudar(marcado, [...itens, ''])}
            >
              Adicionar item similar
            </Botao>
          )}
        </>
      )}
    </div>
  );
}
