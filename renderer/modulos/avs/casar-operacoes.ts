// =====================================================================================================
// "Trazer operações" (PCP e Mapa de Custo): casa a sequência da Eng. Processo com as linhas já existentes.
// Funções puras (sem React), testadas.
//
// 1. Linha com a mesma operação + máquina (sem diferenciar maiúsculas e espaços) fica com a operação.
// 2. Operação sem par pega a próxima linha livre, na ordem (caso da operação renomeada na Eng. Processo).
//    Linha de uma operação indireta (rateio) não serve de par e sai: a indireta não entra nessas tabelas.
// 3. Sem linha livre, a operação ganha linha nova. As linhas livres que sobram continuam no fim.
// =====================================================================================================

import { normalizarNome } from "@contratos/capacidade-pcp";

/** O que interessa da operação da Eng. Processo para casar. */
export interface OperacaoParaCasar {
  descricao: string;
  maquina: string | null;
  indireta?: boolean;
  bloco?: string;
}

/** Operação direta e a linha existente que ela atualiza (`undefined` = linha nova). */
export interface ParDeOperacao<O, L> {
  operacao: O;
  base: L | undefined;
}

const chave = (operacao: string, maquina: string | null | undefined, bloco = "") =>
  `${bloco}|${normalizarNome(operacao)}|${normalizarNome(maquina)}`;

/**
 * Casa as operações diretas da Eng. Processo com as linhas da tabela.
 * @param linhas linhas atuais da tabela, na ordem
 * @param operacoes operações da Eng. Processo, na ordem (as indiretas ficam de fora)
 * @param identidade operação e máquina de uma linha; com `bloco` (conjunto), a operação só casa com linha da
 *   mesma peça
 * @returns um par por operação direta, na ordem da Eng. Processo, e as linhas livres que sobraram
 */
export function casarComOperacoes<O extends OperacaoParaCasar, L>(
  linhas: readonly L[],
  operacoes: readonly O[],
  identidade: (linha: L) => { operacao: string; maquina: string | null; bloco?: string },
): { pares: ParDeOperacao<O, L>[]; sobras: L[] } {
  // As linhas de quem chama têm peça? Só então a peça da operação entra na comparação.
  const porBloco = linhas.some((linha) => identidade(linha).bloco !== undefined);
  const blocoDa = (operacao: O) => (porBloco ? operacao.bloco : undefined);
  const diretas = operacoes.filter((operacao) => !operacao.indireta);
  const chavesIndiretas = new Set(
    operacoes
      .filter((operacao) => operacao.indireta)
      .map((o) => chave(o.descricao, o.maquina, blocoDa(o))),
  );
  const chaveDaLinha = (linha: L) => {
    const { operacao, maquina, bloco } = identidade(linha);
    return chave(operacao, maquina, bloco);
  };

  const usadas = new Set<number>();
  const porChave = diretas.map((operacao) => {
    const procurada = chave(operacao.descricao, operacao.maquina, blocoDa(operacao));
    const indice = linhas.findIndex(
      (linha, i) => !usadas.has(i) && chaveDaLinha(linha) === procurada,
    );
    if (indice >= 0) usadas.add(indice);
    return indice;
  });

  // Linhas de operação indireta saem (a não ser que uma direta tenha a mesma chave e já as tenha pegado).
  linhas.forEach((linha, i) => {
    if (!usadas.has(i) && chavesIndiretas.has(chaveDaLinha(linha)))
      usadas.add(i);
  });
  const livres = linhas.map((_, i) => i).filter((i) => !usadas.has(i));

  const pares = diretas.map((operacao, i) => {
    let indice = porChave[i] ?? -1;
    if (indice < 0) {
      const livre = livres.findIndex((i) => !porBloco || identidade(linhas[i] as L).bloco === operacao.bloco);
      if (livre >= 0) indice = livres.splice(livre, 1)[0] as number;
    }
    return { operacao, base: indice >= 0 ? linhas[indice] : undefined };
  });
  return { pares, sobras: livres.map((i) => linhas[i] as L) };
}
