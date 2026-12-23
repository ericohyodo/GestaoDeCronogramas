import type { ClassificacaoInvestimentoDTO, InvestimentoDTO } from '@contratos/avs.contrato';

// =====================================================================================================
// Investimentos da Eng. Produto: lista padrão da planilha da Ferkoda e limpeza das linhas sem valor.
// Funções puras (sem React), para serem testadas.
// =====================================================================================================

/** Linha da tabela de investimentos em edição (`valor` como texto; vazio = não informado). */
export interface LinhaInvestimentoEditavel {
  chave: string;
  descricao: string;
  classificacao: ClassificacaoInvestimentoDTO | '';
  valor: string;
}

/** Itens de investimento que a planilha da Ferkoda sempre avalia. */
export const CATALOGO_DE_INVESTIMENTOS: readonly { descricao: string; classificacao: ClassificacaoInvestimentoDTO }[] = [
  { descricao: 'Projeto do Produto', classificacao: 'suporte_desenvolvimento' },
  { descricao: 'Análises Virtuais', classificacao: 'suporte_desenvolvimento' },
  { descricao: 'Testes de Projeto', classificacao: 'suporte_desenvolvimento' },
  { descricao: 'Ferramental de Protótipo', classificacao: 'sup_des_ou_cliente' },
  { descricao: 'Protótipos', classificacao: 'suporte_desenvolvimento' },
  { descricao: 'Montagem e Análise de Protótipos', classificacao: 'suporte_desenvolvimento' },
  { descricao: 'Meios de Validação', classificacao: 'capex' },
  { descricao: 'Testes de Protótipo', classificacao: 'suporte_desenvolvimento' },
  { descricao: 'Corrida Piloto - Materiais', classificacao: 'suporte_desenvolvimento' },
  { descricao: 'Ferramental/Dispositivos de Cliente', classificacao: 'cliente' },
  { descricao: 'Embalagem de Propriedade do Cliente', classificacao: 'cliente' },
  { descricao: 'Engenharia Produto/CAD/Teste (h)', classificacao: 'suporte_desenvolvimento' },
  { descricao: 'Viagens', classificacao: 'suporte_desenvolvimento' },
  { descricao: 'Envios de Amostras', classificacao: 'suporte_desenvolvimento' },
  { descricao: 'Treinamentos', classificacao: 'suporte_desenvolvimento' },
];

/** Última etapa em que a lista padrão ainda aparece: a própria Eng. Produto. */
const ETAPA_PRODUTO = 2;

/**
 * Só as linhas com valor informado. Zero digitado conta como valor (item avaliado, sem custo).
 * @param linhas linhas da tabela
 * @returns as linhas que ficam na AV
 */
export function comValorInformado(linhas: readonly LinhaInvestimentoEditavel[]): LinhaInvestimentoEditavel[] {
  return linhas.filter((linha) => linha.valor.trim() !== '');
}

/**
 * Linhas mostradas ao abrir a aba: as gravadas com valor; sem nenhuma, a lista padrão enquanto a AV não passou
 * da Eng. Produto (depois disso, a tabela fica vazia).
 * @param gravados investimentos gravados na seção
 * @param etapaNumero etapa atual da AV
 * @param novaChave gera a chave das linhas novas
 */
export function investimentosAoAbrir(
  gravados: readonly InvestimentoDTO[],
  etapaNumero: number,
  novaChave: () => string,
): LinhaInvestimentoEditavel[] {
  const valorizados = comValorInformado(
    gravados.map((item) => ({
      chave: item.id,
      descricao: item.descricao,
      classificacao: item.classificacao ?? '',
      valor: item.valor != null ? String(item.valor) : '',
    })),
  );
  if (valorizados.length > 0 || etapaNumero > ETAPA_PRODUTO) return valorizados;
  return CATALOGO_DE_INVESTIMENTOS.map((item) => ({ chave: novaChave(), ...item, valor: '' }));
}

/**
 * Linhas que ficam na tela depois de salvar: saem as sem valor. Se nenhuma foi valorizada ainda, a lista
 * continua como está, para quem salva a aba antes de chegar neste bloco não perder os itens padrão.
 * @param linhas linhas da tabela no momento de salvar
 */
export function investimentosAposSalvar(linhas: LinhaInvestimentoEditavel[]): LinhaInvestimentoEditavel[] {
  const valorizados = comValorInformado(linhas);
  return valorizados.length > 0 ? valorizados : linhas;
}

/**
 * Muda um campo da linha. Ao escolher um item da lista padrão, a classificação vazia é preenchida junto.
 * @param linha linha atual
 * @param campo campo alterado
 * @param valor novo conteúdo
 */
export function mudarInvestimento(
  linha: LinhaInvestimentoEditavel,
  campo: keyof LinhaInvestimentoEditavel,
  valor: string,
): LinhaInvestimentoEditavel {
  const mudada = { ...linha, [campo]: valor } as LinhaInvestimentoEditavel;
  if (campo !== 'descricao' || linha.classificacao) return mudada;
  return { ...mudada, classificacao: CATALOGO_DE_INVESTIMENTOS.find((item) => item.descricao === valor)?.classificacao ?? '' };
}
