'use client';

import clsx from 'clsx';
import { ArrowRight, Bell, CheckCheck, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  CATEGORIAS_NOTIFICACAO,
  type CategoriaNotificacaoDTO,
  type NotificacaoDTO,
  type PaginaDeNotificacoesDTO,
} from '@contratos/notificacoes.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { formatarDataHora, hojeIso } from '@/compartilhado/formatacao';
import {
  agruparPorData,
  intervaloDoPeriodo,
  PERIODO_INICIAL,
  periodoInvertido,
  type ValorDoPeriodo,
} from '@/compartilhado/periodo-do-filtro';
import { Botao } from '@/compartilhado/ui/Botao';
import { CabecalhoPagina } from '@/compartilhado/ui/CabecalhoPagina';
import { CampoTexto, Selecao } from '@/compartilhado/ui/Campos';
import { FiltroDePeriodo } from '@/compartilhado/ui/FiltroDePeriodo';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { PainelVidro } from '@/compartilhado/ui/PainelVidro';
import { useValorAtrasado } from '@/compartilhado/usar-valor-atrasado';
import { useNotificacoesStore } from '../store/use-notificacoes-store';

/** "agora", "há 5 min", "há 3 h" ou a data. */
function quando(iso: string): string {
  const minutos = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutos < 1) return 'agora';
  if (minutos < 60) return `há ${minutos} min`;
  if (minutos < 24 * 60) return `há ${Math.round(minutos / 60)} h`;
  return formatarDataHora(iso);
}

type Situacao = 'todas' | 'nao_lidas' | 'lidas';

const SITUACOES: { valor: Situacao; rotulo: string }[] = [
  { valor: 'todas', rotulo: 'Todas' },
  { valor: 'nao_lidas', rotulo: 'Não lidas' },
  { valor: 'lidas', rotulo: 'Lidas' },
];

const ROTULO_CATEGORIA: Record<CategoriaNotificacaoDTO, string> = {
  atribuicao: 'Atribuídas a mim',
  prazo: 'Prazos',
  proposta: 'Propostas de design',
  capacidade: 'Capacidade do PCP',
  andamento: 'Andamento da AV',
  sd: 'SDs',
  outros: 'Outros',
};

const OPCOES_CATEGORIA = [
  { valor: '', rotulo: 'Todos os assuntos' },
  ...CATEGORIAS_NOTIFICACAO.map((valor) => ({ valor, rotulo: ROTULO_CATEGORIA[valor] })),
];

const POR_VEZ = 100;
const MAXIMO = 500;

/**
 * Menu Notificações: histórico do usuário logado, separado por data e com filtros. Clicar marca como lida e
 * abre a tela do aviso. O sino da barra superior só sinaliza; a consulta periódica é feita por ele.
 */
export function PaginaNotificacoes() {
  const router = useRouter();
  const { naoLidas, itens: daCaixa, marcarLida, marcarTodasLidas } = useNotificacoesStore();
  const [situacao, setSituacao] = useState<Situacao>('todas');
  const [categoria, setCategoria] = useState<CategoriaNotificacaoDTO | ''>('');
  const [periodo, setPeriodo] = useState<ValorDoPeriodo>(PERIODO_INICIAL);
  const [texto, setTexto] = useState('');
  const [limite, setLimite] = useState(POR_VEZ);
  const [pagina, setPagina] = useState<PaginaDeNotificacoesDTO | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const busca = useValorAtrasado(texto.trim());
  const hoje = hojeIso();
  const { de, ate } = intervaloDoPeriodo(periodo, hoje);
  const invertido = periodoInvertido(periodo);
  // Muda quando chega aviso novo ou algo é lido: refaz a consulta sem outro temporizador.
  const versaoDaCaixa = `${naoLidas}:${daCaixa[0]?.id ?? ''}`;

  useEffect(() => {
    if (invertido) return;
    let cancelado = false;
    clienteDesktop.notificacoes
      .listar({
        de,
        ate,
        categoria: categoria || null,
        situacao: situacao === 'todas' ? null : situacao,
        texto: busca || null,
        limite,
      })
      .then((lida) => {
        if (cancelado) return;
        setPagina(lida);
        setErro(null);
      })
      .catch((falha: unknown) => !cancelado && setErro(mensagemDeErro(falha)));
    return () => {
      cancelado = true;
    };
  }, [de, ate, categoria, situacao, busca, limite, invertido, versaoDaCaixa]);

  const filtrando = situacao !== 'todas' || categoria !== '' || periodo.periodo !== 'tudo' || texto !== '';
  const limpar = () => {
    setSituacao('todas');
    setCategoria('');
    setPeriodo(PERIODO_INICIAL);
    setTexto('');
    setLimite(POR_VEZ);
  };

  const abrir = (notificacao: NotificacaoDTO) => {
    if (!notificacao.lida) void marcarLida(notificacao.id).catch(() => undefined);
    if (notificacao.link) router.push(notificacao.link);
  };

  const grupos = agruparPorData(pagina?.itens ?? [], (item) => item.criadaEm, hoje);

  return (
    <div className="flex flex-col gap-6 p-6">
      <CabecalhoPagina
        titulo="Notificações"
        descricao="O que precisa de você nas AVs, SDs e projetos, separado por data."
        acoes={
          naoLidas > 0 && (
            <Botao icone={CheckCheck} onClick={() => void marcarTodasLidas().catch(() => undefined)}>
              Marcar todas como lidas
            </Botao>
          )
        }
      />

      <div className="flex flex-wrap items-start gap-3">
        <CampoTexto
          rotulo="Buscar"
          type="search"
          placeholder="AV, cliente ou trecho do aviso"
          classeContainer="w-64"
          maxLength={100}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
        />
        <Selecao
          rotulo="Situação"
          classeContainer="w-36"
          opcoes={SITUACOES}
          value={situacao}
          onChange={(e) => setSituacao(e.target.value as Situacao)}
        />
        <Selecao
          rotulo="Assunto"
          classeContainer="w-48"
          opcoes={OPCOES_CATEGORIA}
          value={categoria}
          onChange={(e) => setCategoria(e.target.value as CategoriaNotificacaoDTO | '')}
        />
        <FiltroDePeriodo valor={periodo} aoMudar={setPeriodo} />
        {filtrando && (
          <Botao variante="fantasma" icone={X} onClick={limpar} className="mt-5.5">
            Limpar filtros
          </Botao>
        )}
      </div>

      {erro && <MensagemErro mensagem={erro} aoFechar={() => setErro(null)} />}

      {pagina === null ? (
        !erro && <p className="text-sm text-texto-secundario">Carregando…</p>
      ) : pagina.itens.length === 0 ? (
        <PainelVidro className="flex flex-col items-center gap-2 px-6 py-14 text-center">
          <Bell aria-hidden className="size-6 text-texto-sutil" />
          <p className="text-sm text-texto-secundario">
            {filtrando
              ? 'Nenhuma notificação com esses filtros.'
              : 'Você será avisado aqui quando uma AV, SD ou tarefa precisar de você.'}
          </p>
        </PainelVidro>
      ) : (
        <>
          <p className="-mb-3 text-xs text-texto-sutil" aria-live="polite">
            {pagina.total === 1 ? '1 notificação' : `${pagina.total} notificações`}
            {pagina.total > pagina.itens.length && `, mostrando as ${pagina.itens.length} mais recentes`}
          </p>
          {grupos.map((grupo) => (
            <section key={grupo.rotulo} className="flex flex-col gap-2">
              <h2 className="text-sm font-semibold first-letter:uppercase">{grupo.rotulo}</h2>
              <PainelVidro className="overflow-hidden">
                <ul className="divide-y divide-borda/60">
                  {grupo.itens.map((notificacao) => (
                    <LinhaDaNotificacao key={notificacao.id} notificacao={notificacao} aoAbrir={() => abrir(notificacao)} />
                  ))}
                </ul>
              </PainelVidro>
            </section>
          ))}
          {pagina.total > pagina.itens.length &&
            (limite < MAXIMO ? (
              <Botao className="self-center" onClick={() => setLimite((n) => Math.min(MAXIMO, n + POR_VEZ))}>
                Mostrar mais
              </Botao>
            ) : (
              <p className="text-center text-xs text-texto-sutil">Para ver as mais antigas, escolha um período.</p>
            ))}
        </>
      )}
    </div>
  );
}

/** Uma notificação da lista (ponto vermelho quando não lida). */
function LinhaDaNotificacao({ notificacao, aoAbrir }: { notificacao: NotificacaoDTO; aoAbrir: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={aoAbrir}
        className={clsx(
          'group flex w-full items-start gap-3 px-5 py-4 text-left transition-colors hover:bg-primaria/5',
          !notificacao.lida && 'bg-primaria/4',
        )}
      >
        <span
          aria-hidden
          className={clsx('mt-1.5 size-2 shrink-0 rounded-full', notificacao.lida ? 'bg-transparent' : 'bg-perigo')}
        />
        <span className="min-w-0 flex-1">
          <span className={clsx('block text-sm', !notificacao.lida && 'font-semibold')}>{notificacao.titulo}</span>
          <span className="mt-0.5 block text-sm text-texto-secundario">{notificacao.mensagem}</span>
          <span className="mt-1 block text-xs text-texto-sutil">{quando(notificacao.criadaEm)}</span>
        </span>
        {notificacao.link && (
          <ArrowRight
            aria-hidden
            className="mt-1 size-4 shrink-0 text-texto-sutil transition-colors group-hover:text-primaria"
          />
        )}
      </button>
    </li>
  );
}
