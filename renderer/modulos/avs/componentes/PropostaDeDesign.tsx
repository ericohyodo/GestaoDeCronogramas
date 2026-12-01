'use client';

import { Check, Send, X } from 'lucide-react';
import { useState } from 'react';
import type { PropostaDesignDTO } from '@contratos/avs.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { Botao } from '@/compartilhado/ui/Botao';
import { AreaTexto } from '@/compartilhado/ui/Campos';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';

// =====================================================================================================
// Proposta Ferkoda de design (aba Produto, abaixo do desenho Ferkoda): o Eng. Produto marca que o desenho do
// cliente foi alterado, justifica e envia ao Comercial; o Comercial aprova ou reprova com motivo. Sem
// aprovação, a AV não sai do Eng. Produto (o servidor confere ao liberar).
// =====================================================================================================

const SITUACAO: Record<PropostaDesignDTO['status'], { texto: string; classe: string }> = {
  rascunho: { texto: 'Ainda não enviada ao Comercial', classe: 'tom-info' },
  pendente: { texto: 'Aguardando aprovação do Comercial', classe: 'tom-alerta' },
  aprovada: { texto: 'Aprovada pelo Comercial', classe: 'tom-sucesso' },
  reprovada: { texto: 'Reprovada pelo Comercial', classe: 'tom-perigo' },
};

/** Proposta pronta para liberar a aba (sem proposta, ou aprovada). */
export function propostaLiberada(proposta: PropostaDesignDTO | null): boolean {
  return !proposta?.haProposta || proposta.status === 'aprovada';
}

export function PropostaDeDesign({
  avId,
  proposta,
  aoMudar,
  podeEditar,
  podeDecidir,
  qtdDesenhosFerkoda,
}: {
  avId: string;
  proposta: PropostaDesignDTO;
  /** Estado local (marcação e texto) e o que o servidor devolveu depois de gravar. */
  aoMudar: (proposta: PropostaDesignDTO) => void;
  /** Eng. Produto da AV (ou administrador). */
  podeEditar: boolean;
  /** Comercial da AV (ou administrador). */
  podeDecidir: boolean;
  qtdDesenhosFerkoda: number;
}) {
  const [operando, setOperando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [reprovando, setReprovando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const pendente = proposta.status === 'pendente';
  const editavel = podeEditar && !pendente;

  /** Executa uma chamada ao servidor e aplica a proposta devolvida. */
  const executar = async (chamada: () => Promise<PropostaDesignDTO>) => {
    setOperando(true);
    setErro(null);
    try {
      aoMudar(await chamada());
      return true;
    } catch (falha) {
      setErro(mensagemDeErro(falha));
      return false;
    } finally {
      setOperando(false);
    }
  };

  const gravar = () =>
    clienteDesktop.avs.salvarPropostaDesign({ avId, haProposta: proposta.haProposta, justificativa: proposta.justificativa });

  const enviar = () =>
    executar(async () => {
      await gravar();
      return clienteDesktop.avs.enviarPropostaDesign(avId);
    });

  const situacao = SITUACAO[proposta.status];

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-borda/70 p-4">
      <label className="flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          className="size-4 accent-primaria"
          disabled={!editavel}
          checked={proposta.haProposta}
          onChange={(e) => aoMudar({ ...proposta, haProposta: e.target.checked })}
        />
        O desenho do cliente foi alterado (proposta Ferkoda de design)
      </label>

      {proposta.haProposta && (
        <>
          <AreaTexto
            rotulo="Alterações e justificativa"
            ajuda="O que mudou no desenho do cliente e por quê (ex.: raio mínimo de dobra da nossa prensa, furo deslocado para o dispositivo de solda). O Comercial leva isso ao cliente."
            rows={4}
            maxLength={4000}
            disabled={!editavel}
            value={proposta.justificativa ?? ''}
            onChange={(e) => aoMudar({ ...proposta, justificativa: e.target.value })}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className={`etiqueta ${situacao.classe} rounded-lg px-2.5 py-1 text-xs`}>
              {situacao.texto}
              {proposta.status === 'pendente' && proposta.enviadaPorNome && ` · enviada por ${proposta.enviadaPorNome}`}
              {(proposta.status === 'aprovada' || proposta.status === 'reprovada') && proposta.decididaPorNome && ` · por ${proposta.decididaPorNome}`}
            </p>
            {editavel && proposta.status !== 'aprovada' && (
              <Botao
                tamanho="xs"
                variante="primario"
                icone={Send}
                disabled={operando || !proposta.justificativa?.trim() || qtdDesenhosFerkoda === 0}
                title={qtdDesenhosFerkoda === 0 ? 'Anexe o desenho Ferkoda acima antes de enviar.' : undefined}
                onClick={() => void enviar()}
              >
                Enviar para aprovação do Comercial
              </Botao>
            )}
          </div>
          {proposta.status === 'reprovada' && proposta.motivoReprovacao && (
            <p className="text-sm text-texto-secundario">
              <span className="font-medium text-texto">Motivo da reprovação:</span> {proposta.motivoReprovacao}
            </p>
          )}

          {pendente && podeDecidir && (
            <div className="flex flex-col gap-2 border-t border-borda/60 pt-3">
              <p className="text-sm">Compare o desenho do cliente com o desenho Ferkoda acima e decida.</p>
              {reprovando && (
                <AreaTexto rotulo="Motivo da reprovação" rows={2} maxLength={1000} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
              )}
              <div className="flex justify-end gap-2">
                {reprovando ? (
                  <>
                    <Botao tamanho="xs" variante="fantasma" disabled={operando} onClick={() => setReprovando(false)}>
                      Cancelar
                    </Botao>
                    <Botao
                      tamanho="xs"
                      icone={X}
                      disabled={operando || !motivo.trim()}
                      onClick={() =>
                        void executar(() => clienteDesktop.avs.decidirPropostaDesign({ avId, aprovar: false, motivo })).then((ok) => ok && setReprovando(false))
                      }
                    >
                      Confirmar reprovação
                    </Botao>
                  </>
                ) : (
                  <>
                    <Botao tamanho="xs" icone={X} disabled={operando} onClick={() => setReprovando(true)}>
                      Reprovar
                    </Botao>
                    <Botao
                      tamanho="xs"
                      variante="primario"
                      icone={Check}
                      disabled={operando}
                      onClick={() => void executar(() => clienteDesktop.avs.decidirPropostaDesign({ avId, aprovar: true }))}
                    >
                      Aprovar proposta
                    </Botao>
                  </>
                )}
              </div>
            </div>
          )}
        </>
      )}
      {erro && <MensagemErro mensagem={erro} aoFechar={() => setErro(null)} />}
    </div>
  );
}
