'use client';

import clsx from 'clsx';
import { ChevronDown, ChevronUp, Info, Plus } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { formatarMoeda } from '@/compartilhado/formatacao';
import { formatarNumeroBr } from '@/compartilhado/numero';
import { Botao, BotaoIcone } from '@/compartilhado/ui/Botao';
import { PainelVidro } from '@/compartilhado/ui/PainelVidro';
import { CLASSE_CELULA_EDITAVEL } from '../TabelaDeMateriais';
import {
  type BlocoEditavel,
  type Categoria,
  type DefinicaoDeBloco,
  gargaloDoBloco,
  type InvestimentoEditavel,
  type LinhaOperacaoProcesso,
  totalDasOperacoes,
  totalDeOperadores,
} from '../../processo/modelo';
import { Tabela } from '@/compartilhado/ui/Tabela';
import { CabecalhoDaTabelaDeOperacoes, type CampoDaOperacao, OperacaoDaTabela } from './LinhaDeOperacaoProcesso';


export type { CampoDaOperacao };

/** Indicador do cabeçalho do bloco. */
function Indicador({ children, destaque }: { children: ReactNode; destaque?: 'perigo' | 'alerta' }) {
  return (
    <span
      className={clsx(
        'rounded-md border border-borda bg-superficie-solida/80 px-2 py-0.5 text-[11px] tabular-nums',
        destaque === 'perigo' ? 'text-perigo' : destaque === 'alerta' ? 'text-alerta' : 'text-texto-secundario',
      )}
    >
      {children}
    </span>
  );
}

/**
 * Bloco de uma peça na Eng. Processo: cabeçalho com os códigos e indicadores (operações, operadores, gargalo,
 * investimento), croqui à esquerda e a sequência de operações à direita. Recolhível.
 */
export function BlocoDeProcesso({
  definicao,
  bloco,
  idListaOperacoes,
  idListaMaquinas,
  aoMudarBloco,
  aoMudarOperacao,
  aoMudarCroqui,
  aoMudarIndireta,
  aoMudarInvestimento,
  aoAdicionar,
  aoMover,
  aoRemover,
  aoPuxarDaMaquina,
  linhaPuxando = null,
  sugeridas,
}: {
  definicao: DefinicaoDeBloco;
  bloco: BlocoEditavel;
  idListaOperacoes: string;
  idListaMaquinas: string;
  aoMudarBloco: (campo: 'codigoFerkoda' | 'croqui', valor: string | null) => void;
  aoMudarOperacao: (chave: string, campo: CampoDaOperacao, valor: string) => void;
  aoMudarCroqui: (chave: string, croqui: string | null) => void;
  /** Marca/desmarca a operação como mão de obra indireta (rateio). */
  aoMudarIndireta: (chave: string, indireta: boolean) => void;
  aoMudarInvestimento: (chave: string, categoria: Categoria, campo: keyof InvestimentoEditavel, valor: string) => void;
  aoAdicionar: () => void;
  aoMover: (chave: string, direcao: -1 | 1) => void;
  aoRemover: (chave: string) => void;
  /** Puxa do SAFER as pçs/h e a eficiência da máquina da operação. */
  aoPuxarDaMaquina?: (chave: string) => void;
  /** Operação cuja máquina está sendo consultada no SAFER. */
  linhaPuxando?: string | null;
  /** Operações aceitas do "Sugerir com IA" ainda não gravadas (chave → origem). */
  sugeridas?: ReadonlyMap<string, string>;
}) {
  const [recolhido, setRecolhido] = useState(false);
  const [abertas, setAbertas] = useState<ReadonlySet<string>>(new Set());
  const gargalo = gargaloDoBloco(bloco.operacoes);
  const investimento = totalDasOperacoes(bloco.operacoes);
  const operadores = totalDeOperadores(bloco.operacoes);
  const titulo = [definicao.codigoCliente, definicao.descricao].filter(Boolean).join(' · ') || definicao.titulo;

  const alternar = (linha: LinhaOperacaoProcesso) =>
    setAbertas((atual) => {
      const nova = new Set(atual);
      if (nova.has(linha.chave)) nova.delete(linha.chave);
      else nova.add(linha.chave);
      return nova;
    });

  return (
    <PainelVidro className="overflow-hidden" data-bloco-processo={definicao.chave}>
      <header
        className={clsx(
          'flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3',
          definicao.tipo === 'raiz' && definicao.titulo !== 'Peça' ? 'bg-texto/5' : 'bg-primaria/8',
        )}
      >
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wide text-texto-secundario">
            {definicao.titulo} · cód. cliente
          </p>
          <p className="text-sm font-semibold text-titulo-secao [overflow-wrap:anywhere]" title={definicao.descricao ?? undefined}>
            {definicao.codigoCliente ?? '—'}
            {definicao.descricao && <span className="ml-2 font-normal text-texto-secundario">{definicao.descricao}</span>}
          </p>
        </div>
        <label className="flex flex-col gap-0.5">
          <span className="text-[11px] font-medium uppercase tracking-wide text-texto-secundario">Cód. Ferkoda</span>
          <input
            className={clsx(CLASSE_CELULA_EDITAVEL, 'h-7 w-36 font-semibold')}
            maxLength={60}
            value={bloco.codigoFerkoda}
            onChange={(e) => aoMudarBloco('codigoFerkoda', e.target.value)}
          />
        </label>
        <span className="flex-1" />
        <div className="flex flex-wrap items-center gap-1.5">
          <Indicador>
            {bloco.operacoes.length} {bloco.operacoes.length === 1 ? 'operação' : 'operações'}
          </Indicador>
          {operadores > 0 && <Indicador>{formatarNumeroBr(operadores, 0)} operadores</Indicador>}
          {gargalo && (
            <Indicador destaque="perigo">
              Gargalo {formatarNumeroBr(gargalo.pecasHora, 0)} pç/h{gargalo.maquina ? ` · ${gargalo.maquina}` : ''}
            </Indicador>
          )}
          {investimento > 0 && <Indicador destaque="alerta">Invest. {formatarMoeda(investimento)}</Indicador>}
        </div>
        <BotaoIcone
          icone={recolhido ? ChevronDown : ChevronUp}
          rotulo={recolhido ? `Abrir ${titulo}` : `Recolher ${titulo}`}
          onClick={() => setRecolhido((atual) => !atual)}
        />
      </header>

      {!recolhido && (
        // Responsivo à largura do próprio bloco (a página tem a coluna da equipe ao lado): com espaço, croqui à
        // esquerda; sem espaço, o croqui vai para cima e a sequência ocupa a largura toda.
        <div className="@container">
          <div className="grid grid-cols-1 gap-4 p-4">

          <div className="flex min-w-0 flex-col gap-2">
            {definicao.tipo === 'avulso' && (
              <p className="flex items-start gap-1.5 rounded-md bg-alerta/10 px-2 py-1.5 text-xs text-alerta">
                <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                Esta peça não está mais na Estrutura de Produto. As operações continuam salvas; remova-as se não valem mais.
              </p>
            )}
            {bloco.baseOrigem && <p className="text-[11px] text-texto-secundario">Base: {bloco.baseOrigem}</p>}
            {bloco.operacoes.length === 0 ? (
              <p className="py-2 text-xs text-texto-secundario">
                Nenhuma operação ainda. Inclua uma por vez, carregue um template por família ou busque um item similar.
              </p>
            ) : (
              // Tabela com colunas fixas (títulos alinhados com os campos); o Enter desce para a mesma coluna.
              <Tabela className="min-w-[55rem] table-fixed">
                <CabecalhoDaTabelaDeOperacoes />
                {bloco.operacoes.map((linha, indice) => (
                    <OperacaoDaTabela
                      key={linha.chave}
                      linha={linha}
                      indice={indice}
                      total={bloco.operacoes.length}
                      gargalo={bloco.operacoes.length > 1 && gargalo?.chave === linha.chave}
                      aberta={abertas.has(linha.chave)}
                      idListaOperacoes={idListaOperacoes}
                      idListaMaquinas={idListaMaquinas}
                      aoMudar={(campo, valor) => aoMudarOperacao(linha.chave, campo, valor)}
                      aoMudarCroqui={(croqui) => aoMudarCroqui(linha.chave, croqui)}
                      aoMudarIndireta={(indireta) => aoMudarIndireta(linha.chave, indireta)}
                      aoMudarInvestimento={(categoria, campo, valor) => aoMudarInvestimento(linha.chave, categoria, campo, valor)}
                      aoAlternar={() => alternar(linha)}
                      aoMover={(direcao) => aoMover(linha.chave, direcao)}
                      aoRemover={() => aoRemover(linha.chave)}
                      aoPuxarDaMaquina={aoPuxarDaMaquina ? () => aoPuxarDaMaquina(linha.chave) : undefined}
                      puxando={linhaPuxando === linha.chave}
                      sugerida={sugeridas?.get(linha.chave) ?? null}
                    />
                  ))}
              </Tabela>
            )}
            <div className="flex items-center justify-between">
              <Botao tamanho="sm" variante="fantasma" icone={Plus} onClick={aoAdicionar}>
                Incluir operação
              </Botao>
              {investimento > 0 && (
                <span className="text-xs text-texto-secundario">
                  Investimento da peça <span className="font-semibold text-texto">{formatarMoeda(investimento)}</span>
                </span>
              )}
            </div>
          </div>
          </div>
        </div>
      )}
    </PainelVidro>
  );
}
