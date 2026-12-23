'use client';

import { CheckCircle2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AlertaJustificadoDTO, SecaoVerificadaDTO } from '@contratos/avs.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { formatarDataHora } from '@/compartilhado/formatacao';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { SecaoAv, TituloSecao } from './SecaoAv';

const ROTULO_SECAO: Record<SecaoVerificadaDTO, string> = {
  produto: 'Eng. Produto',
  processo: 'Eng. Processo',
  pcp: 'PCP',
  custo: 'Mapa de Custo',
};

interface Props {
  avId: string;
  /** Muda quando a AV avança: relê o registro. */
  etapaNumero: number;
}

/**
 * Bloco "Alertas justificados" da Finalização Comercial: o que seguiu com alerta de atenção, com o motivo, quem e quando.
 * Lê o registro gravado (vale como histórico mesmo que o alerta não apareça mais); some quando não há nenhum.
 */
export function AlertasJustificados({ avId, etapaNumero }: Props) {
  const [justificados, setJustificados] = useState<AlertaJustificadoDTO[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    clienteDesktop.avs
      .listarAlertasJustificados(avId)
      .then((lista) => vivo && setJustificados(lista))
      .catch((falha: unknown) => vivo && setErro(mensagemDeErro(falha)));
    return () => {
      vivo = false;
    };
  }, [avId, etapaNumero]);

  if (erro) return <MensagemErro mensagem={`Não foi possível carregar os alertas justificados: ${erro}`} />;
  if (!justificados || justificados.length === 0) return null;

  return (
    <SecaoAv tom="ambar" className="flex flex-col gap-3 p-5">
      <TituloSecao>Alertas justificados</TituloSecao>
      <ul className="flex flex-col gap-2">
        {justificados.map((alerta) => (
          <li
            key={alerta.chave}
            className="flex gap-2.5 rounded-lg border border-borda/60 bg-superficie-solida/60 px-3 py-2 text-sm"
          >
            <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-sucesso" />
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <p>
                <span className="font-medium">{ROTULO_SECAO[alerta.secao]}:</span> {alerta.mensagem}
              </p>
              <p className="mt-0.5 text-xs text-texto-secundario">
                “{alerta.motivo}” · {alerta.por ?? 'usuário inativo'}, {formatarDataHora(alerta.em)}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </SecaoAv>
  );
}
