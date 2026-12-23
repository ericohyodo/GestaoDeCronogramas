import { obterEtapaAv } from '../dominio/etapa-av';
import type { RepositorioPrazosArea } from '../dominio/prazo-area';
import type { RepositorioAvs } from '../dominio/repositorio-avs';
import { type ConsultaDeDesenhos, nomeDoDesenho } from './desenhos-da-av';

// =====================================================================================================
// Pendências de AV de cada pessoa no dia (resumo diário por e-mail): a AV cuja etapa atual é da área dela,
// com o prazo da área, e as propostas Ferkoda de design aguardando a aprovação dela.
// =====================================================================================================

/** Dias antes da data-limite em que o prazo conta como "vencendo". */
const DIAS_VENCENDO = 2;

export type SituacaoDaPendencia = 'atrasada' | 'vencendo' | 'no_prazo';

export interface PendenciasDeAv {
  avs: { numero: string; cliente: string | null; etapa: string; prazo: string | null; situacao: SituacaoDaPendencia; dias: number }[];
  aprovacoes: { numero: string; texto: string }[];
}

/** Diferença em dias entre duas datas AAAA-MM-DD (b − a). */
export function diasEntre(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/**
 * Situação de um prazo no dia.
 * @returns situação e dias (de atraso, ou até vencer)
 */
export function situacaoNoDia(prazo: string | null, hoje: string): { situacao: SituacaoDaPendencia; dias: number } {
  if (!prazo) return { situacao: 'no_prazo', dias: 0 };
  const faltam = diasEntre(hoje, prazo);
  if (faltam < 0) return { situacao: 'atrasada', dias: -faltam };
  if (faltam <= DIAS_VENCENDO) return { situacao: 'vencendo', dias: faltam };
  return { situacao: 'no_prazo', dias: faltam };
}

export async function pendenciasDeAvsNoDia(
  deps: {
    avs: Pick<RepositorioAvs, 'listar'>;
    prazos: Pick<RepositorioPrazosArea, 'obterAberto'>;
    desenhos: Pick<ConsultaDeDesenhos, 'comProposta'>;
  },
  hoje: string,
): Promise<Map<string, PendenciasDeAv>> {
  const resultado = new Map<string, PendenciasDeAv>();
  const da = (usuarioId: string) => {
    let pendencias = resultado.get(usuarioId);
    if (!pendencias) resultado.set(usuarioId, (pendencias = { avs: [], aprovacoes: [] }));
    return pendencias;
  };

  for (const av of await deps.avs.listar()) {
    const etapa = obterEtapaAv(av.etapaAtual);
    if (etapa.terminal || av.historico || !etapa.area) continue;
    const responsavel = av.membros[etapa.area];
    if (responsavel) {
      const prazo = (await deps.prazos.obterAberto(av.id, etapa.numero))?.dataLimite ?? null;
      da(responsavel).avs.push({ numero: av.numero, cliente: av.cliente, etapa: etapa.nome, prazo, ...situacaoNoDia(prazo, hoje) });
    }
    const aprovador = av.membros.comercial ?? av.criadoPor;
    if (!aprovador) continue;
    for (const desenho of await deps.desenhos.comProposta(av, (proposta) => proposta.haProposta && proposta.status === 'pendente')) {
      const codigo = desenho.papel === 'unico' ? '' : ` (${nomeDoDesenho(desenho)})`;
      da(aprovador).aprovacoes.push({
        numero: av.numero,
        texto: `Proposta Ferkoda de design${codigo} enviada pela Eng. Produto. A AV está parada até a sua aprovação.`,
      });
    }
  }
  // Atrasadas primeiro, depois as que vencem antes.
  for (const pendencias of resultado.values()) {
    const ordem = { atrasada: 0, vencendo: 1, no_prazo: 2 } as const;
    pendencias.avs.sort((a, b) => ordem[a.situacao] - ordem[b.situacao] || (a.prazo ?? '9').localeCompare(b.prazo ?? '9'));
  }
  return resultado;
}
