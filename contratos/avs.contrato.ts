export const AREAS_AV = ['comercial', 'produto', 'processo', 'pcp', 'custo'] as const;
export type AreaAvDTO = (typeof AREAS_AV)[number];
/** Áreas do fluxo + Embalagem (responsável pelo bloco Embalagem da estrutura; não é etapa do fluxo). */
export const AREAS_EQUIPE_AV = [...AREAS_AV, 'embalagem'] as const;
export type AreaEquipeAvDTO = (typeof AREAS_EQUIPE_AV)[number];

export const PAPEIS_AV = ['padrao', 'visualizador'] as const;
export type PapelAvDTO = (typeof PAPEIS_AV)[number];

/** Papéis que dão o aceite da SD (Engenharia). Atribuídos pelo administrador. */
export const PAPEIS_ESPECIAIS = ['gerente_engenharia', 'gestor_programa'] as const;
export type PapelEspecialDTO = (typeof PAPEIS_ESPECIAIS)[number];

/** Perfil de um usuário no fluxo AV/SD: competências (áreas que pode assumir) e papéis especiais. */
export interface PerfilAvDTO {
  usuarioId: string;
  nome: string;
  papelAv: PapelAvDTO;
  competencias: AreaAvDTO[];
  papeisEspeciais: PapelEspecialDTO[];
}

export interface SalvarPerfilAvEntrada {
  usuarioId: string;
  papelAv: PapelAvDTO;
  competencias: AreaAvDTO[];
  papeisEspeciais: PapelEspecialDTO[];
}

/** O que o usuário logado pode fazer no fluxo AV/SD (a tela usa para habilitar botões e campos). */
export interface MeuPerfilAvDTO {
  usuarioId: string;
  administrador: boolean;
  papelAv: PapelAvDTO;
  competencias: AreaAvDTO[];
  papeisEspeciais: PapelEspecialDTO[];
}

export interface EtapaAvDTO {
  numero: number;
  chave: string;
  nome: string;
  area: AreaAvDTO | null;
  terminal: boolean;
}

export interface MembroAreaDTO {
  id: string;
  nome: string;
}

/** Usuário que pode ser designado, com as áreas em que tem competência (filtra os seletores de equipe). */
export interface CandidatoDaEquipeDTO extends MembroAreaDTO {
  competencias: AreaAvDTO[];
}

/** Áreas com responsável padrão configurável (o Comercial é sempre quem abre a AV). */
export const AREAS_COM_PADRAO_AV = ['produto', 'processo', 'pcp', 'custo', 'embalagem'] as const;
export type AreaComPadraoAvDTO = (typeof AREAS_COM_PADRAO_AV)[number];

/** Padrão de uma área. `linha` vazia vale para todas; uma linha específica (ex.: "Fogões") vence a geral. */
export interface PadraoDaEquipeDTO {
  area: AreaComPadraoAvDTO;
  linha: string;
  usuarioId: string;
}

/** Competência exigida para ser designado em cada área (Embalagem usa a de Produto). */
export const COMPETENCIA_DA_AREA: Record<AreaEquipeAvDTO, AreaAvDTO> = {
  comercial: 'comercial',
  produto: 'produto',
  processo: 'processo',
  pcp: 'pcp',
  custo: 'custo',
  embalagem: 'produto',
};

/** AV completa ou de Item de Portfólio (versão light, termina na proposta, sem SD). */
export type TipoAvDTO = 'completa' | 'portfolio';

/** Item único, vários produtos com o mesmo roteiro, ou um conjunto com roteiro por componente. */
export const COMPOSICOES_AV = ['unico', 'multiplo', 'conjunto'] as const;
export type ComposicaoAvDTO = (typeof COMPOSICOES_AV)[number];

/** Limites da AV de múltiplos itens (o servidor confere de novo). */
export const MINIMO_DE_ITENS_DA_AV = 2;
export const MAXIMO_DE_ITENS_DA_AV = 50;

/** Produto de uma AV de múltiplos itens. */
export interface ItemDaAvDTO {
  id: string;
  codigo: string;
  descricao: string;
  volumeAnual: number | null;
}

/** `id` só nos itens já gravados; sem ele, é item novo. */
export interface ItemDaAvEntrada {
  id?: string | null;
  codigo: string;
  descricao: string;
  volumeAnual?: number | null;
}

/** Componente informado na abertura de uma AV de conjunto: já entra na árvore, com quantidade 1. */
export interface ComponenteDoConjuntoEntrada {
  codigo: string;
  descricao: string;
}

export interface AvResumoDTO {
  id: string;
  tipo: TipoAvDTO;
  composicao: ComposicaoAvDTO;
  /** Só na AV de portfólio: o item escolhido na abertura. */
  itemPortfolioId: string | null;
  numero: string;
  cliente: string | null;
  descricao: string;
  /** Código (PN) do cliente, da aba Comercial. */
  codigo: string | null;
  complexidade: string | null;
  prazoCliente: string | null;
  etapaAtual: EtapaAvDTO;
  membros: Partial<Record<AreaEquipeAvDTO, MembroAreaDTO>>;
  propostaEnviada: boolean;
  criadoEm: string;
  /** Grupo de AVs a que esta AV pertence, se houver. */
  grupo: { id: string; nome: string } | null;
  /** Criada antes do uso multiusuário: fica na aba Histórico e fora dos contadores; segue editável. */
  historico: boolean;
}

export interface AvDetalheDTO extends AvResumoDTO {
  /** Produtos da AV de múltiplos itens, na ordem; vazio nas demais. */
  itens: ItemDaAvDTO[];
  /** Pasta da AV no Windows; `null` enquanto não foi criada. */
  pasta: string | null;
  codigo: string | null;
  solicitante: string | null;
  desenhoClienteRef: string | null;
  contatoComercial: string | null;
  emailComercial: string | null;
  foneComercial: string | null;
  contatoTecnico: string | null;
  dataFechamento: string | null;
  programa: string | null;
  volumeAnual: number | null;
  anoSopEop: string | null;
  respAbertura: string | null;
  linha: string | null;
  origemProjeto: string | null;
  familia: string | null;
  localEntrega: string | null;
  conceitoLogistico: string | null;
  respEmbalagem: string | null;
  infoComplementarComercial: string | null;
  dataProposta: string | null;
  cronogramaId: string | null;
  /** Quem abriu a AV (nome do usuário; `null` se a conta foi desativada ou removida). */
  criadoPorNome: string | null;
  /** Campos (descricao, codigo, volumeAnual, linha, programa) a preencher à mão após herdar dados do grupo. */
  camposPendentes: string[];
  /** Versão dos dados comerciais (gravação otimista). */
  versaoComercial: number;
}

export interface CriarAvEntrada {
  /** Padrão: completa. Na de portfólio, `itemPortfolioId` é obrigatório e a descrição vem do item. */
  tipo?: TipoAvDTO;
  itemPortfolioId?: string | null;
  /** Padrão: item único. A tela obriga a escolher. */
  composicao?: ComposicaoAvDTO;
  /** Obrigatório em múltiplos itens (de 2 a 50): código e volume da AV vêm daqui. */
  itens?: ItemDaAvEntrada[];
  /** Obrigatório em conjunto (ao menos um). */
  componentes?: ComponenteDoConjuntoEntrada[];
  volumeAnual?: number | null;
  descricao: string;
  cliente?: string | null;
  codigo?: string | null;
  complexidade?: string | null;
  solicitante?: string | null;
  prazoCliente?: string | null;
  membros?: Partial<Record<AreaEquipeAvDTO, string | null>>;
}

export interface AtualizarComercialEntrada {
  avId: string;
  /** Versão que a tela leu; se outro usuário gravou depois, o salvamento é recusado. */
  versaoEsperada?: number | null;
  /**
   * Produtos da AV de múltiplos itens (a lista inteira). Enviado numa AV de item único, separa a AV em itens.
   * Item que sai da lista leva junto a árvore, a embalagem e os materiais dele.
   */
  itens?: ItemDaAvEntrada[];
  cliente?: string | null;
  codigo?: string | null;
  descricao?: string;
  complexidade?: string | null;
  solicitante?: string | null;
  prazoCliente?: string | null;
  desenhoClienteRef?: string | null;
  contatoComercial?: string | null;
  emailComercial?: string | null;
  foneComercial?: string | null;
  contatoTecnico?: string | null;
  dataFechamento?: string | null;
  programa?: string | null;
  volumeAnual?: number | null;
  anoSopEop?: string | null;
  respAbertura?: string | null;
  linha?: string | null;
  origemProjeto?: string | null;
  familia?: string | null;
  localEntrega?: string | null;
  conceitoLogistico?: string | null;
  respEmbalagem?: string | null;
  infoComplementarComercial?: string | null;
}

export interface AtualizarEquipeEntrada {
  avId: string;
  membros: Partial<Record<AreaEquipeAvDTO, string | null>>;
}

/** Finalização Comercial: dia (AAAA-MM-DD) em que a proposta foi enviada ao cliente; `null` desfaz. */
export interface InformarEnvioDaPropostaEntrada {
  avId: string;
  data: string | null;
}

export interface AvancarEtapaEntrada {
  avId: string;
  comentario?: string | null;
}

export const ETAPAS_DE_DECLINIO = ['declinada_cliente', 'declinada_empresa'] as const;
export type EtapaDeDeclinioDTO = (typeof ETAPAS_DE_DECLINIO)[number];

export interface DeclinarAvEntrada {
  avId: string;
  etapa: EtapaDeDeclinioDTO;
  motivo: string;
  comentario?: string | null;
}

/** Exclui a AV sem apagar dados: vai para a aba "Excluídas". Justificativa de 10 a 500 caracteres. */
export interface ExcluirAvEntrada {
  avId: string;
  justificativa: string;
}

/** Só o administrador: devolve a AV para a etapa em que ela estava. */
export interface RestaurarAvEntrada {
  avId: string;
  justificativa: string;
}

export interface ExclusaoAvDTO {
  avId: string;
  justificativa: string;
  /** Nome da etapa em que a AV estava ao ser excluída. */
  etapaOrigem: string;
  excluidaPorNome: string | null;
  excluidaEm: string;
}

/** Cenário de preço: preço = custo por peça × (1 + markup / 100). */
export interface CenarioMarkupDTO {
  id: string;
  nome: string;
  /** Percentual sobre o custo (30 = 30%). */
  markup: number;
  /** Adotado na proposta; no máximo um por AV. */
  escolhido: boolean;
}

/** Só o Comercial da AV e o administrador recebem estes dados. */
export interface CenariosMarkupDTO {
  cenarios: CenarioMarkupDTO[];
  versao: number;
}

export interface SalvarCenariosMarkupEntrada {
  avId: string;
  versaoEsperada?: number | null;
  cenarios: Omit<CenarioMarkupDTO, 'id'>[];
}

export interface HistoricoAvItemDTO {
  id: string;
  etapaDe: EtapaAvDTO | null;
  etapaPara: EtapaAvDTO;
  usuarioNome: string | null;
  comentario: string | null;
  data: string;
}

/** Última alteração de alguém que não é o responsável da área ("Alterado por Fulano, em…"). */
export interface AlteracaoDeOutroDTO {
  area: AreaEquipeAvDTO;
  usuarioNome: string;
  alteradoEm: string;
}

export interface ContagemPorEtapaDTO {
  etapa: EtapaAvDTO;
  quantidade: number;
}

export interface DashboardAvDTO {
  total: number;
  emAndamento: number;
  concluidas: number;
  declinadas: number;
  excluidas: number;
  porEtapa: ContagemPorEtapaDTO[];
  /** IDs das AVs em andamento por situação do prazo da área atual (o histórico fica fora). */
  prazosDasAreas: { noPrazo: string[]; vencendo: string[]; atrasadas: string[] };
}

// --- Mapa de Custo ---

export const INCOTERMS = [
  'EXW',
  'FOB',
  'CIF',
  'DDP',
  'FCA',
  'CPT',
  'CIP',
  'DAT',
  'DAP',
  'FAS',
  'CFR',
] as const;
export type IncotermDTO = (typeof INCOTERMS)[number];

export const SECOES_CUSTO_MATERIAL = ['materia_prima', 'outros_insumos', 'embalagem'] as const;
export type SecaoCustoMaterialDTO = (typeof SECOES_CUSTO_MATERIAL)[number];

export interface ItemCustoMaterialDTO {
  id: string;
  secao: SecaoCustoMaterialDTO;
  codigoItem: string | null;
  descricao: string;
  qtdeBruta: number | null;
  qtdeNet: number | null;
  unidadeMedida: string | null;
  custoUnitario: number | null;
  custoTotal: number | null;
  /** Múltiplos itens: o produto a que o material pertence. */
  itemId: string | null;
  /** Conjunto: a peça a que o material pertence (chave dos blocos da Eng. Processo). */
  bloco: string | null;
}

export interface ItemCustoProcessoDTO {
  id: string;
  processo: string | null;
  maquina: string | null;
  pecasHora: number | null;
  /** Eficiência (OEE, %) da operação, vinda da Eng. Processo. */
  eficiencia: number | null;
  qtdeColaboradores: number | null;
  taxaMod: number | null;
  taxaMoi: number | null;
  taxaGgf: number | null;
  /** Custo por peça ou, no conjunto, por conjunto (já multiplicado por `quantidade`). */
  custoTotal: number | null;
  /** Conjunto: a peça a que a operação pertence. */
  bloco: string | null;
  /** Conjunto: peças do componente em cada conjunto (1 nas demais). */
  quantidade: number;
}

export interface SecaoCustoDTO {
  incoterm: IncotermDTO | null;
  observacoes: string | null;
  materiais: ItemCustoMaterialDTO[];
  processo: ItemCustoProcessoDTO[];
  atualizadoEm: string | null;
  /** Versão lida (gravação otimista): devolvida em `versaoEsperada` ao salvar. */
  versao: number;
}

export interface ItemCustoMaterialEntrada {
  secao: SecaoCustoMaterialDTO;
  codigoItem?: string | null;
  descricao: string;
  qtdeBruta?: number | null;
  qtdeNet?: number | null;
  unidadeMedida?: string | null;
  custoUnitario?: number | null;
  custoTotal?: number | null;
  itemId?: string | null;
  bloco?: string | null;
}

export interface ItemCustoProcessoEntrada {
  processo?: string | null;
  maquina?: string | null;
  pecasHora?: number | null;
  eficiencia?: number | null;
  qtdeColaboradores?: number | null;
  taxaMod?: number | null;
  taxaMoi?: number | null;
  taxaGgf?: number | null;
  custoTotal?: number | null;
  bloco?: string | null;
  quantidade?: number | null;
}

export interface AtualizarSecaoCustoEntrada {
  avId: string;
  /** Versão que a tela leu; se outro usuário gravou depois, o salvamento é recusado. */
  versaoEsperada?: number | null;
  incoterm?: IncotermDTO | null;
  observacoes?: string | null;
  materiais: ItemCustoMaterialEntrada[];
  processo: ItemCustoProcessoEntrada[];
}

// --- Exportação do Mapa de Custo em Excel ---

/** Como a coluna é formatada no Excel: texto, número (até 4 casas), inteiro, R$ com 4 casas (custo por peça) ou R$ com 2 casas. */
export const TIPOS_COLUNA_PLANILHA = ['texto', 'numero', 'inteiro', 'moeda_peca', 'moeda'] as const;
export type TipoColunaPlanilhaDTO = (typeof TIPOS_COLUNA_PLANILHA)[number];

export interface ColunaPlanilhaDTO {
  titulo: string;
  tipo: TipoColunaPlanilhaDTO;
}

/** Um bloco da tela vira uma tabela: título, colunas, linhas e o subtotal (na última coluna). */
export interface TabelaPlanilhaDTO {
  titulo: string;
  colunas: ColunaPlanilhaDTO[];
  /** Células na ordem das colunas: texto nas colunas `texto`, número (ou vazio) nas demais. */
  linhas: (string | number | null)[][];
  /** `null` = tabela sem linha de subtotal. */
  subtotal: number | null;
}

export interface LinhaResumoPlanilhaDTO {
  rotulo: string;
  valor: number;
  tipo: 'moeda_peca' | 'moeda';
}

/**
 * Pedido de exportação montado pela aba Mapa de Custo com o que está na tela (custos) e o que está salvo
 * (investimentos e logística). O cabeçalho da AV, quem exportou e a data são preenchidos no app, não aqui.
 */
export interface ExportarMapaCustoExcelEntrada {
  avId: string;
  incoterm: string | null;
  observacoes: string | null;
  tabelas: TabelaPlanilhaDTO[];
  resumo: LinhaResumoPlanilhaDTO[];
}

/** Planilha gravada; `null` na resposta quando a pessoa cancela a escolha do arquivo. */
export interface ExportacaoExcelDTO {
  caminho: string;
}

export interface ItemCatalogoMaterialDTO {
  codigo: string;
  descricao: string;
}

export interface CatalogoCustoDTO {
  operacoes: string[];
  maquinas: string[];
  materiaPrima: ItemCatalogoMaterialDTO[];
  embalagem: ItemCatalogoMaterialDTO[];
}

// --- Investimentos (compartilhado por Eng. Produto e Eng. Processo) ---

export const AREAS_INVESTIMENTO = ['produto', 'processo'] as const;
export type AreaInvestimentoDTO = (typeof AREAS_INVESTIMENTO)[number];

export const CLASSIFICACOES_INVESTIMENTO = [
  'capex',
  'suporte_desenvolvimento',
  'sup_des_ou_cliente',
  'cliente',
] as const;
export type ClassificacaoInvestimentoDTO = (typeof CLASSIFICACOES_INVESTIMENTO)[number];

export interface InvestimentoDTO {
  id: string;
  descricao: string;
  classificacao: ClassificacaoInvestimentoDTO | null;
  valor: number | null;
}

export interface InvestimentoEntrada {
  descricao: string;
  classificacao?: ClassificacaoInvestimentoDTO | null;
  valor?: number | null;
}

// --- Estrutura do produto (árvore) ---

export const TIPOS_NO_ESTRUTURA = ['conjunto', 'componente', 'materia_prima', 'embalagem', 'insumo'] as const;
export type TipoNoEstruturaDTO = (typeof TIPOS_NO_ESTRUTURA)[number];

/**
 * O que pode ficar dentro de cada tipo. O conjunto principal (nome vindo do desenho do cliente) é implícito e
 * aceita qualquer tipo; conjuntos e componentes também; matérias-primas, embalagens e insumos são folhas. O "nível" é a
 * profundidade na árvore.
 */
export const FILHOS_PERMITIDOS_NA_ESTRUTURA: Record<TipoNoEstruturaDTO, readonly TipoNoEstruturaDTO[]> = {
  conjunto: ['conjunto', 'componente', 'materia_prima', 'embalagem', 'insumo'],
  componente: ['conjunto', 'componente', 'materia_prima', 'embalagem', 'insumo'],
  materia_prima: [],
  embalagem: [],
  insumo: [],
};

export interface NoEstruturaDTO {
  id: string;
  paiId: string | null;
  tipo: TipoNoEstruturaDTO;
  codigo: string | null;
  descricao: string;
  quantidade: number | null;
  unidade: string | null;
  /** Só embalagens: peças por embalagem; a quantidade é 1/peças. `null` = quantidade digitada à mão. */
  pecasPorEmbalagem: number | null;
  /** Só embalagens: quantas embalagens levam as `pecasPorEmbalagem` peças (quantidade = embalagens/peças). `null` = 1. */
  qtdEmbalagens: number | null;
  /** Múltiplos itens: o produto dono da árvore (`null` nas demais). */
  itemId?: string | null;
}

/** Bloco Embalagem: só as embalagens (a chave do pai é o id de um item já gravado, ou `null` na raiz). */
export interface SalvarEmbalagensEntrada {
  avId: string;
  embalagens: NoEstruturaEntrada[];
}

/** `chave` identifica o item só dentro do envio; `paiChave` aponta para o pai (`null` na raiz). */
export interface NoEstruturaEntrada {
  chave: string;
  paiChave: string | null;
  tipo: TipoNoEstruturaDTO;
  codigo?: string | null;
  descricao: string;
  quantidade?: number | null;
  unidade?: string | null;
  /** Só embalagens: quando informado, o servidor grava `quantidade = 1 / pecasPorEmbalagem`. */
  pecasPorEmbalagem?: number | null;
  /** Só embalagens: quantidade de embalagens para as peças informadas (padrão 1). */
  qtdEmbalagens?: number | null;
  /** Múltiplos itens: o produto dono do item; quem tem pai herda o do pai. */
  itemId?: string | null;
}

// --- Eng. Produto ---

/** Material principal da peça (Eng. Produto): ajuda a achar AVs de produtos parecidos. */
export const MATERIAIS_PRINCIPAIS = [
  'Aço carbono',
  'Aço inox',
  'Alumínio',
  'Latão/Cobre',
  'Ferro fundido',
  'Zamac',
  'Plástico',
  'Outros',
] as const;
export type MaterialPrincipalDTO = (typeof MATERIAIS_PRINCIPAIS)[number];

/** Processo principal de fabricação da peça (Eng. Produto): ajuda a achar AVs de produtos parecidos. */
export const PROCESSOS_PRINCIPAIS = [
  'Estampagem',
  'Repuxo/Embutimento',
  'Usinagem',
  'Conformação de tubo',
  'Soldagem',
  'Fundição',
  'Injeção plástica',
  'Montagem',
  'Outros',
] as const;
export type ProcessoPrincipalDTO = (typeof PROCESSOS_PRINCIPAIS)[number];

export interface SecaoProdutoDTO {
  descritivoTecnicoExistente: boolean | null;
  descritivoTecnicoDisponivel: boolean | null;
  descritivoTecnicoNaoAplica: boolean | null;
  desenho2dExistente: boolean | null;
  desenho2dDisponivel: boolean | null;
  desenho2dNaoAplica: boolean | null;
  desenho3dExistente: boolean | null;
  desenho3dDisponivel: boolean | null;
  desenho3dNaoAplica: boolean | null;
  desenhoInterfacesExistente: boolean | null;
  desenhoInterfacesDisponivel: boolean | null;
  desenhoInterfacesNaoAplica: boolean | null;
  normasTecnicasExistente: boolean | null;
  normasTecnicasDisponivel: boolean | null;
  normasTecnicasNaoAplica: boolean | null;
  requisitosClienteExistente: boolean | null;
  requisitosClienteDisponivel: boolean | null;
  requisitosClienteNaoAplica: boolean | null;
  requisitosGarantiaExistente: boolean | null;
  requisitosGarantiaDisponivel: boolean | null;
  requisitosGarantiaNaoAplica: boolean | null;
  /** Caminho de pasta (rede/local) ou URL onde ficam as evidências de cada item do checklist. */
  descritivoTecnicoLink: string | null;
  desenho2dLink: string | null;
  desenho3dLink: string | null;
  desenhoInterfacesLink: string | null;
  normasTecnicasLink: string | null;
  requisitosClienteLink: string | null;
  requisitosGarantiaLink: string | null;
  escopoTecnico: string | null;
  riscosProjeto: string | null;
  premissasProjeto: string | null;
  recursosProjeto: string | null;
  restricoesProjeto: string | null;
  infoComplementar: string | null;
  prazoPrototipoDias: number | null;
  /** A peça é parecida com itens já existentes: a Eng. de Processo puxa as operações deles. */
  itemSimilar: boolean | null;
  /** Itens similares indicados pela Eng. de Produto. */
  itensSimilares: ItemSimilarDTO[];
  /** Alta, Média ou Baixa (avaliada pela Engenharia de Produto). */
  complexidade: string | null;
  /** Um de `MATERIAIS_PRINCIPAIS` (ou `null`). */
  materialPrincipal: string | null;
  /** Um de `PROCESSOS_PRINCIPAIS` (ou `null`). */
  processoPrincipal: string | null;
  /** Estrutura do produto em árvore, em lista plana com o pai antes dos filhos. */
  estrutura: NoEstruturaDTO[];
  investimentos: InvestimentoDTO[];
  atualizadoEm: string | null;
  /** Versão lida (gravação otimista): devolvida em `versaoEsperada` ao salvar. */
  versao: number;
}

/** Item já existente parecido com um produto da AV. */
export interface ItemSimilarDTO {
  texto: string;
  /** Chave do desenho da AV (`DesenhoDaAvDTO.chave`) a que se refere; `null` = todos ou não informado. */
  desenho: string | null;
}

/**
 * Campos ausentes que saíram da tela na 0.24.0 (descritivo, desenho 2D, interfaces, garantia, links das evidências,
 * recursos, prazo do protótipo, complexidade, material e processo principal) mantêm o valor já guardado.
 */
export interface AtualizarSecaoProdutoEntrada {
  avId: string;
  /** Versão que a tela leu; se outro usuário gravou depois, o salvamento é recusado. */
  versaoEsperada?: number | null;
  descritivoTecnicoExistente?: boolean | null;
  descritivoTecnicoDisponivel?: boolean | null;
  descritivoTecnicoNaoAplica?: boolean | null;
  desenho2dExistente?: boolean | null;
  desenho2dDisponivel?: boolean | null;
  desenho2dNaoAplica?: boolean | null;
  desenho3dExistente?: boolean | null;
  desenho3dDisponivel?: boolean | null;
  desenho3dNaoAplica?: boolean | null;
  desenhoInterfacesExistente?: boolean | null;
  desenhoInterfacesDisponivel?: boolean | null;
  desenhoInterfacesNaoAplica?: boolean | null;
  normasTecnicasExistente?: boolean | null;
  normasTecnicasDisponivel?: boolean | null;
  normasTecnicasNaoAplica?: boolean | null;
  requisitosClienteExistente?: boolean | null;
  requisitosClienteDisponivel?: boolean | null;
  requisitosClienteNaoAplica?: boolean | null;
  requisitosGarantiaExistente?: boolean | null;
  requisitosGarantiaDisponivel?: boolean | null;
  requisitosGarantiaNaoAplica?: boolean | null;
  descritivoTecnicoLink?: string | null;
  desenho2dLink?: string | null;
  desenho3dLink?: string | null;
  desenhoInterfacesLink?: string | null;
  normasTecnicasLink?: string | null;
  requisitosClienteLink?: string | null;
  requisitosGarantiaLink?: string | null;
  escopoTecnico?: string | null;
  riscosProjeto?: string | null;
  premissasProjeto?: string | null;
  recursosProjeto?: string | null;
  restricoesProjeto?: string | null;
  infoComplementar?: string | null;
  prazoPrototipoDias?: number | null;
  itemSimilar?: boolean | null;
  itensSimilares?: ItemSimilarDTO[];
  complexidade?: string | null;
  materialPrincipal?: string | null;
  processoPrincipal?: string | null;
  estrutura: NoEstruturaEntrada[];
  investimentos: InvestimentoEntrada[];
}

// --- Eng. Processo (formato do "Descritivo de Processo": blocos por peça, operações com investimentos) ---

export const CATEGORIAS_INVESTIMENTO_OPERACAO = ['acessorios', 'ferramental', 'maquina', 'dispositivo'] as const;
export type CategoriaInvestimentoOperacaoDTO = (typeof CATEGORIAS_INVESTIMENTO_OPERACAO)[number];

export const PAGADORES_INVESTIMENTO = ['ferkoda', 'cliente'] as const;
export type PagadorInvestimentoDTO = (typeof PAGADORES_INVESTIMENTO)[number];

/**
 * De onde veio a eficiência da operação: `safer` (eficiência de custo vigente), `manual` (digitada) ou `padrao`
 * (65%: o SAFER não tem valor robusto para a máquina — sem valor, zero ou máquina que ele não conhece).
 */
export type OrigemEficienciaDTO = 'safer' | 'manual' | 'padrao';

/** De onde veio a pç/h: `maquina` = padrão da máquina no SAFER, `folha` = folha de processo de um item no SAFER,
 * `template`, `av` = outra AV, `ia` ou `manual` (digitada). */
export const ORIGENS_PECAS_HORA = ['manual', 'maquina', 'folha', 'template', 'av', 'ia'] as const;
export type OrigemPecasHoraDTO = (typeof ORIGENS_PECAS_HORA)[number];

/** Bloco da peça principal / montagem final. */
export const BLOCO_PROCESSO_RAIZ = 'raiz';

/** Investimento de uma categoria dentro da operação. Valor `null` = existente. */
export interface InvestimentoOperacaoDTO {
  valor: number | null;
  descricao: string | null;
  pagoPor: PagadorInvestimentoDTO | null;
}

export interface OperacaoDTO {
  id: string;
  /** Bloco (peça): `raiz` ou a chave do conjunto/componente da Estrutura de Produto. */
  bloco: string;
  descricao: string;
  maquina: string | null;
  setor: string | null;
  /** Mão de obra indireta (rateio): sem máquina/pç/h obrigatórias, fora do PCP e do Mapa de Custo. */
  indireta: boolean;
  qtdeOperadores: number | null;
  /** Peças por hora a 100%. */
  pecasHora: number | null;
  pecasHoraOrigem: OrigemPecasHoraDTO | null;
  /** Referência da pç/h (ex.: "OEE vigente 07/2026", "AV 26-012"). */
  pecasHoraReferencia: string | null;
  /** Eficiência em % (ex.: 72,87). */
  eficiencia: number | null;
  eficienciaOrigem: OrigemEficienciaDTO | null;
  /** ISO da leitura no SAFER. */
  eficienciaLidaEm: string | null;
  investimentos: Record<CategoriaInvestimentoOperacaoDTO, InvestimentoOperacaoDTO>;
  /** Croqui da operação como data URL (PNG, JPEG ou WEBP). */
  croqui: string | null;
}

export interface OperacaoEntrada {
  descricao: string;
  maquina?: string | null;
  pecasHora?: number | null;
  pecasHoraOrigem?: OrigemPecasHoraDTO | null;
  pecasHoraReferencia?: string | null;
  bloco?: string | null;
  setor?: string | null;
  indireta?: boolean;
  qtdeOperadores?: number | null;
  eficiencia?: number | null;
  eficienciaOrigem?: OrigemEficienciaDTO | null;
  eficienciaLidaEm?: string | null;
  investimentos?: Partial<Record<CategoriaInvestimentoOperacaoDTO, Partial<InvestimentoOperacaoDTO> | null>> | null;
  croqui?: string | null;
}

export interface BlocoProcessoDTO {
  chave: string;
  /** Código interno Ferkoda da peça (o código do cliente vem da AV ou da Estrutura de Produto). */
  codigoFerkoda: string | null;
  /** Croqui antigo da peça (antes do croqui por operação); mantido só para não perder dados. */
  croqui: string | null;
  /** De onde veio a sequência (ex.: "Item SUPORTE D27651 (SAFER, 18/11/2026)"). */
  baseOrigem: string | null;
}

export type BlocoProcessoEntrada = BlocoProcessoDTO;

export interface SecaoProcessoDTO {
  prazoProducaoDias: number | null;
  /** Layout da fábrica (bloco da Eng. Processo): "Sem alterações significativas" declarado. */
  layoutSemAlteracoes: boolean;
  /** Blocos com dados próprios (código Ferkoda, croqui, origem). */
  blocos: BlocoProcessoDTO[];
  /** Sequência de operações de todos os blocos, na ordem em que acontecem dentro de cada bloco. */
  operacoes: OperacaoDTO[];
  /** Investimentos por categoria do formato anterior (antes dos investimentos por operação). */
  investimentos: InvestimentoDTO[];
  /**
   * Investimentos das operações somados por categoria e por quem paga (Ferkoda → capex, Cliente → cliente).
   * Só leitura: é o que entra no Resumo e nos relatórios.
   */
  investimentosPorOperacao: InvestimentoDTO[];
  atualizadoEm: string | null;
  /** Versão lida (gravação otimista): devolvida em `versaoEsperada` ao salvar. */
  versao: number;
}

export interface AtualizarSecaoProcessoEntrada {
  avId: string;
  /** Versão que a tela leu; se outro usuário gravou depois, o salvamento é recusado. */
  versaoEsperada?: number | null;
  prazoProducaoDias?: number | null;
  /** Ausente = não declarado. */
  layoutSemAlteracoes?: boolean;
  blocos?: BlocoProcessoEntrada[];
  operacoes: OperacaoEntrada[];
  /** Investimentos do formato anterior que continuam valendo (lista vazia descarta). */
  investimentos: InvestimentoEntrada[];
}

// --- SAFER (consulta só leitura aos bancos Access da fábrica) ---

/** Onde ficam os bancos do SAFER (administrador define em Configurações das AVs). */
export interface SaferConfigDTO {
  /** bdFolhaProcesso.mdb: folhas de processo, máquinas e eficiências. */
  arquivoFolhaProcesso: string | null;
  /** bdProduto.mdb: cadastro de produtos (código do cliente). */
  arquivoProdutos: string | null;
}

/** Item com folha de processo no SAFER. */
export interface ItemSaferDTO {
  cliente: string;
  codigo: string;
  descricao: string | null;
  codigoCliente: string | null;
  quantidadeOperacoes: number;
  /** ISO da última alteração da folha de processo. */
  alteradoEm: string | null;
}

/** Item de uma AV anterior do app com sequência de operações. */
export interface ItemSimilarAvDTO {
  avId: string;
  numero: string;
  cliente: string | null;
  descricao: string;
  bloco: string;
  /** Rótulo do bloco (código do componente ou "Peça principal"). */
  rotuloBloco: string;
  operacoes: OperacaoEntrada[];
  atualizadoEm: string | null;
}

export interface BuscaItemSimilarDTO {
  safer: ItemSaferDTO[];
  /** Mensagem quando o SAFER não pôde ser consultado (a busca nas AVs continua valendo). */
  erroSafer: string | null;
  avs: ItemSimilarAvDTO[];
}

/** Sugestão do campo "Template item similar", mostrada como "CÓDIGO - Descrição". */
export interface SugestaoItemDTO {
  origem: 'safer' | 'av';
  /** Código curto (ex.: D23295 ou A33127702). */
  codigo: string;
  descricao: string;
  /** Cliente do item (SAFER) ou da AV. */
  cliente: string | null;
  /** Código do cliente (cadastro de produtos do SAFER), para achar o item por ele também. */
  codigoCliente: string | null;
  quantidadeOperacoes: number;
  /** SAFER: código completo da folha de processo (ex.: "VENTURI D23295"), para carregar o roteiro. */
  codigoSafer: string | null;
  /** AV anterior: a peça e as operações dela. */
  av: ItemSimilarAvDTO | null;
}

export interface SugestoesItemSimilarDTO {
  safer: SugestaoItemDTO[];
  /** Mensagem quando o SAFER não pôde ser lido (as sugestões das AVs continuam). */
  erroSafer: string | null;
  avs: SugestaoItemDTO[];
}

export interface BuscarItemSimilarEntrada {
  termo: string;
  /** AV aberta (fica fora do resultado). */
  avId?: string | null;
}

export interface RoteiroSaferDTO {
  item: ItemSaferDTO;
  /** Operações já no formato da AV (eficiência do SAFER preenchida quando a máquina tem). */
  operacoes: OperacaoEntrada[];
  /** ISO da leitura. */
  lidoEm: string;
}

/** Dados de uma máquina no SAFER (tabela de OEE vigente), para preencher a operação. */
export interface EficienciaMaquinaDTO {
  /** Máquina como veio na pergunta. */
  maquina: string;
  /** Máquina como está no SAFER; `null` quando o SAFER não a conhece. */
  maquinaSafer: string | null;
  /** Peças por hora padrão da máquina (a 100%); `null` sem valor no SAFER. */
  pecasHora: number | null;
  /** Eficiência em %: a de custo do SAFER, ou 65 quando ela não é robusta. */
  eficiencia: number;
  /** `safer` ou `padrao` (65%). */
  eficienciaOrigem: 'safer' | 'padrao';
  /** Mês de referência (AAAA-MM); `null` quando o SAFER não conhece a máquina. */
  referencia: string | null;
}

// --- Anexos (desenhos, PDFs, fotos) ---

export interface AnexoAvDTO {
  id: string;
  secao: AreaAvDTO;
  /** Chave do desenho (código) a que o arquivo pertence; vazio = a AV, o conjunto ou ainda sem código definido. */
  desenho: string;
  nomeArquivo: string;
  tipoMime: string | null;
  tamanhoBytes: number;
  criadoEm: string;
  criadoPor: string | null;
}

export interface ConteudoAnexoDTO {
  nomeArquivo: string;
  tipoMime: string | null;
  base64: string;
}

/** Clonar de AV anterior: copia os anexos de uma seção da origem para a mesma seção do destino. */
export interface CopiarAnexosDeOutraAvEntrada {
  avIdDestino: string;
  avIdOrigem: string;
  secao: AreaAvDTO;
}

export interface SelecionarEAnexarEntrada {
  avId: string;
  secao: AreaAvDTO;
  /** Código a que os arquivos pertencem; ausente = a AV. */
  desenho?: string;
}

/** Indica o código de um desenho já anexado. */
export interface DefinirDesenhoDoAnexoEntrada {
  anexoId: string;
  desenho: string;
}

// --- Dados de exemplo ---

export interface GerarAvsExemploSaida {
  criadas: number;
  /** `true` quando já havia AVs de exemplo e nada foi criado. */
  jaExistiam: boolean;
}

// --- Templates (sequências reutilizáveis) ---

export const TIPOS_TEMPLATE_AV = ['operacoes', 'custo_processo'] as const;
export type TipoTemplateAvDTO = (typeof TIPOS_TEMPLATE_AV)[number];

export type TemplateAvEntrada =
  | { tipo: 'operacoes'; nome: string; itens: OperacaoEntrada[] }
  | { tipo: 'custo_processo'; nome: string; itens: ItemCustoProcessoEntrada[] };

export type TemplateAvDTO = { id: string; nome: string; criadoEm: string } & (
  | { tipo: 'operacoes'; itens: OperacaoEntrada[] }
  | { tipo: 'custo_processo'; itens: ItemCustoProcessoEntrada[] }
);

// --- Grupos de AVs ---

export interface AvDoGrupoDTO {
  id: string;
  numero: string;
  cliente: string | null;
  descricao: string;
  etapaAtual: EtapaAvDTO;
}

export interface GrupoAvDTO {
  id: string;
  nome: string;
  criadoEm: string;
  avs: AvDoGrupoDTO[];
}

/** Cria o grupo e, de uma vez, `quantidade` AVs novas e vazias já vinculadas a ele. */
export interface CriarGrupoAvEntrada {
  /** Descrição do grupo, ex.: "AVs Projeto Chaplin - Whirlpool". */
  nome: string;
  quantidade: number;
}

export const QUANTIDADE_MINIMA_DO_GRUPO = 2;
export const QUANTIDADE_MAXIMA_DO_GRUPO = 50;

/** O que dá para replicar da AV aberta para as demais do grupo. */
export const SECOES_APLICAVEIS_AO_GRUPO = ['comercial', 'equipe'] as const;
export type SecaoAplicavelAoGrupoDTO = (typeof SECOES_APLICAVEIS_AO_GRUPO)[number];

export interface AplicarAoGrupoEntrada {
  avId: string;
  secao: SecaoAplicavelAoGrupoDTO;
}

export interface AplicarAoGrupoSaida {
  aplicadas: number;
  ignoradas: { numero: string; motivo: string }[];
}

// --- Contatos da AV ---

export interface ContatoAvDTO {
  id: string;
  nome: string;
  area: string | null;
  telefone: string | null;
  email: string | null;
}

export interface ContatoAvEntrada {
  nome: string;
  area?: string | null;
  telefone?: string | null;
  email?: string | null;
}

export interface SalvarContatosAvEntrada {
  avId: string;
  /** Substitui a lista inteira, na ordem enviada. */
  contatos: ContatoAvEntrada[];
}

// --- PCP: carga de máquina, custos logísticos e observações ---

/**
 * Carga de máquina numa operação, na unidade da operação (ex.: placas na fundição). A carga futura não é
 * gravada: a tela calcula volume anual ÷ 12 ÷ conversão.
 */
export interface CargaMaquinaDTO {
  id: string;
  operacao: string;
  maquina: string | null;
  /** Unidades da operação por hora. */
  pecasHora: number | null;
  /** Peças do produto final por unidade da operação (1 = mesma unidade). */
  conversao: number;
  /** Carga atual da máquina, em unidades da operação por mês. */
  cargaAtualPecas: number | null;
  /** Eficiência própria do PCP (%); nula = a da Eng. Processo (ou 100%). */
  eficiencia: number | null;
  /** OEE vigente da máquina no SAFER gravado na linha (%); vence a eficiência da Eng. Processo. */
  oeeVigente: number | null;
  /** Mês do OEE vigente (AAAA-MM). */
  oeeVigenteReferencia: string | null;
}

export interface CargaMaquinaEntrada {
  operacao: string;
  maquina?: string | null;
  pecasHora?: number | null;
  conversao?: number | null;
  cargaAtualPecas?: number | null;
  /** Eficiência própria do PCP (%), maior que zero e no máximo 150; vazia = referência. */
  eficiencia?: number | null;
  /** OEE vigente da máquina no SAFER lido pela tela (%). */
  oeeVigente?: number | null;
  /** Mês do OEE vigente (AAAA-MM). */
  oeeVigenteReferencia?: string | null;
}

export interface CustoLogisticoDTO {
  id: string;
  descricao: string;
  valor: number | null;
}

export interface CustoLogisticoEntrada {
  descricao: string;
  valor?: number | null;
}

/** Declarações "Sem alterações significativas" do PCP: cada uma libera o bloco sem conteúdo. */
export interface DeclaracoesPcpDTO {
  custosSemAlteracoes: boolean;
  observacoesSemAlteracoes: boolean;
}

export interface SecaoPcpDTO extends DeclaracoesPcpDTO {
  observacoes: string | null;
  cargas: CargaMaquinaDTO[];
  custos: CustoLogisticoDTO[];
  atualizadoEm: string | null;
  /** Versão lida (gravação otimista): devolvida em `versaoEsperada` ao salvar. */
  versao: number;
  /**
   * Máquinas acima de 3 turnos avisadas à equipe NESTE salvamento (estouro novo); vazio no obter e quando
   * não houve aviso.
   */
  estourosAvisadosAgora: string[];
}

export interface AtualizarSecaoPcpEntrada {
  avId: string;
  /** Versão que a tela leu; se outro usuário gravou depois, o salvamento é recusado. */
  versaoEsperada?: number | null;
  observacoes?: string | null;
  cargas: CargaMaquinaEntrada[];
  custos: CustoLogisticoEntrada[];
  custosSemAlteracoes?: boolean;
  observacoesSemAlteracoes?: boolean;
}

// --- Relatório das AVs (também é a base do que a IA enxerga sobre as AVs) ---

export type SituacaoAvDTO = 'em_andamento' | 'concluida' | 'declinada' | 'excluida';

/** Dias úteis que cada área da AV tem para preencher a sua aba (1 a 30). */
/** Onde o app cria a pasta de cada AV nova (administrador define em Configurações). */
export interface PastaConfigDTO {
  pastaRaiz: string | null;
}

export interface ItemDaPastaDTO {
  caminhoRelativo: string;
  nome: string;
  ehPasta: boolean;
  tamanhoBytes: number | null;
  modificadoEm: string;
  profundidade: number;
}

/** Proposta Ferkoda de design (aba Produto): alteração do desenho do cliente, com aprovação do Comercial. */
export type StatusPropostaDesignDTO = 'rascunho' | 'pendente' | 'aprovada' | 'reprovada';

export interface PropostaDesignDTO {
  /** O desenho do cliente foi alterado (há proposta Ferkoda)? */
  haProposta: boolean;
  justificativa: string | null;
  status: StatusPropostaDesignDTO;
  enviadaEm: string | null;
  enviadaPorNome: string | null;
  decididaEm: string | null;
  decididaPorNome: string | null;
  motivoReprovacao: string | null;
  /** A Eng. Produto aceitou o desenho do cliente como veio (exclusivo com a proposta; libera o bloco Desenhos). */
  desenhoAceito: boolean;
  desenhoAceitoEm: string | null;
  desenhoAceitoPorNome: string | null;
}

/** Desenho da AV: um por item (múltiplos itens), o do conjunto e um por componente (conjunto), ou um só (item único). */
export interface DesenhoDaAvDTO {
  /** Vazio para a AV de item único e para o próprio conjunto. */
  chave: string;
  papel: 'unico' | 'item' | 'conjunto' | 'componente';
  codigo: string | null;
  descricao: string;
  /** Aceite do desenho do cliente e proposta Ferkoda deste código. */
  proposta: PropostaDesignDTO;
}

export interface EnviarPropostaDesignEntrada {
  avId: string;
  /** Chave do desenho; ausente = o da AV. */
  desenho?: string;
}

export interface SalvarPropostaDesignEntrada {
  avId: string;
  /** Chave do desenho; ausente = o da AV. */
  desenho?: string;
  haProposta: boolean;
  justificativa?: string | null;
  /** Aceite do desenho do cliente; ausente = não mexe. */
  desenhoAceito?: boolean;
}

export interface DecidirPropostaDesignEntrada {
  avId: string;
  /** Chave do desenho; ausente = o da AV. */
  desenho?: string;
  aprovar: boolean;
  /** Obrigatório para reprovar. */
  motivo?: string | null;
}

/** Documento recebido do cliente, na subpasta Comercial da pasta da AV. */
/** Resultado de "Salvar anexos na pasta": cópias gravadas em `Anexos\<área>` e o que falhou. */
export interface AnexosSalvosNaPastaDTO {
  pasta: string;
  salvos: number;
  falhas: { nome: string; motivo: string }[];
}

export interface DocumentoDoClienteDTO {
  nome: string;
  /** Relativo à pasta da AV (para abrir com `abrirDaPasta`). */
  caminhoRelativo: string;
  tamanhoBytes: number;
  modificadoEm: string;
}

/** Sem `arquivos`, abre o diálogo de arquivos; com eles, grava o conteúdo arrastado para a tela. */
export interface AnexarDocumentosEntrada {
  avId: string;
  arquivos?: { nome: string; base64: string }[];
}

/** Conteúdo da pasta da AV para o visualizador. */
export interface ConteudoDaPastaDTO {
  pasta: string | null;
  /** `false`: sem pasta ou a pasta sumiu/está inacessível. */
  existe: boolean;
  itens: ItemDaPastaDTO[];
  /** Mais de 500 itens: a lista foi cortada. */
  limitado: boolean;
}

/** Parâmetros do cálculo de turnos do PCP (administrador ajusta em Configurações). */
export interface CapacidadeConfigDTO {
  horasPorTurno: number;
  diasProdutivosMes: number;
}

export interface PrazosConfigDTO {
  produto: number;
  processo: number;
  pcp: number;
  custo: number;
}

/** Situação do prazo da área atual da AV (só prazos em aberto). */
export type SituacaoPrazoAreaDTO = 'no_prazo' | 'vencendo' | 'atrasada';

/** Pontualidade de uma área nos últimos 90 dias. */
export interface EntregasPorAreaDTO {
  area: string;
  entregues: number;
  noPrazo: number;
  /** 0 a 100. */
  percentualNoPrazo: number;
  /** Média de dias úteis entre a chegada da etapa e a entrega. */
  mediaDiasUteis: number;
}

export interface LinhaRelatorioAvDTO {
  id: string;
  numero: string;
  cliente: string | null;
  descricao: string;
  grupo: string | null;
  etapa: string;
  etapaChave: string;
  situacao: SituacaoAvDTO;
  /** ISO da criação da AV. */
  abertaEm: string;
  /** Prazo para a AV (data do cliente); `null` se não informado. */
  prazo: string | null;
  /** Em andamento e com o prazo já vencido. */
  atrasada: boolean;
  /** Dias parada na etapa atual (desde a última mudança de etapa ou, sem histórico, desde a abertura). */
  diasNaEtapa: number;
  /** Quem responde pela área da etapa atual; `null` em etapas finais ou sem responsável. */
  responsavelDaEtapa: string | null;
  familia: string | null;
  linha: string | null;
  complexidade: string | null;
  volumeAnual: number | null;
  /** Soma dos investimentos de Eng. Produto e Eng. Processo (R$). */
  investimentoTotal: number;
  /** Soma dos custos do Mapa de Custo (materiais + mão de obra), por peça (R$). */
  custoPorPeca: number;
  /** Área com prazo em aberto (rótulo, ex.: "Eng. Produto"); `null` fora das etapas 2 a 5. */
  areaComPrazo: string | null;
  /** Data-limite (AAAA-MM-DD) do prazo da área em aberto. */
  prazoArea: string | null;
  situacaoPrazoArea: SituacaoPrazoAreaDTO | null;
  /** Dias úteis de atraso do prazo da área (0 se não atrasado). */
  diasUteisDeAtraso: number;
}

// --- Verificação da AV por similares e SAFER (0.16.0) ---

/** Seções da AV que passam por verificação por regra. */
export const SECOES_VERIFICADAS = ['produto', 'processo', 'pcp', 'custo'] as const;
export type SecaoVerificadaDTO = (typeof SECOES_VERIFICADAS)[number];

export interface JustificativaDoAlertaDTO {
  motivo: string;
  /** Nome de quem justificou (`null` se o usuário não está mais ativo). */
  por: string | null;
  /** ISO 8601. */
  em: string;
}

export interface AlertaDTO {
  /** Regra + alvo (estável entre salvamentos). */
  chave: string;
  secao: SecaoVerificadaDTO;
  regra: string;
  /** Só `atencao` exige justificativa para avançar. */
  gravidade: 'atencao' | 'info';
  mensagem: string;
  alvo: string | null;
  /** Números das AVs similares usadas na comparação, ou "SAFER". */
  referencias: string[];
  /** Impressão dos valores medidos; devolvida ao justificar. */
  assinatura: string;
  /** Justificativa válida (mesma chave e mesma assinatura), ou `null`. */
  justificativa: JustificativaDoAlertaDTO | null;
}

export interface SimilarDTO {
  avId: string;
  numero: string;
  descricao: string;
  pontos: number;
  /** Por que é parecida ("mesma família", "item similar indicado"…). */
  motivos: string[];
}

export interface VerificacaoAvDTO {
  avId: string;
  alertas: AlertaDTO[];
  /** As AVs mais parecidas (até 5), em qualquer etapa. */
  similares: SimilarDTO[];
  /** Quantas similares serviram de referência em cada seção (só as que já passaram da etapa). */
  referenciasPorSecao: Record<SecaoVerificadaDTO, number>;
  /** `false` quando o SAFER não respondeu: as regras dele não rodaram. */
  saferDisponivel: boolean;
}

export interface VerificarAvEntrada {
  avId: string;
  /** Só os alertas desta seção; sem ela, todas. */
  secao?: SecaoVerificadaDTO;
}

/** Um alerta justificado: a chave e a assinatura são as que a verificação devolveu. */
export interface ItemJustificativaEntrada {
  chave: string;
  assinatura: string;
  /** De 5 a 500 caracteres. */
  motivo: string;
}

export interface JustificarAlertasEntrada {
  avId: string;
  /** De 1 a 100 alertas. */
  itens: ItemJustificativaEntrada[];
}

/** Tolerâncias das verificações por regra (Configurações das AVs, só administrador altera). */
export interface ConfigVerificacaoDTO {
  /** Faixa de pç/h em torno da mediana das similares, em % (padrão 40). */
  toleranciaPecasHoraPct: number;
  /** Diferença aceita entre a eficiência e a do SAFER, em p.p. (padrão 10). */
  diferencaEficienciaPp: number;
  /** Faixa do custo unitário de material e das taxas, em % (padrão 25). */
  toleranciaMaterialPct: number;
  /** Faixa do custo total por peça, em % (padrão 50). */
  toleranciaCustoTotalPct: number;
  /** Mínimo de AVs similares para as comparações estatísticas (padrão 3). */
  minimoReferencias: number;
  /** % das similares que precisam ter um item para a falta dele virar alerta (padrão 60). */
  presencaMinimaPct: number;
}

/** Limite da chave de um alerta no canal de justificativa (chaves maiores viram hash). */
export const TAMANHO_MAXIMO_CHAVE_ALERTA = 300;
/** Limite da assinatura de um alerta no canal de justificativa (assinaturas maiores viram hash). */
export const TAMANHO_MAXIMO_ASSINATURA_ALERTA = 2000;

/** Uma justificativa gravada (registro do Resumo): vale como histórico mesmo se o alerta não aparecer mais. */
export interface AlertaJustificadoDTO {
  chave: string;
  secao: SecaoVerificadaDTO;
  /** Texto do alerta quando foi justificado. */
  mensagem: string;
  motivo: string;
  /** Nome de quem justificou; `null` se o usuário não está mais ativo. */
  por: string | null;
  /** Instante ISO. */
  em: string;
}

// --- Contexto para as sugestões com IA (0.17.0) ---
// Só o necessário para sugerir: nada de contatos, nomes de pessoas, pastas, links, anexos ou croquis.

/** Abas que recebem "Sugerir com IA". O PCP não entra: as cargas vêm das operações da Eng. Processo. */
export const SECOES_COM_SUGESTAO = ['produto', 'processo', 'custo'] as const;
export type SecaoComSugestaoDTO = (typeof SECOES_COM_SUGESTAO)[number];

/** Dados da AV que ajudam a sugerir (sem cliente, contatos nem responsáveis). */
export interface AvParaSugestaoDTO {
  numero: string;
  descricao: string;
  familia: string | null;
  linha: string | null;
  programa: string | null;
  volumeAnual: number | null;
  complexidade: string | null;
  materialPrincipal: string | null;
  processoPrincipal: string | null;
}

/** Item da estrutura com o pai pela posição na lista (`pai` = índice de outro item, ou `null` na raiz). */
export interface NoParaSugestaoDTO {
  ref: number;
  pai: number | null;
  tipo: TipoNoEstruturaDTO;
  codigo: string | null;
  descricao: string;
  quantidade: number | null;
  unidade: string | null;
}

export interface ProdutoParaSugestaoDTO {
  escopoTecnico: string | null;
  riscosProjeto: string | null;
  premissasProjeto: string | null;
  restricoesProjeto: string | null;
  estrutura: NoParaSugestaoDTO[];
}

/** Peça (bloco) da Eng. Processo: `chave` é a mesma dos blocos da tela (`raiz`, `cod:…` ou `desc:…`). */
export interface PecaParaSugestaoDTO {
  chave: string;
  tipo: 'raiz' | 'conjunto' | 'componente';
  codigo: string | null;
  descricao: string;
}

export interface OperacaoParaSugestaoDTO {
  /** Descrição da peça (bloco) a que a operação pertence. */
  peca: string;
  descricao: string;
  maquina: string | null;
  setor: string | null;
  qtdeOperadores: number | null;
  pecasHora: number | null;
  /** Só quando verdadeiro: mão de obra indireta (rateio), sem máquina nem pç/h a sugerir. */
  indireta?: true;
}

export interface MaterialParaSugestaoDTO {
  secao: SecaoCustoMaterialDTO;
  codigoItem: string | null;
  descricao: string;
  qtdeBruta: number | null;
  qtdeNet: number | null;
  unidadeMedida: string | null;
}

export interface ProcessoCustoParaSugestaoDTO {
  processo: string | null;
  maquina: string | null;
  qtdeColaboradores: number | null;
  taxaMod: number | null;
  taxaMoi: number | null;
  taxaGgf: number | null;
}

export interface CustoParaSugestaoDTO {
  materiais: MaterialParaSugestaoDTO[];
  processo: ProcessoCustoParaSugestaoDTO[];
}

/** Uma AV parecida, com a mesma seção gravada. */
export interface SimilarParaSugestaoDTO {
  numero: string;
  motivos: string[];
  av: AvParaSugestaoDTO;
  produto: ProdutoParaSugestaoDTO | null;
  processo: OperacaoParaSugestaoDTO[] | null;
  custo: CustoParaSugestaoDTO | null;
}

export interface ContextoDeSugestaoAvDTO {
  secao: SecaoComSugestaoDTO;
  av: AvParaSugestaoDTO;
  /** Seção Produto gravada desta AV (na sugestão de Processo e de Custo, serve para conhecer a estrutura). */
  produto: ProdutoParaSugestaoDTO;
  /** Peças (blocos) da Eng. Processo desta AV, na ordem da tela. */
  pecas: PecaParaSugestaoDTO[];
  /** Operações já gravadas desta AV. */
  processo: OperacaoParaSugestaoDTO[];
  /** Custo já gravado desta AV (só na sugestão de Custo). */
  custo: CustoParaSugestaoDTO | null;
  /** Até 5 AVs parecidas que já passaram da etapa e têm a seção gravada, da mais parecida para a menos. */
  similares: SimilarParaSugestaoDTO[];
  /** Nomes já usados no app (máquinas, operações, materiais), para a IA preferir os existentes. */
  catalogo: CatalogoCustoDTO;
}
