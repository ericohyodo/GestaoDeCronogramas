import { ErroDeValidacao } from '../../../nucleo/dominio/erro-de-dominio';
import { exigirTexto } from '../../../nucleo/dominio/texto';

/**
 * Como a AV é composta:
 * - `unico`: um produto (todas as AVs anteriores à 0.24.0);
 * - `multiplo`: vários produtos parecidos, com o mesmo roteiro; cada um com a sua árvore e o seu custo;
 * - `conjunto`: um produto montado com componentes, cada um com o seu roteiro.
 */
export type ComposicaoAv = 'unico' | 'multiplo' | 'conjunto';

/** Produto de uma AV de múltiplos itens. */
export interface ItemDaAv {
  id: string;
  codigo: string;
  descricao: string;
  volumeAnual: number | null;
}

/** Item como vem da tela: `id` só nos que já estavam gravados. */
export interface DadosDoItemDaAv {
  id?: string | null;
  codigo: string;
  descricao: string;
  volumeAnual?: number | null;
}

export const MINIMO_DE_ITENS = 2;
export const MAXIMO_DE_ITENS = 50;

/**
 * Valida os produtos de uma AV de múltiplos itens.
 * @param dados linhas da tela, na ordem
 * @param atuais itens já gravados (um id que não é desta AV vira item novo)
 * @param gerarId gera o id dos itens novos
 * @returns os itens prontos para gravar
 * @throws ErroDeValidacao com menos de 2 ou mais de 50 itens, campo vazio, código repetido ou volume inválido
 */
export function montarItensDaAv(
  dados: readonly DadosDoItemDaAv[],
  atuais: readonly ItemDaAv[],
  gerarId: () => string,
): ItemDaAv[] {
  if (dados.length < MINIMO_DE_ITENS) {
    throw new ErroDeValidacao('Uma AV de múltiplos itens precisa de pelo menos dois itens.');
  }
  if (dados.length > MAXIMO_DE_ITENS) {
    throw new ErroDeValidacao(`Uma AV de múltiplos itens pode ter no máximo ${MAXIMO_DE_ITENS} itens.`);
  }
  const existentes = new Set(atuais.map((item) => item.id));
  const codigos = new Set<string>();
  const ids = new Set<string>();
  return dados.map((dado, indice) => {
    const posicao = `do item ${indice + 1}`;
    const codigo = exigirTexto(dado.codigo, `O código ${posicao}`, 100);
    const chave = codigo.toUpperCase();
    if (codigos.has(chave)) throw new ErroDeValidacao(`O código ${codigo} está repetido.`);
    codigos.add(chave);
    const volumeAnual = dado.volumeAnual ?? null;
    if (volumeAnual !== null && !(Number.isFinite(volumeAnual) && volumeAnual > 0)) {
      throw new ErroDeValidacao(`O volume ${posicao} deve ser maior que zero.`);
    }
    const id = dado.id && existentes.has(dado.id) && !ids.has(dado.id) ? dado.id : gerarId();
    ids.add(id);
    return { id, codigo, descricao: exigirTexto(dado.descricao, `A descrição ${posicao}`, 200), volumeAnual };
  });
}

/** Códigos de todos os itens num texto só, para as listas e a busca ("A10 / A12"). */
export const codigosDosItens = (itens: readonly ItemDaAv[]): string => itens.map((item) => item.codigo).join(' / ');

/** Volume da AV de múltiplos itens: a soma dos informados, ou `null` se nenhum foi. */
export function volumeDosItens(itens: readonly ItemDaAv[]): number | null {
  const volumes = itens.flatMap((item) => (item.volumeAnual === null ? [] : [item.volumeAnual]));
  return volumes.length > 0 ? volumes.reduce((soma, volume) => soma + volume, 0) : null;
}
