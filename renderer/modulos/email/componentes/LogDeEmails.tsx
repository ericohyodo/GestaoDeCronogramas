'use client';

import { Eye, MailCheck, RefreshCw, X } from 'lucide-react';
import { Fragment, useEffect, useState } from 'react';
import {
  type ConteudoDoEmailDTO,
  type LogDeEmailsDTO,
  type SegmentoEmailDTO,
  SITUACOES_EMAIL,
  type StatusEmailDTO,
  type TipoEmailDoLogDTO,
} from '@contratos/email.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { formatarDataHora, hojeIso } from '@/compartilhado/formatacao';
import {
  agruparPorData,
  intervaloDoPeriodo,
  PERIODO_INICIAL,
  periodoInvertido,
  type ValorDoPeriodo,
} from '@/compartilhado/periodo-do-filtro';
import { Botao, BotaoIcone } from '@/compartilhado/ui/Botao';
import { CabecalhoPagina } from '@/compartilhado/ui/CabecalhoPagina';
import { CampoTexto, Selecao } from '@/compartilhado/ui/Campos';
import { EstadoVazio } from '@/compartilhado/ui/EstadoVazio';
import { Etiqueta } from '@/compartilhado/ui/Etiqueta';
import { FiltroDePeriodo } from '@/compartilhado/ui/FiltroDePeriodo';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { Modal } from '@/compartilhado/ui/Modal';
import { PainelVidro } from '@/compartilhado/ui/PainelVidro';
import { CelulaCabecalho, CelulaTabela, LinhaTabela, Tabela } from '@/compartilhado/ui/Tabela';
import { useValorAtrasado } from '@/compartilhado/usar-valor-atrasado';

// =====================================================================================================
// Log de e-mails enviados de um segmento (menu de AVs ou de Projetos). AV e Projetos ficam em tabelas
// separadas; o administrador vê todos, os demais só os enviados para si.
// =====================================================================================================

const TITULO_DO_SEGMENTO: Record<SegmentoEmailDTO, string> = {
  av: 'E-mails de AVs',
  projetos: 'E-mails de Projetos',
};

const STATUS: Record<StatusEmailDTO, { rotulo: string; tom: 'sucesso' | 'info' | 'perigo' | 'neutro' }> = {
  enviado: { rotulo: 'Enviado', tom: 'sucesso' },
  pendente: { rotulo: 'Na fila', tom: 'neutro' },
  enviando: { rotulo: 'Enviando', tom: 'info' },
  erro: { rotulo: 'Erro', tom: 'perigo' },
};

const TIPOS: Record<string, string> = {
  avisos: 'Avisos',
  resumo_diario: 'Resumo diário',
  mensagens: 'Mensagens não lidas',
};

/** Tipos que cada módulo gera (o aviso de mensagens do chat sai junto com os e-mails de AVs). */
const TIPOS_DO_SEGMENTO: Record<SegmentoEmailDTO, TipoEmailDoLogDTO[]> = {
  av: ['avisos', 'resumo_diario', 'mensagens'],
  projetos: ['avisos', 'resumo_diario'],
};

const OPCOES_STATUS = [
  { valor: '', rotulo: 'Todas' },
  ...SITUACOES_EMAIL.map((valor) => ({ valor, rotulo: STATUS[valor].rotulo })),
];

const POR_VEZ = 200;
const MAXIMO = 500;

/**
 * Página do log de e-mails de um segmento.
 * @param segmento `av` (menu Gestão AVs) ou `projetos` (menu Gestão de Projetos)
 * @param administrador mostra a coluna "Para" (o backend já devolve todos para o admin)
 */
export function LogDeEmails({ segmento, administrador }: { segmento: SegmentoEmailDTO; administrador: boolean }) {
  const [log, setLog] = useState<LogDeEmailsDTO | null>(null);
  const [periodo, setPeriodo] = useState<ValorDoPeriodo>(PERIODO_INICIAL);
  const [tipo, setTipo] = useState<TipoEmailDoLogDTO | ''>('');
  const [status, setStatus] = useState<StatusEmailDTO | ''>('');
  const [para, setPara] = useState('');
  const [texto, setTexto] = useState('');
  const [limite, setLimite] = useState(POR_VEZ);
  const [erro, setErro] = useState<string | null>(null);
  const [aberto, setAberto] = useState<ConteudoDoEmailDTO | null>(null);
  const [recarga, setRecarga] = useState(0);

  const busca = useValorAtrasado(texto.trim());
  const hoje = hojeIso();
  const { de, ate } = intervaloDoPeriodo(periodo, hoje);
  const invertido = periodoInvertido(periodo);

  // A busca vale para todo o histórico guardado; `recarga` refaz a consulta pelo botão Atualizar.
  useEffect(() => {
    if (invertido) return;
    let cancelado = false;
    clienteDesktop.email
      .listarLog({
        segmento,
        de,
        ate,
        tipo: tipo || null,
        status: status || null,
        para: para || null,
        texto: busca || null,
        limite,
      })
      .then((lido) => !cancelado && setLog(lido))
      .catch((falha: unknown) => !cancelado && setErro(mensagemDeErro(falha)));
    return () => {
      cancelado = true;
    };
  }, [segmento, de, ate, tipo, status, para, busca, limite, invertido, recarga]);

  const filtrando = periodo.periodo !== 'tudo' || tipo !== '' || status !== '' || para !== '' || texto !== '';
  const limpar = () => {
    setPeriodo(PERIODO_INICIAL);
    setTipo('');
    setStatus('');
    setPara('');
    setTexto('');
    setLimite(POR_VEZ);
  };

  /** Abre o e-mail como foi enviado. */
  const ver = async (id: string) => {
    setErro(null);
    try {
      setAberto(await clienteDesktop.email.obterDoLog({ segmento, id }));
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    }
  };

  return (
    <div className="flex flex-col gap-6 p-6">
      <CabecalhoPagina
        titulo={TITULO_DO_SEGMENTO[segmento]}
        descricao={
          administrador
            ? 'Todos os e-mails automáticos deste módulo, do mais recente ao mais antigo.'
            : 'Os e-mails automáticos deste módulo enviados para você.'
        }
        acoes={
          <BotaoIcone
            icone={RefreshCw}
            rotulo="Atualizar"
            onClick={() => {
              setErro(null);
              setRecarga((n) => n + 1);
            }}
          />
        }
      />
      {erro && <MensagemErro mensagem={erro} aoFechar={() => setErro(null)} />}

      <div className="flex flex-wrap items-start gap-3">
        <CampoTexto
          rotulo="Assunto"
          type="search"
          placeholder="AV, cliente ou trecho"
          classeContainer="w-56"
          maxLength={100}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
        />
        {administrador && (
          <Selecao
            rotulo="Para"
            classeContainer="w-60"
            opcoes={[
              { valor: '', rotulo: 'Todos os destinatários' },
              ...(log?.destinatarios ?? []).map((email) => ({ valor: email, rotulo: email })),
            ]}
            value={para}
            onChange={(e) => setPara(e.target.value)}
          />
        )}
        <Selecao
          rotulo="Tipo"
          classeContainer="w-48"
          opcoes={[
            { valor: '', rotulo: 'Todos os tipos' },
            ...TIPOS_DO_SEGMENTO[segmento].map((valor) => ({ valor, rotulo: TIPOS[valor] ?? valor })),
          ]}
          value={tipo}
          onChange={(e) => setTipo(e.target.value as TipoEmailDoLogDTO | '')}
        />
        <Selecao
          rotulo="Situação"
          classeContainer="w-32"
          opcoes={OPCOES_STATUS}
          value={status}
          onChange={(e) => setStatus(e.target.value as StatusEmailDTO | '')}
        />
        <FiltroDePeriodo valor={periodo} aoMudar={setPeriodo} />
        {filtrando && (
          <Botao variante="fantasma" icone={X} onClick={limpar} className="mt-5.5">
            Limpar filtros
          </Botao>
        )}
      </div>

      {log === null ? (
        !erro && <p className="text-sm text-texto-secundario">Carregando…</p>
      ) : log.itens.length === 0 ? (
        filtrando ? (
          <EstadoVazio icone={MailCheck} titulo="Nenhum e-mail com esses filtros" />
        ) : (
          <EstadoVazio
            icone={MailCheck}
            titulo="Nenhum e-mail ainda"
            descricao="Os avisos e o resumo diário aparecem aqui depois de gerados."
          />
        )
      ) : (
        <>
          <p className="-mb-3 text-xs text-texto-sutil" aria-live="polite">
            {log.total === 1 ? '1 e-mail' : `${log.total} e-mails`}
            {log.total > log.itens.length && `, mostrando os ${log.itens.length} mais recentes`}
          </p>
          <PainelVidro>
            <Tabela>
              <thead>
                <tr>
                  <CelulaCabecalho>Gerado em</CelulaCabecalho>
                  <CelulaCabecalho>Tipo</CelulaCabecalho>
                  <CelulaCabecalho>Assunto</CelulaCabecalho>
                  {administrador && <CelulaCabecalho>Para</CelulaCabecalho>}
                  <CelulaCabecalho>Situação</CelulaCabecalho>
                  <CelulaCabecalho>Enviado em</CelulaCabecalho>
                  <CelulaCabecalho className="w-10" />
                </tr>
              </thead>
              <tbody>
                {agruparPorData(log.itens, (email) => email.criadoEm, hoje).map((grupo) => (
                  <Fragment key={grupo.rotulo}>
                    <tr>
                      <th
                        scope="colgroup"
                        colSpan={administrador ? 7 : 6}
                        className="border-b border-borda/60 bg-texto/3 px-3 py-2 text-left text-xs font-semibold"
                      >
                        <span className="inline-block first-letter:uppercase">{grupo.rotulo}</span>
                      </th>
                    </tr>
                    {grupo.itens.map((email) => (
                      <LinhaTabela key={email.id}>
                        <CelulaTabela className="whitespace-nowrap tabular-nums">{formatarDataHora(email.criadoEm)}</CelulaTabela>
                        <CelulaTabela className="whitespace-nowrap">{TIPOS[email.tipo] ?? email.tipo}</CelulaTabela>
                        <CelulaTabela className="max-w-[28rem] truncate" title={email.assunto}>
                          {email.assunto}
                        </CelulaTabela>
                        {administrador && <CelulaTabela className="text-texto-secundario">{email.para.join(', ')}</CelulaTabela>}
                        <CelulaTabela title={email.ultimoErro ?? undefined}>
                          <Etiqueta tom={STATUS[email.status].tom}>{STATUS[email.status].rotulo}</Etiqueta>
                        </CelulaTabela>
                        <CelulaTabela className="whitespace-nowrap tabular-nums">
                          {email.enviadoEm ? formatarDataHora(email.enviadoEm) : '—'}
                        </CelulaTabela>
                        <CelulaTabela>
                          <BotaoIcone icone={Eye} rotulo="Ver e-mail" onClick={() => void ver(email.id)} />
                        </CelulaTabela>
                      </LinhaTabela>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </Tabela>
          </PainelVidro>
          {log.total > log.itens.length &&
            (limite < MAXIMO ? (
              <Botao className="self-center" onClick={() => setLimite((n) => Math.min(MAXIMO, n + POR_VEZ))}>
                Mostrar mais
              </Botao>
            ) : (
              <p className="text-center text-xs text-texto-sutil">Para ver os mais antigos, escolha um período.</p>
            ))}
        </>
      )}

      <Modal
        aberto={aberto !== null}
        aoFechar={() => setAberto(null)}
        titulo={aberto?.assunto ?? ''}
        descricao={aberto ? `Para ${aberto.para.join(', ')}${aberto.ultimoErro ? ` — erro: ${aberto.ultimoErro}` : ''}` : undefined}
        largura="lg"
      >
        {aberto && (
          // sandbox sem permissões: o HTML do e-mail não roda script nem navega.
          <iframe title="Conteúdo do e-mail" sandbox="" srcDoc={aberto.html} className="h-[65dvh] w-full rounded-lg border border-borda bg-white" />
        )}
      </Modal>
    </div>
  );
}
