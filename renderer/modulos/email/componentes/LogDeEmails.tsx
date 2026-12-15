'use client';

import { Eye, MailCheck, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ConteudoDoEmailDTO, EmailDoLogDTO, SegmentoEmailDTO, StatusEmailDTO } from '@contratos/email.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { formatarDataHora } from '@/compartilhado/formatacao';
import { BotaoIcone } from '@/compartilhado/ui/Botao';
import { CabecalhoPagina } from '@/compartilhado/ui/CabecalhoPagina';
import { EstadoVazio } from '@/compartilhado/ui/EstadoVazio';
import { Etiqueta } from '@/compartilhado/ui/Etiqueta';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { Modal } from '@/compartilhado/ui/Modal';
import { PainelVidro } from '@/compartilhado/ui/PainelVidro';
import { CelulaCabecalho, CelulaTabela, LinhaTabela, Tabela } from '@/compartilhado/ui/Tabela';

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

const TIPOS: Record<string, string> = { avisos: 'Avisos', resumo_diario: 'Resumo diário' };

/**
 * Página do log de e-mails de um segmento.
 * @param segmento `av` (menu Gestão AVs) ou `projetos` (menu Gestão de Projetos)
 * @param administrador mostra a coluna "Para" (o backend já devolve todos para o admin)
 */
export function LogDeEmails({ segmento, administrador }: { segmento: SegmentoEmailDTO; administrador: boolean }) {
  const [emails, setEmails] = useState<EmailDoLogDTO[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aberto, setAberto] = useState<ConteudoDoEmailDTO | null>(null);
  const [recarga, setRecarga] = useState(0);

  // Lista (os 200 mais recentes); `recarga` refaz a consulta pelo botão Atualizar.
  useEffect(() => {
    let cancelado = false;
    clienteDesktop.email
      .listarLog({ segmento })
      .then((lidos) => !cancelado && setEmails(lidos))
      .catch((falha: unknown) => !cancelado && setErro(mensagemDeErro(falha)));
    return () => {
      cancelado = true;
    };
  }, [segmento, recarga]);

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
            ? 'Todos os e-mails automáticos deste módulo, do mais recente ao mais antigo (os 200 últimos).'
            : 'Os e-mails automáticos deste módulo enviados para você (os 200 últimos).'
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

      {emails === null ? (
        !erro && <p className="text-sm text-texto-secundario">Carregando…</p>
      ) : emails.length === 0 ? (
        <EstadoVazio icone={MailCheck} titulo="Nenhum e-mail ainda" descricao="Os avisos e o resumo diário aparecem aqui depois de gerados." />
      ) : (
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
              {emails.map((email) => (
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
            </tbody>
          </Tabela>
        </PainelVidro>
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
