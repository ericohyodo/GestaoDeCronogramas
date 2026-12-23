import type { AparenciaDTO } from './aparencia.contrato';
import type { EstadoApresentacaoDTO } from './apresentacao.contrato';
import type {
  AppAbertoDTO,
  EstadoDaAtualizacaoDTO,
  SolicitarFechamentoEntrada,
} from './atualizacao.contrato';
import type {
  CaixaDeMensagensDTO,
  ConteudoDaImagemDTO,
  ConversaDoChatDTO,
  EnviarMensagemEntrada,
  MarcarConversaLidaEntrada,
  MensagemDTO,
  ObterConversaEntrada,
} from './mensagens.contrato';
import type {
  CaixaDeNotificacoesDTO,
  ListarNotificacoesEntrada,
  PaginaDeNotificacoesDTO,
} from './notificacoes.contrato';
import type { ModelosDeEmailDTO,
  ConteudoDoEmailDTO,
  LogDeEmailsDTO,
  ListarLogDeEmailsEntrada,
  ObterEmailDoLogEntrada,
  EnviarEmailDeTesteEntrada,
  EstadoEmailDTO,
  SalvarConfiguracaoEmailEntrada,
} from './email.contrato';
import type {
  ItemPortfolioDTO,
  ItemPortfolioResumoDTO,
  PortfolioDaAvDTO,
  SalvarChecagemPortfolioEntrada,
  SalvarItemPortfolioEntrada,
} from './portfolio.contrato';
import type {
  AndamentoReporteEntrada,
  ConteudoImagemReporteDTO,
  CriarReporteEntrada,
  ReporteDetalheDTO,
  ReporteResumoDTO,
  StatusReporteDTO,
} from './reportes.contrato';
import type {
  AceitarSdEntrada,
  AnexoSdDTO,
  DevolverSdEntrada,
  SalvarSdEntrada,
  SdDTO,
} from './sds.contrato';
import type {
  AnexoAvDTO,
  AlertaJustificadoDTO,
  ConfigVerificacaoDTO,
  JustificarAlertasEntrada,
  VerificacaoAvDTO,
  VerificarAvEntrada,
  AplicarAoGrupoEntrada,
  AplicarAoGrupoSaida,
  AtualizarComercialEntrada,
  AtualizarEquipeEntrada,
  AtualizarSecaoCustoEntrada,
  ExportacaoExcelDTO,
  ExportarMapaCustoExcelEntrada,
  AtualizarSecaoPcpEntrada,
  AtualizarSecaoProcessoEntrada,
  BuscaItemSimilarDTO,
  BuscarItemSimilarEntrada,
  EficienciaMaquinaDTO,
  RoteiroSaferDTO,
  SaferConfigDTO,
  SugestoesItemSimilarDTO,
  AtualizarSecaoProdutoEntrada,
  AvDetalheDTO,
  InformarEnvioDaPropostaEntrada,
  CenariosMarkupDTO,
  ExcluirAvEntrada,
  ExclusaoAvDTO,
  RestaurarAvEntrada,
  SalvarCenariosMarkupEntrada,
  AvResumoDTO,
  AvancarEtapaEntrada,
  CatalogoCustoDTO,
  ContatoAvDTO,
  ConteudoAnexoDTO,
  CriarAvEntrada,
  CriarGrupoAvEntrada,
  DashboardAvDTO,
  PrazosConfigDTO,
  CapacidadeConfigDTO,
  ConteudoDaPastaDTO,
  PastaConfigDTO,
  EntregasPorAreaDTO,
  DeclinarAvEntrada,
  GerarAvsExemploSaida,
  GrupoAvDTO,
  AlteracaoDeOutroDTO,
  HistoricoAvItemDTO,
  LinhaRelatorioAvDTO,
  AnexarDocumentosEntrada,
  CandidatoDaEquipeDTO,
  DecidirPropostaDesignEntrada,
  DefinirDesenhoDoAnexoEntrada,
  DesenhoDaAvDTO,
  EnviarPropostaDesignEntrada,
  PropostaDesignDTO,
  SalvarPropostaDesignEntrada,
  AnexosSalvosNaPastaDTO,
  DocumentoDoClienteDTO,
  NoEstruturaDTO,
  SalvarEmbalagensEntrada,
  MembroAreaDTO,
  PadraoDaEquipeDTO,
  MeuPerfilAvDTO,
  PerfilAvDTO,
  SalvarContatosAvEntrada,
  SalvarPerfilAvEntrada,
  SecaoCustoDTO,
  SecaoPcpDTO,
  SecaoProcessoDTO,
  SecaoProdutoDTO,
  SelecionarEAnexarEntrada,
  CopiarAnexosDeOutraAvEntrada,
  TemplateAvDTO,
  TemplateAvEntrada,
  TipoTemplateAvDTO,
} from './avs.contrato';
import type {
  AtualizarCronogramaEntrada,
  CriarCronogramaEntrada,
  CronogramaDTO,
} from './cronogramas.contrato';
import type {
  AnaliseArquivadaDTO,
  AnaliseAvsDTO,
  AnaliseCronogramaDTO,
  AnalisePortfolioDTO,
  ConfigurarIaEntrada,
  ConversaDTO,
  ConversarComIaEntrada,
  EscopoIaDTO,
  EstadoIaDTO,
  InstrucoesIaDTO,
  PropostaDeAlteracaoDTO,
  RespostaDoChatDTO,
  ResumoDeAnaliseDTO,
  ResumoDeConversaDTO,
  SalvarInstrucoesIaEntrada,
  UltimaAnaliseEntrada,
  SugerirSecaoAvEntrada,
  SugestoesSecaoAvDTO,
  GastoIaDoMesDTO,
} from './ia.contrato';
import type { ExportacaoPdfDTO } from './impressao.contrato';
import type { PreferenciasDTO, TemaDTO } from './preferencias.contrato';
import type {
  AtualizarResponsavelEntrada,
  CriarResponsavelEntrada,
  ResponsavelDTO,
} from './responsaveis.contrato';
import type { Resultado } from './resultado';
import type {
  ConcluirPrimeiroAcessoEntrada,
  EntrarEntrada,
  PrimeiroAcessoEntrada,
  RedefinirPorCodigoEntrada,
  SessaoDTO,
  SolicitarCodigoEntrada,
  SolicitarCodigoSaida,
  UsuarioDTO,
  UsuarioOnlineDTO,
} from './sessao.contrato';
import type {
  AtualizarFaseEntrada,
  AtualizarTarefaEntrada,
  AtualizarTarefaSaida,
  CopiarEstruturaEntrada,
  CriarFaseEntrada,
  CriarTarefaEntrada,
  DeslocarSucessorasEntrada,
  AjustarDatasDaFaseEntrada,
  EstruturaCronogramaDTO,
  ItemAgendaDTO,
  ReordenarTarefasEntrada,
  TarefaDTO,
} from './tarefas.contrato';
import type {
  AlterarSenhaEntrada,
  AtualizarUsuarioEntrada,
  CriarUsuarioEntrada,
  MeuPerfilDTO,
  SalvarMeuPerfilEntrada,
} from './usuarios.contrato';

/** Formato de `window.api`, exposto pelo preload via contextBridge. */
export interface ApiDesktop {
  /** Modo apresentação: dados fictícios em pasta própria; entrar/sair reinicia o app. */
  apresentacao: {
    obterEstado(): Promise<Resultado<EstadoApresentacaoDTO>>;
    entrar(): Promise<Resultado<null>>;
    sair(): Promise<Resultado<null>>;
  };
  /** Atualização do sistema: pedido de fechamento de todos os apps e a lista de apps abertos. */
  atualizacao: {
    obterEstado(): Promise<Resultado<EstadoDaAtualizacaoDTO>>;
    fecharAgora(): Promise<Resultado<null>>;
    solicitar(entrada: SolicitarFechamentoEntrada): Promise<Resultado<EstadoDaAtualizacaoDTO>>;
    cancelar(): Promise<Resultado<EstadoDaAtualizacaoDTO>>;
    listarAppsAbertos(): Promise<Resultado<AppAbertoDTO[]>>;
  };
  /** Notificações por e-mail: servidor SMTP e teste (só administrador). */
  email: {
    estado(): Promise<Resultado<EstadoEmailDTO>>;
    salvar(entrada: SalvarConfiguracaoEmailEntrada): Promise<Resultado<EstadoEmailDTO>>;
    enviarTeste(entrada: EnviarEmailDeTesteEntrada): Promise<Resultado<null>>;
    obterModelos(): Promise<Resultado<ModelosDeEmailDTO>>;
    salvarModelos(modelos: ModelosDeEmailDTO): Promise<Resultado<ModelosDeEmailDTO>>;
    /** Log de enviados do segmento (admin: todos; demais: só os próprios). */
    listarLog(entrada: ListarLogDeEmailsEntrada): Promise<Resultado<LogDeEmailsDTO>>;
    obterDoLog(entrada: ObterEmailDoLogEntrada): Promise<Resultado<ConteudoDoEmailDTO>>;
  };
  /** Sino da barra superior: só as notificações do usuário logado. */
  notificacoes: {
    obterCaixa(): Promise<Resultado<CaixaDeNotificacoesDTO>>;
    /** Página de notificações: histórico com filtros. */
    listar(entrada: ListarNotificacoesEntrada): Promise<Resultado<PaginaDeNotificacoesDTO>>;
    marcarLida(id: string): Promise<Resultado<CaixaDeNotificacoesDTO>>;
    marcarTodasLidas(): Promise<Resultado<CaixaDeNotificacoesDTO>>;
  };
  /** Chat um a um: só as conversas do usuário logado. */
  mensagens: {
    obterCaixa(): Promise<Resultado<CaixaDeMensagensDTO>>;
    obterConversa(entrada: ObterConversaEntrada): Promise<Resultado<ConversaDoChatDTO>>;
    enviar(entrada: EnviarMensagemEntrada): Promise<Resultado<MensagemDTO>>;
    marcarLida(entrada: MarcarConversaLidaEntrada): Promise<Resultado<null>>;
    obterImagem(id: string): Promise<Resultado<ConteudoDaImagemDTO>>;
  };
  sessao: {
    obter(): Promise<Resultado<SessaoDTO>>;
    entrar(entrada: EntrarEntrada): Promise<Resultado<SessaoDTO>>;
    sair(): Promise<Resultado<SessaoDTO>>;
    /** Batimento periódico: avisa que esta instância do aplicativo continua aberta. */
    presenca(): Promise<Resultado<null>>;
    primeiroAcesso(entrada: PrimeiroAcessoEntrada): Promise<Resultado<SessaoDTO>>;
    /** Usuário criado sem senha: cadastra e-mail, cria a senha e entra. */
    concluirPrimeiroAcesso(entrada: ConcluirPrimeiroAcessoEntrada): Promise<Resultado<SessaoDTO>>;
    solicitarCodigo(entrada: SolicitarCodigoEntrada): Promise<Resultado<SolicitarCodigoSaida>>;
    redefinirPorCodigo(entrada: RedefinirPorCodigoEntrada): Promise<Resultado<SessaoDTO>>;
  };
  usuarios: {
    listar(): Promise<Resultado<UsuarioDTO[]>>;
    listarOnline(): Promise<Resultado<UsuarioOnlineDTO[]>>;
    criar(entrada: CriarUsuarioEntrada): Promise<Resultado<UsuarioDTO>>;
    atualizar(entrada: AtualizarUsuarioEntrada): Promise<Resultado<UsuarioDTO>>;
    alterarSenha(entrada: AlterarSenhaEntrada): Promise<Resultado<null>>;
    excluir(id: string): Promise<Resultado<null>>;
    /** Quem está logado: dados de contato e foto (página "Meu perfil"). */
    obterMeuPerfil(): Promise<Resultado<MeuPerfilDTO>>;
    salvarMeuPerfil(entrada: SalvarMeuPerfilEntrada): Promise<Resultado<MeuPerfilDTO>>;
  };
  responsaveis: {
    listar(): Promise<Resultado<ResponsavelDTO[]>>;
    criar(entrada: CriarResponsavelEntrada): Promise<Resultado<ResponsavelDTO>>;
    atualizar(entrada: AtualizarResponsavelEntrada): Promise<Resultado<ResponsavelDTO>>;
    excluir(id: string): Promise<Resultado<null>>;
  };
  portfolio: {
    /** Itens de portfólio (templates); `apenasAtivos` para a escolha na abertura da AV. */
    listarItens(filtro?: { apenasAtivos?: boolean }): Promise<Resultado<ItemPortfolioResumoDTO[]>>;
    obterItem(id: string): Promise<Resultado<ItemPortfolioDTO>>;
    /** Gestor ou administrador: cria (sem id) ou altera um item. */
    salvarItem(entrada: SalvarItemPortfolioEntrada): Promise<Resultado<ItemPortfolioDTO>>;
    definirAtivo(entrada: { id: string; ativo: boolean }): Promise<Resultado<ItemPortfolioDTO>>;
    /** Abre o seletor de arquivos; `null` quando cancela. */
    anexarDesenho(itemId: string): Promise<Resultado<AnexoAvDTO[] | null>>;
    excluirDesenho(anexoId: string): Promise<Resultado<null>>;
    obterConteudoDesenho(anexoId: string): Promise<Resultado<ConteudoAnexoDTO>>;
    abrirDesenho(anexoId: string): Promise<Resultado<null>>;
    /** Item (template) da AV de portfólio e as conclusões das áreas. */
    obterDaAv(avId: string): Promise<Resultado<PortfolioDaAvDTO>>;
    salvarChecagem(entrada: SalvarChecagemPortfolioEntrada): Promise<Resultado<PortfolioDaAvDTO>>;
    /** Comercial: encerra a AV de portfólio na Proposta Enviada (sem SD). */
    concluirAv(entrada: { avId: string; comentario?: string | null }): Promise<Resultado<AvDetalheDTO>>;
  };
  reportes: {
    /** Qualquer pessoa logada: envia um erro ou sugestão (até 3 prints). */
    criar(entrada: CriarReporteEntrada): Promise<Resultado<{ id: string; numero: number }>>;
    /** Administrador: lista, mais recentes primeiro. */
    listar(filtro?: { status?: StatusReporteDTO }): Promise<Resultado<ReporteResumoDTO[]>>;
    obter(id: string): Promise<Resultado<ReporteDetalheDTO>>;
    /** Administrador: muda o status (dar baixa) ou comenta; tudo vai para o log. */
    registrarAndamento(entrada: AndamentoReporteEntrada): Promise<Resultado<ReporteDetalheDTO>>;
    obterImagem(imagemId: string): Promise<Resultado<ConteudoImagemReporteDTO>>;
  };
  sds: {
    listar(): Promise<Resultado<SdDTO[]>>;
    /** `null` quando a AV ainda não gerou uma SD. */
    obterPorAv(avId: string): Promise<Resultado<SdDTO | null>>;
    obter(id: string): Promise<Resultado<SdDTO>>;
    /** Comercial: data de envio da cotação, nº do PO e observações. */
    salvar(entrada: SalvarSdEntrada): Promise<Resultado<SdDTO>>;
    /** Comercial entrega a SD para a Engenharia (exige data de envio e evidência). */
    abrir(id: string): Promise<Resultado<SdDTO>>;
    /** Gerente de Engenharia / Gestor de Programa: fecha a SD e cria o projeto PRO. */
    aceitar(entrada: AceitarSdEntrada): Promise<Resultado<SdDTO>>;
    devolver(entrada: DevolverSdEntrada): Promise<Resultado<SdDTO>>;
    listarEvidencias(sdId: string): Promise<Resultado<AnexoSdDTO[]>>;
    /** Abre o seletor de arquivos; `null` quando o usuário cancela. */
    anexarEvidencias(sdId: string): Promise<Resultado<AnexoSdDTO[] | null>>;
    /** Abre o arquivo no programa padrão (Outlook, leitor de PDF…). */
    abrirEvidencia(anexoId: string): Promise<Resultado<null>>;
    excluirEvidencia(anexoId: string): Promise<Resultado<null>>;
  };
  avs: {
    listar(): Promise<Resultado<AvResumoDTO[]>>;
    obter(id: string): Promise<Resultado<AvDetalheDTO>>;
    criar(entrada: CriarAvEntrada): Promise<Resultado<AvDetalheDTO>>;
    atualizarComercial(entrada: AtualizarComercialEntrada): Promise<Resultado<AvDetalheDTO>>;
    atualizarEquipe(entrada: AtualizarEquipeEntrada): Promise<Resultado<AvDetalheDTO>>;
    /** Lista simples (id + nome) para preencher os seletores de responsável por área. */
    listarMembros(): Promise<Resultado<MembroAreaDTO[]>>;
    listarCandidatosDaEquipe(): Promise<Resultado<CandidatoDaEquipeDTO[]>>;
    obterEquipePadrao(): Promise<Resultado<PadraoDaEquipeDTO[]>>;
    salvarEquipePadrao(padroes: PadraoDaEquipeDTO[]): Promise<Resultado<PadraoDaEquipeDTO[]>>;
    obterDashboard(): Promise<Resultado<DashboardAvDTO>>;
    /** Dias úteis de cada área da AV. */
    obterPrazosConfig(): Promise<Resultado<PrazosConfigDTO>>;
    /** Pontualidade de cada área nos últimos 90 dias. */
    entregasNoPrazo(): Promise<Resultado<EntregasPorAreaDTO[]>>;
    /** Altera os dias úteis de cada área (administrador). */
    salvarPrazosConfig(entrada: PrazosConfigDTO): Promise<Resultado<PrazosConfigDTO>>;
    /** Horas por turno e dias produtivos por mês do cálculo de turnos do PCP. */
    obterCapacidadeConfig(): Promise<Resultado<CapacidadeConfigDTO>>;
    /** Só administrador. */
    salvarCapacidadeConfig(entrada: CapacidadeConfigDTO): Promise<Resultado<CapacidadeConfigDTO>>;
    /** Pasta raiz onde o app cria a pasta de cada AV nova. */
    obterPastaConfig(): Promise<Resultado<PastaConfigDTO>>;
    /** Só administrador; a pasta precisa existir. */
    salvarPastaConfig(entrada: PastaConfigDTO): Promise<Resultado<PastaConfigDTO>>;
    /** Seletor nativo de pasta; `null` quando cancela. */
    selecionarPastaRaiz(): Promise<Resultado<string | null>>;
    /** Cria a pasta de uma AV que ficou sem ela (Comercial ou administrador). */
    criarPasta(avId: string): Promise<Resultado<AvDetalheDTO>>;
    /** Copia todos os anexos do app (e do Portfólio) para `Anexos\<área>` na pasta da AV; nunca sobrescreve. */
    salvarAnexosNaPasta(avId: string): Promise<Resultado<AnexosSalvosNaPastaDTO>>;
    listarArquivosDaPasta(avId: string): Promise<Resultado<ConteudoDaPastaDTO>>;
    /** Abre a pasta no Explorer (sem caminho) ou um arquivo dela no programa padrão. */
    abrirDaPasta(entrada: { avId: string; caminhoRelativo?: string | null }): Promise<Resultado<null>>;
    listarDocumentosDoCliente(avId: string): Promise<Resultado<DocumentoDoClienteDTO[]>>;
    /** Desenhos da AV por código, com o aceite e a proposta Ferkoda de cada um. */
    listarDesenhos(avId: string): Promise<Resultado<DesenhoDaAvDTO[]>>;
    salvarPropostaDesign(entrada: SalvarPropostaDesignEntrada): Promise<Resultado<PropostaDesignDTO>>;
    enviarPropostaDesign(entrada: EnviarPropostaDesignEntrada): Promise<Resultado<PropostaDesignDTO>>;
    decidirPropostaDesign(entrada: DecidirPropostaDesignEntrada): Promise<Resultado<PropostaDesignDTO>>;
    anexarDocumentosDoCliente(entrada: AnexarDocumentosEntrada): Promise<Resultado<DocumentoDoClienteDTO[]>>;
    avancarEtapa(entrada: AvancarEtapaEntrada): Promise<Resultado<AvDetalheDTO>>;
    declinar(entrada: DeclinarAvEntrada): Promise<Resultado<AvDetalheDTO>>;
    /** Exclui com justificativa, sem apagar dados (Comercial ou administrador). */
    excluir(entrada: ExcluirAvEntrada): Promise<Resultado<AvDetalheDTO>>;
    /** Devolve a AV excluída para a etapa de origem (só administrador). */
    restaurar(entrada: RestaurarAvEntrada): Promise<Resultado<AvDetalheDTO>>;
    listarExclusoes(): Promise<Resultado<ExclusaoAvDTO[]>>;
    /** Cenários de markup: leitura e gravação só para o Comercial da AV ou administrador. */
    obterCenariosMarkup(avId: string): Promise<Resultado<CenariosMarkupDTO>>;
    salvarCenariosMarkup(entrada: SalvarCenariosMarkupEntrada): Promise<Resultado<CenariosMarkupDTO>>;
    listarHistorico(avId: string): Promise<Resultado<HistoricoAvItemDTO[]>>;
    /** Quem alterou cada área sem ser o responsável, do mais recente para o mais antigo. */
    listarAlteracoesDeOutros(avId: string): Promise<Resultado<AlteracaoDeOutroDTO[]>>;
    obterCatalogoCusto(): Promise<Resultado<CatalogoCustoDTO>>;
    obterSecaoCusto(avId: string): Promise<Resultado<SecaoCustoDTO>>;
    salvarSecaoCusto(entrada: AtualizarSecaoCustoEntrada): Promise<Resultado<SecaoCustoDTO>>;
    /** Exporta o Mapa de Custo em Excel; `null` quando a pessoa cancela o "Salvar como". */
    exportarMapaCustoExcel(entrada: ExportarMapaCustoExcelEntrada): Promise<Resultado<ExportacaoExcelDTO | null>>;
    obterSecaoProduto(avId: string): Promise<Resultado<SecaoProdutoDTO>>;
    salvarSecaoProduto(entrada: AtualizarSecaoProdutoEntrada): Promise<Resultado<SecaoProdutoDTO>>;
    salvarEmbalagens(entrada: SalvarEmbalagensEntrada): Promise<Resultado<NoEstruturaDTO[]>>;
    obterSecaoProcesso(avId: string): Promise<Resultado<SecaoProcessoDTO>>;
    salvarSecaoProcesso(entrada: AtualizarSecaoProcessoEntrada): Promise<Resultado<SecaoProcessoDTO>>;
    /** Onde ficam os bancos do SAFER (Access, só leitura). */
    obterSaferConfig(): Promise<Resultado<SaferConfigDTO>>;
    /** Só administrador; os arquivos precisam existir. */
    salvarSaferConfig(entrada: SaferConfigDTO): Promise<Resultado<SaferConfigDTO>>;
    /** Itens com sequência de operações pelo código (SAFER e AVs anteriores). */
    buscarItemSimilar(entrada: BuscarItemSimilarEntrada): Promise<Resultado<BuscaItemSimilarDTO>>;
    /** Itens para a auto-sugestão do campo do item similar (SAFER em cache por 10 min + AVs anteriores). */
    listarSugestoesItemSimilar(entrada: { avId?: string | null }): Promise<Resultado<SugestoesItemSimilarDTO>>;
    /** Sequência de operações de um item do SAFER, com eficiência de custo das máquinas. */
    carregarRoteiroSafer(entrada: { cliente: string; codigo: string }): Promise<Resultado<RoteiroSaferDTO>>;
    /** Eficiência de custo vigente das máquinas no SAFER. */
    obterEficienciasSafer(maquinas: string[]): Promise<Resultado<EficienciaMaquinaDTO[]>>;
    /** Verificação por regra da AV: alertas comparando com AVs similares e com o SAFER. */
    verificar(entrada: VerificarAvEntrada): Promise<Resultado<VerificacaoAvDTO>>;
    /** Registra o motivo para seguir com alertas de atenção (exige editar a área); devolve a verificação nova. */
    justificarAlertas(entrada: JustificarAlertasEntrada): Promise<Resultado<VerificacaoAvDTO>>;
    /** Registro das justificativas gravadas (Resumo e Histórico); não roda as regras. */
    listarAlertasJustificados(avId: string): Promise<Resultado<AlertaJustificadoDTO[]>>;
    /** Tolerâncias das verificações por regra. */
    obterConfigVerificacao(): Promise<Resultado<ConfigVerificacaoDTO>>;
    /** Só administrador. */
    salvarConfigVerificacao(entrada: ConfigVerificacaoDTO): Promise<Resultado<ConfigVerificacaoDTO>>;
    /** Abre uma pasta (rede/local) no explorador de arquivos, ou uma URL no navegador padrão. */
    abrirCaminho(caminho: string): Promise<Resultado<null>>;
    /** Abre o seletor de arquivos do SO e devolve o caminho escolhido; `null` se o usuário cancelar. */
    selecionarCaminho(): Promise<Resultado<string | null>>;
    listarAnexos(avId: string): Promise<Resultado<AnexoAvDTO[]>>;
    /** Abre o seletor de arquivos do SO; devolve null se o usuário cancelar. */
    selecionarEAnexar(entrada: SelecionarEAnexarEntrada): Promise<Resultado<AnexoAvDTO[] | null>>;
    definirDesenhoDoAnexo(entrada: DefinirDesenhoDoAnexoEntrada): Promise<Resultado<null>>;
    copiarAnexosDeOutraAv(entrada: CopiarAnexosDeOutraAvEntrada): Promise<Resultado<AnexoAvDTO[]>>;
    /** Lê o arquivo do disco e devolve o conteúdo em base64, para pré-visualização. */
    obterConteudoAnexo(anexoId: string): Promise<Resultado<ConteudoAnexoDTO>>;
    /** Abre o anexo no programa padrão do Windows (formatos sem pré-visualização, como TIFF). */
    abrirAnexo(anexoId: string): Promise<Resultado<null>>;
    excluirAnexo(anexoId: string): Promise<Resultado<null>>;
    /** Cria 25 AVs de exemplo em estágios variados (só administrador; não duplica). */
    gerarExemplos(): Promise<Resultado<GerarAvsExemploSaida>>;
    listarTemplates(tipo: TipoTemplateAvDTO): Promise<Resultado<TemplateAvDTO[]>>;
    /** Salva a sequência como template; se já existir um com o mesmo nome e tipo, ele é substituído. */
    salvarTemplate(entrada: TemplateAvEntrada): Promise<Resultado<TemplateAvDTO>>;
    excluirTemplate(id: string): Promise<Resultado<null>>;
    /** Encerra a análise e cria a Pré-SD (mesmo número da AV); a AV passa para "SD Aberta". */
    finalizarECriarPreSd(avId: string): Promise<Resultado<SdDTO>>;
    /** Finalização Comercial: grava (ou limpa) a data de envio da proposta. Só o Comercial, na etapa 6. */
    informarEnvioDaProposta(entrada: InformarEnvioDaPropostaEntrada): Promise<Resultado<AvDetalheDTO>>;
    listarGrupos(): Promise<Resultado<GrupoAvDTO[]>>;
    /** Cria o grupo com N AVs novas; devolve o grupo com as AVs em ordem de número. */
    criarGrupo(entrada: CriarGrupoAvEntrada): Promise<Resultado<GrupoAvDTO>>;
    /** Uma linha por AV, com etapa, prazo, atraso e valores consolidados (base dos relatórios das AVs). */
    relatorio(): Promise<Resultado<LinhaRelatorioAvDTO[]>>;
    obterSecaoPcp(avId: string): Promise<Resultado<SecaoPcpDTO>>;
    salvarSecaoPcp(entrada: AtualizarSecaoPcpEntrada): Promise<Resultado<SecaoPcpDTO>>;
    obterContatos(avId: string): Promise<Resultado<ContatoAvDTO[]>>;
    salvarContatos(entrada: SalvarContatosAvEntrada): Promise<Resultado<ContatoAvDTO[]>>;
    /** Competências e papéis especiais de cada usuário ativo (administrador). */
    listarPerfis(): Promise<Resultado<PerfilAvDTO[]>>;
    salvarPerfil(entrada: SalvarPerfilAvEntrada): Promise<Resultado<PerfilAvDTO>>;
    /** O que o usuário logado pode fazer no fluxo AV/SD. */
    obterMeuPerfil(): Promise<Resultado<MeuPerfilAvDTO>>;
    /** Copia da AV informada para as demais do grupo (só os campos preenchidos). */
    aplicarAoGrupo(entrada: AplicarAoGrupoEntrada): Promise<Resultado<AplicarAoGrupoSaida>>;
  };
  cronogramas: {
    listar(): Promise<Resultado<CronogramaDTO[]>>;
    obter(id: string): Promise<Resultado<CronogramaDTO>>;
    criar(entrada: CriarCronogramaEntrada): Promise<Resultado<CronogramaDTO>>;
    atualizar(entrada: AtualizarCronogramaEntrada): Promise<Resultado<CronogramaDTO>>;
    excluir(id: string): Promise<Resultado<null>>;
  };
  tarefas: {
    obterEstrutura(cronogramaId: string): Promise<Resultado<EstruturaCronogramaDTO>>;
    criar(entrada: CriarTarefaEntrada): Promise<Resultado<TarefaDTO>>;
    atualizar(entrada: AtualizarTarefaEntrada): Promise<Resultado<AtualizarTarefaSaida>>;
    excluir(id: string): Promise<Resultado<null>>;
    deslocarSucessoras(entrada: DeslocarSucessorasEntrada): Promise<Resultado<null>>;
    /** Devolve quantas tarefas da fase foram ajustadas. */
    ajustarDatasDaFase(entrada: AjustarDatasDaFaseEntrada): Promise<Resultado<number>>;
    criarFase(entrada: CriarFaseEntrada): Promise<Resultado<null>>;
    atualizarFase(entrada: AtualizarFaseEntrada): Promise<Resultado<null>>;
    excluirFase(id: string): Promise<Resultado<null>>;
    reordenar(entrada: ReordenarTarefasEntrada): Promise<Resultado<null>>;
    duplicar(id: string): Promise<Resultado<TarefaDTO>>;
    copiarEstrutura(entrada: CopiarEstruturaEntrada): Promise<Resultado<null>>;
    listarAgenda(): Promise<Resultado<ItemAgendaDTO[]>>;
  };
  impressao: {
    /** Pergunta onde salvar, gera o PDF (dashboard + lista de atividades) e o abre. */
    exportarPdf(cronogramaId: string): Promise<Resultado<ExportacaoPdfDTO | null>>;
    /** PDF de uma análise do arquivo. */
    exportarAnalisePdf(analiseId: string): Promise<Resultado<ExportacaoPdfDTO | null>>;
  };
  ia: {
    estado(): Promise<Resultado<EstadoIaDTO>>;
    /** Só administrador. Testa a chave na API antes de salvar. */
    configurar(entrada: ConfigurarIaEntrada): Promise<Resultado<EstadoIaDTO>>;
    removerChave(): Promise<Resultado<EstadoIaDTO>>;
    /** Envia o cronograma à Claude API e devolve o relatório. Não altera nenhum dado. */
    analisar(cronogramaId: string): Promise<Resultado<AnaliseCronogramaDTO>>;
    /** Visão macro de todos os cronogramas não arquivados. Não altera nenhum dado. */
    analisarPortfolio(): Promise<Resultado<AnalisePortfolioDTO>>;
    /** Chat: responde perguntas sobre todos os cronogramas em andamento. Só lê, não altera nada. */
    conversar(entrada: ConversarComIaEntrada): Promise<Resultado<RespostaDoChatDTO>>;
    /** Arquivo de análises: toda análise gerada fica salva, da mais nova para a mais antiga. */
    listarAnalises(): Promise<Resultado<ResumoDeAnaliseDTO[]>>;
    obterAnalise(id: string): Promise<Resultado<AnaliseArquivadaDTO>>;
    /** A mais recente do cronograma (ou do portfólio); `null` se ainda não houver. */
    ultimaAnalise(entrada: UltimaAnaliseEntrada): Promise<Resultado<AnaliseArquivadaDTO | null>>;
    /** Administrador e gestor. */
    excluirAnalise(id: string): Promise<Resultado<null>>;
    /** Administrador e gestor: checklist e orientações que a IA recebe. */
    obterInstrucoes(): Promise<Resultado<InstrucoesIaDTO>>;
    salvarInstrucoes(entrada: SalvarInstrucoesIaEntrada): Promise<Resultado<InstrucoesIaDTO>>;
    restaurarChecklist(): Promise<Resultado<InstrucoesIaDTO>>;
    /** IA do módulo de AVs: modelo, instruções, análise e chat próprios (as chaves de API são as mesmas). */
    estadoAvs(): Promise<Resultado<EstadoIaDTO>>;
    configurarAvs(entrada: ConfigurarIaEntrada): Promise<Resultado<EstadoIaDTO>>;
    removerChaveAvs(): Promise<Resultado<EstadoIaDTO>>;
    /** Envia o retrato das AVs à IA e devolve a análise (fica no arquivo). Não altera nenhum dado. */
    analisarAvs(): Promise<Resultado<AnaliseAvsDTO>>;
    /** A análise de AVs mais recente; `null` se ainda não houver. */
    ultimaAnaliseAvs(): Promise<Resultado<AnaliseAvsDTO | null>>;
    conversarAvs(entrada: ConversarComIaEntrada): Promise<Resultado<RespostaDoChatDTO>>;
    /**
     * "Sugerir com IA" numa aba da AV (Produto, Processo ou Custo): só quem edita a área. Não grava nada;
     * a tela aplica o que a pessoa aceitar, só nos campos vazios, e grava no "Salvar".
     */
    sugerirSecaoAv(entrada: SugerirSecaoAvEntrada): Promise<Resultado<SugestoesSecaoAvDTO>>;
    /** Administrador: gasto estimado da IA no mês corrente, por função (sem conteúdo das chamadas). */
    gastoDoMes(): Promise<Resultado<GastoIaDoMesDTO>>;
    /** Histórico do chat do usuário logado, por escopo (mais recentes primeiro). */
    listarConversas(escopo: EscopoIaDTO): Promise<Resultado<ResumoDeConversaDTO[]>>;
    obterConversa(id: string): Promise<Resultado<ConversaDTO>>;
    excluirConversa(id: string): Promise<Resultado<null>>;
    /** Agente do chat de Projetos: aplica (ou descarta) a proposta de alterações. */
    aplicarProposta(id: string): Promise<Resultado<PropostaDeAlteracaoDTO>>;
    descartarProposta(id: string): Promise<Resultado<PropostaDeAlteracaoDTO>>;
    obterInstrucoesAvs(): Promise<Resultado<InstrucoesIaDTO>>;
    salvarInstrucoesAvs(entrada: SalvarInstrucoesIaEntrada): Promise<Resultado<InstrucoesIaDTO>>;
    restaurarChecklistAvs(): Promise<Resultado<InstrucoesIaDTO>>;
  };
  preferencias: {
    obter(): Promise<Resultado<PreferenciasDTO>>;
    definirTema(tema: TemaDTO): Promise<Resultado<PreferenciasDTO>>;
  };
  aparencia: AparenciaDTO;
}
