import type { AtualizarComercialEntrada, AvDetalheDTO } from '@contratos/avs.contrato';
import type { CasoDeUso } from '../../../../nucleo/aplicacao/caso-de-uso';
import { ErroNaoEncontrado } from '../../../../nucleo/aplicacao/erros';
import type { Av } from '../../dominio/av';
import type { RepositorioAvs } from '../../dominio/repositorio-avs';
import type { AutorizacaoAv } from '../autorizacao';
import { construirMapaDeNomes, paraAvDetalheDTO } from '../mapeador-dto';
import type { ConsultaDeUsuarios, RepositorioEquipePadrao } from '../portas';
import { type ControleDeVersao, versaoSemControle } from '../../../../nucleo/aplicacao/portas/controle-de-versao';
import { chaveDaSecao } from '../versoes';
import { type PadraoDaArea, produtoPadraoDaLinha } from '../equipe-padrao';

export class AtualizarComercial implements CasoDeUso<AtualizarComercialEntrada, AvDetalheDTO> {
  constructor(
    private readonly repositorio: RepositorioAvs,
    private readonly autorizacao: AutorizacaoAv,
    private readonly usuarios: ConsultaDeUsuarios,
    private readonly versoes: ControleDeVersao = versaoSemControle,
    private readonly padroes: Pick<RepositorioEquipePadrao, 'listar'> | null = null,
  ) {}

  async executar(entrada: AtualizarComercialEntrada): Promise<AvDetalheDTO> {
    const { avId, versaoEsperada, ...campos } = entrada;
    const av = await this.repositorio.obterPorId(avId);
    if (!av) throw new ErroNaoEncontrado('AV');

    await this.autorizacao.exigirEdicaoDaArea(av, 'comercial');
    const ativos = await this.usuarios.listarAtivos();
    const linhaAntes = av.linha;
    av.atualizarComercial(campos);
    this.designarProdutoPelaLinha(av, linhaAntes, ativos, this.padroes ? await this.padroes.listar() : []);
    this.versoes.confirmar(chaveDaSecao(av.id, 'comercial'), versaoEsperada);
    await this.repositorio.salvar(av);

    const nomesPorId = construirMapaDeNomes(ativos);
    return paraAvDetalheDTO(av, nomesPorId, this.versoes.obter(chaveDaSecao(av.id, 'comercial')));
  }

  /**
   * Ao escolher/trocar a linha, a Eng. de Produto segue o padrão configurado para a linha,
   * mas só se a área estiver vazia ou ainda com o padrão da linha anterior: escolha manual não é sobrescrita.
   */
  private designarProdutoPelaLinha(
    av: Av,
    linhaAntes: string | null,
    ativos: { id: string; nome: string }[],
    padroes: PadraoDaArea[],
  ): void {
    if (av.linha === linhaAntes) return;
    const atual = av.membros.produto ?? null;
    if (atual && atual !== produtoPadraoDaLinha(linhaAntes, ativos, padroes)) return;
    const novo = produtoPadraoDaLinha(av.linha, ativos, padroes);
    if (novo && novo !== atual) av.atualizarEquipe({ produto: novo });
  }
}
