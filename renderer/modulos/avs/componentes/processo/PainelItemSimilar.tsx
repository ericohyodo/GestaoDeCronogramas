'use client';

import clsx from 'clsx';
import { Database, FileStack, Search, TriangleAlert } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { BuscaItemSimilarDTO, OperacaoEntrada, SugestaoItemDTO } from '@contratos/avs.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { formatarDataLocal } from '@/compartilhado/formatacao';
import { Botao } from '@/compartilhado/ui/Botao';
import { CLASSE_CELULA_EDITAVEL } from '../TabelaDeMateriais';
import { completarCodigo, filtrarSugestoes, rotuloDaSugestao } from '../../processo/sugestoes';

const NUMERO = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

/** Item escolhido na lista, já com as operações prontas para carregar. */
interface Escolhido {
  chave: string;
  titulo: string;
  origem: string;
  operacoes: OperacaoEntrada[];
}

/**
 * "Template item similar": busca pelo código (Ferkoda ou do cliente) no SAFER e nas AVs anteriores,
 * mostra as operações e carrega no bloco escolhido (substituindo ou acrescentando).
 */
export function PainelItemSimilar({
  avId,
  destino,
  aoCarregar,
}: {
  avId: string;
  /** Nome do bloco de destino, para o botão. */
  destino: string;
  aoCarregar: (operacoes: OperacaoEntrada[], modo: 'substituir' | 'acrescentar', origem: string) => void;
}) {
  const [termo, setTermo] = useState('');
  /** O que a pessoa digitou, sem o final completado automaticamente: é o que filtra a lista. */
  const [digitado, setDigitado] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [resultado, setResultado] = useState<BuscaItemSimilarDTO | null>(null);
  const [escolhido, setEscolhido] = useState<Escolhido | null>(null);
  const [carregandoItem, setCarregandoItem] = useState<string | null>(null);
  const [modo, setModo] = useState<'substituir' | 'acrescentar'>('substituir');
  const [erro, setErro] = useState<string | null>(null);

  // Auto-sugestão: a lista (SAFER em cache no processo principal + AVs anteriores) é carregada uma vez.
  const [todas, setTodas] = useState<SugestaoItemDTO[]>([]);
  const [carregandoLista, setCarregandoLista] = useState(true);
  const [avisoLista, setAvisoLista] = useState<string | null>(null);
  const [listaAberta, setListaAberta] = useState(false);
  const [ativa, setAtiva] = useState(0);
  const campo = useRef<HTMLInputElement>(null);
  /** Trecho completado automaticamente, a ser selecionado no campo depois de renderizar. */
  const selecaoPendente = useRef<[number, number] | null>(null);
  const idLista = useId();

  useEffect(() => {
    clienteDesktop.avs
      .listarSugestoesItemSimilar({ avId })
      .then((resposta) => {
        setTodas([...resposta.safer, ...resposta.avs]);
        if (resposta.erroSafer) setAvisoLista(`SAFER: ${resposta.erroSafer} As sugestões trazem só as AVs anteriores.`);
      })
      .catch((falha: unknown) => setAvisoLista(mensagemDeErro(falha)))
      .finally(() => setCarregandoLista(false));
  }, [avId]);

  const sugestoes = useMemo(() => filtrarSugestoes(todas, digitado), [todas, digitado]);

  // Seleciona o final completado (continuar digitando substitui; Backspace apaga).
  useLayoutEffect(() => {
    if (!selecaoPendente.current || !campo.current) return;
    const [inicio, fim] = selecaoPendente.current;
    selecaoPendente.current = null;
    campo.current.setSelectionRange(inicio, fim);
  });

  /** Digitação: abre a lista e completa o final do código da melhor sugestão (exceto ao apagar). */
  const digitar = (valor: string, apagando: boolean) => {
    setErro(null);
    setAtiva(0);
    setListaAberta(true);
    setDigitado(valor);
    const completo = apagando ? null : completarCodigo(valor, filtrarSugestoes(todas, valor, 1)[0]);
    if (completo) {
      selecaoPendente.current = [valor.length, completo.length];
      setTermo(completo);
    } else {
      setTermo(valor);
    }
  };

  /** Aceita a sugestão: SAFER lê a sequência do item; AV anterior já traz as operações. */
  const aceitar = (sugestao: SugestaoItemDTO) => {
    setTermo(sugestao.codigo);
    setDigitado(sugestao.codigo);
    setListaAberta(false);
    if (sugestao.origem === 'safer' && sugestao.cliente && sugestao.codigoSafer) {
      void escolherDoSafer(sugestao.cliente, sugestao.codigoSafer);
    } else if (sugestao.av) {
      const item = sugestao.av;
      setEscolhido({
        chave: `av:${item.avId}|${item.bloco}`,
        titulo: `AV ${item.numero} · ${item.rotuloBloco}`,
        origem: `AV ${item.numero} (${item.rotuloBloco})`,
        operacoes: item.operacoes,
      });
    }
  };

  const buscar = async () => {
    setErro(null);
    setEscolhido(null);
    if (termo.trim().length < 3) {
      setErro('Digite ao menos 3 caracteres do código.');
      return;
    }
    setBuscando(true);
    try {
      setResultado(await clienteDesktop.avs.buscarItemSimilar({ termo: termo.trim(), avId }));
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setBuscando(false);
    }
  };

  const escolherDoSafer = async (cliente: string, codigo: string) => {
    const chave = `safer:${cliente}|${codigo}`;
    setErro(null);
    setCarregandoItem(chave);
    try {
      const roteiro = await clienteDesktop.avs.carregarRoteiroSafer({ cliente, codigo });
      setEscolhido({
        chave,
        titulo: `${roteiro.item.codigo}${roteiro.item.descricao ? ` · ${roteiro.item.descricao}` : ''}`,
        origem: `Item ${roteiro.item.codigo} (${cliente}) do SAFER, lido em ${formatarDataLocal(roteiro.lidoEm)}`,
        operacoes: roteiro.operacoes,
      });
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setCarregandoItem(null);
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-borda bg-superficie-solida/60 p-3">
      {/* Fica dentro do formulário da aba: Enter no campo busca (e não salva a aba). */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-sm">
          <input
            ref={campo}
            role="combobox"
            aria-label="Código do item similar"
            aria-autocomplete="both"
            aria-expanded={listaAberta && sugestoes.length > 0}
            aria-controls={idLista}
            aria-activedescendant={listaAberta && sugestoes[ativa] ? `${idLista}-${ativa}` : undefined}
            placeholder={carregandoLista ? 'Carregando itens do SAFER…' : 'Código Ferkoda ou do cliente'}
            autoComplete="off"
            className={CLASSE_CELULA_EDITAVEL}
            maxLength={40}
            value={termo}
            onChange={(e) => digitar(e.target.value, ((e.nativeEvent as InputEvent).inputType ?? '').startsWith('delete'))}
            onFocus={() => setListaAberta(true)}
            onBlur={() => setListaAberta(false)}
            onKeyDown={(evento) => {
              const aberta = listaAberta && sugestoes.length > 0;
              const atual = sugestoes[ativa];
              if (evento.key === 'ArrowDown' && sugestoes.length > 0) {
                evento.preventDefault();
                setListaAberta(true);
                setAtiva((indice) => (aberta ? Math.min(indice + 1, sugestoes.length - 1) : 0));
              } else if (evento.key === 'ArrowUp' && aberta) {
                evento.preventDefault();
                setAtiva((indice) => Math.max(indice - 1, 0));
              } else if (evento.key === 'Escape' && aberta) {
                evento.preventDefault();
                setListaAberta(false);
              } else if ((evento.key === 'Enter' || evento.key === 'Tab') && aberta && atual) {
                evento.preventDefault();
                aceitar(atual);
              } else if (evento.key === 'Enter') {
                evento.preventDefault();
                setListaAberta(false);
                void buscar();
              }
            }}
          />
          {listaAberta && sugestoes.length > 0 && (
            <ul
              id={idLista}
              role="listbox"
              className="absolute top-full left-0 z-20 mt-1 max-h-72 w-full min-w-[22rem] overflow-y-auto rounded-lg border border-borda bg-superficie-solida py-1 shadow-lg"
            >
              {sugestoes.map((sugestao, indice) => (
                <li
                  key={`${sugestao.origem}-${sugestao.cliente ?? ''}-${sugestao.codigoSafer ?? ''}-${sugestao.av?.avId ?? ''}-${sugestao.av?.bloco ?? ''}`}
                  id={`${idLista}-${indice}`}
                  role="option"
                  aria-selected={indice === ativa}
                  // Clicar não tira o foco do campo antes de aceitar.
                  onMouseDown={(evento) => evento.preventDefault()}
                  onMouseEnter={() => setAtiva(indice)}
                  onClick={() => aceitar(sugestao)}
                  className={clsx(
                    'flex cursor-pointer items-center justify-between gap-3 px-3 py-1.5 text-xs',
                    indice === ativa ? 'bg-primaria/10 text-texto' : 'text-texto-secundario',
                  )}
                >
                  <span className="truncate">
                    <span className="font-semibold text-texto">{rotuloDaSugestao(sugestao)}</span>
                    {sugestao.cliente && sugestao.cliente.toUpperCase() !== 'FERKODA' && (
                      <span className="ml-1.5 text-texto-sutil">{sugestao.cliente}</span>
                    )}
                  </span>
                  <span
                    className={clsx(
                      'shrink-0 rounded px-1.5 text-[10px] font-semibold',
                      sugestao.origem === 'safer' ? 'bg-primaria/10 text-primaria' : 'bg-texto/8 text-texto-secundario',
                    )}
                  >
                    {sugestao.origem === 'safer' ? 'SAFER' : 'AV anterior'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Botao tamanho="sm" icone={Search} disabled={buscando} onClick={() => void buscar()}>
          {buscando ? 'Buscando…' : 'Buscar'}
        </Botao>
        <span className="text-xs text-texto-secundario">Busca no SAFER e nas AVs anteriores do app.</span>
      </div>

      {avisoLista && <p className="text-xs text-alerta">{avisoLista}</p>}
      {erro && <p className="text-xs text-perigo">{erro}</p>}

      {resultado && (
        <div className="flex flex-col gap-2">
          {resultado.erroSafer && (
            <p className="flex items-start gap-1.5 text-xs text-alerta">
              <TriangleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
              SAFER: {resultado.erroSafer}
            </p>
          )}
          {resultado.safer.length === 0 && resultado.avs.length === 0 && (
            <p className="text-xs text-texto-secundario">Nenhum item encontrado com esse código.</p>
          )}
          <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {resultado.safer.map((item) => {
              const chave = `safer:${item.cliente}|${item.codigo}`;
              return (
                <li key={chave}>
                  <button
                    type="button"
                    onClick={() => void escolherDoSafer(item.cliente, item.codigo)}
                    className={clsx(
                      'flex w-full flex-col gap-0.5 rounded-lg border bg-superficie-solida/80 p-2 text-left text-xs hover:border-primaria',
                      escolhido?.chave === chave ? 'border-primaria ring-2 ring-primaria/20' : 'border-borda',
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-texto">{item.codigo}</span>
                      <span className="inline-flex items-center gap-1 rounded bg-primaria/10 px-1.5 text-[10px] font-semibold text-primaria">
                        <Database aria-hidden className="size-3" />
                        SAFER
                      </span>
                    </span>
                    <span className="text-texto-secundario [overflow-wrap:anywhere]">
                      {[item.cliente, item.descricao, item.codigoCliente && `cód. cliente ${item.codigoCliente}`].filter(Boolean).join(' · ')}
                    </span>
                    <span className="text-texto-sutil">
                      {item.quantidadeOperacoes} operações
                      {item.alteradoEm && ` · folha alterada em ${formatarDataLocal(item.alteradoEm)}`}
                      {carregandoItem === chave && ' · lendo…'}
                    </span>
                  </button>
                </li>
              );
            })}
            {resultado.avs.map((item) => {
              const chave = `av:${item.avId}|${item.bloco}`;
              return (
                <li key={chave}>
                  <button
                    type="button"
                    onClick={() =>
                      setEscolhido({
                        chave,
                        titulo: `AV ${item.numero} · ${item.rotuloBloco}`,
                        origem: `AV ${item.numero} (${item.rotuloBloco})`,
                        operacoes: item.operacoes,
                      })
                    }
                    className={clsx(
                      'flex w-full flex-col gap-0.5 rounded-lg border bg-superficie-solida/80 p-2 text-left text-xs hover:border-primaria',
                      escolhido?.chave === chave ? 'border-primaria ring-2 ring-primaria/20' : 'border-borda',
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-texto">
                        AV {item.numero} · {item.rotuloBloco}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded bg-texto/8 px-1.5 text-[10px] font-semibold text-texto-secundario">
                        <FileStack aria-hidden className="size-3" />
                        AV anterior
                      </span>
                    </span>
                    <span className="text-texto-secundario">{[item.cliente, item.descricao].filter(Boolean).join(' · ')}</span>
                    <span className="text-texto-sutil">
                      {item.operacoes.length} operações
                      {item.atualizadoEm && ` · atualizada em ${formatarDataLocal(item.atualizadoEm)}`}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {escolhido && (
        <div className="flex flex-col gap-2 border-t border-borda pt-3">
          <p className="text-xs font-semibold text-texto">{escolhido.titulo}</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] text-xs">
              <thead>
                <tr className="text-left text-[11px] text-texto-secundario">
                  <th className="w-10 py-1 font-medium">OP</th>
                  <th className="py-1 font-medium">Operação</th>
                  <th className="py-1 font-medium">Máquina</th>
                  <th className="py-1 text-right font-medium">Oper.</th>
                  <th className="py-1 text-right font-medium">Pç/h 100%</th>
                  <th className="py-1 text-right font-medium">Efic.</th>
                </tr>
              </thead>
              <tbody>
                {escolhido.operacoes.map((operacao, indice) => (
                  <tr key={indice} className="border-t border-borda/60">
                    <td className="py-1 tabular-nums">{(indice + 1) * 10}</td>
                    <td className="py-1">{operacao.descricao}</td>
                    <td className="py-1">{operacao.maquina ?? '—'}</td>
                    <td className="py-1 text-right tabular-nums">{operacao.qtdeOperadores ?? '—'}</td>
                    <td className="py-1 text-right tabular-nums">
                      {operacao.pecasHora != null ? NUMERO.format(operacao.pecasHora) : '—'}
                    </td>
                    <td className="py-1 text-right tabular-nums">
                      {operacao.eficiencia != null ? `${NUMERO.format(operacao.eficiencia)}%` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Como carregar"
              className={clsx(CLASSE_CELULA_EDITAVEL, 'max-w-60')}
              value={modo}
              onChange={(e) => setModo(e.target.value as 'substituir' | 'acrescentar')}
            >
              <option value="substituir">Substituir as operações</option>
              <option value="acrescentar">Acrescentar ao final</option>
            </select>
            <span className="flex-1" />
            <Botao
              tamanho="sm"
              variante="primario"
              disabled={escolhido.operacoes.length === 0}
              onClick={() => {
                aoCarregar(escolhido.operacoes, modo, escolhido.origem);
                setEscolhido(null);
              }}
            >
              Carregar {escolhido.operacoes.length} operações em {destino}
            </Botao>
          </div>
          <p className="text-[11px] text-texto-sutil">
            Os investimentos não vêm junto: entram como &quot;existente&quot; e você preenche o que for novo.
          </p>
        </div>
      )}
    </div>
  );
}
