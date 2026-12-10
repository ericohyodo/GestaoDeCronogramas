/**
 * Pontuação de AVs similares (versão 0.16.0): compara campos da AV e da Eng. Produto, sem IA.
 * Com menos de 100 AVs a comparação em memória basta; não há índice de texto nem vetores.
 */

/** O que a busca de similares lê de cada AV. */
export interface PerfilDeSimilaridade {
  avId: string;
  numero: string;
  descricao: string;
  codigo: string | null;
  familia: string | null;
  linha: string | null;
  cliente: string | null;
  programa: string | null;
  itemPortfolioId: string | null;
  materialPrincipal: string | null;
  processoPrincipal: string | null;
  escopoTecnico: string | null;
  itensSimilares: string[];
  etapaAtual: number;
}

/** Uma candidata pontuada, com os motivos que viram o selo de origem na tela. */
export interface Semelhanca {
  avId: string;
  numero: string;
  descricao: string;
  pontos: number;
  motivos: string[];
  etapaAtual: number;
}

const PREFIXO_EXEMPLO = '[Exemplo] ';
const PALAVRAS_VAZIAS = new Set(['de', 'da', 'do', 'das', 'dos', 'para', 'com', 'sem', 'por']);
const LIMIAR_DESCRICAO_PARECIDA = 0.5;
const PONTOS_MAXIMOS_DE_PALAVRAS = 2;

/** Campos comparados por igualdade, na ordem em que os motivos aparecem. */
const CRITERIOS_DE_CAMPO: { campo: keyof PerfilDeSimilaridade; pontos: number; motivo: string }[] = [
  { campo: 'familia', pontos: 3, motivo: 'mesma família' },
  { campo: 'processoPrincipal', pontos: 3, motivo: 'mesmo processo principal' },
  { campo: 'materialPrincipal', pontos: 2, motivo: 'mesmo material' },
  { campo: 'linha', pontos: 1, motivo: 'mesma linha' },
  { campo: 'cliente', pontos: 1, motivo: 'mesmo cliente' },
  { campo: 'programa', pontos: 1, motivo: 'mesmo programa' },
];

/**
 * Texto para comparação: sem acento, minúsculo e sem espaços nas pontas.
 * @param texto valor original (nulo ou vazio vira `null`)
 * @returns o texto normalizado ou `null`
 */
function normalizar(texto: string | null | undefined): string | null {
  if (texto == null) return null;
  const limpo = texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
  return limpo.length > 0 ? limpo : null;
}

/**
 * Compara dois campos; nulo nunca casa com nulo.
 * @returns `true` quando os dois têm o mesmo texto normalizado
 */
function iguais(a: unknown, b: unknown): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const na = normalizar(a);
  return na !== null && na === normalizar(b);
}

/**
 * Palavras de descrição + escopo: 3 letras ou mais, fora as palavras vazias.
 * @param textos textos do perfil
 * @returns conjunto de palavras normalizadas
 */
function palavras(...textos: (string | null)[]): Set<string> {
  const conjunto = new Set<string>();
  for (const texto of textos) {
    for (const palavra of (normalizar(texto) ?? '').split(/[^a-z0-9]+/)) {
      if (palavra.length >= 3 && !PALAVRAS_VAZIAS.has(palavra)) conjunto.add(palavra);
    }
  }
  return conjunto;
}

/**
 * Índice de Jaccard entre dois conjuntos de palavras.
 * @returns de 0 (nada em comum) a 1 (iguais); 0 quando um deles está vazio
 */
function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let comuns = 0;
  for (const palavra of a) if (b.has(palavra)) comuns += 1;
  return comuns / (a.size + b.size - comuns);
}

/**
 * Diz se um código ou número aparece como termo inteiro num texto (sem casar "100" dentro de "1000").
 * @param texto item similar digitado pela Eng. Produto
 * @param termo código ou número da candidata
 */
function citado(texto: string, termo: string | null): boolean {
  const t = normalizar(termo);
  const alvo = normalizar(texto);
  if (t === null || alvo === null) return false;
  const escapado = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[\\s,;/()])${escapado}($|[\\s,;/()])`).test(alvo);
}

/**
 * Pontua uma candidata em relação ao alvo.
 * @returns pontos (arredondados a 1 casa) e motivos na ordem da tabela de pesos
 */
function pontuar(alvo: PerfilDeSimilaridade, candidata: PerfilDeSimilaridade): { pontos: number; motivos: string[] } {
  let pontos = 0;
  const motivos: string[] = [];

  const indicada = alvo.itensSimilares.some((item) => citado(item, candidata.codigo) || citado(item, candidata.numero));
  if (indicada) {
    pontos += 5;
    motivos.push('item similar indicado');
  } else if (alvo.itemPortfolioId !== null && alvo.itemPortfolioId === candidata.itemPortfolioId) {
    pontos += 5;
    motivos.push('mesmo item de portfólio');
  }

  for (const { campo, pontos: peso, motivo } of CRITERIOS_DE_CAMPO) {
    if (iguais(alvo[campo], candidata[campo])) {
      pontos += peso;
      motivos.push(motivo);
    }
  }

  const indice = jaccard(
    palavras(alvo.descricao, alvo.escopoTecnico),
    palavras(candidata.descricao, candidata.escopoTecnico),
  );
  pontos += Math.round(indice * PONTOS_MAXIMOS_DE_PALAVRAS * 10) / 10;
  if (indice >= LIMIAR_DESCRICAO_PARECIDA) motivos.push('descrição parecida');

  return { pontos: Math.round(pontos * 10) / 10, motivos };
}

/**
 * Ordena as candidatas pela semelhança com o alvo.
 * Exclui a própria AV, as AVs de exemplo ("[Exemplo] ") e as candidatas sem nenhum ponto.
 * @param alvo AV que está sendo preenchida
 * @param candidatas demais AVs
 * @returns por pontos (maior primeiro) e, no empate, pelo número mais novo
 */
export function ranquearSimilares(alvo: PerfilDeSimilaridade, candidatas: PerfilDeSimilaridade[]): Semelhanca[] {
  return candidatas
    .filter((c) => c.avId !== alvo.avId && !c.descricao.startsWith(PREFIXO_EXEMPLO))
    .map((c) => ({ avId: c.avId, numero: c.numero, descricao: c.descricao, etapaAtual: c.etapaAtual, ...pontuar(alvo, c) }))
    .filter((s) => s.pontos > 0)
    .sort((a, b) => b.pontos - a.pontos || b.numero.localeCompare(a.numero, 'pt-BR', { numeric: true }));
}
