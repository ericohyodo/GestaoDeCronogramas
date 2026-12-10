'use client';

import { CheckCircle2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AlertaDTO, SecaoVerificadaDTO } from '@contratos/avs.contrato';
import { mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { formatarDataHora } from '@/compartilhado/formatacao';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { useAvsStore } from '../store/use-avs-store';
import { agruparAlertas } from '../verificacao/agrupar';
import { SecaoAv, TituloSecao } from './SecaoAv';

const ROTULO_SECAO: Record<SecaoVerificadaDTO, string> = {
  produto: 'Eng. Produto',
  processo: 'Eng. Processo',
  pcp: 'PCP',
  custo: 'Mapa de Custo',
};

interface Props {
  avId: string;
  /** Avisa quantos alertas justificados a AV tem (o Histórico mostra o contador). */
  aoContar?: (total: number) => void;
}

/**
 * Bloco "Alertas justificados" do Resumo: o que seguiu com alerta de atenção, com o motivo, quem e quando.
 * Só aparece quando há justificativa válida (a do valor atual; a de um valor que mudou deixa de valer).
 */
export function AlertasJustificados({ avId, aoContar }: Props) {
  const verificar = useAvsStore((estado) => estado.verificar);
  const [justificados, setJustificados] = useState<AlertaDTO[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    verificar({ avId })
      .then((resultado) => {
        if (!vivo) return;
        const lista = agruparAlertas(resultado.alertas).justificados;
        setJustificados(lista);
        aoContar?.(lista.length);
      })
      .catch((falha: unknown) => vivo && setErro(mensagemDeErro(falha)));
    return () => {
      vivo = false;
    };
  }, [avId, verificar, aoContar]);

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
            <div className="min-w-0">
              <p>
                <span className="font-medium">{ROTULO_SECAO[alerta.secao]}:</span> {alerta.mensagem}
              </p>
              {alerta.justificativa && (
                <p className="mt-0.5 text-xs text-texto-secundario">
                  “{alerta.justificativa.motivo}” · {alerta.justificativa.por ?? 'usuário inativo'},{' '}
                  {formatarDataHora(alerta.justificativa.em)}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </SecaoAv>
  );
}
