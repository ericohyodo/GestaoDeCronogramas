// Funções puras (sem React) da embalagem na estrutura do produto: peças por embalagem → quantidade 1/peças.

import type { NoEstruturaEntrada } from '@contratos/avs.contrato';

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

/** Linha do bloco Embalagem como está na tela (campos de texto do formulário). */
export interface EmbalagemDaTela {
  chave: string;
  paiChave: string | null;
  codigo: string;
  descricao: string;
  quantidade: string;
  unidade: string;
  pecasPorEmbalagem: string;
  qtdEmbalagens: string;
  itemId?: string | null;
}

/**
 * Embalagens do bloco para gravar. Cada linha vai com o seu "Entra em" (`paiChave`), mesmo que o pai seja um
 * item da estrutura que não está na lista: o servidor confere o pai e, se ele não existir mais, põe a
 * embalagem no conjunto principal. (Antes, `estruturaParaEnvio` só visitava as raízes da própria lista e
 * descartava em silêncio a embalagem que entrava num componente.)
 * @param embalagens linhas do bloco
 * @returns as entradas, sem as linhas sem descrição
 */
export function embalagensParaEnvio(embalagens: readonly EmbalagemDaTela[]): NoEstruturaEntrada[] {
  return embalagens
    .filter((no) => no.descricao.trim() !== '')
    .map((no) => {
      const pecas = pecasValidas(no.pecasPorEmbalagem);
      return {
        chave: no.chave,
        paiChave: no.paiChave,
        tipo: 'embalagem' as const,
        codigo: no.codigo.trim() || null,
        descricao: no.descricao,
        quantidade: no.quantidade.trim() === '' ? null : Number(no.quantidade),
        unidade: no.unidade.trim() || null,
        pecasPorEmbalagem: pecas,
        qtdEmbalagens: pecas !== null ? (pecasValidas(no.qtdEmbalagens) ?? 1) : null,
        ...(no.itemId ? { itemId: no.itemId } : {}),
      };
    });
}
