import { Plus } from 'lucide-react';
import { Fragment, type ReactNode } from 'react';
import { formatarMoeda } from '@/compartilhado/formatacao';
import { Botao } from '@/compartilhado/ui/Botao';
import { nomeDoGrupo, type GrupoDeCusto } from '../custo-por-composicao';

/**
 * Corpo de uma tabela do Mapa de Custo: linhas corridas (item único) ou separadas por item/peça, com o
 * subtotal e o botão de incluir em cada grupo.
 * @param grupos itens ou peças do conjunto; vazio = sem separação
 * @param linhas linhas da tabela, com o grupo a que pertencem
 * @param colunas número de colunas (para a faixa do grupo ocupar a tabela toda)
 * @param rotuloAdicionar texto do botão de cada grupo
 * @param aoAdicionar inclui uma linha no grupo
 * @param desenhar desenha uma linha
 */
export function LinhasPorGrupo<L extends { chave: string; grupo?: string; custoTotal: string }>({
  grupos,
  linhas,
  colunas,
  rotuloAdicionar,
  aoAdicionar,
  desenhar,
}: {
  grupos: readonly GrupoDeCusto[];
  linhas: readonly L[];
  colunas: number;
  rotuloAdicionar: string;
  aoAdicionar: (grupo: string) => void;
  desenhar: (linha: L) => ReactNode;
}) {
  if (grupos.length === 0) return <tbody>{linhas.map(desenhar)}</tbody>;
  return (
    <tbody>
      {grupos.map((grupo) => {
        const doGrupo = linhas.filter((linha) => linha.grupo === grupo.chave);
        const subtotal = doGrupo.reduce((soma, linha) => soma + (Number(linha.custoTotal) || 0), 0);
        return (
          <Fragment key={grupo.chave}>
            <tr>
              <td colSpan={colunas} className="border-b border-borda/60 bg-texto/4 px-3 py-1.5">
                {/* Preso à esquerda: a tabela de processo rola para o lado e a faixa continua à vista. */}
                <div className="sticky left-3 flex w-fit items-center gap-3 text-xs">
                  <span className="font-semibold">{nomeDoGrupo(grupo)}</span>
                  <span className="tabular-nums text-texto-secundario">{formatarMoeda(subtotal)}</span>
                  <Botao tamanho="xs" icone={Plus} onClick={() => aoAdicionar(grupo.chave)}>
                    {rotuloAdicionar}
                  </Botao>
                </div>
              </td>
            </tr>
            {doGrupo.map(desenhar)}
          </Fragment>
        );
      })}
    </tbody>
  );
}
