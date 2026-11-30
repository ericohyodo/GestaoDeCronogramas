/** Segurança da conexão SMTP. */
export type SegurancaSmtpDTO =
  /** Porta 587: exige STARTTLS (recomendado). */
  | 'starttls'
  /** Porta 465: TLS desde a conexão. */
  | 'tls'
  /** Sem criptografia: usuário e senha trafegam abertos na rede. Só se o servidor não aceitar as outras. */
  | 'nenhuma';

export const SEGURANCAS_SMTP = ['starttls', 'tls', 'nenhuma'] as const satisfies readonly SegurancaSmtpDTO[];

/** O que a tela de Configurações vê. A senha nunca sai do processo principal. */
export interface EstadoEmailDTO {
  configurado: boolean;
  ativo: boolean;
  servidor: string;
  porta: number;
  seguranca: SegurancaSmtpDTO;
  remetente: string;
  nomeRemetente: string;
  usuario: string;
  senhaSalva: boolean;
  /** Fila: e-mails aguardando envio e com erro definitivo. */
  pendentes: number;
  comErro: number;
}

export interface SalvarConfiguracaoEmailEntrada {
  ativo: boolean;
  servidor: string;
  porta: number;
  seguranca: SegurancaSmtpDTO;
  remetente: string;
  nomeRemetente: string;
  usuario: string;
  /** Em branco mantém a senha salva. */
  senha?: string;
}

export interface EnviarEmailDeTesteEntrada {
  para: string;
}
