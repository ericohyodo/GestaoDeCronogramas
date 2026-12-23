import type { SdDTO } from '@contratos/sds.contrato';
import type { CasoDeUso } from '../../../../nucleo/aplicacao/caso-de-uso';
import { ErroNaoEncontrado } from '../../../../nucleo/aplicacao/erros';
import type { GeradorDeId } from '../../../../nucleo/aplicacao/portas/gerador-de-id';
import type { Relogio } from '../../../../nucleo/aplicacao/portas/relogio';
import { diaLocal } from '../../../../nucleo/dominio/calendario';
import { ErroDeDominio } from '../../../../nucleo/dominio/erro-de-dominio';
import { obterEtapaPorChave } from '../../dominio/etapa-av';
import type { RepositorioHistoricoAv } from '../../dominio/historico-av';
import type { RepositorioAvs } from '../../dominio/repositorio-avs';
import type { AutorizacaoAv } from '../autorizacao';
import type { CriadorDePreSd } from '../portas';
import { type Notificador, semNotificacao } from '../../../../nucleo/aplicacao/portas/notificador';
import { resumoDaAv } from '../notificacoes-av';

/**
 * Encerra a análise: cria a Pré-SD com o mesmo número da AV e move a AV para "SD Aberta".
 * Só vale na Finalização Comercial (etapa 6, depois de liberar o Mapa de Custo), com a data de envio da
 * proposta informada. É decisão do Comercial. A Pré-SD já nasce com essa data como envio da cotação.
 */
export class FinalizarECriarPreSd implements CasoDeUso<string, SdDTO> {
  constructor(
    private readonly repositorio: RepositorioAvs,
    private readonly historico: RepositorioHistoricoAv,
    private readonly autorizacao: AutorizacaoAv,
    private readonly criador: CriadorDePreSd,
    private readonly relogio: Relogio,
    private readonly geradorDeId: GeradorDeId,
    private readonly notificador: Notificador = semNotificacao,
  ) {}

  async executar(avId: string): Promise<SdDTO> {
    const av = await this.repositorio.obterPorId(avId);
    if (!av) throw new ErroNaoEncontrado('AV');

    if (av.ehPortfolio) {
      throw new ErroDeDominio('PORTFOLIO_SEM_SD', 'A AV de portfólio não gera SD: o item já existe. Use "Concluir AV de portfólio".');
    }
    const usuario = await this.autorizacao.exigirEdicaoDaArea(av, 'comercial');
    const finalizacao = obterEtapaPorChave('proposta_enviada');
    const sdAberta = obterEtapaPorChave('sd_aberta');
    if (av.etapaAtual !== finalizacao.numero) {
      throw new ErroDeDominio(
        'AV_FORA_DA_ETAPA_DE_SD',
        'A AV é finalizada na etapa Finalização Comercial: libere antes o Mapa de Custo.',
      );
    }
    if (!av.propostaEnviada || !av.dataProposta) {
      throw new ErroDeDominio('PROPOSTA_SEM_DATA', 'Informe a data de envio da proposta antes de finalizar a AV.');
    }

    const sd = await this.criador.criar({
      avId: av.id,
      avNumero: av.numero,
      usuarioId: usuario.id,
      dataEnvioCotacao: diaLocal(av.dataProposta),
    });

    const agora = this.relogio.agora();
    const etapaDe = av.etapaAtual;
    av.moverParaEtapa(sdAberta.numero);
    await this.repositorio.salvar(av);
    await this.historico.registrar({
      id: this.geradorDeId.gerar(),
      avId: av.id,
      etapaDe,
      etapaPara: sdAberta.numero,
      usuarioId: usuario.id,
      comentario: `AV finalizada; Pré-SD ${sd.numero} criada.`,
      data: agora,
    });
    await this.notificador.notificar({
      usuarioIds: [av.membros.comercial],
      excetoUsuarioId: usuario.id,
      tipo: 'sd.pre_sd',
      titulo: `${sd.numero} criada: preencha e abra a SD`,
      mensagem: `${resumoDaAv(av)}. Confira a data de envio da cotação, informe o prazo acordado e anexe o PO do cliente.`,
      link: `/sds/detalhe/?id=${sd.id}`,
    });
    return sd;
  }
}
