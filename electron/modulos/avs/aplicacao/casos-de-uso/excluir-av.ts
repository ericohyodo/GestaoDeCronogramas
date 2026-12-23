import type {
  AvDetalheDTO,
  ExcluirAvEntrada,
  ExclusaoAvDTO,
  RestaurarAvEntrada,
} from '@contratos/avs.contrato';
import type { CasoDeUso } from '../../../../nucleo/aplicacao/caso-de-uso';
import { ErroNaoEncontrado } from '../../../../nucleo/aplicacao/erros';
import { type ControleDeVersao, versaoSemControle } from '../../../../nucleo/aplicacao/portas/controle-de-versao';
import type { GeradorDeId } from '../../../../nucleo/aplicacao/portas/gerador-de-id';
import { type Notificador, semNotificacao } from '../../../../nucleo/aplicacao/portas/notificador';
import type { Relogio } from '../../../../nucleo/aplicacao/portas/relogio';
import { ErroDeDominio } from '../../../../nucleo/dominio/erro-de-dominio';
import type { Av } from '../../dominio/av';
import { obterEtapaAv } from '../../dominio/etapa-av';
import { ETAPA_EXCLUIDA, normalizarJustificativa, type RepositorioExclusoesAv } from '../../dominio/exclusao-av';
import type { RepositorioHistoricoAv } from '../../dominio/historico-av';
import type { RepositorioAvs } from '../../dominio/repositorio-avs';
import type { AutorizacaoAv } from '../autorizacao';
import { construirMapaDeNomes, paraAvDetalheDTO } from '../mapeador-dto';
import { equipeDaAv, linkDaAv } from '../notificacoes-av';
import type { ConsultaDeUsuarios } from '../portas';
import { chaveDaSecao } from '../versoes';

/** Com SD ou projeto (ou portfólio concluído) a AV é origem de outro registro: não pode sumir da lista. */
const ETAPAS_QUE_NAO_EXCLUEM = new Set(['sd_aberta', 'projeto_criado', 'portfolio_concluida']);

export interface DependenciasDaExclusao {
  avs: RepositorioAvs;
  exclusoes: RepositorioExclusoesAv;
  historico: RepositorioHistoricoAv;
  autorizacao: AutorizacaoAv;
  relogio: Relogio;
  geradorDeId: GeradorDeId;
  usuarios: ConsultaDeUsuarios;
  versoes?: ControleDeVersao;
  notificador?: Notificador;
}

/**
 * Move a AV de etapa, registra no histórico e avisa a equipe (trecho comum de excluir e restaurar).
 * @returns a AV atualizada
 */
async function mover(
  deps: DependenciasDaExclusao,
  av: Av,
  dados: { etapaPara: number; usuarioId: string; comentario: string; tipo: string; titulo: string; agora: Date },
): Promise<AvDetalheDTO> {
  const etapaDe = av.etapaAtual;
  av.moverParaEtapa(dados.etapaPara);
  await deps.avs.salvar(av);
  await deps.historico.registrar({
    id: deps.geradorDeId.gerar(),
    avId: av.id,
    etapaDe,
    etapaPara: dados.etapaPara,
    usuarioId: dados.usuarioId,
    comentario: dados.comentario,
    data: dados.agora,
  });
  await (deps.notificador ?? semNotificacao).notificar({
    usuarioIds: equipeDaAv(av),
    excetoUsuarioId: dados.usuarioId,
    tipo: dados.tipo,
    titulo: dados.titulo,
    mensagem: dados.comentario,
    link: linkDaAv(av.id),
  });
  return paraAvDetalheDTO(
    av,
    construirMapaDeNomes(await deps.usuarios.listarAtivos()),
    (deps.versoes ?? versaoSemControle).obter(chaveDaSecao(av.id, 'comercial')),
  );
}

/** Exclui a AV (sem apagar dados), com justificativa. Decisão do Comercial, como o declínio. */
export class ExcluirAv implements CasoDeUso<ExcluirAvEntrada, AvDetalheDTO> {
  constructor(private readonly deps: DependenciasDaExclusao) {}

  /**
   * @param entrada AV e justificativa
   * @returns a AV na etapa "Excluída"
   */
  async executar(entrada: ExcluirAvEntrada): Promise<AvDetalheDTO> {
    const justificativa = normalizarJustificativa(entrada.justificativa);
    const av = await this.deps.avs.obterPorId(entrada.avId);
    if (!av) throw new ErroNaoEncontrado('AV');
    const usuario = await this.deps.autorizacao.exigirEdicaoDaArea(av, 'comercial');

    const etapa = obterEtapaAv(av.etapaAtual);
    if (etapa.numero === ETAPA_EXCLUIDA) throw new ErroDeDominio('AV_JA_EXCLUIDA', 'Esta AV já está excluída.');
    if (ETAPAS_QUE_NAO_EXCLUEM.has(etapa.chave)) {
      throw new ErroDeDominio('AV_NAO_PODE_SER_EXCLUIDA', `Uma AV em "${etapa.nome}" não pode ser excluída.`);
    }

    const agora = this.deps.relogio.agora();
    await this.deps.exclusoes.registrar({
      avId: av.id,
      justificativa,
      etapaOrigem: etapa.numero,
      excluidaPor: usuario.id,
      excluidaEm: agora,
    });
    return mover(this.deps, av, {
      etapaPara: ETAPA_EXCLUIDA,
      usuarioId: usuario.id,
      comentario: justificativa,
      tipo: 'av.excluida',
      titulo: `${av.numero} foi excluída`,
      agora,
    });
  }
}

/** Devolve a AV excluída para a etapa em que ela estava. Só o administrador. */
export class RestaurarAv implements CasoDeUso<RestaurarAvEntrada, AvDetalheDTO> {
  constructor(private readonly deps: DependenciasDaExclusao) {}

  /**
   * @param entrada AV e motivo da restauração
   * @returns a AV de volta à etapa de origem
   */
  async executar(entrada: RestaurarAvEntrada): Promise<AvDetalheDTO> {
    const usuario = this.deps.autorizacao.exigirAdministrador();
    const motivo = normalizarJustificativa(entrada.justificativa);
    const av = await this.deps.avs.obterPorId(entrada.avId);
    if (!av) throw new ErroNaoEncontrado('AV');
    const exclusao = await this.deps.exclusoes.obter(av.id);
    if (av.etapaAtual !== ETAPA_EXCLUIDA || !exclusao) {
      throw new ErroDeDominio('AV_NAO_EXCLUIDA', 'Esta AV não está excluída.');
    }
    await this.deps.exclusoes.remover(av.id);
    return mover(this.deps, av, {
      etapaPara: exclusao.etapaOrigem,
      usuarioId: usuario.id,
      comentario: `Restaurada: ${motivo}`,
      tipo: 'av.restaurada',
      titulo: `${av.numero} foi restaurada`,
      agora: this.deps.relogio.agora(),
    });
  }
}

/** Justificativa, autor e data de cada AV excluída (aba "Excluídas" da lista). */
export class ListarExclusoesAv implements CasoDeUso<void, ExclusaoAvDTO[]> {
  constructor(private readonly deps: Pick<DependenciasDaExclusao, 'exclusoes' | 'usuarios' | 'autorizacao'>) {}

  /** @returns exclusões, da mais recente para a mais antiga */
  async executar(): Promise<ExclusaoAvDTO[]> {
    this.deps.autorizacao.exigirAutenticado();
    const nomes = construirMapaDeNomes(await this.deps.usuarios.listarAtivos());
    return (await this.deps.exclusoes.listar()).map((exclusao) => ({
      avId: exclusao.avId,
      justificativa: exclusao.justificativa,
      etapaOrigem: obterEtapaAv(exclusao.etapaOrigem).nome,
      excluidaPorNome: nomes.get(exclusao.excluidaPor) ?? null,
      excluidaEm: exclusao.excluidaEm.toISOString(),
    }));
  }
}
