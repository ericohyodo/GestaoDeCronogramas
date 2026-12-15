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

/** Modelos de e-mail automáticos que o administrador liga ou desliga. */
export interface ModelosDeEmailDTO {
  /** Atribuições (AV designada, etapa liberada, tarefa) e propostas aguardando aprovação. */
  atribuicao: boolean;
  /** Prazos vencendo e atrasados (áreas da AV, prazo do cliente e tarefas). */
  prazos: boolean;
  /** Resumo diário das pendências, de segunda a sexta às 7h00. */
  resumo_diario: boolean;
}

/** Modelo do e-mail de teste: só a conexão, ou um exemplo com dados fictícios de cada modelo de aviso. */
export const MODELOS_DE_TESTE = ['conexao', 'atribuicao', 'atraso', 'workflow'] as const;
export type ModeloDeTesteDTO = (typeof MODELOS_DE_TESTE)[number];

export interface EnviarEmailDeTesteEntrada {
  para: string;
  /** Padrão: `conexao`. */
  modelo?: ModeloDeTesteDTO;
}

// ── Log de e-mails enviados (um por módulo) ───────────────────────────────────────────────────────

/** Segmento do e-mail: AV (AVs e SDs) ou Projetos (atividades dos cronogramas). Filas e logs separados. */
export const SEGMENTOS_EMAIL = ['av', 'projetos'] as const;
export type SegmentoEmailDTO = (typeof SEGMENTOS_EMAIL)[number];

export type StatusEmailDTO = 'pendente' | 'enviando' | 'enviado' | 'erro';

/** Linha do log: o administrador vê todos; os demais, só os e-mails enviados para si. */
export interface EmailDoLogDTO {
  id: string;
  /** `avisos`, `resumo_diario`… */
  tipo: string;
  assunto: string;
  para: string[];
  status: StatusEmailDTO;
  tentativas: number;
  ultimoErro: string | null;
  criadoEm: string;
  enviadoEm: string | null;
}

export interface ListarLogDeEmailsEntrada {
  segmento: SegmentoEmailDTO;
  /** Padrão 200, máximo 500. */
  limite?: number;
}

export interface ObterEmailDoLogEntrada {
  segmento: SegmentoEmailDTO;
  id: string;
}

/** Conteúdo para ver o e-mail como foi enviado. */
export interface ConteudoDoEmailDTO extends EmailDoLogDTO {
  html: string;
}
