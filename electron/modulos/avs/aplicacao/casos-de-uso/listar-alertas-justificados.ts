import { type AlertaJustificadoDTO, SECOES_VERIFICADAS, type SecaoVerificadaDTO } from '@contratos/avs.contrato';
import { ErroNaoEncontrado } from '../../../../nucleo/aplicacao/erros';
import type { RepositorioAvs } from '../../dominio/repositorio-avs';
import type { ConsultaDeUsuarios } from '../portas';
import type { RepositorioVerificacoes } from '../verificacoes/repositorio';

/** Seção pela letra da regra (E, P, K, C), para linhas gravadas antes da coluna `secao`. */
const SECAO_DA_REGRA: Readonly<Record<string, SecaoVerificadaDTO>> = { E: 'produto', P: 'processo', K: 'pcp', C: 'custo' };

function secaoDe(secao: string | null | undefined, chave: string): SecaoVerificadaDTO {
  if (secao && (SECOES_VERIFICADAS as readonly string[]).includes(secao)) return secao as SecaoVerificadaDTO;
  return SECAO_DA_REGRA[chave.charAt(0)] ?? 'processo';
}

/**
 * Registro das justificativas da AV (bloco do Resumo e contador do Histórico). Lê só o banco: não roda as regras
 * nem consulta o SAFER, e mostra o que foi decidido mesmo que o alerta tenha deixado de aparecer.
 */
export class ListarAlertasJustificados {
  constructor(
    private readonly avs: RepositorioAvs,
    private readonly verificacoes: RepositorioVerificacoes,
    private readonly usuarios: ConsultaDeUsuarios,
  ) {}

  /**
   * @param avId AV consultada
   * @returns justificativas, da mais antiga para a mais recente
   * @throws ErroNaoEncontrado quando a AV não existe
   */
  async executar(avId: string): Promise<AlertaJustificadoDTO[]> {
    const av = await this.avs.obterPorId(avId);
    if (!av) throw new ErroNaoEncontrado('AV');
    const salvas = await this.verificacoes.listarJustificativas(av.id);
    if (salvas.length === 0) return [];
    const nomes = new Map((await this.usuarios.listarAtivos()).map((u) => [u.id, u.nome]));
    return salvas.map((j) => ({
      chave: j.chave,
      secao: secaoDe(j.secao, j.chave),
      mensagem: j.mensagem ?? j.chave,
      motivo: j.motivo,
      por: j.usuarioId ? (nomes.get(j.usuarioId) ?? null) : null,
      em: j.justificadoEm.toISOString(),
    }));
  }
}
