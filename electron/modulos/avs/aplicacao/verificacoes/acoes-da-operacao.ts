/**
 * Compara operações pelo que é feito, não pela máquina nem pela escrita exata: "Cortar Disco" e "Corte" são a
 * mesma ação, e "Seleção 100% / embalagem" contém a ação de "Embalar". Funções puras.
 */
import { normalizarTexto } from './tipos';

/** Terminações tiradas para juntar verbo e substantivo (cortar/corte, lavar/lavagem), das maiores para as menores. */
const TERMINACOES = ['amento', 'imento', 'agem', 'acao', 'ar', 'er', 'ir', 'ao', 'a', 'e', 'o'];
/** Tamanho mínimo da raiz: menos que isso juntaria palavras sem relação. */
const RAIZ_MINIMA = 3;
/** A partir deste tamanho, uma raiz que começa a outra vale como a mesma ação (selec / selecion). */
const RAIZ_PARA_PREFIXO = 4;

/**
 * Raiz de uma palavra já normalizada.
 * @param palavra minúscula e sem acento
 * @returns a palavra sem a terminação
 */
function raiz(palavra: string): string {
  const fim = TERMINACOES.find((t) => palavra.endsWith(t) && palavra.length - t.length >= RAIZ_MINIMA);
  return fim ? palavra.slice(0, -fim.length) : palavra;
}

/**
 * Ações de uma operação: a raiz da primeira palavra de cada parte do nome (separadas por "/", "+", "," ou "e").
 * O que está entre parênteses é observação e fica de fora.
 * @param descricao nome da operação
 * @returns raízes sem repetição; o texto normalizado quando não há palavra; vazio quando não há texto
 */
export function acoesDaOperacao(descricao: string): string[] {
  const texto = normalizarTexto(descricao);
  const acoes = texto
    .replace(/\([^)]*\)/g, ' ')
    .split(/[/+,;]|\se\s/)
    .map((parte) => parte.match(/[a-z]{3,}/)?.[0])
    .filter((palavra) => palavra !== undefined)
    .map(raiz);
  if (acoes.length > 0) return [...new Set(acoes)];
  return texto ? [texto] : [];
}

/**
 * Diz se duas operações têm alguma ação em comum.
 * @param a ações de uma operação
 * @param b ações da outra
 */
export function temAcaoEmComum(a: readonly string[], b: readonly string[]): boolean {
  const mesma = (x: string, y: string) =>
    x === y || (Math.min(x.length, y.length) >= RAIZ_PARA_PREFIXO && (x.startsWith(y) || y.startsWith(x)));
  return a.some((x) => b.some((y) => mesma(x, y)));
}
