import type { AvDetalheDTO, InformarEnvioDaPropostaEntrada } from '@contratos/avs.contrato';
import type { CasoDeUso } from '../../../../nucleo/aplicacao/caso-de-uso';
import { ErroNaoEncontrado } from '../../../../nucleo/aplicacao/erros';
import { type ControleDeVersao, versaoSemControle } from '../../../../nucleo/aplicacao/portas/controle-de-versao';
import type { Relogio } from '../../../../nucleo/aplicacao/portas/relogio';
import { diaLocal } from '../../../../nucleo/dominio/calendario';
import { ErroDeDominio, ErroDeValidacao } from '../../../../nucleo/dominio/erro-de-dominio';
import { obterEtapaAv } from '../../dominio/etapa-av';
import type { RepositorioAvs } from '../../dominio/repositorio-avs';
import type { AutorizacaoAv } from '../autorizacao';
import { construirMapaDeNomes, paraAvDetalheDTO } from '../mapeador-dto';
import type { ConsultaDeUsuarios } from '../portas';
import { chaveDaSecao } from '../versoes';

// =====================================================================================================
// Finalização Comercial (etapa 6): o Comercial informa o dia em que enviou a proposta ao cliente.
// Antes da 0.21.0 o app marcava a proposta como enviada sozinho ao liberar o Mapa de Custo.
// =====================================================================================================

/**
 * Converte o dia informado (AAAA-MM-DD) no instante gravado: meio-dia local, para que a data mostrada
 * na tela seja sempre o mesmo dia, em qualquer horário.
 * @param texto dia digitado
 * @param hoje dia local de hoje (AAAA-MM-DD), limite superior
 * @returns o instante a gravar
 */
function paraInstante(texto: string, hoje: string): Date {
  const valido = /^\d{4}-\d{2}-\d{2}$/.test(texto) && new Date(`${texto}T00:00:00Z`).toISOString().slice(0, 10) === texto;
  if (!valido) throw new ErroDeValidacao('Data de envio da proposta inválida.');
  if (texto > hoje) throw new ErroDeValidacao('A data de envio da proposta não pode estar no futuro.');
  return new Date(`${texto}T12:00:00`);
}

/** Grava (ou limpa, com `data: null`) a data de envio da proposta. Só o Comercial, só na etapa 6. */
export class InformarEnvioDaProposta implements CasoDeUso<InformarEnvioDaPropostaEntrada, AvDetalheDTO> {
  constructor(
    private readonly repositorio: RepositorioAvs,
    private readonly autorizacao: AutorizacaoAv,
    private readonly relogio: Relogio,
    private readonly usuarios: ConsultaDeUsuarios,
    private readonly versoes: ControleDeVersao = versaoSemControle,
  ) {}

  /**
   * @param entrada AV e dia do envio (`null` desfaz)
   * @returns a AV atualizada
   */
  async executar(entrada: InformarEnvioDaPropostaEntrada): Promise<AvDetalheDTO> {
    const av = await this.repositorio.obterPorId(entrada.avId);
    if (!av) throw new ErroNaoEncontrado('AV');
    if (obterEtapaAv(av.etapaAtual).chave !== 'proposta_enviada') {
      throw new ErroDeDominio(
        'AV_FORA_DA_FINALIZACAO',
        'A data de envio da proposta é informada na etapa Finalização Comercial (depois de liberar o Mapa de Custo).',
      );
    }
    await this.autorizacao.exigirEdicaoDaArea(av, 'comercial');

    av.informarEnvioDaProposta(entrada.data ? paraInstante(entrada.data, diaLocal(this.relogio.agora())) : null);
    await this.repositorio.salvar(av);
    return paraAvDetalheDTO(
      av,
      construirMapaDeNomes(await this.usuarios.listarAtivos()),
      this.versoes.obter(chaveDaSecao(av.id, 'comercial')),
    );
  }
}
