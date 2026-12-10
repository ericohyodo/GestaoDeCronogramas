import { ranquearSimilares, type Semelhanca } from '../../dominio/similaridade';
import type { ConsultaDeSimilaridade } from '../portas';
import type { SecaoVerificada } from '../verificacoes/tipos';

/** Etapa (número) de cada seção verificada: produto 2, processo 3, pcp 4, custo 5. */
export const ETAPA_DA_SECAO: Readonly<Record<SecaoVerificada, number>> = Object.freeze({
  produto: 2,
  processo: 3,
  pcp: 4,
  custo: 5,
});

/** Declinadas pelo cliente (9) ou internamente (10): o que foi preenchido continua valendo como referência. */
const ETAPAS_DECLINADAS = new Set([9, 10]);
const LIMITE_PADRAO = 5;

export interface ResultadoDeSimilares {
  /** Todas as candidatas com algum ponto, da mais parecida para a menos. */
  ranking: Semelhanca[];
  /** Por seção, só as que já passaram da etapa (ou declinadas), até o limite. */
  porSecao: Record<SecaoVerificada, Semelhanca[]>;
}

/**
 * A candidata já tem a seção preenchida e conferida?
 * @param etapaAtual etapa em que a candidata está
 * @param secao seção comparada
 */
function elegivel(etapaAtual: number, secao: SecaoVerificada): boolean {
  return ETAPAS_DECLINADAS.has(etapaAtual) || etapaAtual > ETAPA_DA_SECAO[secao];
}

/** Busca as AVs mais parecidas com uma AV (sem IA): base das verificações por regra. */
export class BuscarAvsSimilares {
  constructor(private readonly consulta: ConsultaDeSimilaridade) {}

  /**
   * @param avId AV que está sendo verificada
   * @param limite máximo de similares por seção (padrão 5)
   * @returns ranking geral e as melhores elegíveis por seção; vazio se a AV não existe
   */
  async executar(avId: string, limite = LIMITE_PADRAO): Promise<ResultadoDeSimilares> {
    const perfis = await this.consulta.listarPerfis();
    const alvo = perfis.find((p) => p.avId === avId);
    const ranking = alvo ? ranquearSimilares(alvo, perfis) : [];
    const secoes = Object.keys(ETAPA_DA_SECAO) as SecaoVerificada[];
    const porSecao = Object.fromEntries(
      secoes.map((secao) => [secao, ranking.filter((s) => elegivel(s.etapaAtual, secao)).slice(0, limite)]),
    ) as Record<SecaoVerificada, Semelhanca[]>;
    return { ranking, porSecao };
  }
}
