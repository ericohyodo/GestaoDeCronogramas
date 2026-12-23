'use client';

import clsx from 'clsx';
import { ImagePlus, SendHorizontal, X } from 'lucide-react';
import { type ClipboardEvent, type KeyboardEvent, useEffect, useRef, useState } from 'react';
import type { AvResumoDTO } from '@contratos/avs.contrato';
import { LIMITES_MENSAGEM, type MensagemDTO } from '@contratos/mensagens.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { imagensColadas, lerPrint, type PrintSelecionado, TIPOS_DE_PRINT } from '@/compartilhado/prints';
import { Botao, BotaoIcone } from '@/compartilhado/ui/Botao';
import { CLASSE_CAMPO } from '@/compartilhado/ui/Campos';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { useMensagensStore } from '../store/use-mensagens-store';

let contador = 0;
const chaveLocal = () => `${Date.now()}-${contador++}`;

/**
 * Campo de escrita: Enter envia, Shift+Enter quebra a linha, Ctrl+V cola prints. A AV citada fica marcada até
 * ser trocada, porque define também a pasta onde os prints são gravados.
 * @param contato quem recebe
 * @param avInicial AV já citada ao abrir
 * @param aoEnviar recebe a mensagem gravada
 */
export function EscreverMensagem({
  contato,
  avInicial,
  aoEnviar,
}: {
  contato: { id: string; nome: string };
  avInicial: string | null;
  aoEnviar: (mensagem: MensagemDTO) => void;
}) {
  const texto = useMensagensStore((estado) => estado.rascunhos[contato.id] ?? '');
  const guardarRascunho = useMensagensStore((estado) => estado.guardarRascunho);
  const [avId, setAvId] = useState(avInicial ?? '');
  const [avs, setAvs] = useState<AvResumoDTO[]>([]);
  const [prints, setPrints] = useState<PrintSelecionado[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const seletor = useRef<HTMLInputElement>(null);
  const campo = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let cancelado = false;
    campo.current?.focus();
    clienteDesktop.avs
      .listar()
      .then((lidas) => !cancelado && setAvs(lidas))
      .catch((falha: unknown) => !cancelado && setErro(mensagemDeErro(falha)));
    return () => {
      cancelado = true;
    };
  }, []);

  /** Confere e acrescenta imagens escolhidas ou coladas, até o limite. */
  const adicionar = async (arquivos: File[]) => {
    setErro(null);
    const lidos = await Promise.all(arquivos.map((arquivo) => lerPrint(arquivo, chaveLocal())));
    const recusa = lidos.find((lido): lido is string => typeof lido === 'string');
    const aceitos = lidos.filter((lido): lido is PrintSelecionado => typeof lido !== 'string');
    if (recusa) setErro(recusa);
    else if (prints.length + aceitos.length > LIMITES_MENSAGEM.imagens) {
      setErro(`Envie no máximo ${LIMITES_MENSAGEM.imagens} imagens por mensagem.`);
    }
    setPrints((atual) => [...atual, ...aceitos].slice(0, LIMITES_MENSAGEM.imagens));
  };

  const aoColar = (evento: ClipboardEvent) => {
    const imagens = imagensColadas(evento.clipboardData);
    if (imagens.length === 0) return; // texto colado segue normal para o campo
    evento.preventDefault();
    void adicionar(imagens);
  };

  const podeEnviar = !enviando && (texto.trim() !== '' || prints.length > 0);

  const enviar = async () => {
    if (!podeEnviar) return;
    setErro(null);
    setEnviando(true);
    try {
      const mensagem = await clienteDesktop.mensagens.enviar({
        destinatarioId: contato.id,
        texto: texto.trim(),
        avId: avId || null,
        imagens: prints.map(({ nomeArquivo, base64 }) => ({ nomeArquivo, base64 })),
      });
      guardarRascunho(contato.id, '');
      setPrints([]);
      aoEnviar(mensagem);
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setEnviando(false);
      campo.current?.focus();
    }
  };

  const aoTeclar = (evento: KeyboardEvent) => {
    if (evento.key !== 'Enter' || evento.shiftKey || evento.nativeEvent.isComposing) return;
    evento.preventDefault();
    void enviar();
  };

  return (
    <div className="flex flex-col gap-2 border-t border-borda/60 px-5 py-4" onPaste={aoColar}>
      {erro && <MensagemErro mensagem={erro} aoFechar={() => setErro(null)} />}

      {prints.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {prints.map((print) => (
            <li key={print.chave} className="relative overflow-hidden rounded-lg border border-borda/70">
              {/* eslint-disable-next-line @next/next/no-img-element -- data: URI local, sem loader de otimização */}
              <img
                src={`data:${print.tipoMime};base64,${print.base64}`}
                alt={print.nomeArquivo}
                className="h-16 w-28 object-cover"
              />
              <BotaoIcone
                icone={X}
                tamanho="xs"
                rotulo={`Remover ${print.nomeArquivo}`}
                onClick={() => setPrints((atual) => atual.filter((p) => p.chave !== print.chave))}
                className="absolute right-1 top-1 bg-superficie-solida/90"
              />
            </li>
          ))}
        </ul>
      )}

      <textarea
        ref={campo}
        aria-label={`Mensagem para ${contato.nome}`}
        placeholder={`Mensagem para ${contato.nome}`}
        rows={2}
        maxLength={LIMITES_MENSAGEM.texto}
        value={texto}
        onChange={(e) => guardarRascunho(contato.id, e.target.value)}
        onKeyDown={aoTeclar}
        className={clsx(CLASSE_CAMPO, 'resize-none py-2')}
      />

      <div className="flex items-center gap-2">
        <select
          aria-label="AV citada na mensagem"
          title="AV citada na mensagem: vira atalho para quem recebe e define a pasta dos prints"
          value={avId}
          onChange={(e) => setAvId(e.target.value)}
          className={clsx(CLASSE_CAMPO, 'h-9 min-w-0 max-w-sm flex-1')}
        >
          <option value="">Sem AV citada</option>
          {avs.map((av) => (
            <option key={av.id} value={av.id}>
              {[`AV ${av.numero}`, av.cliente, av.descricao].filter(Boolean).join(' · ')}
            </option>
          ))}
        </select>
        <Botao
          icone={ImagePlus}
          disabled={prints.length >= LIMITES_MENSAGEM.imagens}
          title="Ou cole um print com Ctrl + V"
          onClick={() => seletor.current?.click()}
        >
          Imagem
        </Botao>
        <input
          ref={seletor}
          type="file"
          hidden
          multiple
          accept={TIPOS_DE_PRINT.join(',')}
          onChange={(e) => {
            void adicionar(Array.from(e.target.files ?? []));
            e.target.value = '';
          }}
        />
        <Botao
          variante="primario"
          icone={SendHorizontal}
          disabled={!podeEnviar}
          onClick={() => void enviar()}
          className="ml-auto"
        >
          {enviando ? 'Enviando…' : 'Enviar'}
        </Botao>
      </div>
      <p className="text-[11px] text-texto-sutil">
        Enter envia, Shift + Enter quebra a linha, Ctrl + V cola um print.
        {prints.length > 0 &&
          (avId
            ? ' Os prints ficam na pasta Chat, dentro da pasta da AV.'
            : ' Sem AV citada, os prints ficam na pasta Chat da pasta geral das AVs.')}
      </p>
    </div>
  );
}
