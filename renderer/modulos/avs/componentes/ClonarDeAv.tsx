'use client';

// =====================================================================================================
// "Clonar de AV anterior" (abas Produto e Processo): escolhe uma AV da lista e copia o conteúdo da aba
// dela para esta. O formulário é substituído na tela e só grava ao salvar a aba.
// =====================================================================================================

import { Copy } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { AvResumoDTO } from '@contratos/avs.contrato';
import { mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { Botao } from '@/compartilhado/ui/Botao';
import { CampoTexto } from '@/compartilhado/ui/Campos';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { Modal, RodapeModal } from '@/compartilhado/ui/Modal';
import { useAvsStore } from '../store/use-avs-store';

const LIMITE_DA_LISTA = 200;

/** "26-002 - Cliente - PN - Descrição" (partes vazias somem). */
export function rotuloDaAvParaClonar(av: Pick<AvResumoDTO, 'numero' | 'cliente' | 'codigo' | 'descricao'>): string {
  return [av.numero, av.cliente, av.codigo, av.descricao].map((parte) => parte?.trim()).filter(Boolean).join(' - ');
}

/** Texto sem acento e minúsculo, para a busca. */
const normalizar = (texto: string) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Botão "Clonar de AV" com o modal de escolha.
 * @param avAtualId AV aberta (fica fora da lista)
 * @param aba nome da aba, para os textos ("Produto", "Processo")
 * @param oQueCopia frase com o que é copiado, mostrada no modal
 * @param aoClonar copia a aba da AV escolhida para o formulário; rejeita com erro para mostrar no modal
 */
export function ClonarDeAv({
  avAtualId,
  aba,
  oQueCopia,
  aoClonar,
}: {
  avAtualId: string;
  aba: string;
  oQueCopia: string;
  aoClonar: (avOrigem: AvResumoDTO) => Promise<void>;
}) {
  const itens = useAvsStore((estado) => estado.itens);
  const carregar = useAvsStore((estado) => estado.carregar);
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState('');
  const [escolhida, setEscolhida] = useState<string>('');
  const [clonando, setClonando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (aberto && itens.length === 0) void carregar();
  }, [aberto, itens.length, carregar]);

  const opcoes = useMemo(() => {
    const termo = normalizar(busca.trim());
    return itens
      .filter((av) => av.id !== avAtualId)
      .filter((av) => !termo || normalizar(rotuloDaAvParaClonar(av)).includes(termo))
      .slice(0, LIMITE_DA_LISTA);
  }, [itens, avAtualId, busca]);

  const fechar = () => {
    setAberto(false);
    setBusca('');
    setEscolhida('');
    setErro(null);
  };

  const confirmar = async () => {
    const origem = itens.find((av) => av.id === escolhida);
    if (!origem) return;
    setClonando(true);
    setErro(null);
    try {
      await aoClonar(origem);
      fechar();
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setClonando(false);
    }
  };

  return (
    <>
      <Botao tamanho="sm" icone={Copy} onClick={() => setAberto(true)}>
        Clonar de AV
      </Botao>
      <Modal aberto={aberto} titulo={`Clonar ${aba} de outra AV`} aoFechar={fechar} largura="lg">
        <div className="flex flex-col gap-3">
          <p className="text-sm text-texto-secundario">{oQueCopia}</p>
          <p className="rounded-lg border border-alerta/40 bg-alerta/10 px-3 py-2 text-sm">
            O conteúdo atual da aba {aba} será <strong>substituído</strong> pelo da AV escolhida. Revise e clique em
            salvar para gravar.
          </p>
          <CampoTexto
            rotulo="Buscar AV"
            placeholder="Número, cliente, PN ou descrição"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
          <ul role="listbox" aria-label="AVs" className="flex max-h-72 flex-col overflow-y-auto rounded-lg border border-borda">
            {opcoes.length === 0 ? (
              <li className="px-3 py-2 text-sm text-texto-secundario">Nenhuma AV encontrada.</li>
            ) : (
              opcoes.map((av) => (
                <li
                  key={av.id}
                  role="option"
                  aria-selected={av.id === escolhida}
                  tabIndex={0}
                  onClick={() => setEscolhida(av.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setEscolhida(av.id);
                    }
                  }}
                  className={
                    'cursor-pointer border-b border-borda/60 px-3 py-2 text-sm last:border-b-0 ' +
                    (av.id === escolhida ? 'bg-primaria/12 font-medium' : 'hover:bg-primaria/5')
                  }
                >
                  {rotuloDaAvParaClonar(av)}
                </li>
              ))
            )}
          </ul>
          {erro && <MensagemErro mensagem={erro} />}
        </div>
        <RodapeModal>
          <Botao variante="fantasma" onClick={fechar} disabled={clonando}>
            Cancelar
          </Botao>
          <Botao variante="primario" onClick={() => void confirmar()} disabled={!escolhida || clonando}>
            {clonando ? 'Clonando…' : 'Substituir pelo da AV escolhida'}
          </Botao>
        </RodapeModal>
      </Modal>
    </>
  );
}
