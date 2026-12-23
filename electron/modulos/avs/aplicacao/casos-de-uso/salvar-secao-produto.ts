import {
  type AtualizarSecaoProdutoEntrada,
  MATERIAIS_PRINCIPAIS,
  PROCESSOS_PRINCIPAIS,
  type SecaoProdutoDTO,
} from '@contratos/avs.contrato';
import type { CasoDeUso } from '../../../../nucleo/aplicacao/caso-de-uso';
import { ErroNaoEncontrado } from '../../../../nucleo/aplicacao/erros';
import type { GeradorDeId } from '../../../../nucleo/aplicacao/portas/gerador-de-id';
import type { Relogio } from '../../../../nucleo/aplicacao/portas/relogio';
import { ErroDeValidacao } from '../../../../nucleo/dominio/erro-de-dominio';
import { normalizarTextoOpcional } from '../../../../nucleo/dominio/texto';
import { juntarMateriaisEEmbalagens, montarEstrutura, paraEntradas } from '../estrutura-produto';
import { validarDescricaoDoInvestimento, type Investimento } from '../../dominio/investimento';
import type { RepositorioAvs } from '../../dominio/repositorio-avs';
import type {
  DadosSecaoProduto,
  RepositorioSecaoProduto,
} from '../../dominio/repositorio-secao-produto';
import type { ItemSimilar } from '../../dominio/secao-produto';
import type { AutorizacaoAv } from '../autorizacao';
import { desenhosDaAv } from '../desenhos-da-av';
import { paraSecaoProdutoDTO } from '../mapeador-produto-processo-dto';
import { type ControleDeVersao, versaoSemControle } from '../../../../nucleo/aplicacao/portas/controle-de-versao';
import { chaveDaSecao } from '../versoes';

const MAX_ITENS_SIMILARES = 50;
const MAX_TAMANHO_ITEM_SIMILAR = 200;

/**
 * Limpa a lista vinda da tela: tira linhas vazias e repetidas, corta textos e quantidade excessivos.
 * @param itens linhas da tela
 * @param chaves desenhos da AV; a referência a um código que saiu da AV é descartada (o texto fica)
 */
function normalizarItensSimilares(itens: readonly ItemSimilar[] | undefined, chaves: ReadonlySet<string>): ItemSimilar[] {
  const limpos = new Map<string, ItemSimilar>();
  for (const item of itens ?? []) {
    const texto = item.texto.trim().slice(0, MAX_TAMANHO_ITEM_SIMILAR);
    if (!texto) continue;
    const desenho = item.desenho !== null && chaves.has(item.desenho) ? item.desenho : null;
    limpos.set(JSON.stringify([texto, desenho]), { texto, desenho });
  }
  return [...limpos.values()].slice(0, MAX_ITENS_SIMILARES);
}

/**
 * Campo que saiu da tela na 0.24.0: ausente na entrada, o valor já guardado continua no banco.
 * @param informado valor da entrada
 * @param guardado valor gravado antes
 */
function manter<T>(informado: T | undefined, guardado: T | undefined): T | null {
  return (informado === undefined ? guardado : informado) ?? null;
}

/**
 * Valor de uma lista fixa (material ou processo principal).
 * @param valor texto vindo da tela (vazio = não informado)
 * @param opcoes valores aceitos
 * @param rotulo nome do campo para a mensagem de erro
 * @returns o valor da lista, ou `null` quando vazio
 * @throws ErroDeValidacao quando o valor não está na lista
 */
function opcaoDaLista(valor: string | null | undefined, opcoes: readonly string[], rotulo: string): string | null {
  const texto = normalizarTextoOpcional(valor);
  if (texto === null) return null;
  if (!opcoes.includes(texto)) throw new ErroDeValidacao(`${rotulo} "${texto}" não está na lista.`);
  return texto;
}

export class SalvarSecaoProduto implements CasoDeUso<AtualizarSecaoProdutoEntrada, SecaoProdutoDTO> {
  constructor(
    private readonly repositorioAvs: RepositorioAvs,
    private readonly repositorio: RepositorioSecaoProduto,
    private readonly autorizacao: AutorizacaoAv,
    private readonly relogio: Relogio,
    private readonly geradorDeId: GeradorDeId,
    private readonly versoes: ControleDeVersao = versaoSemControle,
  ) {}

  async executar(entrada: AtualizarSecaoProdutoEntrada): Promise<SecaoProdutoDTO> {
    const av = await this.repositorioAvs.obterPorId(entrada.avId);
    if (!av) throw new ErroNaoEncontrado('AV');

    const usuario = await this.autorizacao.exigirEdicaoDaArea(av, 'produto');
    const agora = this.relogio.agora();
    // As embalagens são do bloco Embalagem (outro responsável): ficam como estão no banco.
    const gravados = await this.repositorio.obter(av.id);
    const guardada = gravados?.secao;
    const embalagensGravadas = paraEntradas(gravados?.estrutura ?? []);
    const estrutura = montarEstrutura(
      juntarMateriaisEEmbalagens(entrada.estrutura, embalagensGravadas),
      av.id,
      () => this.geradorDeId.gerar(),
      new Set(embalagensGravadas.map((item) => item.chave)),
      av.itens,
    );
    const chavesDosDesenhos = new Set(desenhosDaAv(av, estrutura).map((desenho) => desenho.chave));

    const investimentos: Investimento[] = entrada.investimentos.map((item, indice) => ({
      id: this.geradorDeId.gerar(),
      avId: av.id,
      area: 'produto',
      descricao: validarDescricaoDoInvestimento(item.descricao),
      classificacao: item.classificacao ?? null,
      valor: item.valor ?? null,
      ordem: indice,
    }));

    const dados: DadosSecaoProduto = {
      secao: {
        avId: av.id,
        descritivoTecnicoExistente: manter(entrada.descritivoTecnicoExistente, guardada?.descritivoTecnicoExistente),
        descritivoTecnicoDisponivel: manter(entrada.descritivoTecnicoDisponivel, guardada?.descritivoTecnicoDisponivel),
        descritivoTecnicoNaoAplica: manter(entrada.descritivoTecnicoNaoAplica, guardada?.descritivoTecnicoNaoAplica),
        desenho2dExistente: manter(entrada.desenho2dExistente, guardada?.desenho2dExistente),
        desenho2dDisponivel: manter(entrada.desenho2dDisponivel, guardada?.desenho2dDisponivel),
        desenho2dNaoAplica: manter(entrada.desenho2dNaoAplica, guardada?.desenho2dNaoAplica),
        desenho3dExistente: entrada.desenho3dExistente ?? null,
        desenho3dDisponivel: entrada.desenho3dDisponivel ?? null,
        desenho3dNaoAplica: entrada.desenho3dNaoAplica ?? null,
        desenhoInterfacesExistente: manter(entrada.desenhoInterfacesExistente, guardada?.desenhoInterfacesExistente),
        desenhoInterfacesDisponivel: manter(entrada.desenhoInterfacesDisponivel, guardada?.desenhoInterfacesDisponivel),
        desenhoInterfacesNaoAplica: manter(entrada.desenhoInterfacesNaoAplica, guardada?.desenhoInterfacesNaoAplica),
        normasTecnicasExistente: entrada.normasTecnicasExistente ?? null,
        normasTecnicasDisponivel: entrada.normasTecnicasDisponivel ?? null,
        normasTecnicasNaoAplica: entrada.normasTecnicasNaoAplica ?? null,
        requisitosClienteExistente: entrada.requisitosClienteExistente ?? null,
        requisitosClienteDisponivel: entrada.requisitosClienteDisponivel ?? null,
        requisitosClienteNaoAplica: entrada.requisitosClienteNaoAplica ?? null,
        requisitosGarantiaExistente: manter(entrada.requisitosGarantiaExistente, guardada?.requisitosGarantiaExistente),
        requisitosGarantiaDisponivel: manter(entrada.requisitosGarantiaDisponivel, guardada?.requisitosGarantiaDisponivel),
        requisitosGarantiaNaoAplica: manter(entrada.requisitosGarantiaNaoAplica, guardada?.requisitosGarantiaNaoAplica),
        descritivoTecnicoLink: manter(entrada.descritivoTecnicoLink, guardada?.descritivoTecnicoLink),
        desenho2dLink: manter(entrada.desenho2dLink, guardada?.desenho2dLink),
        desenho3dLink: manter(entrada.desenho3dLink, guardada?.desenho3dLink),
        desenhoInterfacesLink: manter(entrada.desenhoInterfacesLink, guardada?.desenhoInterfacesLink),
        normasTecnicasLink: manter(entrada.normasTecnicasLink, guardada?.normasTecnicasLink),
        requisitosClienteLink: manter(entrada.requisitosClienteLink, guardada?.requisitosClienteLink),
        requisitosGarantiaLink: manter(entrada.requisitosGarantiaLink, guardada?.requisitosGarantiaLink),
        escopoTecnico: entrada.escopoTecnico ?? null,
        riscosProjeto: entrada.riscosProjeto ?? null,
        premissasProjeto: entrada.premissasProjeto ?? null,
        recursosProjeto: manter(entrada.recursosProjeto, guardada?.recursosProjeto),
        restricoesProjeto: entrada.restricoesProjeto ?? null,
        infoComplementar: entrada.infoComplementar ?? null,
        prazoPrototipoDias: manter(entrada.prazoPrototipoDias, guardada?.prazoPrototipoDias),
        itemSimilar: entrada.itemSimilar ?? null,
        itensSimilares: entrada.itemSimilar ? normalizarItensSimilares(entrada.itensSimilares, chavesDosDesenhos) : [],
        complexidade: manter(
          entrada.complexidade === undefined ? undefined : normalizarTextoOpcional(entrada.complexidade),
          guardada?.complexidade,
        ),
        materialPrincipal: manter(
          entrada.materialPrincipal === undefined
            ? undefined
            : opcaoDaLista(entrada.materialPrincipal, MATERIAIS_PRINCIPAIS, 'O material principal'),
          guardada?.materialPrincipal,
        ),
        processoPrincipal: manter(
          entrada.processoPrincipal === undefined
            ? undefined
            : opcaoDaLista(entrada.processoPrincipal, PROCESSOS_PRINCIPAIS, 'O processo principal'),
          guardada?.processoPrincipal,
        ),
        atualizadoEm: agora,
        atualizadoPor: usuario.id,
      },
      estrutura,
      investimentos,
    };

    const versao = this.versoes.confirmar(chaveDaSecao(av.id, 'produto'), entrada.versaoEsperada);
    await this.repositorio.salvar(dados);
    return paraSecaoProdutoDTO(dados, versao);
  }
}
