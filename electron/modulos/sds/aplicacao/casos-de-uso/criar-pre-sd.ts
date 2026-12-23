import type { SdDTO } from '@contratos/sds.contrato';
import type { GeradorDeId } from '../../../../nucleo/aplicacao/portas/gerador-de-id';
import type { Relogio } from '../../../../nucleo/aplicacao/portas/relogio';
import { ErroDeDominio } from '../../../../nucleo/dominio/erro-de-dominio';
import { novaPreSd } from '../../dominio/sd';
import type { RepositorioSds } from '../../dominio/repositorio-sds';
import { paraSdDTO } from '../mapeador-dto';

export interface CriarPreSdEntrada {
  avId: string;
  avNumero: string;
  usuarioId: string | null;
  /** Data de envio da proposta informada na AV (AAAA-MM-DD); o Comercial ainda pode corrigir na Pré-SD. */
  dataEnvioCotacao?: string | null;
}

/** Comando interno: quem decide se a AV pode virar SD é o módulo de AVs; aqui só nasce a SD. */
export class CriarPreSd {
  constructor(
    private readonly repositorio: RepositorioSds,
    private readonly relogio: Relogio,
    private readonly geradorDeId: GeradorDeId,
  ) {}

  async executar(entrada: CriarPreSdEntrada): Promise<SdDTO> {
    if (await this.repositorio.obterPorAv(entrada.avId)) {
      throw new ErroDeDominio('SD_JA_EXISTE', 'Esta AV já tem uma SD.');
    }
    await this.repositorio.salvar(
      novaPreSd({
        id: this.geradorDeId.gerar(),
        avId: entrada.avId,
        avNumero: entrada.avNumero,
        usuarioId: entrada.usuarioId,
        dataEnvioCotacao: entrada.dataEnvioCotacao ?? null,
        agora: this.relogio.agora(),
      }),
    );
    const criada = await this.repositorio.obterPorAv(entrada.avId);
    return paraSdDTO(criada!, new Map(), 1);
  }
}
