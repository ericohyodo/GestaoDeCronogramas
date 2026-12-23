import {
  FILHOS_PERMITIDOS_NA_ESTRUTURA,
  TIPOS_NO_ESTRUTURA,
  type NoEstruturaEntrada,
} from '@contratos/avs.contrato';
import { ErroDeValidacao } from '../../../nucleo/dominio/erro-de-dominio';
import { exigirTexto, normalizarTextoOpcional } from '../../../nucleo/dominio/texto';
import type { NoEstrutura, TipoNoEstrutura } from '../dominio/estrutura-produto';

export const LIMITE_DE_ITENS_DA_ESTRUTURA = 500;

/**
 * Quantidade de embalagem por peça a partir das peças que cabem na embalagem (50 pç/cx → 0,02).
 * @param pecasPorEmbalagem inteiro ≥ 1
 * @param qtdEmbalagens embalagens que levam essas peças (inteiro ≥ 1, padrão 1)
 * @returns a fração embalagens/peças, sem arredondar (o arredondamento fica para a exibição)
 * @throws ErroDeValidacao se o valor não for um inteiro positivo
 */
export function quantidadeDaEmbalagem(pecasPorEmbalagem: number, qtdEmbalagens = 1): number {
  if (!Number.isInteger(pecasPorEmbalagem) || pecasPorEmbalagem < 1) {
    throw new ErroDeValidacao('As peças por embalagem devem ser um número inteiro maior que zero.');
  }
  if (!Number.isInteger(qtdEmbalagens) || qtdEmbalagens < 1) {
    throw new ErroDeValidacao('A quantidade de embalagens deve ser um número inteiro maior que zero.');
  }
  return qtdEmbalagens / pecasPorEmbalagem;
}

/**
 * Valida a árvore enviada pela tela e a transforma em nós com ids próprios. A lista deve vir com o pai antes
 * dos filhos (ordem em profundidade); cada tipo só pode ficar sob os tipos permitidos (embalagens e insumos não têm filhos).
 */
export function montarEstrutura(
  entrada: readonly NoEstruturaEntrada[],
  avId: string,
  gerarId: () => string,
  /** Ids já gravados nesta AV: um item que volta com a chave igual ao id mantém o id (o bloco Embalagem aponta para ele). */
  idsExistentes: ReadonlySet<string> = new Set(),
  /** Produtos da AV de múltiplos itens; vazio nas demais (o dono do item é ignorado). */
  itensDaAv: readonly { id: string }[] = [],
): NoEstrutura[] {
  if (entrada.length > LIMITE_DE_ITENS_DA_ESTRUTURA) {
    throw new ErroDeValidacao(`A estrutura pode ter no máximo ${LIMITE_DE_ITENS_DA_ESTRUTURA} itens.`);
  }
  const porChave = new Map<string, NoEstrutura>();
  const donos = new Set(itensDaAv.map((item) => item.id));

  return entrada.map((item, ordem) => {
    if (!(TIPOS_NO_ESTRUTURA as readonly string[]).includes(item.tipo)) {
      throw new ErroDeValidacao(`Tipo de item inválido na estrutura: ${item.tipo}.`);
    }
    if (porChave.has(item.chave)) throw new ErroDeValidacao('A estrutura tem itens repetidos.');

    const pai = item.paiChave === null ? null : (porChave.get(item.paiChave) ?? null);
    if (item.paiChave !== null && !pai) {
      throw new ErroDeValidacao('Um item da estrutura aponta para um pai que não existe.');
    }
    const permitidos: readonly TipoNoEstrutura[] = pai ? FILHOS_PERMITIDOS_NA_ESTRUTURA[pai.tipo] : TIPOS_NO_ESTRUTURA;
    if (!permitidos.includes(item.tipo)) {
      throw new ErroDeValidacao(
        pai
          ? `Um item do tipo "${item.tipo}" não pode ficar dentro de "${pai.tipo}".`
          : `Tipo de item inválido na estrutura: ${item.tipo}.`,
      );
    }
    if (item.quantidade != null && (!Number.isFinite(item.quantidade) || item.quantidade < 0)) {
      throw new ErroDeValidacao('A quantidade de um item da estrutura não pode ser negativa.');
    }
    const pecasPorEmbalagem = item.pecasPorEmbalagem ?? null;
    if (pecasPorEmbalagem !== null && item.tipo !== 'embalagem') {
      throw new ErroDeValidacao('Peças por embalagem só valem para itens do tipo embalagem.');
    }
    const qtdEmbalagens = pecasPorEmbalagem !== null ? (item.qtdEmbalagens ?? null) : null;
    // Com as peças informadas, o servidor é quem calcula a quantidade (a tela não é a fonte da verdade).
    const quantidade = pecasPorEmbalagem !== null ? quantidadeDaEmbalagem(pecasPorEmbalagem, qtdEmbalagens ?? 1) : (item.quantidade ?? null);

    // Quem está dentro de outro item é do mesmo produto que ele.
    const itemId = donos.size === 0 ? null : (pai ? pai.itemId : item.itemId) ?? null;
    if (donos.size > 0 && (itemId === null || !donos.has(itemId))) {
      throw new ErroDeValidacao('Um item da estrutura não indica de qual produto é. Recarregue a aba e tente de novo.');
    }

    const no: NoEstrutura = {
      id: idsExistentes.has(item.chave) ? item.chave : gerarId(),
      avId,
      paiId: pai?.id ?? null,
      ordem,
      tipo: item.tipo,
      codigo: normalizarTextoOpcional(item.codigo),
      descricao: exigirTexto(item.descricao, 'A descrição do item da estrutura', 200),
      quantidade,
      unidade: normalizarTextoOpcional(item.unidade),
      pecasPorEmbalagem,
      qtdEmbalagens,
      itemId,
    };
    porChave.set(item.chave, no);
    return no;
  });
}

/**
 * Nós gravados de volta no formato de entrada (a chave é o próprio id), para juntar com o que veio da tela.
 * @param nos estrutura gravada, com o pai antes dos filhos
 */
export function paraEntradas(nos: readonly NoEstrutura[]): NoEstruturaEntrada[] {
  return nos.map((no) => ({
    chave: no.id,
    paiChave: no.paiId,
    tipo: no.tipo,
    codigo: no.codigo,
    descricao: no.descricao,
    quantidade: no.pecasPorEmbalagem !== null ? null : no.quantidade,
    unidade: no.unidade,
    pecasPorEmbalagem: no.pecasPorEmbalagem,
    qtdEmbalagens: no.qtdEmbalagens,
    itemId: no.itemId,
  }));
}

/**
 * Junta os dois blocos da estrutura: Materiais (todos os tipos menos embalagem) de uma fonte e Embalagens de
 * outra. Cada responsável só grava o seu bloco; o do outro vem do banco. Uma embalagem cujo item pai não
 * existe mais vai para a raiz (fica no produto, não some).
 * @param materiais estrutura sem embalagens (as embalagens que vierem aqui são descartadas)
 * @param embalagens só embalagens (as de outro tipo são descartadas)
 */
export function juntarMateriaisEEmbalagens(
  materiais: readonly NoEstruturaEntrada[],
  embalagens: readonly NoEstruturaEntrada[],
): NoEstruturaEntrada[] {
  const base = materiais.filter((item) => item.tipo !== 'embalagem');
  const chaves = new Set(base.map((item) => item.chave));
  const soEmbalagens = embalagens
    .filter((item) => item.tipo === 'embalagem' && !chaves.has(item.chave))
    .map((item) => ({ ...item, paiChave: item.paiChave !== null && chaves.has(item.paiChave) ? item.paiChave : null }));
  return [...base, ...soEmbalagens];
}
