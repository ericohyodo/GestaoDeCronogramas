// =====================================================================================================
// Exportação do Mapa de Custo em Excel: transforma os blocos da aba (o que está na tela) e os
// investimentos e custos logísticos salvos nas outras abas em tabelas. Função pura: o app só completa o
// cabeçalho da AV e grava o arquivo.
// =====================================================================================================
import {
  CATEGORIAS_INVESTIMENTO_OPERACAO,
  SECOES_CUSTO_MATERIAL,
  type ExportarMapaCustoExcelEntrada,
  type InvestimentoDTO,
  type LinhaResumoPlanilhaDTO,
  type SecaoCustoMaterialDTO,
  type SecaoPcpDTO,
  type SecaoProcessoDTO,
  type SecaoProdutoDTO,
  type TabelaPlanilhaDTO,
} from '@contratos/avs.contrato';
import type { LinhaMaterialEditavel } from './linha-de-material';
import { pecasHoraOeeDaLinha, type LinhaProcessoEditavel } from './linha-de-processo';
import { definirBlocos, ROTULO_CATEGORIA } from './processo/modelo';
import { ROTULO_CLASSIFICACAO_INVESTIMENTO, ROTULO_SECAO_CUSTO_MATERIAL } from './rotulos-de-valores';

/** O que a aba Mapa de Custo tem na tela mais o que foi lido salvo das outras abas. */
export interface DadosDaExportacao {
  avId: string;
  /** Código do cliente e descrição da AV (nomeiam a peça principal nos investimentos do processo). */
  av: { codigo: string | null; descricao: string };
  incoterm: string;
  observacoes: string;
  materiais: Record<SecaoCustoMaterialDTO, readonly LinhaMaterialEditavel[]>;
  processo: readonly LinhaProcessoEditavel[];
  produto: Pick<SecaoProdutoDTO, 'estrutura' | 'investimentos'>;
  processoSalvo: Pick<SecaoProcessoDTO, 'blocos' | 'operacoes' | 'investimentos'>;
  pcp: Pick<SecaoPcpDTO, 'custos'>;
}

// ----------------------------------------------------------------------------------------------------
// Auxiliares
// ----------------------------------------------------------------------------------------------------

/** Texto do formulário → número; vazio ou inválido vira `null`. */
function numero(texto: string): number | null {
  const limpo = texto.trim();
  if (!limpo) return null;
  const valor = Number(limpo);
  return Number.isFinite(valor) ? valor : null;
}

/** Texto aparado, ou `null` se vazio. */
const texto = (valor: string | null | undefined): string | null => (valor?.trim() ? valor.trim() : null);

/** Soma ignorando vazios, arredondada em 4 casas (como o app arredonda os custos). */
function somar(valores: readonly (number | null)[]): number {
  const total = valores.reduce<number>((soma, valor) => soma + (valor ?? 0), 0);
  return Math.round(total * 10_000) / 10_000;
}

/** Soma da última coluna da tabela (a do valor). */
const somarUltimaColuna = (linhas: readonly (string | number | null)[][]): number =>
  somar(linhas.map((linha) => {
    const valor = linha[linha.length - 1];
    return typeof valor === 'number' ? valor : null;
  }));

// ----------------------------------------------------------------------------------------------------
// Tabelas
// ----------------------------------------------------------------------------------------------------

/** Matéria-prima, Outros insumos ou Embalagem: só linhas com descrição (as mesmas que o Salvar grava). */
function tabelaDeMateriais(secao: SecaoCustoMaterialDTO, linhas: readonly LinhaMaterialEditavel[]): TabelaPlanilhaDTO {
  const valores = linhas
    .filter((linha) => linha.descricao.trim())
    .map((linha) => [
      texto(linha.codigoItem),
      linha.descricao.trim(),
      numero(linha.qtdeBruta),
      numero(linha.qtdeNet),
      texto(linha.unidadeMedida),
      numero(linha.custoUnitario),
      numero(linha.custoTotal),
    ]);
  return {
    titulo: ROTULO_SECAO_CUSTO_MATERIAL[secao],
    colunas: [
      { titulo: 'Código', tipo: 'texto' },
      { titulo: 'Descrição', tipo: 'texto' },
      { titulo: 'Qtde bruta', tipo: 'numero' },
      { titulo: 'Qtde net', tipo: 'numero' },
      { titulo: 'U.M.', tipo: 'texto' },
      { titulo: 'Custo unit. (R$)', tipo: 'moeda_peca' },
      { titulo: 'Custo total (R$/pç)', tipo: 'moeda_peca' },
    ],
    linhas: valores,
    subtotal: somarUltimaColuna(valores),
  };
}

/** Mão de obra por processo, com as mesmas colunas da tela (Pç/h OEE calculado como na tela). */
function tabelaDeProcesso(linhas: readonly LinhaProcessoEditavel[]): TabelaPlanilhaDTO {
  const valores = linhas
    .filter((linha) => linha.processo.trim() || linha.maquina.trim() || linha.custoTotal.trim())
    .map((linha) => [
      texto(linha.processo),
      texto(linha.maquina),
      numero(linha.pecasHora),
      pecasHoraOeeDaLinha(linha),
      numero(linha.qtdeColaboradores),
      numero(linha.taxaMod),
      numero(linha.taxaMoi),
      numero(linha.taxaGgf),
      numero(linha.custoTotal),
    ]);
  return {
    titulo: 'Mão de obra por processo',
    colunas: [
      { titulo: 'Processo', tipo: 'texto' },
      { titulo: 'Máquina', tipo: 'texto' },
      { titulo: 'Peças/hora', tipo: 'numero' },
      { titulo: 'Pç/h OEE', tipo: 'inteiro' },
      { titulo: 'Colab.', tipo: 'numero' },
      { titulo: 'Taxa MOD (R$/h)', tipo: 'moeda' },
      { titulo: 'Taxa MOI (R$/h)', tipo: 'moeda' },
      { titulo: 'Taxa GGF (R$/h)', tipo: 'moeda' },
      { titulo: 'Custo total (R$/pç)', tipo: 'moeda_peca' },
    ],
    linhas: valores,
    subtotal: somarUltimaColuna(valores),
  };
}

/** Investimentos da Eng. Produto (descrição, classificação e valor). */
function tabelaDeInvestimentosDoProduto(investimentos: readonly InvestimentoDTO[]): TabelaPlanilhaDTO {
  const valores = investimentos
    .filter((item) => item.descricao.trim() || item.valor != null)
    .map((item) => [
      texto(item.descricao),
      item.classificacao ? ROTULO_CLASSIFICACAO_INVESTIMENTO[item.classificacao] : null,
      item.valor,
    ]);
  return {
    titulo: 'Investimentos — Eng. Produto',
    colunas: [
      { titulo: 'Descrição', tipo: 'texto' },
      { titulo: 'Classificação', tipo: 'texto' },
      { titulo: 'Valor (R$)', tipo: 'moeda' },
    ],
    linhas: valores,
    subtotal: somarUltimaColuna(valores),
  };
}

/**
 * Investimentos da Eng. Processo: um por operação e categoria com valor (valor vazio = "existente", não é
 * investimento), na ordem das peças da tela; depois os do formato anterior, se ainda houver.
 */
function tabelaDeInvestimentosDoProcesso(dados: DadosDaExportacao): TabelaPlanilhaDTO {
  const { operacoes, investimentos } = dados.processoSalvo;
  const blocos = definirBlocos(dados.produto.estrutura, dados.av, operacoes.map((operacao) => operacao.bloco));
  const nomeDoBloco = new Map(
    blocos.map((bloco) => [bloco.chave, [bloco.titulo, bloco.codigoCliente, bloco.descricao].filter(Boolean).join(' · ')]),
  );
  const ordem = new Map(blocos.map((bloco, indice) => [bloco.chave, indice]));
  const ordenadas = [...operacoes].sort((a, b) => (ordem.get(a.bloco) ?? 0) - (ordem.get(b.bloco) ?? 0));

  const valores: (string | number | null)[][] = [];
  for (const operacao of ordenadas) {
    for (const categoria of CATEGORIAS_INVESTIMENTO_OPERACAO) {
      const item = operacao.investimentos[categoria];
      if (item.valor == null) continue;
      valores.push([
        nomeDoBloco.get(operacao.bloco) ?? null,
        texto(operacao.descricao),
        texto(operacao.maquina),
        ROTULO_CATEGORIA[categoria],
        texto(item.descricao),
        item.pagoPor === 'cliente' ? 'Cliente' : 'Ferkoda',
        item.valor,
      ]);
    }
  }
  for (const item of investimentos) {
    if (!item.descricao.trim() && item.valor == null) continue;
    valores.push([
      'Formato anterior',
      null,
      null,
      item.classificacao ? ROTULO_CLASSIFICACAO_INVESTIMENTO[item.classificacao] : null,
      texto(item.descricao),
      null,
      item.valor,
    ]);
  }
  return {
    titulo: 'Investimentos — Eng. Processo',
    colunas: [
      { titulo: 'Peça', tipo: 'texto' },
      { titulo: 'Operação', tipo: 'texto' },
      { titulo: 'Máquina', tipo: 'texto' },
      { titulo: 'Categoria', tipo: 'texto' },
      { titulo: 'Descrição', tipo: 'texto' },
      { titulo: 'Pago por', tipo: 'texto' },
      { titulo: 'Valor (R$)', tipo: 'moeda' },
    ],
    linhas: valores,
    subtotal: somarUltimaColuna(valores),
  };
}

/** Custos logísticos / investimentos do PCP. */
function tabelaDeLogistica(pcp: DadosDaExportacao['pcp']): TabelaPlanilhaDTO {
  const valores = pcp.custos
    .filter((item) => item.descricao.trim() || item.valor != null)
    .map((item) => [texto(item.descricao), item.valor]);
  return {
    titulo: 'Custos logísticos / investimentos — PCP',
    colunas: [
      { titulo: 'Descrição', tipo: 'texto' },
      { titulo: 'Valor (R$)', tipo: 'moeda' },
    ],
    linhas: valores,
    subtotal: somarUltimaColuna(valores),
  };
}

// ----------------------------------------------------------------------------------------------------
// Montagem
// ----------------------------------------------------------------------------------------------------

/**
 * Pedido de exportação: tabelas na ordem da tela e o resumo. O custo por peça (R$/pç) fica separado dos
 * investimentos e da logística (R$ totais): somar grandezas diferentes daria um número sem sentido.
 * @param dados tela do Mapa de Custo + seções salvas de Produto, Processo e PCP
 * @returns entrada do canal `exportarMapaCustoExcel`
 */
export function montarExportacaoDoMapaDeCusto(dados: DadosDaExportacao): ExportarMapaCustoExcelEntrada {
  const materiais = SECOES_CUSTO_MATERIAL.map((secao) => tabelaDeMateriais(secao, dados.materiais[secao]));
  const processo = tabelaDeProcesso(dados.processo);
  const investimentoProduto = tabelaDeInvestimentosDoProduto(dados.produto.investimentos);
  const investimentoProcesso = tabelaDeInvestimentosDoProcesso(dados);
  const logistica = tabelaDeLogistica(dados.pcp);

  const custoPorPeca = somar([...materiais, processo].map((tabela) => tabela.subtotal));
  const resumo: LinhaResumoPlanilhaDTO[] = [
    { rotulo: 'Custo por peça (materiais + mão de obra)', valor: custoPorPeca, tipo: 'moeda_peca' },
    { rotulo: 'Investimento — Eng. Produto', valor: investimentoProduto.subtotal ?? 0, tipo: 'moeda' },
    { rotulo: 'Investimento — Eng. Processo', valor: investimentoProcesso.subtotal ?? 0, tipo: 'moeda' },
    {
      rotulo: 'Investimento total',
      valor: somar([investimentoProduto.subtotal, investimentoProcesso.subtotal]),
      tipo: 'moeda',
    },
    { rotulo: 'Custos logísticos / investimentos — PCP', valor: logistica.subtotal ?? 0, tipo: 'moeda' },
  ];

  return {
    avId: dados.avId,
    incoterm: texto(dados.incoterm),
    observacoes: texto(dados.observacoes),
    tabelas: [...materiais, processo, investimentoProduto, investimentoProcesso, logistica],
    resumo,
  };
}
