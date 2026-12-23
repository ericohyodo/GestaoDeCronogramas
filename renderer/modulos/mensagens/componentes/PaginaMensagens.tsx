'use client';

import clsx from 'clsx';
import { ArrowLeft, MessagesSquare } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { ContatoDTO } from '@contratos/mensagens.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { dataLocal, formatarDataLocal, hojeIso } from '@/compartilhado/formatacao';
import { classeBotao } from '@/compartilhado/ui/Botao';
import { CabecalhoPagina } from '@/compartilhado/ui/CabecalhoPagina';
import { CLASSE_CAMPO } from '@/compartilhado/ui/Campos';
import { EstadoVazio } from '@/compartilhado/ui/EstadoVazio';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { PainelVidro } from '@/compartilhado/ui/PainelVidro';
import { useMensagensStore } from '../store/use-mensagens-store';
import { Conversa } from './Conversa';

/** Hora (hoje) ou data da última mensagem. */
const quando = (iso: string) =>
  dataLocal(iso) === hojeIso()
    ? new Date(iso).toLocaleTimeString('pt-BR', { timeStyle: 'short' })
    : formatarDataLocal(iso);

/** Sem acentos nem maiúsculas, para a busca de pessoas. */
const normalizar = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** Ids de quem está com o app aberto agora (atualiza a cada 30 s). */
function useOnline(): ReadonlySet<string> {
  const [online, setOnline] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    let ativo = true;
    const consultar = () =>
      clienteDesktop.usuarios
        .listarOnline()
        .then((lista) => ativo && setOnline(new Set(lista.map((usuario) => usuario.id))))
        .catch(() => undefined);
    void consultar();
    const temporizador = setInterval(consultar, 30_000);
    return () => {
      ativo = false;
      clearInterval(temporizador);
    };
  }, []);
  return online;
}

/**
 * Menu Mensagens: pessoas à esquerda, conversa à direita. A rota guarda a conversa (`?para=`) e a AV a citar
 * (`?av=`, vinda do botão "Enviar mensagem" da AV). `voltar`, `numero` e `aba` montam o botão de volta para a AV.
 */
export function PaginaMensagens() {
  const router = useRouter();
  const parametros = useSearchParams();
  const para = parametros.get('para');
  const avDaRota = parametros.get('av');
  const voltarPara = parametros.get('voltar');
  const abaDaAv = parametros.get('aba');
  const contatos = useMensagensStore((estado) => estado.contatos);
  const atualizar = useMensagensStore((estado) => estado.atualizar);
  const online = useOnline();
  const [busca, setBusca] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    atualizar().catch((falha: unknown) => !cancelado && setErro(mensagemDeErro(falha)));
    return () => {
      cancelado = true;
    };
  }, [atualizar]);

  const selecionar = (contatoId: string) => {
    // A AV que veio na rota vale para a primeira pessoa escolhida; trocar de conversa não a carrega junto.
    // O caminho de volta para a AV continua valendo em qualquer conversa.
    const novos = new URLSearchParams(parametros);
    if (para) novos.delete('av');
    novos.set('para', contatoId);
    router.replace(`/mensagens/?${novos}`);
  };

  const visiveis = (contatos ?? []).filter((contato) => normalizar(contato.nome).includes(normalizar(busca.trim())));

  return (
    <div className="flex h-full min-h-[32rem] flex-col gap-4 p-6">
      <CabecalhoPagina
        titulo="Mensagens"
        acoes={
          voltarPara && (
            <Link
              href={`/avs/detalhe/?${new URLSearchParams({ id: voltarPara, ...(abaDaAv ? { aba: abaDaAv } : {}) })}`}
              className={classeBotao()}
            >
              <ArrowLeft aria-hidden className="size-4" />
              Voltar para {parametros.get('numero') ?? 'a AV'}
            </Link>
          )
        }
        descricao="No app, só você e a outra pessoa veem a conversa. As mensagens ficam sem criptografia no banco da rede e os prints na pasta Chat: quem acessa essas pastas consegue abri-los. Não envie senhas nem dados pessoais."
      />
      {erro && <MensagemErro mensagem={erro} aoFechar={() => setErro(null)} />}

      <PainelVidro className="flex min-h-0 flex-1 overflow-hidden">
        <div className="flex w-72 shrink-0 flex-col border-r border-borda/60">
          <div className="border-b border-borda/60 p-3">
            <input
              type="search"
              aria-label="Buscar pessoa"
              placeholder="Buscar pessoa"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className={clsx(CLASSE_CAMPO, 'h-9')}
            />
          </div>
          {contatos === null ? (
            !erro && <p className="p-4 text-sm text-texto-secundario">Carregando…</p>
          ) : (
            <ul className="min-h-0 flex-1 overflow-y-auto p-2">
              {visiveis.map((contato) => (
                <li key={contato.id}>
                  <LinhaDoContato
                    contato={contato}
                    online={online.has(contato.id)}
                    selecionado={contato.id === para}
                    aoSelecionar={() => selecionar(contato.id)}
                  />
                </li>
              ))}
              {visiveis.length === 0 && <li className="p-3 text-sm text-texto-secundario">Ninguém encontrado.</li>}
            </ul>
          )}
        </div>

        {para ? (
          <Conversa key={para} contatoId={para} avInicial={avDaRota} online={online.has(para)} />
        ) : (
          <EstadoVazio
            icone={MessagesSquare}
            titulo={avDaRota ? 'Escolha quem vai receber a mensagem sobre a AV' : 'Escolha uma pessoa'}
            descricao="A pessoa recebe um aviso no app. Se não ler em 30 minutos, recebe também um e-mail, sem o texto."
            className="m-auto"
          />
        )}
      </PainelVidro>
    </div>
  );
}

/** Pessoa da lista: nome, presença, última mensagem e não lidas. */
function LinhaDoContato({
  contato,
  online,
  selecionado,
  aoSelecionar,
}: {
  contato: ContatoDTO;
  online: boolean;
  selecionado: boolean;
  aoSelecionar: () => void;
}) {
  const { ultima } = contato;
  const previa = ultima && `${ultima.minha ? 'Você: ' : ''}${ultima.texto || (ultima.temImagem ? 'Imagem' : '')}`;
  return (
    <button
      type="button"
      onClick={aoSelecionar}
      aria-current={selecionado || undefined}
      className={clsx(
        'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors',
        selecionado ? 'bg-primaria/12' : 'hover:bg-texto/6',
      )}
    >
      <span className="relative grid size-8 shrink-0 place-items-center rounded-full bg-primaria/12 text-sm font-semibold text-primaria">
        <span aria-hidden>{contato.nome.trim().charAt(0).toUpperCase()}</span>
        {online && (
          <span
            role="img"
            aria-label="online"
            title="Com o app aberto agora"
            className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full bg-sucesso ring-2 ring-superficie-solida"
          />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className={clsx('truncate text-sm', contato.naoLidas > 0 ? 'font-semibold' : 'font-medium')}>
            {contato.nome}
          </span>
          {ultima && <span className="shrink-0 text-[11px] tabular-nums text-texto-sutil">{quando(ultima.criadaEm)}</span>}
        </span>
        {previa && <span className="block truncate text-xs text-texto-secundario">{previa}</span>}
      </span>
      {contato.naoLidas > 0 && (
        <span
          aria-label={`${contato.naoLidas} não lidas`}
          className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-perigo px-1.5 text-[11px] font-semibold leading-none text-white tabular-nums"
        >
          {contato.naoLidas > 99 ? '99+' : contato.naoLidas}
        </span>
      )}
    </button>
  );
}
