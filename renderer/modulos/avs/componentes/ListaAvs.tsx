'use client';

import clsx from 'clsx';
import { ArchiveRestore, ClipboardList, Trash2, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { AvResumoDTO } from '@contratos/avs.contrato';
import { formatarDataLocal } from '@/compartilhado/formatacao';
import { BotaoIcone } from '@/compartilhado/ui/Botao';
import { CampoTexto } from '@/compartilhado/ui/Campos';
import { EstadoVazio } from '@/compartilhado/ui/EstadoVazio';
import { CelulaCabecalho, CelulaTabela, LinhaTabela, Tabela } from '@/compartilhado/ui/Tabela';
import { ROTULO_COMPOSICAO } from '../itens-da-av';
import { useAvsStore } from '../store/use-avs-store';
import { podeEditarAreaDaAv, useMeuPerfilAv } from '../store/use-meu-perfil-av';
import { EtapaBadge } from './EtapaBadge';
import { type AcaoDeExclusao, ExcluirAvModal } from './ExcluirAvModal';

type Aba = 'andamento' | 'concluidas' | 'declinadas' | 'excluidas' | 'historico';

const ABAS: { chave: Aba; rotulo: string }[] = [
  { chave: 'andamento', rotulo: 'Em andamento' },
  { chave: 'concluidas', rotulo: 'Concluídas' },
  { chave: 'declinadas', rotulo: 'Declinadas' },
  // Retiradas da lista com justificativa (duplicada, aberta por engano…); declinada é a AV inviável.
  { chave: 'excluidas', rotulo: 'Excluídas' },
  // AVs de antes do uso multiusuário (prefixo H-): continuam editáveis, mas ficam à parte.
  { chave: 'historico', rotulo: 'Histórico' },
];

function situacaoDaAv(av: AvResumoDTO): Aba {
  if (av.etapaAtual.chave === 'excluida') return 'excluidas';
  if (av.historico) return 'historico';
  if (av.etapaAtual.chave === 'projeto_criado' || av.etapaAtual.chave === 'portfolio_concluida') return 'concluidas';
  if (av.etapaAtual.chave === 'declinada_cliente' || av.etapaAtual.chave === 'declinada_empresa') {
    return 'declinadas';
  }
  return 'andamento';
}

/** Com SD, projeto ou portfólio concluído a AV não pode ser excluída (mesma regra do servidor). */
const ETAPAS_QUE_NAO_EXCLUEM = new Set(['sd_aberta', 'projeto_criado', 'portfolio_concluida', 'excluida']);

/**
 * Rota do detalhe: a AV de portfólio abre no módulo próprio (menu e faixa de portfólio).
 * @param av AV da lista
 */
export function linkDoDetalhe(av: Pick<AvResumoDTO, 'id' | 'tipo'>): string {
  return `${av.tipo === 'portfolio' ? '/portfolio' : '/avs'}/detalhe/?id=${av.id}`;
}

export function ListaAvs({
  itens,
  etapa = null,
  aoLimparEtapa,
}: {
  itens: AvResumoDTO[];
  /** Filtro do card "AVs por etapa": só as AVs paradas nesta etapa, em qualquer aba. */
  etapa?: string | null;
  aoLimparEtapa?: () => void;
}) {
  const [aba, setAba] = useState<Aba>('andamento');
  const [busca, setBusca] = useState('');
  const [alvo, setAlvo] = useState<{ av: AvResumoDTO; acao: AcaoDeExclusao } | null>(null);
  const perfil = useMeuPerfilAv((estado) => estado.perfil);
  const carregarPerfil = useMeuPerfilAv((estado) => estado.carregar);
  const exclusoes = useAvsStore((estado) => estado.exclusoes);
  const carregarExclusoes = useAvsStore((estado) => estado.carregarExclusoes);

  useEffect(() => {
    // Relê sempre: outro usuário pode ter entrado nesta janela desde a última vez.
    void carregarPerfil(true);
    void carregarExclusoes();
  }, [carregarPerfil, carregarExclusoes]);
  const exclusaoDaAv = useMemo(() => new Map(exclusoes.map((item) => [item.avId, item])), [exclusoes]);

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return itens
      .filter((av) => (etapa ? av.etapaAtual.chave === etapa : situacaoDaAv(av) === aba))
      .filter((av) => {
        if (!termo) return true;
        return [av.numero, av.cliente, av.descricao, av.codigo, av.grupo?.nome]
          .filter(Boolean)
          .some((campo) => campo!.toLowerCase().includes(termo));
      });
  }, [itens, aba, busca, etapa]);
  const vendoExcluidas = etapa ? etapa === 'excluida' : aba === 'excluidas';
  const nomeDaEtapa = etapa ? itens.find((av) => av.etapaAtual.chave === etapa)?.etapaAtual.nome ?? etapa : null;

  return (
    <div data-tour="lista-avs" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {nomeDaEtapa ? (
          <div className="flex items-center gap-2 rounded-lg bg-primaria/10 px-3 py-1.5 text-xs">
            <span>
              Etapa: <b className="text-primaria">{nomeDaEtapa}</b> ({filtrados.length})
            </span>
            <button
              type="button"
              onClick={aoLimparEtapa}
              aria-label="Limpar filtro de etapa"
              title="Mostrar todas as AVs"
              className="rounded p-0.5 text-texto-secundario hover:bg-texto/10 hover:text-texto"
            >
              <X className="size-3.5" />
            </button>
          </div>
        ) : (
        <div className="flex gap-1 rounded-lg bg-texto/5 p-1">
          {ABAS.map(({ chave, rotulo }) => (
            <button
              key={chave}
              type="button"
              onClick={() => setAba(chave)}
              className={clsx(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                aba === chave ? 'bg-superficie-solida text-texto shadow-sm' : 'text-texto-secundario hover:text-texto',
              )}
            >
              {rotulo} ({itens.filter((av) => situacaoDaAv(av) === chave).length})
            </button>
          ))}
        </div>
        )}
        <CampoTexto
          rotulo="Buscar"
          classeContainer="w-64"
          className="h-8"
          placeholder="Número, cliente, código ou descrição…"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </div>

      {filtrados.length === 0 ? (
        <EstadoVazio
          icone={ClipboardList}
          titulo="Nenhuma AV aqui"
          descricao={busca ? 'Nada encontrado com esse termo de busca.' : 'Nenhuma AV nessa situação ainda.'}
        />
      ) : (
        <Tabela>
          <thead>
            <tr>
              <CelulaCabecalho className="pl-5">Número</CelulaCabecalho>
              <CelulaCabecalho>Cliente / Descrição</CelulaCabecalho>
              <CelulaCabecalho>{vendoExcluidas ? 'Justificativa' : 'Etapa'}</CelulaCabecalho>
              <CelulaCabecalho>{vendoExcluidas ? 'Excluída em' : 'Aberta em'}</CelulaCabecalho>
              <CelulaCabecalho className="pr-5">
                <span className="sr-only">Ações</span>
              </CelulaCabecalho>
            </tr>
          </thead>
          <tbody>
            {filtrados.map((av) => {
              const exclusao = vendoExcluidas ? exclusaoDaAv.get(av.id) : undefined;
              return (
              <LinhaTabela key={av.id}>
                <CelulaTabela className="pl-5 font-medium tabular-nums">
                  <Link href={linkDoDetalhe(av)} className="text-primaria hover:text-primaria-hover">
                    {av.numero}
                  </Link>
                </CelulaTabela>
                <CelulaTabela className="max-w-sm">
                  <p className="truncate font-medium">{av.cliente ?? '—'}</p>
                  <p className="truncate text-xs text-texto-secundario">{av.descricao}</p>
                  {av.composicao !== 'unico' && <p className="truncate text-xs text-titulo-secao">{ROTULO_COMPOSICAO[av.composicao]}</p>}
                  {av.grupo && <p className="truncate text-xs text-titulo-secao">Grupo: {av.grupo.nome}</p>}
                </CelulaTabela>
                <CelulaTabela className={clsx(vendoExcluidas && 'max-w-md')}>
                  {exclusao ? (
                    <>
                      <p className="whitespace-pre-wrap break-words">{exclusao.justificativa}</p>
                      <p className="text-xs text-texto-secundario">Estava em: {exclusao.etapaOrigem}</p>
                    </>
                  ) : (
                    <EtapaBadge etapa={av.etapaAtual} />
                  )}
                </CelulaTabela>
                <CelulaTabela className="text-texto-secundario tabular-nums">
                  {formatarDataLocal(exclusao?.excluidaEm ?? av.criadoEm)}
                  {exclusao?.excluidaPorNome && <p className="text-xs">por {exclusao.excluidaPorNome}</p>}
                </CelulaTabela>
                <CelulaTabela className="pr-5 text-right">
                  {av.etapaAtual.chave === 'excluida'
                    ? perfil?.administrador && (
                        <BotaoIcone
                          icone={ArchiveRestore}
                          rotulo={`Restaurar ${av.numero}`}
                          onClick={() => setAlvo({ av, acao: 'restaurar' })}
                        />
                      )
                    : !ETAPAS_QUE_NAO_EXCLUEM.has(av.etapaAtual.chave) &&
                      podeEditarAreaDaAv(perfil, av.membros.comercial?.id, 'comercial') && (
                        <BotaoIcone
                          icone={Trash2}
                          rotulo={`Excluir ${av.numero}`}
                          onClick={() => setAlvo({ av, acao: 'excluir' })}
                        />
                      )}
                </CelulaTabela>
              </LinhaTabela>
              );
            })}
          </tbody>
        </Tabela>
      )}
      <ExcluirAvModal alvo={alvo} aoFechar={() => setAlvo(null)} />
    </div>
  );
}
