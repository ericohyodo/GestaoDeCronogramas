import type { AnexoAvDTO, CopiarAnexosDeOutraAvEntrada } from '@contratos/avs.contrato';
import type { CasoDeUso } from '../../../../nucleo/aplicacao/caso-de-uso';
import { ErroNaoEncontrado } from '../../../../nucleo/aplicacao/erros';
import type { GeradorDeId } from '../../../../nucleo/aplicacao/portas/gerador-de-id';
import type { Relogio } from '../../../../nucleo/aplicacao/portas/relogio';
import { ErroDeValidacao } from '../../../../nucleo/dominio/erro-de-dominio';
import type { Anexo } from '../../dominio/anexo';
import type { RepositorioAnexos } from '../../dominio/repositorio-anexos';
import type { RepositorioAvs } from '../../dominio/repositorio-avs';
import type { AutorizacaoAv } from '../autorizacao';
import { construirMapaDeNomes } from '../mapeador-dto';
import type { ArmazenamentoDeArquivos, ConsultaDeUsuarios } from '../portas';
import type { Av } from '../../dominio/av';
import { DESENHO_DA_AV } from '../desenhos-da-av';
import { paraAnexoDTO } from './listar-anexos';

/**
 * Código do destino que recebe um anexo clonado: o item na mesma posição, ou o componente de mesma chave.
 * @returns a chave, ou vazio (sem código definido) quando os tipos das duas AVs são diferentes
 */
function desenhoNoDestino(desenho: string, origem: Av, destino: Av): string {
  if (origem.composicao !== destino.composicao) return DESENHO_DA_AV;
  if (destino.composicao !== 'multiplo') return desenho;
  const posicao = origem.itens.findIndex((item) => item.id === desenho);
  return destino.itens[posicao]?.id ?? DESENHO_DA_AV;
}

/**
 * "Clonar de AV anterior": copia os anexos de uma seção da AV de origem para a mesma seção da AV de destino.
 * Os anexos que o destino já tem são mantidos (copiar nunca apaga arquivos). Exige edição da seção no destino.
 */
export class CopiarAnexosDeOutraAv implements CasoDeUso<CopiarAnexosDeOutraAvEntrada, AnexoAvDTO[]> {
  constructor(
    private readonly repositorioAvs: RepositorioAvs,
    private readonly repositorio: RepositorioAnexos,
    private readonly autorizacao: AutorizacaoAv,
    private readonly armazenamento: ArmazenamentoDeArquivos,
    private readonly relogio: Relogio,
    private readonly geradorDeId: GeradorDeId,
    private readonly usuarios: ConsultaDeUsuarios,
  ) {}

  /**
   * @param entrada AV de destino, AV de origem e seção
   * @returns anexos do destino depois da cópia
   */
  async executar(entrada: CopiarAnexosDeOutraAvEntrada): Promise<AnexoAvDTO[]> {
    if (entrada.avIdOrigem === entrada.avIdDestino) throw new ErroDeValidacao('Escolha uma AV diferente desta.');
    const [destino, origem] = await Promise.all([
      this.repositorioAvs.obterPorId(entrada.avIdDestino),
      this.repositorioAvs.obterPorId(entrada.avIdOrigem),
    ]);
    if (!destino || !origem) throw new ErroNaoEncontrado('AV');

    const usuario = await this.autorizacao.exigirEdicaoDaArea(destino, entrada.secao);
    const agora = this.relogio.agora();
    const daOrigem = (await this.repositorio.listar(origem.id)).filter((anexo) => anexo.secao === entrada.secao);

    for (const original of daOrigem) {
      const armazenado = await this.armazenamento.copiarParaAnexos(destino.id, {
        caminhoOriginal: this.armazenamento.caminhoDoArquivo(origem.id, original.nomeArmazenado),
        nomeArquivo: original.nomeArquivo,
        tamanhoBytes: original.tamanhoBytes,
      });
      const copia: Anexo = {
        id: this.geradorDeId.gerar(),
        avId: destino.id,
        secao: entrada.secao,
        desenho: desenhoNoDestino(original.desenho, origem, destino),
        nomeArquivo: original.nomeArquivo,
        nomeArmazenado: armazenado.nomeArmazenado,
        tipoMime: armazenado.tipoMime,
        tamanhoBytes: armazenado.tamanhoBytes,
        usuarioId: usuario.id,
        criadoEm: agora,
      };
      try {
        await this.repositorio.inserir(copia);
      } catch (falha) {
        // Sem a linha no banco o arquivo ficaria órfão na pasta compartilhada.
        await this.armazenamento.excluirArquivo(destino.id, armazenado.nomeArmazenado).catch(() => undefined);
        throw falha;
      }
    }

    const [anexos, ativos] = await Promise.all([this.repositorio.listar(destino.id), this.usuarios.listarAtivos()]);
    const nomes = construirMapaDeNomes(ativos);
    return anexos.map((anexo) => paraAnexoDTO(anexo, nomes));
  }
}
