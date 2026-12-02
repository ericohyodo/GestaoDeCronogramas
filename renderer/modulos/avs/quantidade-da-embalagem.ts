// Funções puras (sem React) da embalagem na estrutura do produto: peças por embalagem → quantidade 1/peças.

/**
 * Converte o texto de peças por embalagem em peças válidas.
 * @param texto o que foi digitado
 * @returns o inteiro ≥ 1, ou `null` se vazio/inválido
 */
export function pecasValidas(texto: string): number | null {
  const valor = Number(texto);
  return texto.trim() !== '' && Number.isInteger(valor) && valor >= 1 ? valor : null;
}

/**
 * Quantidade da embalagem na estrutura (embalagens/peças) como texto do formulário.
 * @param pecasPorEmbalagem texto digitado (ex.: "50")
 * @param qtdEmbalagens embalagens que levam essas peças (texto; vazio = 1)
 * @returns "0.02" para 1 embalagem/50 peças; "" se algum valor for inválido
 */
export function quantidadeDasPecas(pecasPorEmbalagem: string, qtdEmbalagens = ''): string {
  const pecas = pecasValidas(pecasPorEmbalagem);
  const embalagens = qtdEmbalagens.trim() === '' ? 1 : pecasValidas(qtdEmbalagens);
  return pecas === null || embalagens === null ? '' : String(embalagens / pecas);
}

/** Casas decimais padrão das quantidades da estrutura (3 = grama no kg, milímetro no m). */
export const CASAS_DA_QUANTIDADE = 3;

/**
 * Quantidade para leitura, em pt-BR e sempre com 3 casas (0.065 → "0,065"; 1 → "1,000").
 * @param quantidade texto numérico do formulário (ponto decimal)
 * @returns o número formatado, ou "" se vazio/inválido
 */
export function formatarQuantidade(quantidade: string): string {
  const valor = Number(quantidade);
  return quantidade.trim() === '' || !Number.isFinite(valor)
    ? ''
    : valor.toLocaleString('pt-BR', { minimumFractionDigits: CASAS_DA_QUANTIDADE, maximumFractionDigits: CASAS_DA_QUANTIDADE });
}

/**
 * Lê o que foi digitado no campo de quantidade (vírgula ou ponto, até 3 casas).
 * @param texto texto digitado (ex.: "0,065")
 * @returns o texto do formulário com ponto ("0.065"), "" se vazio, ou `null` se não for um número válido
 */
export function lerQuantidadeDigitada(texto: string): string | null {
  const limpo = texto.trim().replace(/\s/g, '');
  if (limpo === '') return '';
  if (!new RegExp(`^\\d*[.,]?\\d{0,${CASAS_DA_QUANTIDADE}}$`).test(limpo)) return null;
  const comPonto = limpo.replace(',', '.');
  return comPonto === '.' ? null : comPonto;
}
