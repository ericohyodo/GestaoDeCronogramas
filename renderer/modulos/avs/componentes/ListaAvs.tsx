'use client';

import clsx from 'clsx';
import { ClipboardList, X } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { AvResumoDTO } from '@contratos/avs.contrato';
import { formatarDataLocal } from '@/compartilhado/formatacao';
import { CampoTexto } from '@/compartilhado/ui/Campos';
import { EstadoVazio } from '@/compartilhado/ui/EstadoVazio';
import { CelulaCabecalho, CelulaTabela, LinhaTabela, Tabela } from '@/compartilhado/ui/Tabela';
import { EtapaBadge } from './EtapaBadge';

type Aba = 'andamento' | 'concluidas' | 'declinadas' | 'historico';

const ABAS: { chave: Aba; rotulo: string }[] = [
  { chave: 'andamento', rotulo: 'Em andamento' },
  { chave: 'concluidas', rotulo: 'Concluídas' },
  { chave: 'declinadas', rotulo: 'Declinadas' },
  // AVs de antes do uso multiusuário (prefixo H-): continuam editáveis, mas ficam à parte.
  { chave: 'historico', rotulo: 'Histórico' },
];

function situacaoDaAv(av: AvResumoDTO): Aba {
  if (av.historico) return 'historico';
  if (av.etapaAtual.chave === 'projeto_criado' || av.etapaAtual.chave === 'portfolio_concluida') return 'concluidas';
  if (av.etapaAtual.chave === 'declinada_cliente' || av.etapaAtual.chave === 'declinada_empresa') {
    return 'declinadas';
  }
  return 'andamento';
}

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

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return itens
      .filter((av) => (etapa ? av.etapaAtual.chave === etapa : situacaoDaAv(av) === aba))
      .filter((av) => {
        if (!termo) return true;
        return [av.numero, av.cliente, av.descricao, av.grupo?.nome]
          .filter(Boolean)
          .some((campo) => campo!.toLowerCase().includes(termo));
      });
  }, [itens, aba, busca, etapa]);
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
          placeholder="Número, cliente ou descrição…"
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
              <CelulaCabecalho>Etapa</CelulaCabecalho>
              <CelulaCabecalho className="pr-5">Aberta em</CelulaCabecalho>
            </tr>
          </thead>
          <tbody>
            {filtrados.map((av) => (
              <LinhaTabela key={av.id}>
                <CelulaTabela className="pl-5 font-medium tabular-nums">
                  <Link href={linkDoDetalhe(av)} className="text-primaria hover:text-primaria-hover">
                    {av.numero}
                  </Link>
                </CelulaTabela>
                <CelulaTabela className="max-w-sm">
                  <p className="truncate font-medium">{av.cliente ?? '—'}</p>
                  <p className="truncate text-xs text-texto-secundario">{av.descricao}</p>
                  {av.grupo && <p className="truncate text-xs text-titulo-secao">Grupo: {av.grupo.nome}</p>}
                </CelulaTabela>
                <CelulaTabela>
                  <EtapaBadge etapa={av.etapaAtual} />
                </CelulaTabela>
                <CelulaTabela className="pr-5 text-texto-secundario tabular-nums">
                  {formatarDataLocal(av.criadoEm)}
                </CelulaTabela>
              </LinhaTabela>
            ))}
          </tbody>
        </Tabela>
      )}
    </div>
  );
}
