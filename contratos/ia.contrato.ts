import type { SecaoComSugestaoDTO, SecaoCustoMaterialDTO, TipoNoEstruturaDTO } from './avs.contrato';

/** Lista única para todos os módulos: só modelos da Anthropic. O primeiro é o padrão. */
export const MODELOS_IA = [
  'claude-opus-5-5',
  'claude-sonnet-5-5',
  'claude-haiku-5-5',
  'claude-opus-5',
  'claude-sonnet-5',
] as const;
export type ModeloIaDTO = (typeof MODELOS_IA)[number];
export const MODELO_PADRAO: ModeloIaDTO = MODELOS_IA[0];

export const PROVEDORES_IA = ['anthropic'] as const;
export type ProvedorIaDTO = (typeof PROVEDORES_IA)[number];

/** Cada provedor tem a sua chave: o modelo escolhido define qual delas é usada. */
export function provedorDoModelo(modelo: ModeloIaDTO): ProvedorIaDTO {
  if (modelo.startsWith('claude')) return 'anthropic';
  throw new Error(`Modelo de IA sem provedor: ${modelo}`);
}

export interface EstadoIaDTO {
  /** Há chave salva para o provedor do modelo escolhido. */
  configurada: boolean;
  modelo: ModeloIaDTO;
  provedor: ProvedorIaDTO;
  /** Só os 4 últimos caracteres de cada chave salva, para o administrador reconhecê-la. */
  chaves: Record<ProvedorIaDTO, string | null>;
}

export interface ConfigurarIaEntrada {
  /** Chave do provedor do modelo escolhido. Ausente: mantém a chave já salva. */
  chave?: string;
  modelo: ModeloIaDTO;
}

export interface ItemDaChecklistDTO {
  texto: string;
  ativo: boolean;
}

/** O que a IA recebe como orientação, além do cronograma. */
export interface InstrucoesIaDTO {
  checklist: ItemDaChecklistDTO[];
  orientacoes: string;
  /** ISO; `null` enquanto só existe o padrão. */
  atualizadoEm: string | null;
  /** Parte fixa (no código), mostrada só para leitura. */
  instrucoesFixas: string;
}

export interface SalvarInstrucoesIaEntrada {
  checklist: ItemDaChecklistDTO[];
  orientacoes: string;
}

export type SaudeDoCronogramaDTO = 'no_prazo' | 'atencao' | 'critico';
export type GravidadeDTO = 'alta' | 'media' | 'baixa';

/** Visão macro de todos os cronogramas não arquivados (gestão de portfólio). */
export interface AnalisePortfolioDTO {
  /** Id no arquivo de análises: toda análise gerada fica salva. */
  id: string;
  geradaEm: string;
  geradaPor: string | null;
  modelo: string;
  quantidadeDeProjetos: number;
  saude: SaudeDoCronogramaDTO;
  resumo: string;
  projetos: { nome: string; saude: SaudeDoCronogramaDTO; comentario: string }[];
  conflitosDeRecursos: { responsavel: string; projetos: string[]; motivo: string }[];
  riscos: { titulo: string; detalhe: string; gravidade: GravidadeDTO; projetos: string[] }[];
  prioridades: { acao: string; justificativa: string; projetos: string[] }[];
}

export interface AnaliseCronogramaDTO {
  /** Id no arquivo de análises: toda análise gerada fica salva. */
  id: string;
  geradaEm: string;
  geradaPor: string | null;
  modelo: string;
  saude: SaudeDoCronogramaDTO;
  resumo: string;
  riscos: { titulo: string; detalhe: string; gravidade: GravidadeDTO; tarefas: string[] }[];
  gargalos: { responsavel: string; motivo: string }[];
  sugestoes: { acao: string; justificativa: string; tarefas: string[] }[];
}

/** Uma fala do chat: `usuario` pergunta, `ia` responde. */
export interface MensagemDoChatDTO {
  papel: 'usuario' | 'ia';
  texto: string;
}

/** Histórico da conversa (a última mensagem é a pergunta atual). */
export interface ConversarComIaEntrada {
  mensagens: MensagemDoChatDTO[];
  /** Conversa do histórico que está sendo continuada; ausente numa conversa nova. */
  conversaId?: string | null;
}

export interface RespostaDoChatDTO {
  texto: string;
  /** Modelo que de fato respondeu (no fallback por recusa, pode ser outro). */
  modelo: string;
  /** Conversa onde a pergunta e a resposta foram guardadas. */
  conversaId: string | null;
  /** Alterações que o agente propôs nesta resposta (só no chat de Projetos); nada muda sem "Aplicar". */
  proposta: PropostaDeAlteracaoDTO | null;
}

/**
 * - `pendente`: aguardando a decisão de quem pediu;
 * - `aplicada` / `descartada`: decidida;
 * - `desatualizada`: o cronograma mudou depois da proposta e ela não pôde ser aplicada.
 */
export type SituacaoDaPropostaDTO = 'pendente' | 'aplicada' | 'descartada' | 'desatualizada';

/** Uma linha do cartão de proposta: o que muda, como está e como vai ficar. */
export interface ItemDaPropostaDTO {
  descricao: string;
  antes: string | null;
  depois: string;
}

/** Proposta do agente: uma lista de alterações num cronograma, aplicada só quando a pessoa confirma. */
export interface PropostaDeAlteracaoDTO {
  id: string;
  cronogramaId: string;
  cronogramaNome: string;
  resumo: string;
  itens: ItemDaPropostaDTO[];
  situacao: SituacaoDaPropostaDTO;
  criadaEm: string;
  decididaEm: string | null;
  /** Por que não foi aplicada (situação `desatualizada`). */
  motivo: string | null;
}

/** Item da barra de histórico do chat. */
export interface ResumoDeConversaDTO {
  id: string;
  titulo: string;
  atualizadaEm: string;
}

/** Conversa guardada, para continuar de onde parou. */
export interface ConversaDTO {
  id: string;
  titulo: string;
  escopo: EscopoIaDTO;
  mensagens: (MensagemDoChatDTO & { modelo: string | null; proposta: PropostaDeAlteracaoDTO | null })[];
}

/** Conversas sem uso há mais que isso são apagadas automaticamente. */
export const DIAS_DE_GUARDA_DAS_CONVERSAS = 90;

/** Limites do chat, iguais no app e no processo principal. */
export const LIMITE_DE_MENSAGENS_DO_CHAT = 20;
export const LIMITE_DE_CARACTERES_DA_PERGUNTA = 2000;

/** Cada módulo do app tem a sua IA: instruções, modelo, análises e chat separados. */
export type EscopoIaDTO = 'projetos' | 'avs';

/** Para que a IA foi chamada: base do registro de uso (`ia_uso`) e do gasto do mês. */
export const FUNCOES_IA = [
  'analisar_cronograma',
  'analisar_portfolio',
  'chat_projetos',
  'analisar_avs',
  'chat_avs',
  'sugerir_produto',
  'sugerir_processo',
  'sugerir_custo',
] as const;
export type FuncaoIaDTO = (typeof FUNCOES_IA)[number];

/** Consumo de uma função no mês. O custo é estimado pela tabela de preços do app (sem conteúdo das chamadas). */
export interface GastoIaPorFuncaoDTO {
  funcao: FuncaoIaDTO;
  chamadas: number;
  tokensEntrada: number;
  tokensSaida: number;
  custoEstimadoUsd: number;
}

export interface GastoIaDoMesDTO {
  /** Mês local, AAAA-MM. */
  mes: string;
  totalUsd: number;
  porFuncao: GastoIaPorFuncaoDTO[];
}

/** Visão de todas as AVs. O texto segue seções fixas (RESUMO, PONTOS DE ATENÇÃO, GARGALOS, PRÓXIMAS AÇÕES). */
export interface AnaliseAvsDTO {
  id: string;
  geradaEm: string;
  geradaPor: string | null;
  modelo: string;
  quantidadeDeAvs: number;
  /** Calculada pelos prazos das AVs (não pela IA). */
  saude: SaudeDoCronogramaDTO;
  texto: string;
}

export type TipoDeAnaliseDTO = 'cronograma' | 'portfolio' | 'avs';

/** Linha do arquivo de análises (sem o conteúdo). */
export interface ResumoDeAnaliseDTO {
  id: string;
  tipo: TipoDeAnaliseDTO;
  /** Na análise de portfólio é `null`. O cronograma pode ter sido excluído depois. */
  cronogramaId: string | null;
  /** Nome do cronograma na época da análise, ou "Portfólio". */
  titulo: string;
  modelo: string;
  saude: SaudeDoCronogramaDTO;
  geradaEm: string;
  geradaPor: string | null;
}

export type AnaliseArquivadaDTO =
  | (ResumoDeAnaliseDTO & { tipo: 'cronograma'; analise: AnaliseCronogramaDTO })
  | (ResumoDeAnaliseDTO & { tipo: 'portfolio'; analise: AnalisePortfolioDTO })
  | (ResumoDeAnaliseDTO & { tipo: 'avs'; analise: AnaliseAvsDTO });

/** `cronogramaId` nulo: última análise de portfólio. */
export interface UltimaAnaliseEntrada {
  cronogramaId: string | null;
}

// --- Sugestões com IA nas abas das AVs (0.17.0) ---
// A IA só propõe: nada é gravado antes do "Salvar" da aba, e só os campos vazios são preenchidos.

export interface SugerirSecaoAvEntrada {
  avId: string;
  secao: SecaoComSugestaoDTO;
}

/** De onde veio a sugestão: de uma AV parecida (pelo número), do catálogo do app ou da própria IA. */
export type OrigemSugestaoDTO = { tipo: 'av'; numero: string } | { tipo: 'catalogo' } | { tipo: 'ia' };

interface BaseDaSugestaoDTO {
  origem: OrigemSugestaoDTO;
  /** Uma frase: por que a IA sugere isto. */
  justificativa: string;
}

/** "Recursos do projeto" fica de fora: costuma citar pessoas pelo nome (não vai para a IA). */
export const CAMPOS_DE_TEXTO_SUGERIVEIS = [
  'escopoTecnico',
  'riscosProjeto',
  'premissasProjeto',
  'restricoesProjeto',
] as const;
export type CampoDeTextoSugerivelDTO = (typeof CAMPOS_DE_TEXTO_SUGERIVEIS)[number];

export interface SugestaoDeTextoDTO extends BaseDaSugestaoDTO {
  campo: CampoDeTextoSugerivelDTO;
  valor: string;
}

/** Item da estrutura sugerida; `pai` é o `ref` de outro item da mesma sugestão, ou `null` na raiz. */
export interface SugestaoDeNoDTO {
  ref: number;
  pai: number | null;
  tipo: TipoNoEstruturaDTO;
  codigo: string | null;
  descricao: string;
  quantidade: number | null;
  unidade: string | null;
}

export interface SugestaoDeEstruturaDTO extends BaseDaSugestaoDTO {
  itens: SugestaoDeNoDTO[];
}

export interface SugestaoDeOperacaoDTO extends BaseDaSugestaoDTO {
  /** Chave do bloco (peça) da Eng. Processo: `raiz`, `cod:…` ou `desc:…`. */
  peca: string;
  descricao: string;
  maquina: string | null;
  setor: string | null;
  qtdeOperadores: number | null;
  pecasHora: number | null;
}

export interface SugestaoDeMaterialDTO extends BaseDaSugestaoDTO {
  secao: SecaoCustoMaterialDTO;
  codigoItem: string | null;
  descricao: string;
  qtdeBruta: number | null;
  qtdeNet: number | null;
  unidadeMedida: string | null;
}

/** Taxas para uma linha de processo do custo que já existe (casada por processo + máquina). */
export interface SugestaoDeTaxasDTO extends BaseDaSugestaoDTO {
  processo: string | null;
  maquina: string | null;
  taxaMod: number | null;
  taxaMoi: number | null;
  taxaGgf: number | null;
}

interface BaseDasSugestoesDTO {
  modelo: string;
  /** Números das AVs parecidas que foram enviadas como exemplo. */
  similares: string[];
  /** Observação geral da IA (ex.: "sem AVs parecidas"), ou `null`. */
  observacao: string | null;
}

export interface SugestoesProdutoDTO extends BaseDasSugestoesDTO {
  secao: 'produto';
  textos: SugestaoDeTextoDTO[];
  /** Só quando a estrutura da AV está vazia. */
  estrutura: SugestaoDeEstruturaDTO | null;
}

export interface SugestoesProcessoDTO extends BaseDasSugestoesDTO {
  secao: 'processo';
  operacoes: SugestaoDeOperacaoDTO[];
}

export interface SugestoesCustoDTO extends BaseDasSugestoesDTO {
  secao: 'custo';
  materiais: SugestaoDeMaterialDTO[];
  taxas: SugestaoDeTaxasDTO[];
}

export type SugestoesSecaoAvDTO = SugestoesProdutoDTO | SugestoesProcessoDTO | SugestoesCustoDTO;
