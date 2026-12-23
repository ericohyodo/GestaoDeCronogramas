import type { ConfigVerificacaoDTO } from '@contratos/avs.contrato';
import type { Relogio } from '../../../../nucleo/aplicacao/portas/relogio';
import { ErroDeDominio } from '../../../../nucleo/dominio/erro-de-dominio';
import type { ConsultaDeUsuarios } from '../portas';
import { validarConfigVerificacao } from '../verificacoes/config';
import type { RepositorioVerificacoes } from '../verificacoes/repositorio';

/** Tolerâncias das verificações por regra (qualquer usuário logado lê: o painel mostra as faixas). */
export class ObterConfigVerificacao {
  constructor(private readonly repositorio: RepositorioVerificacoes) {}

  /** @returns as tolerâncias atuais (padrões nas chaves nunca gravadas) */
  executar(): Promise<ConfigVerificacaoDTO> {
    return this.repositorio.obterConfig();
  }
}

/** Altera as tolerâncias. Só administradores; vale na próxima verificação de qualquer AV. */
export class SalvarConfigVerificacao {
  /**
   * @param repositorio onde as tolerâncias são gravadas
   * @param usuarios usuário logado (perfil)
   * @param relogio reservado para registrar a alteração (mesmo formato das demais configurações)
   */
  constructor(
    private readonly repositorio: RepositorioVerificacoes,
    private readonly usuarios: ConsultaDeUsuarios,
    private readonly relogio: Relogio,
  ) {}

  /**
   * @param entrada as seis tolerâncias
   * @returns a configuração gravada
   * @throws ErroDeDominio `SEM_PERMISSAO` para quem não é administrador; ErroDeValidacao fora das faixas
   */
  async executar(entrada: ConfigVerificacaoDTO): Promise<ConfigVerificacaoDTO> {
    if (this.usuarios.usuarioAtual()?.perfil !== 'administrador') {
      throw new ErroDeDominio('SEM_PERMISSAO', 'Só administradores alteram as tolerâncias das verificações.');
    }
    await this.repositorio.salvarConfig(validarConfigVerificacao(entrada));
    return this.repositorio.obterConfig();
  }
}
