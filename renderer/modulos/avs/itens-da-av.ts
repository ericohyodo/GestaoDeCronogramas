// =====================================================================================================
// Itens de uma AV de múltiplos itens e componentes de uma AV de conjunto na tela (abertura e aba Comercial):
// linhas editáveis, colagem de planilha e conferência antes de enviar. Funções puras (sem React), testadas.
// =====================================================================================================
import {
  MAXIMO_DE_ITENS_DA_AV,
  MINIMO_DE_ITENS_DA_AV,
  type ComposicaoAvDTO,
  type ItemDaAvDTO,
  type ItemDaAvEntrada,
} from '@contratos/avs.contrato';

export const ROTULO_COMPOSICAO: Record<ComposicaoAvDTO, string> = {
  unico: 'Item único',
  multiplo: 'Múltiplos itens',
  conjunto: 'Conjunto',
};

export interface LinhaDeItem {
  chave: string;
  /** Id do item já gravado; `null` = item novo. */
  id: string | null;
  codigo: string;
  descricao: string;
  /** Texto do formulário; vazio = não informado. */
  volumeAnual: string;
}

let contador = 0;

/** Linha em branco (ou já com o código, no "Separar em itens"). */
export const novaLinhaDeItem = (codigo = '', descricao = ''): LinhaDeItem => ({
  chave: `item-${Date.now()}-${contador++}`,
  id: null,
  codigo,
  descricao,
  volumeAnual: '',
});

/** Várias linhas em branco. */
export const linhasEmBranco = (quantidade: number): LinhaDeItem[] => Array.from({ length: quantidade }, () => novaLinhaDeItem());

/** Itens gravados → linhas editáveis. */
export const linhasDosItens = (itens: readonly ItemDaAvDTO[]): LinhaDeItem[] =>
  itens.map((item) => ({
    chave: item.id,
    id: item.id,
    codigo: item.codigo,
    descricao: item.descricao,
    volumeAnual: item.volumeAnual != null ? String(item.volumeAnual) : '',
  }));

/** Linha sem nada digitado: é ignorada ao enviar. */
const emBranco = (linha: LinhaDeItem): boolean => !linha.codigo.trim() && !linha.descricao.trim() && !linha.volumeAnual.trim();

/**
 * Códigos digitados num campo só ("A10 / A12 / A14"), do jeito antigo, para o "Separar em itens".
 * @param codigo texto do campo Código do cliente
 * @returns os códigos sem repetição, na ordem; vazio se só houver um
 */
export function separarCodigos(codigo: string): string[] {
  const vistos = new Set<string>();
  const codigos = codigo
    .split(/[/;\n]+/)
    .map((parte) => parte.trim())
    .filter((parte) => {
      const chave = parte.toUpperCase();
      if (!parte || vistos.has(chave)) return false;
      vistos.add(chave);
      return true;
    });
  return codigos.length > 1 ? codigos : [];
}

/**
 * Confere as linhas e as prepara para enviar. O servidor confere de novo.
 * @param linhas linhas da tela (as em branco são ignoradas)
 * @param tipo `item` (múltiplos itens: mínimo de dois) ou `componente` (conjunto: mínimo de um)
 * @returns as entradas, ou a mensagem com a linha a corrigir
 */
export function prepararItens(
  linhas: readonly LinhaDeItem[],
  tipo: 'item' | 'componente',
): { itens: ItemDaAvEntrada[]; erro: null } | { itens: null; erro: string } {
  const minimo = tipo === 'item' ? MINIMO_DE_ITENS_DA_AV : 1;
  const itens: ItemDaAvEntrada[] = [];
  const codigos = new Set<string>();
  for (const [indice, linha] of linhas.entries()) {
    if (emBranco(linha)) continue;
    const codigo = linha.codigo.trim();
    const descricao = linha.descricao.trim();
    if (!codigo || !descricao) {
      return { itens: null, erro: `Linha ${indice + 1}: informe o código e a descrição.` };
    }
    if (codigos.has(codigo.toUpperCase())) return { itens: null, erro: `O código ${codigo} está repetido.` };
    codigos.add(codigo.toUpperCase());
    const volumeAnual = linha.volumeAnual.trim() ? Number(linha.volumeAnual) : null;
    if (volumeAnual !== null && !(volumeAnual > 0)) {
      return { itens: null, erro: `Linha ${indice + 1}: o volume deve ser maior que zero.` };
    }
    itens.push({ id: linha.id, codigo, descricao, volumeAnual });
  }
  if (itens.length < minimo) {
    return {
      itens: null,
      erro: tipo === 'item' ? `Informe pelo menos ${minimo} itens.` : 'Informe ao menos um componente do conjunto.',
    };
  }
  if (tipo === 'item' && itens.length > MAXIMO_DE_ITENS_DA_AV) {
    return { itens: null, erro: `São no máximo ${MAXIMO_DE_ITENS_DA_AV} itens por AV.` };
  }
  return { itens, erro: null };
}

/** Soma dos volumes digitados (0 sem nenhum). */
export const somaDosVolumes = (linhas: readonly LinhaDeItem[]): number =>
  linhas.reduce((soma, linha) => soma + (Number(linha.volumeAnual) || 0), 0);

/** "12.000", "12 000" ou "12000" da planilha → "12000"; o que não for número inteiro vira vazio. */
function volumeColado(texto: string | undefined): string {
  const limpo = (texto ?? '').trim().replace(/[.\s ](?=\d{3}(\D|$))/g, '');
  return /^\d+$/.test(limpo) ? limpo : '';
}

/**
 * Colagem de várias linhas de uma planilha (código, descrição e volume separados por TAB), a partir da linha
 * em que o cursor está. Cria as linhas que faltarem.
 * @param linhas linhas atuais
 * @param indice linha em que se colou
 * @param texto conteúdo da área de transferência
 * @returns as novas linhas, ou `null` se for um texto simples (a colagem normal do campo vale)
 */
export function colarLinhas(linhas: readonly LinhaDeItem[], indice: number, texto: string): LinhaDeItem[] | null {
  const coladas = texto.replace(/\r/g, '').split('\n').filter((linha) => linha.trim());
  if (coladas.length === 0 || (coladas.length === 1 && !coladas[0]!.includes('\t'))) return null;
  const resultado = [...linhas];
  coladas.forEach((colada, i) => {
    const [codigo = '', descricao = '', volume] = colada.split('\t');
    const base = resultado[indice + i] ?? novaLinhaDeItem();
    resultado[indice + i] = {
      ...base,
      codigo: codigo.trim(),
      descricao: descricao.trim() || base.descricao,
      volumeAnual: volumeColado(volume) || base.volumeAnual,
    };
  });
  return resultado;
}
