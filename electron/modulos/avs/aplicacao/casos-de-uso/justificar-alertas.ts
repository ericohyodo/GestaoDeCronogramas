import type { JustificarAlertasEntrada, VerificacaoAvDTO } from '@contratos/avs.contrato';
import type { CasoDeUso } from '../../../../nucleo/aplicacao/caso-de-uso';
import { ErroNaoEncontrado } from '../../../../nucleo/aplicacao/erros';
import type { Relogio } from '../../../../nucleo/aplicacao/portas/relogio';
import { ErroDeValidacao } from '../../../../nucleo/dominio/erro-de-dominio';
import type { RepositorioAvs } from '../../dominio/repositorio-avs';
import type { AutorizacaoAv } from '../autorizacao';
import type { RepositorioVerificacoes } from '../verificacoes/repositorio';
import type { VerificarAv } from './verificar-av';

const MOTIVO_MINIMO = 5;
const MOTIVO_MAXIMO = 500;
const MAXIMO_DE_ITENS = 100;

/**
 * Registra o motivo para seguir com alertas da verificação ("ignorar com motivo").
 * Só quem edita a área da seção do alerta justifica; a justificativa vale para a chave e a assinatura atuais.
 */
export class JustificarAlertas implements CasoDeUso<JustificarAlertasEntrada, VerificacaoAvDTO> {
  constructor(
    private readonly avs: RepositorioAvs,
    private readonly verificar: Pick<VerificarAv, 'executar'>,
    private readonly verificacoes: RepositorioVerificacoes,
    private readonly autorizacao: AutorizacaoAv,
    private readonly relogio: Relogio,
  ) {}

  /**
   * @param entrada AV e alertas com motivo
   * @returns a verificação de novo, já com as justificativas
   * @throws ErroDeValidacao quando um alerta mudou (outra chave ou assinatura) ou o motivo é curto/longo demais
   * @throws ErroSemPermissaoNaArea quando o usuário não edita a área do alerta
   */
  async executar(entrada: JustificarAlertasEntrada): Promise<VerificacaoAvDTO> {
    if (entrada.itens.length === 0 || entrada.itens.length > MAXIMO_DE_ITENS) {
      throw new ErroDeValidacao(`Justifique de 1 a ${MAXIMO_DE_ITENS} alertas por vez.`);
    }
    const av = await this.avs.obterPorId(entrada.avId);
    if (!av) throw new ErroNaoEncontrado('AV');

    const atuais = new Map((await this.verificar.executar({ avId: av.id })).alertas.map((a) => [a.chave, a]));
    const itens = entrada.itens.map((item) => {
      const alerta = atuais.get(item.chave);
      if (!alerta || alerta.assinatura !== item.assinatura) throw new ErroDeValidacao('O alerta mudou; verifique de novo.');
      const motivo = item.motivo.trim();
      if (motivo.length < MOTIVO_MINIMO || motivo.length > MOTIVO_MAXIMO) {
        throw new ErroDeValidacao(`O motivo deve ter de ${MOTIVO_MINIMO} a ${MOTIVO_MAXIMO} caracteres.`);
      }
      return { alerta, motivo };
    });

    let usuarioId = '';
    for (const secao of new Set(itens.map((i) => i.alerta.secao))) {
      usuarioId = (await this.autorizacao.exigirEdicaoDaArea(av, secao)).id;
    }

    const agora = this.relogio.agora();
    await this.verificacoes.salvarJustificativas(
      av.id,
      itens.map(({ alerta, motivo }) => ({
        chave: alerta.chave,
        assinatura: alerta.assinatura,
        motivo,
        secao: alerta.secao,
        mensagem: alerta.mensagem,
        usuarioId,
        justificadoEm: agora,
      })),
    );
    return this.verificar.executar({ avId: av.id });
  }
}
