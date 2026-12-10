/** Tolerâncias das verificações por regra das AVs (Configurações das AVs, só administrador). */
import { ErroDeValidacao } from '../../../../nucleo/dominio/erro-de-dominio';

export interface ConfigVerificacao {
  /** Faixa de pç/h em torno da mediana das AVs similares, em %. */
  toleranciaPecasHoraPct: number;
  /** Diferença aceita entre a eficiência informada e a do SAFER, em pontos percentuais. */
  diferencaEficienciaPp: number;
  /** Faixa do custo unitário de material em torno da referência, em %. */
  toleranciaMaterialPct: number;
  /** Faixa do custo total por peça em torno da mediana das similares, em %. */
  toleranciaCustoTotalPct: number;
  /** Mínimo de AVs similares para as regras estatísticas rodarem. */
  minimoReferencias: number;
  /** Fração das similares que precisa ter um item para a ausência dele virar alerta, em %. */
  presencaMinimaPct: number;
}

export const CONFIG_VERIFICACAO_PADRAO: ConfigVerificacao = Object.freeze({
  toleranciaPecasHoraPct: 40,
  diferencaEficienciaPp: 10,
  toleranciaMaterialPct: 25,
  toleranciaCustoTotalPct: 50,
  minimoReferencias: 3,
  presencaMinimaPct: 60,
});

/** Chaves gravadas em `av_verificacao_config`, uma por campo. */
export const CHAVES_CONFIG_VERIFICACAO = Object.keys(CONFIG_VERIFICACAO_PADRAO) as (keyof ConfigVerificacao)[];

/**
 * Confere uma faixa numérica.
 * @param valor número informado
 * @param minimo menor valor aceito
 * @param maximo maior valor aceito
 * @param rotulo nome do campo para a mensagem
 * @throws ErroDeValidacao quando o valor não é número finito ou está fora da faixa
 */
function exigirFaixa(valor: number, minimo: number, maximo: number, rotulo: string): void {
  if (!Number.isFinite(valor) || valor < minimo || valor > maximo) {
    throw new ErroDeValidacao(`${rotulo} deve ficar entre ${minimo} e ${maximo}.`);
  }
}

/**
 * Valida as tolerâncias: % entre 1 e 200, p.p. entre 1 e 100, mínimo de referências inteiro entre 1 e 5.
 * @param config valores informados
 * @returns os mesmos valores, quando válidos
 * @throws ErroDeValidacao no primeiro valor fora da faixa
 */
export function validarConfigVerificacao(config: ConfigVerificacao): ConfigVerificacao {
  exigirFaixa(config.toleranciaPecasHoraPct, 1, 200, 'A tolerância de pç/h (%)');
  exigirFaixa(config.diferencaEficienciaPp, 1, 100, 'A diferença de eficiência (p.p.)');
  exigirFaixa(config.toleranciaMaterialPct, 1, 200, 'A tolerância do custo de material (%)');
  exigirFaixa(config.toleranciaCustoTotalPct, 1, 200, 'A tolerância do custo total (%)');
  exigirFaixa(config.presencaMinimaPct, 1, 100, 'A presença mínima nas similares (%)');
  exigirFaixa(config.minimoReferencias, 1, 5, 'O mínimo de referências');
  if (!Number.isInteger(config.minimoReferencias)) {
    throw new ErroDeValidacao('O mínimo de referências deve ser um número inteiro.');
  }
  return { ...config };
}
