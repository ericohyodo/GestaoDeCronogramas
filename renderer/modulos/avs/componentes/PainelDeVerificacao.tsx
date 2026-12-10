'use client';

import clsx from 'clsx';
import { AlertTriangle, CheckCircle2, ChevronDown, Info, RefreshCw, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { AlertaDTO, SecaoVerificadaDTO, VerificacaoAvDTO } from '@contratos/avs.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { BotaoIcone } from '@/compartilhado/ui/Botao';
import { Etiqueta } from '@/compartilhado/ui/Etiqueta';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { useAvsStore } from '../store/use-avs-store';
import { agruparAlertas } from '../verificacao/agrupar';

interface Props {
  avId: string;
  secao: SecaoVerificadaDTO;
  /** Versão gravada da seção: quando muda (depois de salvar), a verificação roda de novo. */
  versaoSalva: number | null;
}

/** Data e hora curtas (dd/mm/aaaa hh:mm). */
const quando = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Uma linha de alerta: mensagem, de onde veio a comparação e, se houver, a justificativa. */
function LinhaDeAlerta({ alerta }: { alerta: AlertaDTO }) {
  const Icone = alerta.gravidade === 'info' ? Info : alerta.justificativa ? CheckCircle2 : AlertTriangle;
  return (
    <li className="flex gap-2 text-sm">
      <Icone
        aria-hidden
        className={clsx(
          'mt-0.5 size-4 shrink-0',
          alerta.gravidade === 'info' ? 'text-texto-sutil' : alerta.justificativa ? 'text-sucesso' : 'text-alerta',
        )}
      />
      <div className="min-w-0">
        <p>{alerta.mensagem}</p>
        {alerta.referencias.length > 0 && (
          <p className="text-xs text-texto-sutil">Referência: {alerta.referencias.join(', ')}</p>
        )}
        {alerta.justificativa && (
          <p className="mt-0.5 text-xs text-texto-secundario">
            Justificado por {alerta.justificativa.por ?? 'usuário inativo'} em {quando(alerta.justificativa.em)}: “
            {alerta.justificativa.motivo}”
          </p>
        )}
      </div>
    </li>
  );
}

function Lista({ titulo, alertas }: { titulo: string; alertas: AlertaDTO[] }) {
  if (alertas.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-texto-secundario">{titulo}</h4>
      <ul className="flex flex-col gap-2">
        {alertas.map((alerta) => (
          <LinhaDeAlerta key={alerta.chave} alerta={alerta} />
        ))}
      </ul>
    </section>
  );
}

/**
 * Painel "Verificação" no topo das abas Produto, Processo, PCP e Custo: compara a seção com as AVs de produtos
 * parecidos e com o SAFER. Alerta de atenção aberto trava a liberação da etapa até ser justificado.
 */
export function PainelDeVerificacao({ avId, secao, versaoSalva }: Props) {
  const verificar = useAvsStore((estado) => estado.verificar);
  const [resultado, setResultado] = useState<VerificacaoAvDTO | null>(null);
  const [minimo, setMinimo] = useState<number | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aberto, setAberto] = useState<boolean | null>(null);

  /** Verificação e mínimo de referências (o painel diz quando a comparação não roda). */
  const buscar = useCallback(
    () => Promise.all([verificar({ avId, secao }), clienteDesktop.avs.obterConfigVerificacao()]),
    [avId, secao, verificar],
  );

  const aplicar = useCallback(([verificacao, config]: Awaited<ReturnType<typeof buscar>>) => {
    setResultado(verificacao);
    setMinimo(config.minimoReferencias);
    setErro(null);
  }, []);

  // Ao abrir a aba e depois de cada salvamento (versão nova).
  useEffect(() => {
    let vivo = true;
    buscar()
      .then((resposta) => vivo && aplicar(resposta))
      .catch((falha: unknown) => vivo && setErro(mensagemDeErro(falha)));
    return () => {
      vivo = false;
    };
  }, [aplicar, buscar, versaoSalva]);

  /** Botão "Verificar de novo". */
  const verificarDeNovo = async () => {
    setCarregando(true);
    try {
      aplicar(await buscar());
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setCarregando(false);
    }
  };

  const grupos = agruparAlertas(resultado?.alertas ?? []);
  // Abre sozinho quando há alerta de atenção aberto; depois disso, vale o que o usuário escolheu.
  const expandido = aberto ?? grupos.abertos.length > 0;
  const referencias = resultado?.referenciasPorSecao[secao] ?? 0;

  return (
    <div className="rounded-xl border border-borda bg-superficie-solida/60">
      <div className="flex flex-wrap items-center gap-2 px-4 py-3">
        <button
          type="button"
          onClick={() => setAberto(!expandido)}
          aria-expanded={expandido}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <ShieldCheck aria-hidden className="size-4 shrink-0 text-primaria" />
          <span className="text-sm font-semibold">Verificação</span>
          {resultado && (
            <span className="flex flex-wrap items-center gap-1.5">
              {grupos.abertos.length > 0 ? (
                <Etiqueta tom="alerta">{grupos.abertos.length} a justificar</Etiqueta>
              ) : (
                <Etiqueta tom="sucesso">Nada a justificar</Etiqueta>
              )}
              {grupos.justificados.length > 0 && <Etiqueta tom="neutro">{grupos.justificados.length} justificado(s)</Etiqueta>}
              {grupos.info.length > 0 && <Etiqueta tom="info">{grupos.info.length} informativo(s)</Etiqueta>}
            </span>
          )}
          <ChevronDown aria-hidden className={clsx('ml-auto size-4 shrink-0 transition-transform', expandido && 'rotate-180')} />
        </button>
        <BotaoIcone rotulo="Verificar de novo" icone={RefreshCw} disabled={carregando} onClick={() => void verificarDeNovo()} />
      </div>

      {erro && <MensagemErro className="mx-4 mb-3" mensagem={erro} aoFechar={() => setErro(null)} />}

      {expandido && resultado && (
        <div className="flex flex-col gap-4 border-t border-borda px-4 py-3">
          <div className="flex flex-col gap-1 text-xs text-texto-secundario">
            <p>
              {referencias === 0
                ? 'Nenhuma AV parecida já passou desta etapa: só as regras sem comparação rodaram.'
                : minimo !== null && referencias < minimo
                  ? `Comparado com ${referencias} AV(s): referência insuficiente para as comparações estatísticas (mínimo ${minimo}).`
                  : `Comparado com ${referencias} AV(s) parecida(s).`}
            </p>
            {secao === 'processo' && !resultado.saferDisponivel && (
              <p className="text-alerta">SAFER indisponível: pç/h padrão e eficiência das máquinas não foram conferidas.</p>
            )}
            {resultado.similares.length > 0 && (
              <ul className="mt-1 flex flex-wrap gap-1.5" aria-label="AVs parecidas">
                {resultado.similares.map((similar) => (
                  <li
                    key={similar.avId}
                    title={similar.descricao}
                    className="rounded-full border border-borda px-2.5 py-0.5 text-xs text-texto-secundario"
                  >
                    <strong className="font-medium text-texto">{similar.numero}</strong>: {similar.motivos.join(', ') || 'descrição parecida'}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Lista titulo="A justificar para liberar" alertas={grupos.abertos} />
          <Lista titulo="Justificados" alertas={grupos.justificados} />
          <Lista titulo="Informativos" alertas={grupos.info} />
          {resultado.alertas.length === 0 && <p className="text-sm text-texto-secundario">Nenhum alerta nesta seção.</p>}
        </div>
      )}
    </div>
  );
}
