import { ErroDeValidacao } from '../../../nucleo/dominio/erro-de-dominio';
import { exigirTexto } from '../../../nucleo/dominio/texto';

export const MAXIMO_DE_CENARIOS = 10;
const MARKUP_MAXIMO = 1000;

/** Cenário de preço da Finalização Comercial: preço = custo por peça × (1 + markup / 100). */
export interface CenarioMarkup {
  id: string;
  avId: string;
  ordem: number;
  nome: string;
  /** Percentual sobre o custo (30 = 30%). */
  markup: number;
  /** Cenário adotado na proposta; no máximo um por AV. */
  escolhido: boolean;
}

export type DadosCenarioMarkup = Pick<CenarioMarkup, 'nome' | 'markup' | 'escolhido'>;

/**
 * Valida a lista inteira de cenários de uma AV.
 * @param cenarios cenários na ordem da tela
 * @returns os cenários normalizados (markup com 2 casas)
 */
export function normalizarCenarios(cenarios: DadosCenarioMarkup[]): DadosCenarioMarkup[] {
  if (cenarios.length > MAXIMO_DE_CENARIOS) {
    throw new ErroDeValidacao(`Cada AV aceita no máximo ${MAXIMO_DE_CENARIOS} cenários de markup.`);
  }
  if (cenarios.filter((cenario) => cenario.escolhido).length > 1) {
    throw new ErroDeValidacao('Só um cenário de markup pode ser o escolhido.');
  }
  return cenarios.map((cenario) => {
    if (!Number.isFinite(cenario.markup) || cenario.markup < 0 || cenario.markup > MARKUP_MAXIMO) {
      throw new ErroDeValidacao(`O markup deve ficar entre 0% e ${MARKUP_MAXIMO}%.`);
    }
    return {
      nome: exigirTexto(cenario.nome, 'O nome do cenário', 60),
      markup: Math.round(cenario.markup * 100) / 100,
      escolhido: cenario.escolhido,
    };
  });
}

export interface RepositorioCenariosMarkup {
  listar(avId: string): Promise<CenarioMarkup[]>;
  /** Substitui todos os cenários da AV. */
  substituir(avId: string, cenarios: CenarioMarkup[]): Promise<void>;
}
