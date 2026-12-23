import { COMPETENCIA_DA_AREA, type NoEstruturaDTO, type SalvarEmbalagensEntrada } from '@contratos/avs.contrato';
import type { CasoDeUso } from '../../../../nucleo/aplicacao/caso-de-uso';
import { ErroNaoEncontrado } from '../../../../nucleo/aplicacao/erros';
import type { GeradorDeId } from '../../../../nucleo/aplicacao/portas/gerador-de-id';
import { responsavelDaArea } from '../../dominio/alteracao-de-outro';
import type { Av } from '../../dominio/av';
import { ErroSemPermissaoNaArea } from '../../dominio/erros-av';
import type { RepositorioAvs } from '../../dominio/repositorio-avs';
import type { RepositorioSecaoProduto } from '../../dominio/repositorio-secao-produto';
import type { AutorizacaoAv } from '../autorizacao';
import { juntarMateriaisEEmbalagens, montarEstrutura, paraEntradas } from '../estrutura-produto';

/**
 * Bloco Embalagem da estrutura do produto: grava só as embalagens, mantendo os materiais do Eng. Produto.
 * Pode gravar o responsável pela Embalagem da AV, quem tem a atribuição da área (a de Produto), o administrador
 * ou — enquanto a AV não tem responsável pela Embalagem (AVs anteriores a 0.13.0) — o Eng. Produto designado.
 */
export class SalvarEmbalagens implements CasoDeUso<SalvarEmbalagensEntrada, NoEstruturaDTO[]> {
  constructor(
    private readonly repositorioAvs: RepositorioAvs,
    private readonly repositorio: RepositorioSecaoProduto,
    private readonly autorizacao: AutorizacaoAv,
    private readonly geradorDeId: GeradorDeId,
  ) {}

  async executar(entrada: SalvarEmbalagensEntrada): Promise<NoEstruturaDTO[]> {
    const av = await this.repositorioAvs.obterPorId(entrada.avId);
    if (!av) throw new ErroNaoEncontrado('AV');
    await exigirEdicaoDaEmbalagem(this.autorizacao, av);

    const gravada = paraEntradas((await this.repositorio.obter(av.id))?.estrutura ?? []);
    const estrutura = montarEstrutura(
      juntarMateriaisEEmbalagens(gravada, entrada.embalagens),
      av.id,
      () => this.geradorDeId.gerar(),
      new Set(gravada.map((item) => item.chave)),
      av.itens,
    );
    await this.repositorio.salvarEstrutura(av.id, estrutura);
    return estrutura.map((no) => ({
      id: no.id,
      paiId: no.paiId,
      tipo: no.tipo,
      codigo: no.codigo,
      descricao: no.descricao,
      quantidade: no.quantidade,
      unidade: no.unidade,
      pecasPorEmbalagem: no.pecasPorEmbalagem,
      qtdEmbalagens: no.qtdEmbalagens,
      itemId: no.itemId ?? null,
    }));
  }
}

/**
 * Quem pode editar o bloco Embalagem desta AV.
 * @throws ErroSemPermissaoNaArea para os demais
 */
export async function exigirEdicaoDaEmbalagem(autorizacao: AutorizacaoAv, av: Av): Promise<void> {
  const usuario = autorizacao.exigirAutenticado();
  if (usuario.perfil === 'administrador') return;
  const perfil = await autorizacao.obterPerfilAv(usuario.id);
  if (perfil.papelAv === 'visualizador') throw new ErroSemPermissaoNaArea();
  if (perfil.competencias.includes(COMPETENCIA_DA_AREA.embalagem)) return;
  if (responsavelDaArea(av, 'embalagem') !== usuario.id) throw new ErroSemPermissaoNaArea();
}
