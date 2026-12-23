'use client';

import { useEffect, useState } from 'react';
import type { AvDetalheDTO, DesenhoDaAvDTO } from '@contratos/avs.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { Ajuda } from '@/compartilhado/ui/Ajuda';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { nomeDoDesenho } from '../desenhos-da-av';
import { AnexosGaleria } from './AnexosGaleria';
import { DesenhosSemCodigo } from './DesenhosSemCodigo';
import { TituloSecao } from './SecaoAv';

const FORMATOS = 'Aceita PDF, JPG, JPEG, TIFF, PNG e BMP.';

/**
 * Desenhos recebidos do cliente (aba Comercial): um grupo na AV de item único; um por código nas de múltiplos itens; o do
 * conjunto e o de cada componente nas de conjunto.
 * @param podeEditar o usuário edita a área Comercial desta AV
 * @param aoMudarCompleto avisa a aba se todos os códigos têm desenho
 */
export function DesenhosDoCliente({
  av,
  podeEditar,
  aoMudarCompleto,
}: {
  av: AvDetalheDTO;
  podeEditar: boolean;
  aoMudarCompleto: (completo: boolean) => void;
}) {
  const unico = av.composicao === 'unico';
  const [desenhos, setDesenhos] = useState<DesenhoDaAvDTO[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [quantidades, setQuantidades] = useState<Readonly<Record<string, number>>>({});
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    if (unico) return;
    let cancelado = false;
    clienteDesktop.avs
      .listarDesenhos(av.id)
      .then((lista) => !cancelado && setDesenhos(lista))
      .catch((falha: unknown) => !cancelado && setErro(mensagemDeErro(falha)));
    return () => {
      cancelado = true;
    };
    // `av.itens` muda ao salvar a aba: a lista acompanha itens novos, renomeados e removidos.
  }, [av.id, av.itens, unico]);

  const comDesenho = desenhos?.filter((desenho) => (quantidades[desenho.chave] ?? 0) > 0).length ?? 0;
  const completo = unico ? (quantidades[''] ?? 0) > 0 : desenhos !== null && comDesenho === desenhos.length;
  useEffect(() => aoMudarCompleto(completo), [completo, aoMudarCompleto]);

  /** Guarda quantos arquivos o código tem. */
  const contar = (chave: string) => (quantidade: number) =>
    setQuantidades((atual) => (atual[chave] === quantidade ? atual : { ...atual, [chave]: quantidade }));

  if (unico) {
    return (
      <AnexosGaleria
        aoMudarQuantidade={contar('')}
        avId={av.id}
        secao="comercial"
        titulo="Desenho do item"
        ajuda={`Anexe o desenho do item recebido do cliente na cotação (PDF ou imagem). Obrigatório para liberar a aba Comercial. ${FORMATOS}`}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <TituloSecao>Desenhos por código</TituloSecao>
        <Ajuda
          texto={`Anexe o desenho recebido do cliente em cada código. ${av.composicao === 'conjunto' ? 'O conjunto e cada componente precisam do seu desenho.' : 'Cada item precisa do seu desenho.'} Obrigatório para liberar a aba Comercial. ${FORMATOS}`}
        />
        {desenhos && (
          <span className="text-xs text-texto-secundario">
            {comDesenho} de {desenhos.length} com desenho
          </span>
        )}
      </div>
      {erro && <MensagemErro mensagem={erro} />}
      {!desenhos && !erro && <p className="text-sm text-texto-secundario">Carregando…</p>}
      {desenhos && (
        <div key={versao} className="flex flex-col gap-3">
          <DesenhosSemCodigo
            avId={av.id}
            secao="comercial"
            titulo="Desenhos sem código definido"
            desenhos={desenhos}
            podeIndicar={podeEditar}
            aoIndicar={() => setVersao((atual) => atual + 1)}
          />
          {desenhos.map((desenho) => (
            <div key={desenho.chave} className="rounded-xl border border-borda/70 p-4">
              <AnexosGaleria
                avId={av.id}
                secao="comercial"
                desenho={desenho.chave}
                titulo={nomeDoDesenho(desenho)}
                aoMudarQuantidade={contar(desenho.chave)}
                textoVazio="Falta o desenho deste código."
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
