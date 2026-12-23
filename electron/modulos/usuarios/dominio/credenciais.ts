import { ErroDeDominio, ErroDeValidacao } from '../../../nucleo/dominio/erro-de-dominio';

const FORMATO_LOGIN = /^[a-z0-9._-]{3,32}$/;
const FORMATO_PIN = /^\d{4}$/;

export class ErroCredenciaisInvalidas extends ErroDeDominio {
  constructor() {
    // Mensagem propositalmente genérica: não revela se o login existe.
    super('CREDENCIAIS_INVALIDAS', 'Usuário ou PIN incorretos.');
    this.name = 'ErroCredenciaisInvalidas';
  }
}

export class ErroUsuarioInativo extends ErroDeDominio {
  constructor() {
    super('USUARIO_INATIVO', 'Este usuário está desativado. Procure um administrador.');
    this.name = 'ErroUsuarioInativo';
  }
}

/** Normaliza para minúsculas: o login não diferencia maiúsculas de minúsculas. */
export function normalizarLogin(valor: string): string {
  const login = valor.trim().toLowerCase();
  if (!FORMATO_LOGIN.test(login)) {
    throw new ErroDeValidacao(
      'O usuário deve ter de 3 a 32 caracteres, usando apenas letras, números, ponto, hífen ou sublinhado.',
    );
  }
  return login;
}

/**
 * Valida o PIN (exatamente 4 dígitos) em texto puro antes de gerar o hash; o domínio nunca guarda o PIN.
 * O login em si aceita qualquer texto, para quem ainda tem uma senha antiga entrar e trocá-la por um PIN.
 */
export function validarPin(pin: string): string {
  if (!FORMATO_PIN.test(pin)) throw new ErroDeValidacao('O PIN deve ter exatamente 4 dígitos numéricos.');
  return pin;
}
