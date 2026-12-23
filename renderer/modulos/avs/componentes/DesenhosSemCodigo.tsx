'use client';

import { useMemo, useState } from 'react';
import type { AreaAvDTO, DesenhoDaAvDTO } from '@contratos/avs.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { nomeDoDesenho } from '../desenhos-da-av';
import { AnexosGaleria, fonteSemCodigo } from './AnexosGaleria';
import { CLASSE_CELULA_EDITAVEL } from './TabelaDeMateriais';

/**
 * Desenhos anexados que ainda não têm código, com a escolha do código em cada linha. Não aparece quando não há nenhum.
 * @param desenhos códigos da AV
 * @param podeIndicar o usuário edita a área dona dos arquivos
 * @param aoIndicar chamado depois de gravar (as galerias precisam ser recarregadas)
 */
export function DesenhosSemCodigo({
  avId,
  secao,
  titulo,
  desenhos,
  podeIndicar,
  aoIndicar,
}: {
  avId: string;
  secao: AreaAvDTO;
  titulo: string;
  desenhos: readonly DesenhoDaAvDTO[];
  podeIndicar: boolean;
  aoIndicar: () => void;
}) {
  const [quantidade, setQuantidade] = useState(0);
  const [erro, setErro] = useState<string | null>(null);
  const [movendo, setMovendo] = useState<string | null>(null);
  const chaves = JSON.stringify(desenhos.map((desenho) => desenho.chave));
  const fonte = useMemo(() => fonteSemCodigo(avId, secao, JSON.parse(chaves) as string[]), [avId, secao, chaves]);

  /** Grava o código do arquivo. */
  const indicar = async (anexoId: string, desenho: string) => {
    setMovendo(anexoId);
    setErro(null);
    try {
      await clienteDesktop.avs.definirDesenhoDoAnexo({ anexoId, desenho });
      aoIndicar();
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setMovendo(null);
    }
  };

  return (
    <div className={quantidade === 0 ? 'hidden' : 'flex flex-col gap-3 rounded-xl border border-alerta/40 bg-alerta/10 p-4'}>
      <AnexosGaleria
        avId={avId}
        secao={secao}
        fonte={fonte}
        titulo={titulo}
        somenteLeitura={!podeIndicar}
        semAnexar
        aoMudarQuantidade={setQuantidade}
        acaoDoAnexo={
          podeIndicar
            ? (anexo) => (
                <select
                  aria-label={`Código de ${anexo.nomeArquivo}`}
                  className={`${CLASSE_CELULA_EDITAVEL} w-56`}
                  disabled={movendo !== null}
                  value=""
                  onChange={(e) => {
                    const desenho = desenhos[Number(e.target.value)];
                    if (desenho) void indicar(anexo.id, desenho.chave);
                  }}
                >
                  <option value="">Indicar o código…</option>
                  {desenhos.map((desenho, indice) => (
                    <option key={desenho.chave} value={indice}>
                      {nomeDoDesenho(desenho)}
                    </option>
                  ))}
                </select>
              )
            : undefined
        }
      />
      <p className="text-xs text-texto-secundario">
        {podeIndicar
          ? 'Estes arquivos não contam para nenhum código até serem indicados.'
          : 'O responsável pela aba Comercial indica a qual código cada arquivo pertence.'}
      </p>
      {erro && <MensagemErro mensagem={erro} aoFechar={() => setErro(null)} />}
    </div>
  );
}
