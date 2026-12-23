import type { AtualizarSecaoProcessoEntrada, SecaoProcessoDTO } from '@contratos/avs.contrato';
import type { CasoDeUso } from '../../../../nucleo/aplicacao/caso-de-uso';
import { ErroNaoEncontrado } from '../../../../nucleo/aplicacao/erros';
import type { GeradorDeId } from '../../../../nucleo/aplicacao/portas/gerador-de-id';
import type { Relogio } from '../../../../nucleo/aplicacao/portas/relogio';
import { validarDescricaoDoInvestimento, type Investimento } from '../../dominio/investimento';
import { validarBlocoProcesso, validarCroqui } from '../../dominio/bloco-processo';
import { ErroDeValidacao } from '../../../../nucleo/dominio/erro-de-dominio';
import {
  normalizarBlocoDaOperacao,
  normalizarMaquinaDaOperacao,
  numeroOpcionalNaoNegativo,
  textoCurtoOpcional,
  validarDescricaoDaOperacao,
  validarEficiencia,
  validarInvestimentosDaOperacao,
  type Operacao,
} from '../../dominio/operacao';
import type { RepositorioAvs } from '../../dominio/repositorio-avs';
import type {
  DadosSecaoProcesso,
  RepositorioSecaoProcesso,
} from '../../dominio/repositorio-secao-processo';
import type { AutorizacaoAv } from '../autorizacao';
import { paraSecaoProcessoDTO } from '../mapeador-produto-processo-dto';
import { type ControleDeVersao, versaoSemControle } from '../../../../nucleo/aplicacao/portas/controle-de-versao';
import { chaveDaSecao } from '../versoes';

/** Limite de operações por AV (todas as peças somadas). */
const LIMITE_DE_OPERACOES = 500;

export class SalvarSecaoProcesso implements CasoDeUso<AtualizarSecaoProcessoEntrada, SecaoProcessoDTO> {
  constructor(
    private readonly repositorioAvs: RepositorioAvs,
    private readonly repositorio: RepositorioSecaoProcesso,
    private readonly autorizacao: AutorizacaoAv,
    private readonly relogio: Relogio,
    private readonly geradorDeId: GeradorDeId,
    private readonly versoes: ControleDeVersao = versaoSemControle,
  ) {}

  async executar(entrada: AtualizarSecaoProcessoEntrada): Promise<SecaoProcessoDTO> {
    const av = await this.repositorioAvs.obterPorId(entrada.avId);
    if (!av) throw new ErroNaoEncontrado('AV');

    const usuario = await this.autorizacao.exigirEdicaoDaArea(av, 'processo');
    const agora = this.relogio.agora();

    const investimentos: Investimento[] = entrada.investimentos.map((item, indice) => ({
      id: this.geradorDeId.gerar(),
      avId: av.id,
      area: 'processo',
      descricao: validarDescricaoDoInvestimento(item.descricao),
      classificacao: item.classificacao ?? null,
      valor: item.valor ?? null,
      ordem: indice,
    }));

    if (entrada.operacoes.length > LIMITE_DE_OPERACOES) {
      throw new ErroDeValidacao(`A AV pode ter no máximo ${LIMITE_DE_OPERACOES} operações.`);
    }
    const operacoes: Operacao[] = entrada.operacoes.map((item, indice) => {
      const eficiencia = validarEficiencia(item.eficiencia);
      const pecasHora = numeroOpcionalNaoNegativo(item.pecasHora, 'As peças por hora', 10_000_000);
      const lidaEm = item.eficienciaLidaEm ? new Date(item.eficienciaLidaEm) : null;
      return {
        id: this.geradorDeId.gerar(),
        avId: av.id,
        ordem: indice,
        bloco: normalizarBlocoDaOperacao(item.bloco),
        descricao: validarDescricaoDaOperacao(item.descricao),
        maquina: normalizarMaquinaDaOperacao(item.maquina),
        setor: textoCurtoOpcional(item.setor, 'O setor'),
        indireta: item.indireta ?? false,
        qtdeOperadores: numeroOpcionalNaoNegativo(item.qtdeOperadores, 'A quantidade de operadores', 1000),
        pecasHora,
        // Pç/h sem origem informada foi digitada; sem pç/h não há origem.
        pecasHoraOrigem: pecasHora == null ? null : (item.pecasHoraOrigem ?? 'manual'),
        pecasHoraReferencia: pecasHora == null ? null : textoCurtoOpcional(item.pecasHoraReferencia, 'A referência da pç/h'),
        eficiencia,
        eficienciaOrigem: eficiencia == null ? null : (item.eficienciaOrigem ?? 'manual'),
        eficienciaLidaEm: eficiencia != null && lidaEm && !Number.isNaN(lidaEm.getTime()) ? lidaEm : null,
        investimentos: validarInvestimentosDaOperacao(item.investimentos),
        croqui: validarCroqui(item.croqui),
      };
    });

    const chavesVistas = new Set<string>();
    const blocos = (entrada.blocos ?? []).map(validarBlocoProcesso).filter((bloco) => {
      if (chavesVistas.has(bloco.chave)) return false;
      chavesVistas.add(bloco.chave);
      return true;
    });

    const dados: DadosSecaoProcesso = {
      secao: {
        avId: av.id,
        // Saiu da tela na 0.24.0: ausente na entrada, o valor já guardado continua no banco.
        prazoProducaoDias:
          entrada.prazoProducaoDias === undefined
            ? ((await this.repositorio.obter(av.id))?.secao.prazoProducaoDias ?? null)
            : entrada.prazoProducaoDias,
        layoutSemAlteracoes: entrada.layoutSemAlteracoes ?? false,
        atualizadoEm: agora,
        atualizadoPor: usuario.id,
      },
      blocos,
      operacoes,
      investimentos,
    };

    const versao = this.versoes.confirmar(chaveDaSecao(av.id, 'processo'), entrada.versaoEsperada);
    await this.repositorio.salvar(dados);
    return paraSecaoProcessoDTO(dados, versao);
  }
}
