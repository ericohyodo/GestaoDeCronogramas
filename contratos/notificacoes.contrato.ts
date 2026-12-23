export interface NotificacaoDTO {
  id: string;
  /** Identificador do evento (ex.: `sd.aberta`, `av.etapa_liberada`). */
  tipo: string;
  titulo: string;
  mensagem: string;
  /** Rota do app para abrir ao clicar. */
  link: string | null;
  criadaEm: string;
  lida: boolean;
}

export interface CaixaDeNotificacoesDTO {
  naoLidas: number;
  /** Mais recentes primeiro (limite de 50). */
  itens: NotificacaoDTO[];
}

/** Assuntos do filtro da página de notificações. */
export const CATEGORIAS_NOTIFICACAO = ['atribuicao', 'prazo', 'proposta', 'capacidade', 'andamento', 'sd', 'outros'] as const;
export type CategoriaNotificacaoDTO = (typeof CATEGORIAS_NOTIFICACAO)[number];

/** Tipos de evento de cada assunto; o que não estiver em nenhum cai em `outros` (reportes, sistema, papéis). */
export const TIPOS_DA_CATEGORIA: Record<Exclude<CategoriaNotificacaoDTO, 'outros'>, readonly string[]> = {
  atribuicao: ['av.designado', 'av.etapa_liberada', 'tarefa.atribuida', 'tarefa.liberada'],
  prazo: [
    'av.area_vencendo',
    'av.area_atrasada',
    'av.prazo_proximo',
    'av.prazo_vencido',
    'tarefa.vencendo',
    'tarefa.atrasada',
    'tarefa.deslocada',
  ],
  proposta: ['av.proposta_design', 'av.proposta_design_decidida'],
  capacidade: ['av.capacidade_estourada'],
  andamento: [
    'av.declinada',
    'av.excluida',
    'av.restaurada',
    'av.projeto_criado',
    'av.portfolio_concluida',
    'av.dados_do_grupo',
  ],
  sd: ['sd.pre_sd', 'sd.aberta', 'sd.aceita', 'sd.devolvida'],
};

/** Filtros da página: valem para todo o histórico do usuário, não só para as 50 do sino. */
export interface ListarNotificacoesEntrada {
  /** Primeiro dia (AAAA-MM-DD, dia local). */
  de?: string | null;
  /** Último dia, incluído inteiro. */
  ate?: string | null;
  categoria?: CategoriaNotificacaoDTO | null;
  situacao?: 'lidas' | 'nao_lidas' | null;
  /** Trecho do título ou da mensagem (ex.: número da AV, cliente). */
  texto?: string | null;
  /** Padrão 100, máximo 500. */
  limite?: number;
}

export interface PaginaDeNotificacoesDTO {
  /** Mais recentes primeiro, até o limite pedido. */
  itens: NotificacaoDTO[];
  /** Quantas atendem aos filtros (pode ser mais que `itens`). */
  total: number;
}
