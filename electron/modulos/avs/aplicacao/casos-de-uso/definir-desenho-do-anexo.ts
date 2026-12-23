import type { DefinirDesenhoDoAnexoEntrada } from '@contratos/avs.contrato';
import type { CasoDeUso } from '../../../../nucleo/aplicacao/caso-de-uso';
import { ErroNaoEncontrado } from '../../../../nucleo/aplicacao/erros';
import { ErroDeValidacao } from '../../../../nucleo/dominio/erro-de-dominio';
import type { RepositorioAnexos } from '../../dominio/repositorio-anexos';
import type { RepositorioAvs } from '../../dominio/repositorio-avs';
import type { AutorizacaoAv } from '../autorizacao';
import type { ConsultaDeDesenhos } from '../desenhos-da-av';

/** Indica o código de um desenho já anexado (ex.: AV que virou de múltiplos itens depois dos anexos). */
export class DefinirDesenhoDoAnexo implements CasoDeUso<DefinirDesenhoDoAnexoEntrada, null> {
  constructor(
    private readonly repositorioAvs: RepositorioAvs,
    private readonly repositorio: RepositorioAnexos,
    private readonly autorizacao: AutorizacaoAv,
    private readonly desenhos: Pick<ConsultaDeDesenhos, 'listar'>,
  ) {}

  /**
   * @param entrada anexo e chave do desenho
   * @throws ErroDeValidacao quando o código não é desta AV; ErroSemPermissaoNaArea sem edição na área do anexo
   */
  async executar(entrada: DefinirDesenhoDoAnexoEntrada): Promise<null> {
    const anexo = await this.repositorio.obterPorId(entrada.anexoId);
    const av = anexo && (await this.repositorioAvs.obterPorId(anexo.avId));
    if (!anexo || !av) throw new ErroNaoEncontrado('Anexo');
    await this.autorizacao.exigirEdicaoDaArea(av, anexo.secao);
    if (!(await this.desenhos.listar(av)).some((desenho) => desenho.chave === entrada.desenho)) {
      throw new ErroDeValidacao('Este código não está mais na AV. Feche e abra a AV para atualizar a lista.');
    }
    await this.repositorio.definirDesenho(anexo.id, entrada.desenho);
    return null;
  }
}
