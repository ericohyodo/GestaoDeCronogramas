'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Botao, BotaoIcone } from '@/compartilhado/ui/Botao';
import { EntradaNumero } from '@/compartilhado/ui/CampoNumero';
import { DialogoConfirmacao } from '@/compartilhado/ui/DialogoConfirmacao';
import { CelulaCabecalho, CelulaTabela, LinhaTabela, Tabela } from '@/compartilhado/ui/Tabela';
import { colarLinhas, novaLinhaDeItem, somaDosVolumes, type LinhaDeItem } from '../itens-da-av';
import { CLASSE_CELULA_EDITAVEL } from './TabelaDeMateriais';

/**
 * Itens da AV de múltiplos itens ou componentes do conjunto (este, sem volume). Aceita colar várias linhas de
 * uma planilha no campo Código. Tirar um item já gravado pede confirmação: a árvore e os materiais saem junto.
 * @param linhas linhas editáveis
 * @param aoMudar recebe a lista nova
 * @param tipo define os títulos e se há coluna de volume
 */
export function TabelaDeItensDaAv({
  linhas,
  aoMudar,
  tipo,
}: {
  linhas: LinhaDeItem[];
  aoMudar: (linhas: LinhaDeItem[]) => void;
  tipo: 'item' | 'componente';
}) {
  const [aRemover, setARemover] = useState<LinhaDeItem | null>(null);
  const comVolume = tipo === 'item';
  const nome = comVolume ? 'item' : 'componente';

  const mudar = (chave: string, campos: Partial<LinhaDeItem>) =>
    aoMudar(linhas.map((linha) => (linha.chave === chave ? { ...linha, ...campos } : linha)));
  const remover = (chave: string) => aoMudar(linhas.filter((linha) => linha.chave !== chave));
  const total = somaDosVolumes(linhas);

  return (
    <div className="flex flex-col gap-2">
      <Tabela>
        <thead>
          <tr>
            <CelulaCabecalho className="w-12 pl-3">Item</CelulaCabecalho>
            <CelulaCabecalho className="w-40">{comVolume ? 'Código' : 'Código do componente'}</CelulaCabecalho>
            <CelulaCabecalho>{comVolume ? 'Descrição' : 'Descrição do componente'}</CelulaCabecalho>
            {comVolume && <CelulaCabecalho className="w-32">Volume anual</CelulaCabecalho>}
            <CelulaCabecalho className="w-10 pr-3">
              <span className="sr-only">Remover</span>
            </CelulaCabecalho>
          </tr>
        </thead>
        <tbody>
          {linhas.map((linha, indice) => (
            <LinhaTabela key={linha.chave}>
              <CelulaTabela className="py-1.5 pl-3 text-center tabular-nums text-texto-secundario">{indice + 1}</CelulaTabela>
              <CelulaTabela className="py-1.5">
                <input
                  aria-label={`Código do ${nome} ${indice + 1}`}
                  className={CLASSE_CELULA_EDITAVEL}
                  maxLength={100}
                  value={linha.codigo}
                  onChange={(e) => mudar(linha.chave, { codigo: e.target.value })}
                  onPaste={(e) => {
                    const novas = colarLinhas(linhas, indice, e.clipboardData.getData('text'));
                    if (!novas) return;
                    e.preventDefault();
                    aoMudar(novas);
                  }}
                />
              </CelulaTabela>
              <CelulaTabela className="py-1.5">
                <input
                  aria-label={`Descrição do ${nome} ${indice + 1}`}
                  className={CLASSE_CELULA_EDITAVEL}
                  maxLength={200}
                  value={linha.descricao}
                  onChange={(e) => mudar(linha.chave, { descricao: e.target.value })}
                />
              </CelulaTabela>
              {comVolume && (
                <CelulaTabela className="py-1.5">
                  <EntradaNumero
                    aria-label={`Volume anual do item ${indice + 1}`}
                    className={CLASSE_CELULA_EDITAVEL}
                    valor={linha.volumeAnual}
                    aoMudar={(volumeAnual) => mudar(linha.chave, { volumeAnual })}
                  />
                </CelulaTabela>
              )}
              <CelulaTabela className="py-1.5 pr-3">
                <BotaoIcone
                  icone={Trash2}
                  rotulo={`Remover ${nome} ${indice + 1}`}
                  onClick={() => (linha.id ? setARemover(linha) : remover(linha.chave))}
                />
              </CelulaTabela>
            </LinhaTabela>
          ))}
        </tbody>
      </Tabela>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Botao tamanho="xs" icone={Plus} onClick={() => aoMudar([...linhas, novaLinhaDeItem()])}>
          Adicionar {nome}
        </Botao>
        <p className="text-xs text-texto-secundario">
          {comVolume && total > 0 && (
            <>
              Volume somado: <span className="font-semibold tabular-nums text-texto">{total.toLocaleString('pt-BR')} pç/ano</span>
              {' · '}
            </>
          )}
          Linhas em branco são ignoradas. É possível colar do Excel no campo Código.
        </p>
      </div>

      <DialogoConfirmacao
        aberto={aRemover !== null}
        titulo="Remover item da AV"
        mensagem={`Ao salvar a aba, a estrutura, a embalagem e os materiais lançados para o item ${aRemover?.codigo ?? ''} serão apagados. Remover?`}
        rotuloConfirmar="Remover"
        rotuloProcessando="Removendo…"
        aoConfirmar={async () => {
          if (aRemover) remover(aRemover.chave);
        }}
        aoFechar={() => setARemover(null)}
      />
    </div>
  );
}
