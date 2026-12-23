import {
  type AvDetalheDTO,
  BLOCO_PROCESSO_RAIZ,
  type CatalogoCustoDTO,
  type ContextoDeSugestaoAvDTO,
  type CustoParaSugestaoDTO,
  type NoEstruturaDTO,
  type OperacaoDTO,
  type OperacaoParaSugestaoDTO,
  type PecaParaSugestaoDTO,
  type ProdutoParaSugestaoDTO,
  type SecaoComSugestaoDTO,
  type SecaoCustoDTO,
  type SecaoProcessoDTO,
  type SecaoProdutoDTO,
  type AvParaSugestaoDTO,
} from '@contratos/avs.contrato';
import { ErroNaoEncontrado } from '../../../../nucleo/aplicacao/erros';
import type { Av } from '../../dominio/av';
import type { AutorizacaoAv } from '../autorizacao';
import { chaveDoNo } from '../verificacoes/tipos';
import type { BuscarAvsSimilares } from './avs-similares';

export type { ContextoDeSugestaoAvDTO, SecaoComSugestaoDTO };

/** Quantas AVs parecidas vão como exemplo para a IA. */
const LIMITE_DE_SIMILARES = 5;
/** Corte de cada texto livre: o bastante para o sentido, sem estourar o pedido. */
const LIMITE_DE_TEXTO = 2000;
/** Corte de cada lista do catálogo. */
const LIMITE_DO_CATALOGO = 300;
const DESCRICAO_DA_RAIZ = 'Peça principal (montagem final)';

export interface MontarContextoDeSugestaoEntrada {
  avId: string;
  secao: SecaoComSugestaoDTO;
}

/** Leituras que o caso de uso usa; todas já existem no módulo (as seções sem checar permissão). */
export interface DependenciasContextoDeSugestao {
  avs: { obterPorId(id: string): Promise<Av | null> };
  autorizacao: Pick<AutorizacaoAv, 'exigirEdicaoDaArea'>;
  obterAv: { executar(id: string): Promise<AvDetalheDTO> };
  produto: { executar(avId: string): Promise<SecaoProdutoDTO> };
  processo: { executar(avId: string): Promise<SecaoProcessoDTO> };
  custo: { executar(avId: string): Promise<SecaoCustoDTO> };
  similares: Pick<BuscarAvsSimilares, 'executar'>;
  catalogo: { executar(): Promise<CatalogoCustoDTO> };
}

/**
 * Junta o que a IA precisa para sugerir uma seção da AV: a própria AV, as até 5 parecidas com a seção
 * gravada e o catálogo de nomes. Só quem pode editar a área da seção pede (a IA trabalha para quem preenche).
 * Minimização de dados (LGPD): sai sem cliente, contatos, nomes de pessoas, pastas, links, anexos e croquis.
 */
export class MontarContextoDeSugestao {
  constructor(private readonly deps: DependenciasContextoDeSugestao) {}

  /**
   * @param entrada AV e seção a sugerir
   * @returns o contexto, pronto para virar JSON no pedido à IA
   */
  async executar(entrada: MontarContextoDeSugestaoEntrada): Promise<ContextoDeSugestaoAvDTO> {
    const av = await this.deps.avs.obterPorId(entrada.avId);
    if (!av) throw new ErroNaoEncontrado('AV');
    await this.deps.autorizacao.exigirEdicaoDaArea(av, entrada.secao);

    const [detalhe, produtoCompleto, processo, catalogo, similares] = await Promise.all([
      this.deps.obterAv.executar(av.id),
      this.deps.produto.executar(av.id),
      this.deps.processo.executar(av.id),
      this.deps.catalogo.executar(),
      this.deps.similares.executar(av.id, Number.POSITIVE_INFINITY),
    ]);
    // Múltiplos itens são parecidos entre si: a IA trabalha sobre o primeiro, e a tela copia para os outros.
    const primeiroItem = av.itens[0]?.id ?? null;
    const produto = soDoItem(produtoCompleto, primeiroItem);
    const custoCompleto = entrada.secao === 'custo' ? await this.deps.custo.executar(av.id) : null;
    const custo =
      custoCompleto && primeiroItem !== null
        ? { ...custoCompleto, materiais: custoCompleto.materiais.filter((item) => item.itemId === primeiroItem) }
        : custoCompleto;

    return {
      secao: entrada.secao,
      av: paraAv(detalhe, produto),
      produto: paraProduto(produto),
      pecas: pecasDoProcesso(produto.estrutura, detalhe),
      processo: paraOperacoes(processo.operacoes, produto.estrutura),
      custo: custo ? custoComOperacoes(paraCusto(custo), processo.operacoes) : null,
      similares: await this.similaresComDados(similares.porSecao[entrada.secao], entrada.secao),
      catalogo: {
        operacoes: catalogo.operacoes.slice(0, LIMITE_DO_CATALOGO),
        maquinas: catalogo.maquinas.slice(0, LIMITE_DO_CATALOGO),
        materiaPrima: catalogo.materiaPrima.slice(0, LIMITE_DO_CATALOGO),
        embalagem: catalogo.embalagem.slice(0, LIMITE_DO_CATALOGO),
      },
    };
  }

  /**
   * As mais parecidas, na ordem do ranking, que têm a seção gravada (até 5). AVs antigas e AVPs sem a seção
   * não ocupam vaga, como na verificação.
   */
  private async similaresComDados(
    candidatas: readonly { avId: string; numero: string; motivos: string[] }[],
    secao: SecaoComSugestaoDTO,
  ): Promise<ContextoDeSugestaoAvDTO['similares']> {
    const escolhidas: ContextoDeSugestaoAvDTO['similares'] = [];
    for (const candidata of candidatas) {
      if (escolhidas.length >= LIMITE_DE_SIMILARES) break;
      const produto = await this.deps.produto.executar(candidata.avId);
      let processo: OperacaoParaSugestaoDTO[] | null = null;
      let custo: CustoParaSugestaoDTO | null = null;
      if (secao === 'produto' && produto.atualizadoEm === null) continue;
      if (secao === 'processo') {
        const secaoProcesso = await this.deps.processo.executar(candidata.avId);
        if (secaoProcesso.atualizadoEm === null || secaoProcesso.operacoes.length === 0) continue;
        processo = paraOperacoes(secaoProcesso.operacoes, produto.estrutura);
      }
      if (secao === 'custo') {
        const secaoCusto = await this.deps.custo.executar(candidata.avId);
        if (secaoCusto.atualizadoEm === null) continue;
        custo = paraCusto(secaoCusto);
      }
      const detalhe = await this.deps.obterAv.executar(candidata.avId);
      escolhidas.push({
        numero: candidata.numero,
        motivos: candidata.motivos,
        av: paraAv(detalhe, produto),
        produto: secao === 'produto' ? paraProduto(produto) : null,
        processo,
        custo,
      });
    }
    return escolhidas;
  }
}

/**
 * Seção do Produto só com a árvore de um item (AV de múltiplos itens).
 * @param produto seção completa
 * @param itemId item escolhido; `null` nas demais AVs (nada muda)
 */
function soDoItem(produto: SecaoProdutoDTO, itemId: string | null): SecaoProdutoDTO {
  return itemId === null ? produto : { ...produto, estrutura: produto.estrutura.filter((no) => no.itemId === itemId) };
}

/** Corta um texto livre no limite (ou `null` se vazio). */
function texto(valor: string | null | undefined): string | null {
  const limpo = valor?.trim();
  if (!limpo) return null;
  return limpo.length > LIMITE_DE_TEXTO ? `${limpo.slice(0, LIMITE_DE_TEXTO)}…` : limpo;
}

/** Só os campos da AV que ajudam a sugerir; sem cliente, contatos e responsáveis. */
function paraAv(detalhe: AvDetalheDTO, produto: SecaoProdutoDTO): AvParaSugestaoDTO {
  return {
    numero: detalhe.numero,
    descricao: detalhe.descricao,
    familia: detalhe.familia,
    linha: detalhe.linha,
    programa: detalhe.programa,
    volumeAnual: detalhe.volumeAnual,
    complexidade: produto.complexidade ?? detalhe.complexidade,
    materialPrincipal: produto.materialPrincipal,
    processoPrincipal: produto.processoPrincipal,
  };
}

/**
 * Textos do Produto e a estrutura com o pai pela posição (os ids do banco não vão para a IA). "Recursos do
 * projeto" não vai: costuma citar pessoas pelo nome.
 */
function paraProduto(produto: SecaoProdutoDTO): ProdutoParaSugestaoDTO {
  const posicao = new Map(produto.estrutura.map((no, indice) => [no.id, indice]));
  return {
    escopoTecnico: texto(produto.escopoTecnico),
    riscosProjeto: texto(produto.riscosProjeto),
    premissasProjeto: texto(produto.premissasProjeto),
    restricoesProjeto: texto(produto.restricoesProjeto),
    estrutura: produto.estrutura.map((no, indice) => ({
      ref: indice,
      pai: no.paiId === null ? null : (posicao.get(no.paiId) ?? null),
      tipo: no.tipo,
      codigo: no.codigo,
      descricao: no.descricao,
      quantidade: no.quantidade,
      unidade: no.unidade,
    })),
  };
}

/**
 * Peças da Eng. Processo na ordem da tela: conjuntos e componentes da estrutura (sem repetir a chave) e, por
 * último, a peça principal. A chave é a mesma dos blocos do renderer.
 */
function pecasDoProcesso(estrutura: readonly NoEstruturaDTO[], av: AvDetalheDTO): PecaParaSugestaoDTO[] {
  const pecas: PecaParaSugestaoDTO[] = [];
  const vistas = new Set<string>();
  // Múltiplos itens: um roteiro só, para todos.
  for (const no of av.composicao === 'multiplo' ? [] : estrutura) {
    if (no.tipo !== 'componente' && no.tipo !== 'conjunto') continue;
    const chave = chaveDoNo(no);
    if (vistas.has(chave)) continue;
    vistas.add(chave);
    pecas.push({ chave, tipo: no.tipo, codigo: no.codigo, descricao: no.descricao });
  }
  pecas.push({ chave: BLOCO_PROCESSO_RAIZ, tipo: 'raiz', codigo: av.codigo, descricao: av.descricao });
  return pecas;
}

/** Operações sem croqui, investimentos nem eficiência, com a peça pelo nome (não pela chave). */
function paraOperacoes(operacoes: readonly OperacaoDTO[], estrutura: readonly NoEstruturaDTO[]): OperacaoParaSugestaoDTO[] {
  const nomeDaPeca = new Map(estrutura.map((no) => [chaveDoNo(no), no.descricao]));
  return operacoes.map((op) => ({
    peca: op.bloco === BLOCO_PROCESSO_RAIZ ? DESCRICAO_DA_RAIZ : (nomeDaPeca.get(op.bloco) ?? op.bloco),
    descricao: op.descricao,
    maquina: op.maquina,
    setor: op.setor,
    qtdeOperadores: op.qtdeOperadores,
    pecasHora: op.pecasHora,
    ...(op.indireta ? { indireta: true as const } : {}),
  }));
}

/**
 * Sem linhas de processo gravadas no custo, a tela já as monta com as operações da Eng. Processo: a IA
 * recebe as mesmas linhas, para as taxas sugeridas casarem com o que a pessoa vê.
 */
function custoComOperacoes(custo: CustoParaSugestaoDTO, todas: readonly OperacaoDTO[]): CustoParaSugestaoDTO {
  // A tela deixa de fora a mão de obra indireta (rateio): a IA também.
  const operacoes = todas.filter((op) => !op.indireta);
  if (custo.processo.length > 0 || operacoes.length === 0) return custo;
  return {
    ...custo,
    processo: operacoes.map((op) => ({
      processo: op.descricao,
      maquina: op.maquina,
      qtdeColaboradores: op.qtdeOperadores,
      taxaMod: null,
      taxaMoi: null,
      taxaGgf: null,
    })),
  };
}

function paraCusto(custo: SecaoCustoDTO): CustoParaSugestaoDTO {
  return {
    materiais: custo.materiais.map((m) => ({
      secao: m.secao,
      codigoItem: m.codigoItem,
      descricao: m.descricao,
      qtdeBruta: m.qtdeBruta,
      qtdeNet: m.qtdeNet,
      unidadeMedida: m.unidadeMedida,
    })),
    processo: custo.processo.map((p) => ({
      processo: p.processo,
      maquina: p.maquina,
      qtdeColaboradores: p.qtdeColaboradores,
      taxaMod: p.taxaMod,
      taxaMoi: p.taxaMoi,
      taxaGgf: p.taxaGgf,
    })),
  };
}
