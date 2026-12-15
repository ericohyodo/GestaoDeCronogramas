'use client';

import { CroquiDaPeca } from './CroquiDaPeca';
import clsx from 'clsx';
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, CircleCheck, DatabaseArrowDown, Sparkles, Trash2, Wrench } from 'lucide-react';
import type { ReactNode } from 'react';
import { CATEGORIAS_INVESTIMENTO_OPERACAO, type OrigemPecasHoraDTO } from '@contratos/avs.contrato';
import { formatarDataHora, formatarMoeda } from '@/compartilhado/formatacao';
import { formatarNumeroBr } from '@/compartilhado/numero';
import { EntradaNumero } from '@/compartilhado/ui/CampoNumero';
import { BotaoIcone } from '@/compartilhado/ui/Botao';
import { Ajuda } from '@/compartilhado/ui/Ajuda';
import { CLASSE_CELULA_EDITAVEL } from '../TabelaDeMateriais';
import {
  AJUDA_CATEGORIA,
  type Categoria,
  type InvestimentoEditavel,
  type LinhaOperacaoProcesso,
  paraNumero,
  pecasHoraOee,
  ROTULO_CATEGORIA,
  totalDaOperacao,
} from '../../processo/modelo';

// =====================================================================================================
// Sequência de operações como tabela no estilo do Excel: cabeçalho azul, faixas alternadas por operação
// e grade em cinza claro. Cada operação é um <tbody> com a linha de valores, a faixa de investimentos e,
// quando aberto, o editor dos investimentos — as três na mesma cor da faixa.
// =====================================================================================================

/** Colunas de dados (as faixas de investimento ocupam todas). As ações ficam numa coluna à parte, fora da grade. */
export const COLUNAS_DA_TABELA = 8;


/** Grade em cinza claro: linhas de baixo e da direita de cada célula (a da esquerda fica na 1ª coluna). */
const GRADE = 'border-b border-r border-borda';

export type CampoDaOperacao = 'descricao' | 'maquina' | 'setor' | 'qtdeOperadores' | 'pecasHora' | 'eficiencia';

/** Título de coluna no cabeçalho azul (o ícone de ajuda fica claro sobre o azul). */
function Titulo({ children, ajuda, direita, primeira, ultima }: {
  children?: ReactNode;
  ajuda?: string;
  direita?: boolean;
  primeira?: boolean;
  ultima?: boolean;
}) {
  return (
    <th
      scope="col"
      className={clsx(
        'whitespace-nowrap border-r border-primaria-hover bg-primaria px-2 py-2 text-[11px] font-semibold text-sobre-primaria',
        '[&_button]:text-sobre-primaria/75 [&_button:hover]:text-sobre-primaria',
        direita ? 'text-right' : 'text-left',
        primeira && 'rounded-tl-lg',
        ultima && 'rounded-tr-lg border-r-0',
      )}
    >
      <span className={clsx('inline-flex items-center gap-1', direita && 'flex-row-reverse')}>
        {children}
        {ajuda && <Ajuda texto={ajuda} />}
      </span>
    </th>
  );
}

/** Larguras das colunas e cabeçalho da tabela de operações. */
export function CabecalhoDaTabelaDeOperacoes() {
  return (
    <>
      <colgroup>
        {/* Croqui da operação, à esquerda e fora da grade (como a coluna das ações). */}
        <col className="w-36" />
        <col className="w-10" />
        <col />
        <col className="w-24" />
        <col className="w-28" />
        <col className="w-14" />
        <col className="w-22" />
        <col className="w-20" />
        <col className="w-20" />
        <col className="w-10" />
      </colgroup>
      <thead>
        <tr>
          <th scope="col" className="px-2 pb-2 text-left align-bottom text-[11px] font-semibold text-texto-secundario">
            Croqui
          </th>
          <Titulo primeira>OP</Titulo>
          <Titulo>Operação</Titulo>
          <Titulo ajuda="Máquina em que a operação é feita. Ao carregar do SAFER, vem da folha de processo.">Máquina</Titulo>
          <Titulo ajuda="Setor (célula) da máquina. Ao carregar do SAFER, vem da folha de processo.">Setor</Titulo>
          <Titulo direita>Oper.</Titulo>
          <Titulo direita ajuda="Peças por hora com a máquina rodando a 100% (cadência padrão).">
            Pç/h 100%
          </Titulo>
          <Titulo
            direita
            ajuda="Eficiência de custo da máquina. Com o selo SAFER, veio do SAFER (Atualizar eficiências busca o valor vigente); digitar troca para valor manual."
          >
            Efic. %
          </Titulo>
          <Titulo direita ultima ajuda="Pç/h 100% × eficiência: a cadência real considerada na capacidade. A menor do bloco é o gargalo.">
            Pç/h OEE
          </Titulo>
          {/* Coluna das ações, fora da tabela visual: sem fundo nem grade. */}
          <th scope="col">
            <span className="sr-only">Ações</span>
          </th>
        </tr>
      </thead>
    </>
  );
}

/** Rótulo curto da origem da pç/h (digitada não tem selo). */
const ROTULO_ORIGEM_PECAS_HORA: Record<Exclude<OrigemPecasHoraDTO, 'manual'>, string> = {
  maquina: 'SAFER',
  folha: 'FOLHA',
  template: 'TEMPLATE',
  av: 'OUTRA AV',
  ia: 'IA',
};

/**
 * Selo de onde veio a pç/h (padrão da máquina no SAFER, folha de processo, template, outra AV ou IA), com a
 * referência ao passar o mouse. Pç/h digitada não tem selo.
 * @param origem origem da pç/h
 * @param referencia ex.: "OEE vigente 07/2026", "AV 26-012"
 */
function SeloDaPecasHora({ origem, referencia }: { origem: OrigemPecasHoraDTO | null; referencia: string | null }) {
  if (!origem || origem === 'manual') return null;
  return (
    <span className="mt-0.5 block text-right text-[10px] font-semibold text-primaria" title={referencia ?? undefined}>
      {ROTULO_ORIGEM_PECAS_HORA[origem]}
    </span>
  );
}

/** Chip de um investimento com valor. */
function ChipDeInvestimento({ categoria, item }: { categoria: Categoria; item: InvestimentoEditavel }) {
  const valor = paraNumero(item.valor) ?? 0;
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium',
        item.pagoPor === 'cliente' ? 'bg-sucesso/12 text-sucesso' : 'bg-alerta/12 text-alerta',
      )}
    >
      <Wrench aria-hidden className="size-3" />
      {ROTULO_CATEGORIA[categoria]} {formatarMoeda(valor)} · {item.pagoPor === 'cliente' ? 'Cliente' : 'Ferkoda'}
      {item.descricao.trim() && <span className="font-normal opacity-80">· {item.descricao.trim()}</span>}
    </span>
  );
}

/**
 * Uma operação da tabela (um `<tbody>`): linha de valores, faixa de investimentos (chips; "Investimentos" abre os
 * quatro campos) e o editor aberto, todos na mesma faixa de cor.
 */
export function OperacaoDaTabela({
  linha,
  indice,
  total,
  gargalo,
  aberta,
  idListaOperacoes,
  idListaMaquinas,
  aoMudar,
  aoMudarCroqui,
  aoMudarIndireta,
  aoMudarInvestimento,
  aoAlternar,
  aoMover,
  aoRemover,
  aoPuxarDaMaquina,
  puxando = false,
  sugerida = null,
}: {
  linha: LinhaOperacaoProcesso;
  indice: number;
  total: number;
  /** Esta é a operação de menor pç/h OEE do bloco. */
  gargalo: boolean;
  /** Editor de investimentos aberto. */
  aberta: boolean;
  idListaOperacoes: string;
  idListaMaquinas: string;
  aoMudar: (campo: CampoDaOperacao, valor: string) => void;
  /** Troca (ou remove, com `null`) o croqui da operação. */
  aoMudarCroqui: (croqui: string | null) => void;
  /** Marca/desmarca a mão de obra indireta (rateio). */
  aoMudarIndireta: (indireta: boolean) => void;
  aoMudarInvestimento: (categoria: Categoria, campo: keyof InvestimentoEditavel, valor: string) => void;
  aoAlternar: () => void;
  aoMover: (direcao: -1 | 1) => void;
  aoRemover: () => void;
  /** Busca no SAFER as pçs/h padrão e a eficiência da máquina da linha (ausente = sem o botão). */
  aoPuxarDaMaquina?: () => void;
  /** Consulta ao SAFER desta linha em andamento. */
  puxando?: boolean;
  /** Origem da sugestão da IA aceita e ainda não gravada (`null` = linha comum). */
  sugerida?: string | null;
}) {
  const oee = pecasHoraOee(linha);
  const totalInvestido = totalDaOperacao(linha);
  const comValor = CATEGORIAS_INVESTIMENTO_OPERACAO.filter((categoria) => (paraNumero(linha.investimentos[categoria].valor) ?? 0) > 0);
  const numero = (indice + 1) * 10;
  // Primeira coluna: grade à esquerda; no gargalo, barra vermelha (o fundo continua o da faixa).
  const colunaInicial = clsx('border-l', gargalo ? 'border-l-4 border-l-perigo' : 'border-l-borda');
  // Valores e investimentos da mesma operação ficam separados só por um tracejado claro.
  // A cor da faixa vai em cada célula de dados (e não no <tbody>) para a coluna das ações ficar sem fundo.
  const faixa = indice % 2 === 0 ? 'bg-primaria/4' : 'bg-primaria/11';
  const celula = clsx(faixa, 'border-r border-r-borda border-b border-b-borda/80 [border-bottom-style:dashed] px-1.5 py-1.5 align-top');

  return (
    <tbody>
      <tr>
        {/* Croqui da operação: ocupa a altura da operação inteira (valores + investimentos). */}
        <td rowSpan={aberta ? 3 : 2} className="pt-1.5 pr-2 align-top">
          <CroquiDaPeca compacto croqui={linha.croqui} titulo={`operação ${numero}`} aoMudar={aoMudarCroqui} />
        </td>
        <td className={clsx(celula, colunaInicial, 'pt-3 text-center text-sm font-semibold tabular-nums text-texto', sugerida && 'outline-2 -outline-offset-2 outline-dashed outline-primaria/60')}>
          {numero}
          {sugerida && (
            <span title={`${sugerida} (aceita, ainda não gravada)`} className="mt-1 flex justify-center text-primaria">
              <Sparkles aria-hidden className="size-3.5" />
              <span className="sr-only">Sugestão da IA: {sugerida}</span>
            </span>
          )}
        </td>
        <td className={celula}>
          <input
            aria-label={`Descrição da operação ${numero}`}
            list={idListaOperacoes}
            className={CLASSE_CELULA_EDITAVEL}
            value={linha.descricao}
            maxLength={200}
            onChange={(e) => aoMudar('descricao', e.target.value)}
          />
        </td>
        <td className={celula}>
          <input
            aria-label={`Máquina da operação ${numero}`}
            list={idListaMaquinas}
            className={CLASSE_CELULA_EDITAVEL}
            value={linha.maquina}
            maxLength={100}
            onChange={(e) => aoMudar('maquina', e.target.value)}
          />
        </td>
        <td className={celula}>
          <input
            aria-label={`Setor da operação ${numero}`}
            className={CLASSE_CELULA_EDITAVEL}
            value={linha.setor}
            maxLength={100}
            onChange={(e) => aoMudar('setor', e.target.value)}
          />
          <label
            className="mt-1 flex cursor-pointer items-center gap-1 text-[11px] text-texto-secundario"
            title="Mão de obra indireta (ex.: Recebimento): vai para o rateio. Não precisa de máquina nem de pç/h e não entra na Carga Máquina do PCP nem no Mapa de Custo."
          >
            <input
              type="checkbox"
              className="size-3.5 accent-primaria"
              checked={linha.indireta}
              onChange={(e) => aoMudarIndireta(e.target.checked)}
            />
            Indireta (rateio)
          </label>
        </td>
        <td className={celula}>
          <EntradaNumero
            aria-label={`Operadores da operação ${numero}`}
            casas={1}
            className={clsx(CLASSE_CELULA_EDITAVEL, 'text-right')}
            valor={linha.qtdeOperadores}
            aoMudar={(v) => aoMudar('qtdeOperadores', v)}
          />
        </td>
        <td className={celula}>
          <EntradaNumero
            aria-label={`Peças por hora a 100% da operação ${numero}`}
            casas={2}
            className={clsx(CLASSE_CELULA_EDITAVEL, 'text-right')}
            valor={linha.pecasHora}
            aoMudar={(v) => aoMudar('pecasHora', v)}
          />
          <SeloDaPecasHora origem={linha.pecasHoraOrigem} referencia={linha.pecasHoraReferencia} />
        </td>
        <td className={celula}>
          <EntradaNumero
            aria-label={`Eficiência em % da operação ${numero}`}
            casas={2}
            maximo={150}
            className={clsx(CLASSE_CELULA_EDITAVEL, 'text-right')}
            valor={linha.eficiencia}
            aoMudar={(v) => aoMudar('eficiencia', v)}
          />
          {linha.eficienciaOrigem === 'padrao' && (
            <span
              className="mt-0.5 block text-right text-[10px] font-semibold text-alerta"
              title="O SAFER não tem eficiência de custo robusta para esta máquina (sem valor, zero ou máquina desconhecida): usado o padrão de 65%."
            >
              PADRÃO
            </span>
          )}
          {linha.eficienciaOrigem === 'safer' && (
            <span
              className="mt-0.5 block text-right text-[10px] font-semibold text-primaria"
              title={linha.eficienciaLidaEm ? `Lida do SAFER em ${formatarDataHora(linha.eficienciaLidaEm)}` : 'Lida do SAFER'}
            >
              SAFER
            </span>
          )}
        </td>
        <td
          className={clsx(celula, 'pt-3 pr-2.5 text-right text-sm tabular-nums', gargalo ? 'font-semibold text-perigo' : 'text-texto')}
          title={gargalo ? 'Gargalo do bloco (menor pç/h OEE)' : undefined}
        >
          {oee != null ? formatarNumeroBr(oee, 0) : '—'}
        </td>
        {/* Ações à direita, fora da grade: ocupam a altura da operação inteira (valores + investimentos). */}
        <td rowSpan={aberta ? 3 : 2} className="pt-1.5 pl-1.5 align-top">
          <div className="flex flex-col items-center gap-0.5">
            {aoPuxarDaMaquina && (
              <BotaoIcone
                icone={DatabaseArrowDown}
                rotulo={
                  linha.maquina.trim()
                    ? `Puxar do SAFER as pçs/h e a eficiência da máquina ${linha.maquina.trim()} (operação ${numero})`
                    : `Informe a máquina da operação ${numero} para puxar os dados do SAFER`
                }
                tamanho="xs"
                disabled={!linha.maquina.trim() || puxando}
                onClick={aoPuxarDaMaquina}
              />
            )}
            <BotaoIcone icone={ArrowUp} rotulo={`Subir a operação ${numero}`} tamanho="xs" disabled={indice === 0} onClick={() => aoMover(-1)} />
            <BotaoIcone
              icone={ArrowDown}
              rotulo={`Descer a operação ${numero}`}
              tamanho="xs"
              disabled={indice === total - 1}
              onClick={() => aoMover(1)}
            />
            <BotaoIcone icone={Trash2} rotulo={`Remover a operação ${numero}`} tamanho="xs" onClick={aoRemover} />
          </div>
        </td>
      </tr>

      <tr>
        <td colSpan={COLUNAS_DA_TABELA} className={clsx(faixa, colunaInicial, aberta ? 'border-b border-b-borda/80 [border-bottom-style:dashed]' : GRADE, 'border-r border-r-borda py-1.5 pr-2 pl-12')}>
          <div className="flex flex-wrap items-center gap-1.5">
            {comValor.length === 0 ? (
              <span className="inline-flex items-center gap-1 text-[11px] text-texto-sutil">
                <CircleCheck aria-hidden className="size-3.5" />
                Sem investimento: tudo existente
              </span>
            ) : (
              comValor.map((categoria) => <ChipDeInvestimento key={categoria} categoria={categoria} item={linha.investimentos[categoria]} />)
            )}
            <span className="flex-1" />
            {totalInvestido > 0 && <span className="text-xs font-semibold tabular-nums text-texto">{formatarMoeda(totalInvestido)}</span>}
            <button
              type="button"
              aria-expanded={aberta}
              onClick={aoAlternar}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-primaria hover:bg-primaria/10"
            >
              Investimentos
              {aberta ? <ChevronUp aria-hidden className="size-3.5" /> : <ChevronDown aria-hidden className="size-3.5" />}
            </button>
          </div>
        </td>
      </tr>

      {aberta && (
        <tr>
          <td colSpan={COLUNAS_DA_TABELA} className={clsx(faixa, colunaInicial, GRADE, 'p-3 pl-12')}>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {CATEGORIAS_INVESTIMENTO_OPERACAO.map((categoria) => {
                const item = linha.investimentos[categoria];
                return (
                  <fieldset key={categoria} className="flex flex-col gap-1.5">
                    <legend className="mb-1 flex items-center gap-1 whitespace-nowrap text-[11px] font-medium text-texto-secundario">
                      {ROTULO_CATEGORIA[categoria]}
                      <Ajuda texto={`${AJUDA_CATEGORIA[categoria]} Em branco = existente (sem investimento).`} />
                    </legend>
                    <EntradaNumero
                      aria-label={`${ROTULO_CATEGORIA[categoria]}: valor em reais`}
                      casas={2}
                      placeholder="R$ (vazio = existente)"
                      className={clsx(CLASSE_CELULA_EDITAVEL, 'text-right')}
                      moeda
                      valor={item.valor}
                      aoMudar={(v) => aoMudarInvestimento(categoria, 'valor', v)}
                    />
                    <input
                      aria-label={`${ROTULO_CATEGORIA[categoria]}: descrição`}
                      placeholder="Descrição"
                      maxLength={200}
                      className={CLASSE_CELULA_EDITAVEL}
                      value={item.descricao}
                      onChange={(e) => aoMudarInvestimento(categoria, 'descricao', e.target.value)}
                    />
                    <select
                      aria-label={`${ROTULO_CATEGORIA[categoria]}: quem paga`}
                      className={CLASSE_CELULA_EDITAVEL}
                      value={item.pagoPor}
                      onChange={(e) => aoMudarInvestimento(categoria, 'pagoPor', e.target.value)}
                    >
                      <option value="ferkoda">Pago pela Ferkoda</option>
                      <option value="cliente">Pago pelo cliente</option>
                    </select>
                  </fieldset>
                );
              })}
            </div>
          </td>
        </tr>
      )}
    </tbody>
  );
}
