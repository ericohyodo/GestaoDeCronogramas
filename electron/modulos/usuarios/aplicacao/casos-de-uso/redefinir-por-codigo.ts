import type {
  RedefinirPorCodigoEntrada,
  SessaoDTO,
  SolicitarCodigoEntrada,
  SolicitarCodigoSaida,
} from '@contratos/sessao.contrato';
import type { CasoDeUso } from '../../../../nucleo/aplicacao/caso-de-uso';
import type { Relogio } from '../../../../nucleo/aplicacao/portas/relogio';
import { ErroDeDominio } from '../../../../nucleo/dominio/erro-de-dominio';
import { ErroUsuarioInativo, normalizarLogin, validarPin } from '../../dominio/credenciais';
import type { RepositorioUsuarios } from '../../dominio/repositorio-usuarios';
import { paraSessaoDTO } from '../mapeador-dto';
import type { HashDeSenha } from '../portas/hash-de-senha';
import type { Sessao } from '../sessao';

// =====================================================================================================
// "Esqueci minha senha": um código de 6 dígitos vai para o e-mail cadastrado; com ele a pessoa cria um
// PIN novo e entra. Só o hash do código fica no banco.
// =====================================================================================================

export const VALIDADE_DO_CODIGO_EM_MS = 15 * 60_000;
export const TENTATIVAS_POR_CODIGO = 5;
/** Intervalo mínimo entre dois pedidos do mesmo usuário (evita encher a caixa de alguém). */
const INTERVALO_ENTRE_PEDIDOS_EM_MS = 60_000;

/** Código guardado (só o hash). */
export interface CodigoDeRedefinicao {
  usuarioId: string;
  codigoHash: string;
  expiraEm: Date;
  tentativas: number;
  criadoEm: Date;
}

export interface RepositorioCodigos {
  obter(usuarioId: string): Promise<CodigoDeRedefinicao | null>;
  /** Grava substituindo o código anterior do usuário. */
  salvar(codigo: CodigoDeRedefinicao): Promise<void>;
  apagar(usuarioId: string): Promise<void>;
}

/** Sorteia o código de 6 dígitos (criptograficamente seguro; implementado na infraestrutura). */
export type GeradorDeCodigo = () => string;

/** Envia o código por e-mail (implementado pelo módulo de e-mail, ligado na raiz de composição). */
export interface EnviadorDeCodigo {
  /** @returns falso se o envio não pôde ser agendado (e-mail não configurado) */
  enviar(para: string, nome: string, codigo: string): Promise<boolean>;
}

/**
 * Esconde parte do e-mail para mostrar na tela ("e***@ferkoda.com").
 * @param email e-mail completo
 */
export function mascararEmail(email: string): string {
  const [usuario = '', dominio = ''] = email.split('@');
  return `${usuario.slice(0, 1)}***@${dominio}`;
}

export class SolicitarCodigoDeRedefinicao implements CasoDeUso<SolicitarCodigoEntrada, SolicitarCodigoSaida> {
  constructor(
    private readonly usuarios: RepositorioUsuarios,
    private readonly codigos: RepositorioCodigos,
    private readonly hashDeSenha: HashDeSenha,
    private readonly relogio: Relogio,
    private readonly enviador: () => EnviadorDeCodigo | null,
    private readonly gerarCodigo: GeradorDeCodigo,
  ) {}

  async executar(entrada: SolicitarCodigoEntrada): Promise<SolicitarCodigoSaida> {
    const usuario = await this.usuarios.obterPorLogin(normalizarLogin(entrada.login));
    if (!usuario) throw new ErroDeDominio('USUARIO_NAO_ENCONTRADO', 'Usuário não encontrado. Confira o que foi digitado.');
    if (!usuario.ativo) throw new ErroUsuarioInativo();
    if (!usuario.email) {
      throw new ErroDeDominio(
        'SEM_EMAIL',
        'Este usuário não tem e-mail cadastrado. Peça a um administrador para redefinir o seu PIN.',
      );
    }
    const enviador = this.enviador();
    if (!enviador) throw new ErroDeDominio('EMAIL_INDISPONIVEL', 'O envio de e-mails não está disponível. Procure um administrador.');

    const agora = this.relogio.agora();
    const anterior = await this.codigos.obter(usuario.id);
    if (anterior && agora.getTime() - anterior.criadoEm.getTime() < INTERVALO_ENTRE_PEDIDOS_EM_MS) {
      throw new ErroDeDominio('AGUARDE', 'Um código acabou de ser enviado. Aguarde 1 minuto para pedir outro.');
    }

    const codigo = this.gerarCodigo();
    await this.codigos.salvar({
      usuarioId: usuario.id,
      codigoHash: await this.hashDeSenha.gerar(codigo),
      expiraEm: new Date(agora.getTime() + VALIDADE_DO_CODIGO_EM_MS),
      tentativas: 0,
      criadoEm: agora,
    });
    if (!(await enviador.enviar(usuario.email, usuario.nome, codigo))) {
      await this.codigos.apagar(usuario.id);
      throw new ErroDeDominio('EMAIL_INDISPONIVEL', 'O envio de e-mails não está configurado. Procure um administrador.');
    }
    return { emailMascarado: mascararEmail(usuario.email) };
  }
}

export class RedefinirPorCodigo implements CasoDeUso<RedefinirPorCodigoEntrada, SessaoDTO> {
  constructor(
    private readonly usuarios: RepositorioUsuarios,
    private readonly codigos: RepositorioCodigos,
    private readonly hashDeSenha: HashDeSenha,
    private readonly sessao: Sessao,
    private readonly relogio: Relogio,
  ) {}

  async executar(entrada: RedefinirPorCodigoEntrada): Promise<SessaoDTO> {
    const invalido = () => new ErroDeDominio('CODIGO_INVALIDO', 'Código incorreto ou vencido. Peça um código novo.');
    const usuario = await this.usuarios.obterPorLogin(normalizarLogin(entrada.login));
    if (!usuario) throw invalido();
    if (!usuario.ativo) throw new ErroUsuarioInativo();
    const pin = validarPin(entrada.senha);

    const guardado = await this.codigos.obter(usuario.id);
    const agora = this.relogio.agora();
    if (!guardado || guardado.expiraEm <= agora || guardado.tentativas >= TENTATIVAS_POR_CODIGO) {
      if (guardado) await this.codigos.apagar(usuario.id);
      throw invalido();
    }
    if (!(await this.hashDeSenha.conferir(entrada.codigo.trim(), guardado.codigoHash))) {
      await this.codigos.salvar({ ...guardado, tentativas: guardado.tentativas + 1 });
      throw invalido();
    }

    await this.codigos.apagar(usuario.id);
    usuario.definirSenhaHash(await this.hashDeSenha.gerar(pin), agora);
    usuario.registrarAcesso(agora);
    await this.usuarios.salvar(usuario);
    this.sessao.abrir(usuario);
    return paraSessaoDTO(this.sessao, false);
  }
}
