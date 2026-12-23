'use client';

import { Calculator, Plus, Trash2 } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import type { ItemCatalogoMaterialDTO } from '@contratos/avs.contrato';
import { formatarMoeda } from '@/compartilhado/formatacao';
import { EntradaNumero } from '@/compartilhado/ui/CampoNumero';
import { Botao, BotaoIcone } from '@/compartilhado/ui/Botao';
import { CelulaCabecalho, CelulaTabela, LinhaTabela, Tabela } from '@/compartilhado/ui/Tabela';
import { Ajuda } from '@/compartilhado/ui/Ajuda';
import type { GrupoDeCusto } from '../custo-por-composicao';
import { LinhasPorGrupo } from './LinhasPorGrupo';
import { BotaoLimparCampos, TituloSecao } from './SecaoAv';
import type { LinhaMaterialEditavel } from '../linha-de-material';

export { calcularCustoTotal, novaLinhaMaterial, type LinhaMaterialEditavel } from '../linha-de-material';

export const CLASSE_CELULA_EDITAVEL =
  'h-8 w-full rounded-md border border-borda bg-superficie-solida/80 px-2 text-xs text-texto ' +
  'placeholder:text-texto-sutil focus:border-primaria focus:outline-none focus:ring-2 focus:ring-primaria/20';

export function TabelaDeMateriais({
  titulo,
  idCatalogo,
  catalogo,
  linhas,
  aoMudar,
  aoAdicionar,
  aoRemover,
  aoLimpar,
  aoCalcular,
  acoes,
  aoSairDoCustoUnitario,
  grupos = [],
  semTotal = false,
}: {
  /** Chamado ao sair do campo "Custo unit." quando o valor mudou (ex.: oferecer o custo às linhas iguais). */
  aoSairDoCustoUnitario?: (chave: string) => void;
  aoLimpar: () => void;
  /** Recalcula o custo total de todos os itens (quantidade bruta × custo unitário). */
  aoCalcular: () => void;
  /** Botões extras (ex.: trazer componentes da estrutura do produto) acima da tabela. */
  acoes?: ReactNode;
  titulo: string;
  /** Id único do <datalist> (evita colidir quando a mesma tabela aparece mais de uma vez na página). */
  idCatalogo: string;
  /** Sugestões de código+descrição — texto livre continua permitido, isto só acelera a digitação. */
  catalogo: ItemCatalogoMaterialDTO[];
  linhas: LinhaMaterialEditavel[];
  aoMudar: (chave: string, campo: keyof LinhaMaterialEditavel, valor: string) => void;
  aoAdicionar: (grupo?: string) => void;
  /** Itens ou peças do conjunto em que as linhas são separadas; vazio na AV de item único. */
  grupos?: readonly GrupoDeCusto[];
  /** Sem o total da seção (em múltiplos itens, somar produtos diferentes não faz sentido). */
  semTotal?: boolean;
  aoRemover: (chave: string) => void;
}) {
  const total = linhas.reduce((soma, linha) => soma + (Number(linha.custoTotal) || 0), 0);
  // Custo unitário ao entrar no campo: ao sair, só avisa se mudou.
  const custoAoEntrar = useRef<string | null>(null);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <TituloSecao>{titulo}</TituloSecao>
          <Ajuda texto={`Itens de ${titulo.toLowerCase()} consumidos por peça. Informe código, descrição, quantidades, unidade e custo; o custo total de cada item soma no Custo/Pç.`} />
        </div>
        <div className="flex items-center gap-2">
          <Botao
            tamanho="sm"
            icone={Calculator}
            disabled={linhas.length === 0}
            title="Custo total = quantidade bruta × custo unitário, em todos os itens"
            onClick={aoCalcular}
          >
            Calcular
          </Botao>
          <BotaoLimparCampos aoLimpar={aoLimpar} disabled={linhas.length === 0} />
          {grupos.length === 0 && <BotaoIcone icone={Plus} rotulo={`Adicionar item em ${titulo}`} onClick={() => aoAdicionar()} />}
        </div>
      </div>
      {acoes}
      {(linhas.length > 0 || grupos.length > 0) && (
        <>
          <Tabela>
            <thead>
              <tr>
                <CelulaCabecalho className="w-28 pl-3" ajuda="Código do item no ERP. Preenchido sozinho ao escolher uma descrição do catálogo.">
                  Código
                </CelulaCabecalho>
                <CelulaCabecalho ajuda="Nome do material, insumo ou embalagem. Comece a digitar para ver as sugestões do catálogo; texto livre também é aceito.">
                  Descrição
                </CelulaCabecalho>
                <CelulaCabecalho className="w-24" ajuda="Quantidade bruta por peça: o que é consumido, incluindo sobras e perdas.">
                  Qtde bruta
                </CelulaCabecalho>
                <CelulaCabecalho className="w-24" ajuda="Quantidade líquida por peça: o que realmente fica no produto acabado.">
                  Qtde net
                </CelulaCabecalho>
                <CelulaCabecalho className="w-20" ajuda="Unidade de medida da quantidade (kg, m, un, L…).">
                  U.M.
                </CelulaCabecalho>
                <CelulaCabecalho className="w-28" ajuda="Custo de uma unidade de medida do item, em reais.">
                  Custo unit.
                </CelulaCabecalho>
                <CelulaCabecalho className="w-28" ajuda="Custo do item por peça (quantidade bruta × custo unitário). Entra na soma do Custo/Pç.">
                  Custo total
                </CelulaCabecalho>
                <CelulaCabecalho className="w-10 pr-3">
                  <span className="sr-only">Remover</span>
                </CelulaCabecalho>
              </tr>
            </thead>
            <LinhasPorGrupo
              grupos={grupos}
              linhas={linhas}
              colunas={8}
              rotuloAdicionar="Adicionar item"
              aoAdicionar={aoAdicionar}
              desenhar={(linha) => (
                <LinhaTabela key={linha.chave}>
                  <CelulaTabela className="pl-3">
                    <input
                      className={CLASSE_CELULA_EDITAVEL}
                      value={linha.codigoItem}
                      onChange={(e) => aoMudar(linha.chave, 'codigoItem', e.target.value)}
                    />
                  </CelulaTabela>
                  <CelulaTabela>
                    <input
                      list={idCatalogo}
                      className={CLASSE_CELULA_EDITAVEL}
                      value={linha.descricao}
                      onChange={(e) => aoMudar(linha.chave, 'descricao', e.target.value)}
                      placeholder="Descrição do item"
                    />
                  </CelulaTabela>
                  <CelulaTabela>
                    <EntradaNumero
                      casas={4}
                      className={CLASSE_CELULA_EDITAVEL}
                      valor={linha.qtdeBruta}
                      aoMudar={(v) => aoMudar(linha.chave, 'qtdeBruta', v)}
                    />
                  </CelulaTabela>
                  <CelulaTabela>
                    <EntradaNumero
                      casas={4}
                      className={CLASSE_CELULA_EDITAVEL}
                      valor={linha.qtdeNet}
                      aoMudar={(v) => aoMudar(linha.chave, 'qtdeNet', v)}
                    />
                  </CelulaTabela>
                  <CelulaTabela>
                    <input
                      className={CLASSE_CELULA_EDITAVEL}
                      value={linha.unidadeMedida}
                      onChange={(e) => aoMudar(linha.chave, 'unidadeMedida', e.target.value)}
                      placeholder="KG"
                    />
                  </CelulaTabela>
                  <CelulaTabela>
                    <EntradaNumero
                      casas={4}
                      className={CLASSE_CELULA_EDITAVEL}
                      moeda
                      valor={linha.custoUnitario}
                      aoMudar={(v) => aoMudar(linha.chave, 'custoUnitario', v)}
                      onFocus={() => {
                        custoAoEntrar.current = linha.custoUnitario;
                      }}
                      onBlur={() => {
                        const mudou = custoAoEntrar.current !== linha.custoUnitario;
                        custoAoEntrar.current = null;
                        if (mudou && linha.custoUnitario.trim()) aoSairDoCustoUnitario?.(linha.chave);
                      }}
                    />
                  </CelulaTabela>
                  <CelulaTabela>
                    <EntradaNumero
                      casas={4}
                      className={CLASSE_CELULA_EDITAVEL}
                      moeda
                      valor={linha.custoTotal}
                      aoMudar={(v) => aoMudar(linha.chave, 'custoTotal', v)}
                    />
                  </CelulaTabela>
                  <CelulaTabela className="pr-3">
                    <BotaoIcone icone={Trash2} rotulo="Remover item" onClick={() => aoRemover(linha.chave)} />
                  </CelulaTabela>
                </LinhaTabela>
              )}
            />
          </Tabela>
          {!semTotal && (
            <p className="self-end text-xs text-texto-secundario">
              Total {titulo.toLowerCase()}: <span className="font-semibold text-texto">{formatarMoeda(total)}</span>
            </p>
          )}
        </>
      )}
      <datalist id={idCatalogo}>
        {catalogo.map((item) => (
          <option key={item.codigo} value={item.descricao} />
        ))}
      </datalist>
    </div>
  );
}
