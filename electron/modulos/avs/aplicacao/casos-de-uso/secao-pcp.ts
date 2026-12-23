import type { AtualizarSecaoPcpEntrada, SecaoPcpDTO } from '@contratos/avs.contrato';
import type { CasoDeUso } from '../../../../nucleo/aplicacao/caso-de-uso';
import { ErroNaoEncontrado } from '../../../../nucleo/aplicacao/erros';
import type { GeradorDeId } from '../../../../nucleo/aplicacao/portas/gerador-de-id';
import type { Relogio } from '../../../../nucleo/aplicacao/portas/relogio';
import { normalizarTextoOpcional } from '../../../../nucleo/dominio/texto';
import type { RepositorioAvs } from '../../dominio/repositorio-avs';
import {
  normalizarMaquinaDaCarga,
  validarDescricaoDoCusto,
  validarOperacaoDaCarga,
  validarConversao,
  validarDeclaracoesPcp,
  validarEficienciaDaCarga,
  validarQuantidadeDaCarga,
  type DadosSecaoPcp,
  type RepositorioSecaoPcp,
} from '../../dominio/secao-pcp';
import type { AutorizacaoAv } from '../autorizacao';
import { type ControleDeVersao, versaoSemControle } from '../../../../nucleo/aplicacao/portas/controle-de-versao';
import { chaveDaSecao } from '../versoes';
import {
  type Estouro,
  estourosDaCarga,
  estourosNovos,
  type ReferenciaDoProcesso,
  referenciaDoProcesso,
} from '@contratos/capacidade-pcp';
import { type Notificador } from '../../../../nucleo/aplicacao/portas/notificador';
import { CAPACIDADE_PADRAO, type RepositorioConfigCapacidade } from '../../dominio/capacidade';
import type { RepositorioSecaoProcesso } from '../../dominio/repositorio-secao-processo';
import type { Av } from '../../dominio/av';
import { equipeDaAv, linkDaAv, resumoDaAv } from '../notificacoes-av';

/** Tipo da notificação de estouro de capacidade (também vira e-mail na seção "Alertas"). */
export const TIPO_CAPACIDADE_ESTOURADA = 'av.capacidade_estourada';

function paraSecaoPcpDTO(dados: DadosSecaoPcp | null, versao: number, estourosAvisadosAgora: string[] = []): SecaoPcpDTO {
  if (!dados) {
    return {
      observacoes: null,
      cargas: [],
      custos: [],
      custosSemAlteracoes: false,
      observacoesSemAlteracoes: false,
      atualizadoEm: null,
      versao,
      estourosAvisadosAgora,
    };
  }
  return {
    observacoes: dados.secao.observacoes,
    custosSemAlteracoes: dados.secao.custosSemAlteracoes,
    observacoesSemAlteracoes: dados.secao.observacoesSemAlteracoes,
    cargas: dados.cargas.map((carga) => ({
      id: carga.id,
      operacao: carga.operacao,
      maquina: carga.maquina,
      pecasHora: carga.pecasHora,
      conversao: carga.conversao,
      cargaAtualPecas: carga.cargaAtualPecas,
      eficiencia: carga.eficiencia,
      oeeVigente: carga.oeeVigente,
      oeeVigenteReferencia: carga.oeeVigenteReferencia,
    })),
    custos: dados.custos.map((custo) => ({ id: custo.id, descricao: custo.descricao, valor: custo.valor })),
    atualizadoEm: dados.secao.atualizadoEm ? dados.secao.atualizadoEm.toISOString() : null,
    versao,
    estourosAvisadosAgora,
  };
}

/** Dependências do aviso de estouro (opcionais: sem elas, só grava). */
export interface ExtrasDoPcp {
  /** Eng. Processo da AV: máquinas novas e eficiência de referência. */
  processo?: RepositorioSecaoProcesso;
  /** Horas por turno e dias produtivos (sem ele, 8 h × 22 dias). */
  capacidade?: RepositorioConfigCapacidade;
  /** Sem notificador, não avisa (ex.: geração da AV vitrine). */
  notificador?: Notificador;
}

const formatarTurnos = (turnos: number) =>
  turnos.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Texto do aviso de estouro para a equipe da AV.
 * @param av AV salva
 * @param estouros máquinas estouradas pela primeira vez
 * @returns título e mensagem da notificação
 */
export function textoDoAvisoDeEstouro(av: Pick<Av, 'numero' | 'cliente' | 'descricao'>, estouros: Estouro[]) {
  const itens = estouros.map((estouro) => `${estouro.rotulo} — ${formatarTurnos(estouro.turnos)} turnos`);
  const resumo = resumoDaAv(av);
  return {
    titulo: `${av.numero}: capacidade estourada no PCP`,
    mensagem: `${resumo ? `${resumo} — ` : ''}${itens.join('; ')}. A AV precisa de avaliação conjunta de como proceder.`,
  };
}

export class ObterSecaoPcp implements CasoDeUso<string, SecaoPcpDTO> {
  constructor(
    private readonly repositorio: RepositorioSecaoPcp,
    private readonly versoes: ControleDeVersao = versaoSemControle,
  ) {}

  async executar(avId: string): Promise<SecaoPcpDTO> {
    return paraSecaoPcpDTO(await this.repositorio.obter(avId), this.versoes.obter(chaveDaSecao(avId, 'pcp')));
  }
}

/** Grava a seção quem responde pelo PCP, quem tem a atribuição de PCP ou o administrador. */
export class SalvarSecaoPcp implements CasoDeUso<AtualizarSecaoPcpEntrada, SecaoPcpDTO> {
  constructor(
    private readonly repositorioAvs: RepositorioAvs,
    private readonly repositorio: RepositorioSecaoPcp,
    private readonly autorizacao: AutorizacaoAv,
    private readonly relogio: Relogio,
    private readonly geradorDeId: GeradorDeId,
    private readonly versoes: ControleDeVersao = versaoSemControle,
    private readonly extras: ExtrasDoPcp = {},
  ) {}

  async executar(entrada: AtualizarSecaoPcpEntrada): Promise<SecaoPcpDTO> {
    const av = await this.repositorioAvs.obterPorId(entrada.avId);
    if (!av) throw new ErroNaoEncontrado('AV');
    const usuario = await this.autorizacao.exigirEdicaoDaArea(av, 'pcp');

    const observacoes = normalizarTextoOpcional(entrada.observacoes);
    const declaracoes = {
      custosSemAlteracoes: entrada.custosSemAlteracoes ?? false,
      observacoesSemAlteracoes: entrada.observacoesSemAlteracoes ?? false,
    };
    validarDeclaracoesPcp(declaracoes, { quantidadeDeCustos: entrada.custos.length, observacoes });

    const dados: DadosSecaoPcp = {
      secao: {
        avId: av.id,
        observacoes,
        ...declaracoes,
        estourosAvisados: [],
        atualizadoEm: this.relogio.agora(),
        atualizadoPor: usuario.id,
      },
      cargas: entrada.cargas.map((carga, ordem) => ({
        id: this.geradorDeId.gerar(),
        avId: av.id,
        ordem,
        operacao: validarOperacaoDaCarga(carga.operacao),
        maquina: normalizarMaquinaDaCarga(carga.maquina),
        pecasHora: validarQuantidadeDaCarga(carga.pecasHora, 'As peças por hora'),
        conversao: validarConversao(carga.conversao),
        cargaAtualPecas: validarQuantidadeDaCarga(carga.cargaAtualPecas, 'A carga atual'),
        eficiencia: validarEficienciaDaCarga(carga.eficiencia),
        // OEE vigente lido do SAFER pela tela (ninguém o digita): fora da faixa é descartado, sem recusar a aba.
        // O mês só vale junto com o valor.
        ...oeeVigenteDaCarga(carga.oeeVigente, carga.oeeVigenteReferencia),
      })),
      custos: entrada.custos.map((custo, ordem) => ({
        id: this.geradorDeId.gerar(),
        avId: av.id,
        ordem,
        descricao: validarDescricaoDoCusto(custo.descricao),
        valor: custo.valor ?? null,
      })),
    };

    // Estouro de 3 turnos: guarda os atuais e avisa só os que ainda não tinham sido avisados.
    const estouros = estourosDaCarga(
      dados.cargas.map((carga) => ({ ...carga, cargaAtual: carga.cargaAtualPecas })),
      av.volumeAnual,
      (await this.extras.capacidade?.obter()) ?? CAPACIDADE_PADRAO,
      await this.referenciaDoProcesso(av.id),
    );
    const anteriores = (await this.repositorio.obter(av.id))?.secao.estourosAvisados ?? [];
    const novos = new Set(estourosNovos(estouros.map((estouro) => estouro.identificador), anteriores));
    dados.secao.estourosAvisados = estouros.map((estouro) => estouro.identificador);

    const versao = this.versoes.confirmar(chaveDaSecao(av.id, 'pcp'), entrada.versaoEsperada);
    await this.repositorio.salvar(dados);

    const avisar = estouros.filter((estouro) => novos.has(estouro.identificador));
    const entregue = avisar.length > 0 && (await this.avisarEquipe(av, usuario.id, avisar));
    if (avisar.length > 0 && !entregue) {
      // Aviso não entregue: os estouros novos não contam como avisados, para sair no próximo salvamento.
      dados.secao.estourosAvisados = dados.secao.estourosAvisados.filter((id) => !novos.has(id));
      await this.repositorio.salvarEstourosAvisados(av.id, dados.secao.estourosAvisados);
    }
    return paraSecaoPcpDTO(dados, versao, entregue ? avisar.map((estouro) => estouro.rotulo) : []);
  }

  /**
   * Avisa a equipe da AV (menos quem salvou) do estouro. Uma falha aqui não desfaz a gravação do PCP.
   * @param av AV salva
   * @param autorId quem salvou
   * @param estouros máquinas estouradas pela primeira vez
   * @returns `true` se o aviso foi entregue; `false` sem notificador ou com falha
   */
  private async avisarEquipe(av: Av, autorId: string, estouros: Estouro[]): Promise<boolean> {
    if (!this.extras.notificador) return false;
    try {
      await this.extras.notificador.notificar({
        usuarioIds: equipeDaAv(av),
        excetoUsuarioId: autorId,
        tipo: TIPO_CAPACIDADE_ESTOURADA,
        ...textoDoAvisoDeEstouro(av, estouros),
        link: linkDaAv(av.id),
        // Única por evento: um estouro resolvido que volta precisa avisar de novo.
        chave: `${av.id}:${this.relogio.agora().toISOString()}`,
      });
      return true;
    } catch (erro) {
      console.error('[avs] falha ao avisar estouro de capacidade do PCP:', erro);
      return false;
    }
  }

  /**
   * Operações da Eng. Processo preparadas para o PCP (máquinas novas e eficiências).
   * @param avId AV
   * @returns referência, ou `null` sem Eng. Processo configurada
   */
  private async referenciaDoProcesso(avId: string): Promise<ReferenciaDoProcesso | null> {
    if (!this.extras.processo) return null;
    const processo = await this.extras.processo.obter(avId);
    return referenciaDoProcesso(
      (processo?.operacoes ?? []).map((operacao) => ({
        descricao: operacao.descricao,
        maquina: operacao.maquina,
        eficiencia: operacao.eficiencia,
        investimentoMaquina: operacao.investimentos.maquina.valor,
        indireta: operacao.indireta,
      })),
    );
  }
}

/**
 * OEE vigente da linha como veio da tela: válido (maior que zero e até 150%) ou descartado.
 * @param valor eficiência em %
 * @param referencia mês AAAA-MM
 * @returns valor e mês, ou os dois nulos
 */
function oeeVigenteDaCarga(
  valor: number | null | undefined,
  referencia: string | null | undefined,
): { oeeVigente: number | null; oeeVigenteReferencia: string | null } {
  if (valor == null || !Number.isFinite(valor) || valor <= 0 || valor > 150) return { oeeVigente: null, oeeVigenteReferencia: null };
  return { oeeVigente: valor, oeeVigenteReferencia: referencia ?? null };
}
