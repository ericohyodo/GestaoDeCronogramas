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

/** Tipos de e-mail do log (filtro). */
export const TIPOS_EMAIL_DO_LOG = ['avisos', 'resumo_diario', 'mensagens'] as const;
export type TipoEmailDoLogDTO = (typeof TIPOS_EMAIL_DO_LOG)[number];

export const SITUACOES_EMAIL = ['pendente', 'enviando', 'enviado', 'erro'] as const satisfies readonly StatusEmailDTO[];

/** Filtros do log: valem para todo o histórico guardado, não só para os 200 mais recentes. */
export interface ListarLogDeEmailsEntrada {
  segmento: SegmentoEmailDTO;
  /** Primeiro dia em que o e-mail foi gerado (AAAA-MM-DD, dia local). */
  de?: string | null;
  /** Último dia, incluído inteiro. */
  ate?: string | null;
  tipo?: TipoEmailDoLogDTO | null;
  status?: StatusEmailDTO | null;
  /** E-mail do destinatário (endereço completo). */
  para?: string | null;
  /** Trecho do assunto. */
  texto?: string | null;
  /** Padrão 200, máximo 500. */
  limite?: number;
}

export interface LogDeEmailsDTO {
  /** Mais recentes primeiro, até o limite pedido. */
  itens: EmailDoLogDTO[];
  /** Quantos atendem aos filtros (pode ser mais que `itens`). */
  total: number;
  /** Todos os destinatários do segmento, para o filtro (vazio para quem não é administrador). */
  destinatarios: string[];
}

export interface ObterEmailDoLogEntrada {
  segmento: SegmentoEmailDTO;
  id: string;
}

/** Conteúdo para ver o e-mail como foi enviado. */
export interface ConteudoDoEmailDTO extends EmailDoLogDTO {
  html: string;
}
