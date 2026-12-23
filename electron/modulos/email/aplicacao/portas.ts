// ─── Portas do módulo E-mail ────────────────────────────────────────────────────────────────
// A aplicação só conhece estas interfaces; SQLite e SMTP (nodemailer) ficam na infraestrutura.

import type { SegurancaSmtpDTO } from '@contratos/email.contrato';

export { SEGMENTOS_EMAIL, SEGURANCAS_SMTP } from '@contratos/email.contrato';
export type { SegmentoEmailDTO } from '@contratos/email.contrato';
export type { SegurancaSmtpDTO };
import { ErroDeDominio } from '../../../nucleo/dominio/erro-de-dominio';

/** Configuração completa do servidor. `senha` só existe no processo principal. */
export interface ConfiguracaoSmtp {
  ativo: boolean;
  servidor: string;
  porta: number;
  seguranca: SegurancaSmtpDTO;
  remetente: string;
  nomeRemetente: string;
  /** Vazio = relay sem autenticação. */
  usuario: string;
  senha: string | null;
}

export interface RepositorioConfiguracaoEmail {
  /** `null` enquanto o administrador não configurar. */
  obter(): Promise<ConfiguracaoSmtp | null>;
  salvar(configuracao: ConfiguracaoSmtp): Promise<void>;
}

export interface MensagemDeEmail {
  para: string[];
  copia: string[];
  assunto: string;
  html: string;
  texto: string;
}

export interface TransporteDeEmail {
  /**
   * Envia uma mensagem pelo servidor configurado.
   * @throws ErroNoEnvioDeEmail com mensagem amigável (sem expor detalhes internos do servidor)
   */
  enviar(configuracao: ConfiguracaoSmtp, mensagem: MensagemDeEmail): Promise<void>;
}

export interface EmailReservado {
  id: string;
  tipo: string;
  /** Já inclui esta tentativa. */
  tentativas: number;
  mensagem: MensagemDeEmail;
}

export interface NovoEmailNaFila {
  id: string;
  /** Identificador do relatório (ex.: `teste`, `resumo_diario`), para o histórico. */
  tipo: string;
  mensagem: MensagemDeEmail;
  criadoEm: Date;
  /** Quem recebe (para o log "só os meus"); `null` em e-mails sem usuário do app. */
  usuarioId?: string | null;
}

/** Linha do log de enviados, com o conteúdo quando pedido. */
export interface EmailDoLog {
  id: string;
  usuarioId: string | null;
  tipo: string;
  assunto: string;
  para: string[];
  status: 'pendente' | 'enviando' | 'enviado' | 'erro';
  tentativas: number;
  ultimoErro: string | null;
  criadoEm: Date;
  enviadoEm: Date | null;
  html?: string;
}

/** Filtros do log (já resolvidos para instantes). */
export interface FiltroDoLog {
  /** Só os enviados para esta pessoa; `null` = todos (administrador). */
  usuarioId: string | null;
  desde?: Date | null;
  antesDe?: Date | null;
  tipo?: string | null;
  status?: EmailDoLog['status'] | null;
  para?: string | null;
  texto?: string | null;
  limite: number;
}

/** Fila de saída compartilhada entre os PCs (banco na pasta de rede). */
export interface FilaDeEmail {
  enfileirar(email: NovoEmailNaFila): Promise<void>;
  /** Devolve à fila as reservas de PCs que fecharam no meio do envio. */
  liberarReservasVencidas(reservadasAntesDe: Date): Promise<number>;
  /** Reserva atômica: cada e-mail devolvido aqui foi reservado só por esta instância. */
  reservar(instancia: string, agora: Date, limite: number): Promise<EmailReservado[]>;
  marcarEnviado(id: string, em: Date): Promise<void>;
  /** `proximaTentativaEm` nulo = erro definitivo (não tenta mais). */
  marcarFalha(id: string, erro: string, proximaTentativaEm: Date | null): Promise<void>;
  contar(): Promise<{ pendentes: number; comErro: number }>;
  /** Mais recentes primeiro, com o total que atende aos filtros. */
  listar(filtro: FiltroDoLog): Promise<{ itens: EmailDoLog[]; total: number }>;
  /** Todos os endereços que já receberam e-mail deste segmento, em ordem alfabética. */
  listarDestinatarios(): Promise<string[]>;
  /** Um e-mail com o HTML; `null` se não existir. */
  obter(id: string): Promise<EmailDoLog | null>;
}

/** Falha de envio já traduzida para o usuário. */
export class ErroNoEnvioDeEmail extends ErroDeDominio {
  constructor(mensagem: string) {
    super('EMAIL_FALHOU', mensagem);
    this.name = 'ErroNoEnvioDeEmail';
  }
}
