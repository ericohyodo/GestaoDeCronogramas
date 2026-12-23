/**
 * API pública do módulo AVs (Análises de Viabilidade).
 * Outros módulos e a raiz de composição só podem importar deste arquivo.
 */
import type { GeradorDeId } from '../../nucleo/aplicacao/portas/gerador-de-id';
import type { Relogio } from '../../nucleo/aplicacao/portas/relogio';
import type { BancoDeDados } from '../../nucleo/infraestrutura/banco/conexao-sqlite';
import type { AreaEquipe } from './dominio/area';
import { type CasoDeUso, transacional } from '../../nucleo/aplicacao/caso-de-uso';
import { type Notificador, semNotificacao } from '../../nucleo/aplicacao/portas/notificador';
import { ControleDeVersaoSqlite } from '../../nucleo/infraestrutura/banco/controle-de-versao-sqlite';
import { UnidadeDeTrabalhoSqlite } from '../../nucleo/infraestrutura/banco/unidade-de-trabalho-sqlite';
import type { RegistradorIpc } from '../../nucleo/infraestrutura/ipc/registrador-ipc';
import { AbrirCaminho } from './aplicacao/casos-de-uso/abrir-caminho';
import { AtualizarComercial } from './aplicacao/casos-de-uso/atualizar-comercial';
import { AtualizarEquipe } from './aplicacao/casos-de-uso/atualizar-equipe';
import { AvancarEtapa } from './aplicacao/casos-de-uso/avancar-etapa';
import { CriarAv } from './aplicacao/casos-de-uso/criar-av';
import { ObterContatosAv, SalvarContatosAv } from './aplicacao/casos-de-uso/contatos-av';
import { DeclinarAv } from './aplicacao/casos-de-uso/declinar-av';
import { ExcluirAv, ListarExclusoesAv, RestaurarAv } from './aplicacao/casos-de-uso/excluir-av';
import { ObterCenariosMarkup, SalvarCenariosMarkup } from './aplicacao/casos-de-uso/cenarios-markup';
import { AbrirAnexo } from './aplicacao/casos-de-uso/abrir-anexo';
import {
  AbrirDesenhoPortfolio,
  AnexarDesenhoPortfolio,
  ConcluirAvPortfolio,
  DefinirAtivoItemPortfolio,
  type DependenciasPortfolio,
  ExcluirDesenhoPortfolio,
  ListarItensPortfolio,
  ObterConteudoDesenhoPortfolio,
  ObterItemPortfolio,
  ObterPortfolioDaAv,
  SalvarChecagemPortfolio,
  SalvarItemPortfolio,
} from './aplicacao/casos-de-uso/portfolio';
import { registrarIpcPortfolio } from './apresentacao/controlador-ipc-portfolio';
import {
  RepositorioChecagensPortfolioSqlite,
  RepositorioPortfolioSqlite,
} from './infraestrutura/repositorio-portfolio-sqlite';
import { DefinirDesenhoDoAnexo } from './aplicacao/casos-de-uso/definir-desenho-do-anexo';
import { ConsultaDeDesenhos } from './aplicacao/desenhos-da-av';
import { ExcluirAnexo } from './aplicacao/casos-de-uso/excluir-anexo';
import {
  AplicarAoGrupo,
  CriarGrupoDeAvs,
  ListarGruposAv,
} from './aplicacao/casos-de-uso/grupos-av';
import { FinalizarECriarPreSd } from './aplicacao/casos-de-uso/finalizar-e-criar-pre-sd';
import { InformarEnvioDaProposta } from './aplicacao/casos-de-uso/informar-envio-da-proposta';
import { GerarAvsExemplo } from './aplicacao/casos-de-uso/gerar-avs-exemplo';
import { type AvancarSdDeVitrine, GerarAvVitrine } from './aplicacao/casos-de-uso/gerar-av-vitrine';
import { ListarAnexos } from './aplicacao/casos-de-uso/listar-anexos';
import { ListarAvs } from './aplicacao/casos-de-uso/listar-avs';
import { ListarHistoricoAv } from './aplicacao/casos-de-uso/listar-historico';
import { ListarMembros } from './aplicacao/casos-de-uso/listar-membros';
import { SalvarEmbalagens } from './aplicacao/casos-de-uso/salvar-embalagens';
import { type PendenciasDeAv, pendenciasDeAvsNoDia } from './aplicacao/pendencias-do-dia';
import {
  DecidirPropostaDesign,
  type DependenciasPropostaDesign,
  EnviarPropostaDesign,
  ListarDesenhosDaAv,
  SalvarPropostaDesign,
} from './aplicacao/casos-de-uso/proposta-design';
import { RepositorioPropostaDesignSqlite } from './infraestrutura/repositorio-proposta-design-sqlite';
import { ListarCandidatosDaEquipe, ObterEquipePadrao, SalvarEquipePadrao } from './aplicacao/casos-de-uso/equipe-padrao-config';
import { RepositorioEquipePadraoSqlite } from './infraestrutura/repositorio-equipe-padrao-sqlite';
import { ObterAv } from './aplicacao/casos-de-uso/obter-av';
import { ObterCatalogoCusto } from './aplicacao/casos-de-uso/obter-catalogo-custo';
import { ObterConteudoAnexo } from './aplicacao/casos-de-uso/obter-conteudo-anexo';
import { ObterDashboard } from './aplicacao/casos-de-uso/obter-dashboard';
import { ObterSecaoCusto } from './aplicacao/casos-de-uso/obter-secao-custo';
import { ObterSecaoProcesso } from './aplicacao/casos-de-uso/obter-secao-processo';
import { ObterSecaoProduto } from './aplicacao/casos-de-uso/obter-secao-produto';
import { ObterRelatorioAvs } from './aplicacao/casos-de-uso/obter-relatorio-avs';
import { ObterSecaoPcp, SalvarSecaoPcp } from './aplicacao/casos-de-uso/secao-pcp';
import { ListarPerfisAv, ObterMeuPerfilAv, SalvarPerfilAv } from './aplicacao/casos-de-uso/perfis-av';
import { ConcluirAvComProjeto, type ConcluirComProjetoEntrada } from './aplicacao/casos-de-uso/concluir-com-projeto';
import { VerificarPrazosDoCliente } from './aplicacao/casos-de-uso/verificar-prazos-do-cliente';
import { GarantirPrazosDasAreas } from './aplicacao/casos-de-uso/garantir-prazos-das-areas';
import { VerificarPrazosDasAreas } from './aplicacao/casos-de-uso/verificar-prazos-das-areas';
import { ObterEntregasNoPrazo } from './aplicacao/casos-de-uso/obter-entregas-no-prazo';
import { ObterPrazosConfig, SalvarPrazosConfig } from './aplicacao/casos-de-uso/configurar-prazos-das-areas';
import { ObterCapacidadeConfig, SalvarCapacidadeConfig } from './aplicacao/casos-de-uso/configurar-capacidade';
import {
  AbrirDaPasta,
  AnexarDocumentosDoCliente,
  ListarDocumentosDoCliente,
  CriarPastaDaAv,
  SalvarAnexosNaPasta,
  type DependenciasPastaDaAv,
  ListarArquivosDaPasta,
  ObterPastaConfig,
  ObterPastaDoChat,
  SalvarPastaConfig,
  SelecionarPastaRaiz,
} from './aplicacao/casos-de-uso/pasta-da-av';
import { GerenciadorDePastasFs, RepositorioConfigPastaDasAvsSqlite } from './infraestrutura/pastas-fs';
import { podeDarAceiteDaSd } from './dominio/papel-av';
import { ROTULO_DA_AREA } from './aplicacao/notificacoes-av';
import { SalvarSecaoCusto } from './aplicacao/casos-de-uso/salvar-secao-custo';
import { ExportarMapaCustoExcel } from './aplicacao/casos-de-uso/exportar-mapa-custo-excel';
import { GeradorDeExcelMapaCustoArquivo } from './infraestrutura/gerador-de-excel-mapa-custo';
import { DestinoDoArquivoElectron } from '../../nucleo/infraestrutura/destino-do-arquivo-electron';
import { SalvarSecaoProcesso } from './aplicacao/casos-de-uso/salvar-secao-processo';
import {
  BuscarItemSimilar,
  CarregarRoteiroSafer,
  type DependenciasSafer,
  ListarSugestoesItemSimilar,
  ObterEficienciasDasMaquinas,
  ObterSaferConfig,
  SalvarSaferConfig,
} from './aplicacao/casos-de-uso/safer';
import type { ConsultaAccess } from './aplicacao/portas';
import { ConsultaAccessPowerShell } from './infraestrutura/consulta-access-powershell';
import {
  BuscaDeItensSimilaresNasAvsSqlite,
  RepositorioConfigSaferSqlite,
  VerificadorDeArquivoFs,
} from './infraestrutura/safer-sqlite';
import { SalvarSecaoProduto } from './aplicacao/casos-de-uso/salvar-secao-produto';
import { SelecionarCaminho } from './aplicacao/casos-de-uso/selecionar-caminho';
import { SelecionarEAnexar } from './aplicacao/casos-de-uso/selecionar-e-anexar';
import { CopiarAnexosDeOutraAv } from './aplicacao/casos-de-uso/copiar-anexos-de-outra-av';
import { ExcluirTemplateAv, ListarTemplatesAv, SalvarTemplateAv } from './aplicacao/casos-de-uso/templates-av';
import { AutorizacaoAv } from './aplicacao/autorizacao';
import type { ConsultaDeUsuarios, CriadorDePreSd } from './aplicacao/portas';
import { registrarIpcAvs } from './apresentacao/controlador-ipc-avs';
import { AbridorDeCaminhoElectron } from './infraestrutura/abridor-de-caminho-electron';
import { ArmazenamentoDeArquivosFs } from './infraestrutura/armazenamento-de-arquivos-fs';
import { RepositorioAlteracoesDeOutrosSqlite } from './infraestrutura/repositorio-alteracoes-de-outros-sqlite';
import { ListarAlteracoesDeOutros, MarcadorDeAlteracoes } from './aplicacao/casos-de-uso/alteracoes-de-outros';
import { RepositorioAnexosSqlite } from './infraestrutura/repositorio-anexos-sqlite';
import { RepositorioAvsSqlite } from './infraestrutura/repositorio-avs-sqlite';
import { RepositorioCatalogoCustoSqlite } from './infraestrutura/repositorio-catalogo-custo-sqlite';
import { RepositorioCenariosMarkupSqlite } from './infraestrutura/repositorio-cenarios-markup-sqlite';
import { RepositorioExclusoesAvSqlite } from './infraestrutura/repositorio-exclusoes-av-sqlite';
import { RepositorioContatosAvSqlite } from './infraestrutura/repositorio-contatos-av-sqlite';
import { RepositorioGruposAvSqlite } from './infraestrutura/repositorio-grupos-av-sqlite';
import { RepositorioHistoricoAvSqlite } from './infraestrutura/repositorio-historico-av-sqlite';
import { RepositorioConfigPrazosSqlite, RepositorioPrazosAreaSqlite } from './infraestrutura/repositorio-prazos-area-sqlite';
import { HistoricoComPrazos } from './aplicacao/prazos/historico-com-prazos';
import { ajustarPrazosDeExemplo } from './aplicacao/prazos/prazos-de-exemplo';
import { RepositorioPerfisAvSqlite } from './infraestrutura/repositorio-perfis-av-sqlite';
import { RepositorioSecaoCustoSqlite } from './infraestrutura/repositorio-secao-custo-sqlite';
import { RepositorioConfigCapacidadeSqlite, RepositorioSecaoPcpSqlite } from './infraestrutura/repositorio-secao-pcp-sqlite';
import { RepositorioVerificacoesSqlite } from './infraestrutura/repositorio-verificacoes-sqlite';
import { ConsultaDeSimilaridadeSqlite } from './infraestrutura/consulta-similaridade-sqlite';
import { BuscarAvsSimilares } from './aplicacao/casos-de-uso/avs-similares';
import {
  type ContextoDeSugestaoAvDTO,
  MontarContextoDeSugestao,
  type SecaoComSugestaoDTO,
} from './aplicacao/casos-de-uso/contexto-de-sugestao';
import { type DependenciasVerificarAv, VerificarAv } from './aplicacao/casos-de-uso/verificar-av';
import { JustificarAlertas } from './aplicacao/casos-de-uso/justificar-alertas';
import { ListarAlertasJustificados } from './aplicacao/casos-de-uso/listar-alertas-justificados';
import { ObterConfigVerificacao, SalvarConfigVerificacao } from './aplicacao/casos-de-uso/configurar-verificacao';
import { RepositorioSecaoProcessoSqlite } from './infraestrutura/repositorio-secao-processo-sqlite';
import { RepositorioSecaoProdutoSqlite } from './infraestrutura/repositorio-secao-produto-sqlite';
import { RepositorioTemplatesAvSqlite } from './infraestrutura/repositorio-templates-av-sqlite';
import { SeletorDeArquivosElectron } from './infraestrutura/seletor-de-arquivos-electron';

export interface DependenciasModuloAvs {
  db: BancoDeDados;
  ipc: RegistradorIpc;
  relogio: Relogio;
  geradorDeId: GeradorDeId;
  consultaDeUsuarios: ConsultaDeUsuarios;
  criadorDePreSd: CriadorDePreSd;
  /** Sino da barra superior (módulo de notificações). */
  notificador?: Notificador;
  /** Leitura dos bancos Access do SAFER (padrão: PowerShell + OleDb); os testes trocam por um falso. */
  consultaAccess?: ConsultaAccess;
  /** Dados de exemplo: leva a SD da AV até aberta/fechada (módulo de SDs). */
  avancarSdDeExemplo?: AvancarSdDeVitrine;
}

type LinhasDoRelatorio = Awaited<ReturnType<ObterRelatorioAvs['executar']>>;

export interface ModuloAvs {
  /** Usado só pelo modo apresentação (banco isolado). */
  apresentacao: {
    /** Dá ao usuário todas as competências e os dois papéis de aceite da SD. */
    prepararApresentador(usuarioId: string): Promise<void>;
    /** Gera as 25 AVs de exemplo (exige sessão de administrador). */
    gerarExemplos(): Promise<void>;
    /** Cria a AV de vitrine completa e a leva até o PRO (exige sessão de administrador). */
    gerarVitrine(): ReturnType<GerarAvVitrine['executar']>;
    listar(): Promise<{ id: string; numero: string; etapa: number; descricao: string }[]>;
    /** Deixa um prazo de área atrasado e outro vencendo hoje (faixa "Prazos das áreas" com os três estados). */
    ajustarPrazosDeExemplo(hoje: string): Promise<void>;
  };
  rotinas: {
    /** Avisa o responsável da etapa atual quando o prazo do cliente está a 5 dias ou venceu. */
    verificarPrazosDoCliente(): Promise<number>;
    /** Dá prazo às AVs que ainda não têm e avisa as áreas com prazo vencendo ou em atraso. */
    verificarPrazosDasAreas(): Promise<number>;
  };
  comandos: {
    /** Aceite da SD: a AV vai para "Projeto Criado" apontando para o projeto. */
    concluirComProjeto(entrada: ConcluirComProjetoEntrada): Promise<void>;
    /** Pasta "Chat" dos prints das mensagens: na pasta da AV ou, sem AV, na raiz (cria a pasta da AV se faltar). */
    pastaDoChat(avId: string | null): Promise<string>;
  };
  consultas: {
    /** Gerente de Engenharia ou Gestor de Programa (aceite da SD). */
    podeDarAceite(usuarioId: string): Promise<boolean>;
    /** Número da AV; `null` se não existir. */
    numeroDaAv(avId: string): Promise<string | null>;
    /** Usuários com papel de aceite da SD (Gerente de Engenharia / Gestor de Programa). */
    listarAprovadores(): Promise<string[]>;
    /** Papéis e competências do usuário no fluxo AV/SD, por extenso (para o chat com IA). */
    descreverPapeis(usuarioId: string): Promise<string[]>;
    listarIdsAtivos(): Promise<string[]>;
    /** Uma linha por AV (etapa, prazo, valores consolidados): o módulo de IA usa isto para analisar as AVs. */
    relatorio(): Promise<LinhasDoRelatorio>;
    /** Pendências de AV de cada usuário no dia (resumo diário por e-mail). */
    pendenciasDoDia(hoje: string): Promise<Map<string, PendenciasDeAv>>;
    /**
     * O que a IA precisa para sugerir uma seção (0.17.0). Exige que o usuário logado edite a área;
     * sai sem contatos, nomes de pessoas, pastas, links e croquis.
     */
    contextoDeSugestao(avId: string, secao: SecaoComSugestaoDTO): Promise<ContextoDeSugestaoAvDTO>;
  };
}

export function montarModuloAvs(deps: DependenciasModuloAvs): ModuloAvs {
  const repositorio = new RepositorioAvsSqlite(deps.db);
  const repositorioPerfis = new RepositorioPerfisAvSqlite(deps.db);
  const repositorioPrazos = new RepositorioPrazosAreaSqlite(deps.db);
  const repositorioConfigPrazos = new RepositorioConfigPrazosSqlite(deps.db);
  const repositorioConfigCapacidade = new RepositorioConfigCapacidadeSqlite(deps.db);
  // Toda mudança de etapa passa pelo histórico: o decorador mantém os prazos das áreas em dia.
  const repositorioHistorico = new HistoricoComPrazos(
    new RepositorioHistoricoAvSqlite(deps.db),
    repositorioPrazos,
    repositorioConfigPrazos,
    deps.geradorDeId,
  );
  const repositorioSecaoCusto = new RepositorioSecaoCustoSqlite(deps.db);
  const repositorioCatalogoCusto = new RepositorioCatalogoCustoSqlite(deps.db);
  const repositorioSecaoProduto = new RepositorioSecaoProdutoSqlite(deps.db);
  const repositorioSecaoProcesso = new RepositorioSecaoProcessoSqlite(deps.db);
  const repositorioAnexos = new RepositorioAnexosSqlite(deps.db);
  const repositorioTemplates = new RepositorioTemplatesAvSqlite(deps.db);
  const repositorioGrupos = new RepositorioGruposAvSqlite(deps.db);
  const repositorioContatos = new RepositorioContatosAvSqlite(deps.db);
  const repositorioSecaoPcp = new RepositorioSecaoPcpSqlite(deps.db);
  const repositorioVerificacoes = new RepositorioVerificacoesSqlite(deps.db);
  const autorizacao = new AutorizacaoAv(deps.consultaDeUsuarios, repositorioPerfis);
  const abridorDeCaminho = new AbridorDeCaminhoElectron();
  const seletorDeArquivos = new SeletorDeArquivosElectron();
  const armazenamentoDeArquivos = new ArmazenamentoDeArquivosFs();
  const versoes = new ControleDeVersaoSqlite(deps.db);
  const notificador = deps.notificador ?? semNotificacao;
  const transacao = new UnidadeDeTrabalhoSqlite(deps.db);

  // "Alterado por Fulano": só o que é gravado pelas telas é assinalado (os dados de exemplo usam os casos de uso crus).
  const alteracoesDeOutros = new RepositorioAlteracoesDeOutrosSqlite(deps.db);
  const marcador = new MarcadorDeAlteracoes(repositorio, alteracoesDeOutros, deps.consultaDeUsuarios, deps.relogio);
  /** AV e área de um anexo, para assinalar a alteração feita nele. */
  const areaDoAnexo = async (anexoId: string) => {
    const anexo = await repositorioAnexos.obterPorId(anexoId);
    return anexo && { avId: anexo.avId, area: anexo.secao };
  };

  const repositorioPortfolio = new RepositorioPortfolioSqlite(deps.db);
  const depsSafer: DependenciasSafer = {
    config: new RepositorioConfigSaferSqlite(deps.db),
    access: deps.consultaAccess ?? new ConsultaAccessPowerShell(),
    avs: new BuscaDeItensSimilaresNasAvsSqlite(deps.db),
    arquivos: new VerificadorDeArquivoFs(),
    usuarios: deps.consultaDeUsuarios,
    relogio: deps.relogio,
  };
  const depsPasta: DependenciasPastaDaAv = {
    avs: repositorio,
    config: new RepositorioConfigPastaDasAvsSqlite(deps.db),
    pastas: new GerenciadorDePastasFs(),
    seletor: seletorDeArquivos,
    autorizacao,
    usuarios: deps.consultaDeUsuarios,
    relogio: deps.relogio,
    versoes,
  };
  const repositorioEquipePadrao = new RepositorioEquipePadraoSqlite(deps.db);
  const criarAv = new CriarAv(
    repositorio,
    deps.relogio,
    deps.geradorDeId,
    deps.consultaDeUsuarios,
    autorizacao,
    versoes,
    notificador,
    repositorioPortfolio,
    depsPasta,
    repositorioEquipePadrao,
    repositorioPerfis,
    repositorioSecaoProduto,
  );
  const depsPortfolio: DependenciasPortfolio = {
    repositorio: repositorioPortfolio,
    checagens: new RepositorioChecagensPortfolioSqlite(deps.db),
    avs: repositorio,
    autorizacao,
    usuarios: deps.consultaDeUsuarios,
    armazenamento: new ArmazenamentoDeArquivosFs('anexos-portfolio'),
    seletor: seletorDeArquivos,
    relogio: deps.relogio,
    geradorDeId: deps.geradorDeId,
  };
  registrarIpcPortfolio(deps.ipc, {
    listarItens: new ListarItensPortfolio(depsPortfolio),
    obterItem: new ObterItemPortfolio(depsPortfolio),
    salvarItem: new SalvarItemPortfolio(depsPortfolio),
    definirAtivo: new DefinirAtivoItemPortfolio(depsPortfolio),
    anexarDesenho: new AnexarDesenhoPortfolio(depsPortfolio),
    excluirDesenho: new ExcluirDesenhoPortfolio(depsPortfolio),
    obterConteudoDesenho: new ObterConteudoDesenhoPortfolio(depsPortfolio),
    abrirDesenho: new AbrirDesenhoPortfolio(depsPortfolio),
    obterDaAv: new ObterPortfolioDaAv(depsPortfolio),
    salvarChecagem: transacional(
      marcador.marcar(new SalvarChecagemPortfolio(depsPortfolio), { alvo: ({ avId, area }) => ({ avId, area }) }),
      transacao,
    ),
    concluirAv: new ConcluirAvPortfolio(
      repositorio,
      repositorioHistorico,
      autorizacao,
      deps.relogio,
      deps.geradorDeId,
      deps.consultaDeUsuarios,
      versoes,
      notificador,
    ),
  });
  const atualizarComercial = new AtualizarComercial(repositorio, autorizacao, deps.consultaDeUsuarios, versoes, repositorioEquipePadrao, deps.geradorDeId);
  const salvarSecaoCusto = new SalvarSecaoCusto(
    repositorio,
    repositorioSecaoCusto,
    autorizacao,
    deps.relogio,
    deps.geradorDeId,
    versoes,
  );
  const salvarSecaoProduto = new SalvarSecaoProduto(
    repositorio,
    repositorioSecaoProduto,
    autorizacao,
    deps.relogio,
    deps.geradorDeId,
    versoes,
  );
  const salvarSecaoProcesso = new SalvarSecaoProcesso(
    repositorio,
    repositorioSecaoProcesso,
    autorizacao,
    deps.relogio,
    deps.geradorDeId,
    versoes,
  );
  const repositorioPropostaDesign = new RepositorioPropostaDesignSqlite(deps.db);
  const desenhos = new ConsultaDeDesenhos(repositorioSecaoProduto, repositorioPropostaDesign);
  const depsProposta: DependenciasPropostaDesign = {
    avs: repositorio,
    propostas: repositorioPropostaDesign,
    anexos: repositorioAnexos,
    desenhos,
    autorizacao,
    usuarios: deps.consultaDeUsuarios,
    relogio: deps.relogio,
    notificador,
  };
  // Verificação por regra (0.16.0): similares + SAFER, sem IA.
  const obterEficienciasSafer = new ObterEficienciasDasMaquinas(depsSafer);
  const depsVerificacao: DependenciasVerificarAv = {
    avs: repositorio,
    similares: new BuscarAvsSimilares(new ConsultaDeSimilaridadeSqlite(deps.db)),
    produto: repositorioSecaoProduto,
    processo: repositorioSecaoProcesso,
    pcp: repositorioSecaoPcp,
    custo: repositorioSecaoCusto,
    capacidade: repositorioConfigCapacidade,
    verificacoes: repositorioVerificacoes,
    safer: obterEficienciasSafer,
    usuarios: deps.consultaDeUsuarios,
  };
  const verificarAv = new VerificarAv(depsVerificacao);
  const montarContextoDeSugestao = new MontarContextoDeSugestao({
    avs: repositorio,
    autorizacao,
    obterAv: new ObterAv(repositorio, deps.consultaDeUsuarios),
    produto: new ObterSecaoProduto(repositorioSecaoProduto),
    processo: new ObterSecaoProcesso(repositorioSecaoProcesso),
    custo: new ObterSecaoCusto(repositorioSecaoCusto),
    similares: depsVerificacao.similares,
    catalogo: new ObterCatalogoCusto(repositorioCatalogoCusto),
  });
  const avancarEtapa = new AvancarEtapa(
    repositorio,
    repositorioHistorico,
    autorizacao,
    deps.relogio,
    deps.geradorDeId,
    deps.consultaDeUsuarios,
    versoes,
    notificador,
    repositorioPrazos,
    desenhos,
  );
  // O avanço pela tela trava com alerta de atenção sem justificativa. A trava roda dentro da transação
  // (BEGIN IMMEDIATE no banco da rede): não consulta o SAFER, que leva segundos; a tela verifica com SAFER antes.
  const avancarEtapaComTrava = new AvancarEtapa(
    repositorio,
    repositorioHistorico,
    autorizacao,
    deps.relogio,
    deps.geradorDeId,
    deps.consultaDeUsuarios,
    versoes,
    notificador,
    repositorioPrazos,
    desenhos,
    new VerificarAv({ ...depsVerificacao, safer: null }),
  );
  const declinarAv = new DeclinarAv(
    repositorio,
    repositorioHistorico,
    autorizacao,
    deps.relogio,
    deps.geradorDeId,
    deps.consultaDeUsuarios,
    versoes,
    notificador,
  );
  const depsExclusao = {
    avs: repositorio,
    exclusoes: new RepositorioExclusoesAvSqlite(deps.db),
    historico: repositorioHistorico,
    autorizacao,
    relogio: deps.relogio,
    geradorDeId: deps.geradorDeId,
    usuarios: deps.consultaDeUsuarios,
    versoes,
    notificador,
  };
  const depsCenarios = {
    avs: repositorio,
    cenarios: new RepositorioCenariosMarkupSqlite(deps.db),
    autorizacao,
    geradorDeId: deps.geradorDeId,
    versoes,
  };
  const relatorio = new ObterRelatorioAvs(
    repositorio,
    repositorioHistorico,
    repositorioSecaoProduto,
    repositorioSecaoProcesso,
    repositorioSecaoCusto,
    deps.consultaDeUsuarios,
    deps.relogio,
    repositorioPrazos,
  );
  const finalizar = new FinalizarECriarPreSd(
    repositorio,
    repositorioHistorico,
    autorizacao,
    deps.criadorDePreSd,
    deps.relogio,
    deps.geradorDeId,
    notificador,
  );
  const concluirComProjeto = new ConcluirAvComProjeto(
    repositorio,
    repositorioHistorico,
    deps.relogio,
    deps.geradorDeId,
    notificador,
  );
  const gerarExemplos = new GerarAvsExemplo(
    repositorio,
    repositorioHistorico,
    autorizacao,
    deps.consultaDeUsuarios,
    deps.relogio,
    deps.geradorDeId,
    criarAv,
    atualizarComercial,
    salvarSecaoProduto,
    salvarSecaoProcesso,
    salvarSecaoCusto,
    avancarEtapa,
    declinarAv,
    finalizar,
    deps.avancarSdDeExemplo,
  );

  // O PCP confere a Eng. Processo (máquina nova, eficiência) e avisa a equipe em estouro novo de 3 turnos.
  const extrasDoPcp = { processo: repositorioSecaoProcesso, capacidade: repositorioConfigCapacidade };
  const salvarSecaoPcp = new SalvarSecaoPcp(repositorio, repositorioSecaoPcp, autorizacao, deps.relogio, deps.geradorDeId, versoes, {
    ...extrasDoPcp,
    notificador,
  });
  // AV vitrine (demonstração): mesma gravação, sem aviso de estouro.
  const salvarSecaoPcpSemAviso = new SalvarSecaoPcp(repositorio, repositorioSecaoPcp, autorizacao, deps.relogio, deps.geradorDeId, versoes, extrasDoPcp);
  const salvarContatos = new SalvarContatosAv(repositorio, repositorioContatos, autorizacao, deps.geradorDeId);
  const informarEnvioDaProposta = new InformarEnvioDaProposta(repositorio, autorizacao, deps.relogio, deps.consultaDeUsuarios, versoes);
  const gerarVitrine = new GerarAvVitrine(
    autorizacao,
    deps.consultaDeUsuarios,
    deps.relogio,
    criarAv,
    atualizarComercial,
    salvarContatos,
    salvarSecaoProduto,
    salvarSecaoProcesso,
    salvarSecaoPcpSemAviso,
    salvarSecaoCusto,
    avancarEtapa,
    informarEnvioDaProposta,
    finalizar,
    deps.avancarSdDeExemplo,
  );

  const obterAv = new ObterAv(repositorio, deps.consultaDeUsuarios, versoes);
  const obterSecaoProduto = new ObterSecaoProduto(repositorioSecaoProduto, versoes);
  const obterSecaoProcesso = new ObterSecaoProcesso(repositorioSecaoProcesso, versoes);
  const obterSecaoPcp = new ObterSecaoPcp(repositorioSecaoPcp, versoes);
  const obterSecaoCusto = new ObterSecaoCusto(repositorioSecaoCusto, versoes);
  const obterContatos = new ObterContatosAv(repositorioContatos, autorizacao);
  /** Gravação de uma aba pela tela: assinala a alteração de quem não é o responsável, na mesma transação. */
  const gravacaoDaAba = <Entrada extends { avId: string }, Saida>(
    area: AreaEquipe,
    casoDeUso: CasoDeUso<Entrada, Saida>,
    leitura: CasoDeUso<string, unknown>,
  ) =>
    transacional(
      marcador.marcar(casoDeUso, { alvo: ({ avId }) => ({ avId, area }), conteudo: (avId) => leitura.executar(avId) }),
      transacao,
    );

  registrarIpcAvs(deps.ipc, {
    listar: new ListarAvs(repositorio, deps.consultaDeUsuarios),
    obter: obterAv,
    criar: criarAv,
    atualizarComercial: gravacaoDaAba('comercial', atualizarComercial, obterAv),
    atualizarEquipe: new AtualizarEquipe(repositorio, autorizacao, deps.consultaDeUsuarios, versoes, notificador, repositorioPerfis),
    listarMembros: new ListarMembros(deps.consultaDeUsuarios),
    listarCandidatosDaEquipe: new ListarCandidatosDaEquipe(deps.consultaDeUsuarios, repositorioPerfis),
    obterEquipePadrao: new ObterEquipePadrao(repositorioEquipePadrao, autorizacao),
    salvarEquipePadrao: new SalvarEquipePadrao(repositorioEquipePadrao, autorizacao, deps.consultaDeUsuarios, repositorioPerfis),
    obterDashboard: new ObterDashboard(repositorio, repositorioPrazos, deps.relogio),
    obterPrazosConfig: new ObterPrazosConfig(repositorioConfigPrazos),
    entregasNoPrazo: new ObterEntregasNoPrazo(repositorioPrazos, repositorio, deps.relogio),
    salvarPrazosConfig: new SalvarPrazosConfig(repositorioConfigPrazos, deps.consultaDeUsuarios, deps.relogio),
    obterCapacidadeConfig: new ObterCapacidadeConfig(repositorioConfigCapacidade),
    salvarCapacidadeConfig: new SalvarCapacidadeConfig(repositorioConfigCapacidade, deps.consultaDeUsuarios, deps.relogio),
    obterPastaConfig: new ObterPastaConfig(depsPasta),
    salvarPastaConfig: new SalvarPastaConfig(depsPasta),
    selecionarPastaRaiz: new SelecionarPastaRaiz(seletorDeArquivos),
    criarPasta: new CriarPastaDaAv(depsPasta),
    salvarAnexosNaPasta: new SalvarAnexosNaPasta({
      ...depsPasta,
      anexos: repositorioAnexos,
      armazenamento: armazenamentoDeArquivos,
      portfolio: repositorioPortfolio,
      armazenamentoPortfolio: new ArmazenamentoDeArquivosFs('anexos-portfolio'),
    }),
    listarArquivosDaPasta: new ListarArquivosDaPasta(depsPasta),
    abrirDaPasta: new AbrirDaPasta(depsPasta),
    listarDocumentosDoCliente: new ListarDocumentosDoCliente(depsPasta),
    listarDesenhos: new ListarDesenhosDaAv(depsProposta),
    salvarPropostaDesign: marcador.marcar(new SalvarPropostaDesign(depsProposta), { alvo: ({ avId }) => ({ avId, area: 'produto' }) }),
    enviarPropostaDesign: marcador.marcar(new EnviarPropostaDesign(depsProposta), { alvo: ({ avId }) => ({ avId, area: 'produto' }) }),
    decidirPropostaDesign: new DecidirPropostaDesign(depsProposta),
    anexarDocumentosDoCliente: marcador.marcar(new AnexarDocumentosDoCliente(depsPasta), {
      alvo: ({ avId }) => ({ avId, area: 'comercial' }),
      conteudo: (avId) => new ListarDocumentosDoCliente(depsPasta).executar(avId),
    }),
    avancarEtapa: transacional(avancarEtapaComTrava, transacao),
    obterConfigVerificacao: new ObterConfigVerificacao(repositorioVerificacoes),
    salvarConfigVerificacao: new SalvarConfigVerificacao(repositorioVerificacoes, deps.consultaDeUsuarios, deps.relogio),
    listarAlertasJustificados: new ListarAlertasJustificados(repositorio, repositorioVerificacoes, deps.consultaDeUsuarios),
    justificarAlertas: new JustificarAlertas(repositorio, verificarAv, repositorioVerificacoes, autorizacao, deps.relogio),
    declinar: declinarAv,
    excluir: transacional(new ExcluirAv(depsExclusao), transacao),
    restaurar: transacional(new RestaurarAv(depsExclusao), transacao),
    listarExclusoes: new ListarExclusoesAv(depsExclusao),
    obterCenariosMarkup: new ObterCenariosMarkup(depsCenarios),
    salvarCenariosMarkup: transacional(new SalvarCenariosMarkup(depsCenarios), transacao),
    listarHistorico: new ListarHistoricoAv(repositorioHistorico, deps.consultaDeUsuarios),
    listarAlteracoesDeOutros: new ListarAlteracoesDeOutros(alteracoesDeOutros),
    obterCatalogoCusto: new ObterCatalogoCusto(repositorioCatalogoCusto),
    obterSecaoCusto,
    salvarSecaoCusto: gravacaoDaAba('custo', salvarSecaoCusto, obterSecaoCusto),
    exportarMapaCustoExcel: new ExportarMapaCustoExcel(
      repositorio,
      autorizacao,
      deps.relogio,
      new GeradorDeExcelMapaCustoArquivo(),
      new DestinoDoArquivoElectron({
        titulo: 'Salvar Mapa de Custo em Excel',
        nomeDoFiltro: 'Planilha do Excel',
        extensao: 'xlsx',
        artigoENome: 'a planilha',
        prefixoDoLog: '[avs]',
      }),
    ),
    obterSecaoProduto,
    salvarSecaoProduto: gravacaoDaAba('produto', salvarSecaoProduto, obterSecaoProduto),
    salvarEmbalagens: gravacaoDaAba(
      'embalagem',
      new SalvarEmbalagens(repositorio, repositorioSecaoProduto, autorizacao, deps.geradorDeId),
      obterSecaoProduto,
    ),
    obterSecaoProcesso,
    salvarSecaoProcesso: gravacaoDaAba('processo', salvarSecaoProcesso, obterSecaoProcesso),
    obterSaferConfig: new ObterSaferConfig(depsSafer),
    salvarSaferConfig: new SalvarSaferConfig(depsSafer),
    buscarItemSimilar: new BuscarItemSimilar(depsSafer),
    listarSugestoesItemSimilar: new ListarSugestoesItemSimilar(depsSafer),
    carregarRoteiroSafer: new CarregarRoteiroSafer(depsSafer),
    obterEficienciasSafer,
    verificar: verificarAv,
    abrirCaminho: new AbrirCaminho(abridorDeCaminho),
    selecionarCaminho: new SelecionarCaminho(seletorDeArquivos),
    listarAnexos: new ListarAnexos(repositorioAnexos, deps.consultaDeUsuarios),
    // Anexos: fora da transação, porque abrem janela de escolha ou copiam arquivos pela rede.
    selecionarEAnexar: marcador.marcar(
      new SelecionarEAnexar(
        repositorio,
        repositorioAnexos,
        autorizacao,
        seletorDeArquivos,
        armazenamentoDeArquivos,
        deps.relogio,
        deps.geradorDeId,
        deps.consultaDeUsuarios,
        desenhos,
      ),
      { alvo: ({ avId, secao }) => ({ avId, area: secao }), gravou: (anexos) => anexos !== null },
    ),
    definirDesenhoDoAnexo: marcador.marcar(new DefinirDesenhoDoAnexo(repositorio, repositorioAnexos, autorizacao, desenhos), {
      alvo: ({ anexoId }) => areaDoAnexo(anexoId),
    }),
    copiarAnexosDeOutraAv: marcador.marcar(
      new CopiarAnexosDeOutraAv(
        repositorio,
        repositorioAnexos,
        autorizacao,
        armazenamentoDeArquivos,
        deps.relogio,
        deps.geradorDeId,
        deps.consultaDeUsuarios,
      ),
      {
        alvo: ({ avIdDestino, secao }) => ({ avId: avIdDestino, area: secao }),
        conteudo: (avId) => repositorioAnexos.listar(avId),
      },
    ),
    obterConteudoAnexo: new ObterConteudoAnexo(repositorioAnexos, armazenamentoDeArquivos),
    excluirAnexo: marcador.marcar(new ExcluirAnexo(repositorio, repositorioAnexos, autorizacao, armazenamentoDeArquivos), {
      alvo: areaDoAnexo,
    }),
    abrirAnexo: new AbrirAnexo(repositorioAnexos, armazenamentoDeArquivos),
    gerarExemplos,
    listarGrupos: new ListarGruposAv(repositorioGrupos, repositorio, autorizacao),
    criarGrupo: transacional(
      new CriarGrupoDeAvs(repositorioGrupos, repositorio, criarAv, autorizacao, deps.relogio, deps.geradorDeId),
      transacao,
    ),
    aplicarAoGrupo: new AplicarAoGrupo(repositorio, autorizacao, repositorioContatos, deps.geradorDeId, versoes, notificador),
    relatorio,
    obterSecaoPcp,
    salvarSecaoPcp: gravacaoDaAba('pcp', salvarSecaoPcp, obterSecaoPcp),
    obterContatos,
    salvarContatos: gravacaoDaAba('comercial', salvarContatos, obterContatos),
    finalizarECriarPreSd: transacional(finalizar, transacao),
    informarEnvioDaProposta,
    listarTemplates: new ListarTemplatesAv(repositorioTemplates, autorizacao),
    salvarTemplate: new SalvarTemplateAv(repositorioTemplates, autorizacao, deps.relogio, deps.geradorDeId),
    excluirTemplate: new ExcluirTemplateAv(repositorioTemplates, autorizacao),
    listarPerfis: new ListarPerfisAv(repositorioPerfis, autorizacao, deps.consultaDeUsuarios),
    salvarPerfil: new SalvarPerfilAv(repositorioPerfis, autorizacao, deps.consultaDeUsuarios, notificador),
    obterMeuPerfil: new ObterMeuPerfilAv(autorizacao),
  });

  const verificarPrazosDoCliente = new VerificarPrazosDoCliente(repositorio, notificador, deps.relogio);
  const garantirPrazos = new GarantirPrazosDasAreas(
    repositorio,
    repositorioHistorico,
    repositorioPrazos,
    repositorioConfigPrazos,
    deps.geradorDeId,
  );
  const verificarPrazosDasAreas = new VerificarPrazosDasAreas(repositorio, repositorioPrazos, notificador, deps.relogio);

  return {
    apresentacao: {
      async prepararApresentador(usuarioId) {
        await repositorioPerfis.salvarPerfil({
          usuarioId,
          papelAv: 'padrao',
          competencias: ['comercial', 'produto', 'processo', 'pcp', 'custo'],
          papeisEspeciais: ['gerente_engenharia', 'gestor_programa'],
        });
      },
      async gerarExemplos() {
        await gerarExemplos.executar();
      },
      gerarVitrine: () => gerarVitrine.executar(),
      async listar() {
        return (await repositorio.listar()).map((av) => ({
          id: av.id,
          numero: av.numero,
          etapa: av.etapaAtual,
          descricao: av.descricao,
        }));
      },
      ajustarPrazosDeExemplo: (hoje) => ajustarPrazosDeExemplo(repositorioPrazos, hoje),
    },
    rotinas: {
      verificarPrazosDoCliente: () => verificarPrazosDoCliente.executar(),
      verificarPrazosDasAreas: async () => {
        await garantirPrazos.executar();
        return verificarPrazosDasAreas.executar();
      },
    },
    comandos: {
      concluirComProjeto: (entrada) => concluirComProjeto.executar(entrada),
      pastaDoChat: (avId) => new ObterPastaDoChat(depsPasta).executar(avId),
    },
    consultas: {
      numeroDaAv: async (avId) => (await repositorio.obterPorId(avId))?.numero ?? null,
      podeDarAceite: async (usuarioId) => podeDarAceiteDaSd(await autorizacao.obterPerfilAv(usuarioId)),
      descreverPapeis: async (usuarioId) => {
        const perfil = await autorizacao.obterPerfilAv(usuarioId);
        return [
          ...perfil.papeisEspeciais.map((papel) => (papel === 'gerente_engenharia' ? 'Gerente de Engenharia' : 'Gestor de Programa')),
          ...perfil.competencias.map((area) => `competência ${ROTULO_DA_AREA[area]}`),
        ];
      },
      listarAprovadores: async () =>
        (await repositorioPerfis.listarPerfis()).filter(podeDarAceiteDaSd).map((perfil) => perfil.usuarioId),
      async listarIdsAtivos() {
        return (await repositorio.listar()).map((av) => av.id);
      },
      relatorio: () => relatorio.executar(),
      pendenciasDoDia: (hoje) =>
        pendenciasDeAvsNoDia({ avs: repositorio, prazos: repositorioPrazos, desenhos }, hoje),
      contextoDeSugestao: (avId, secao) => montarContextoDeSugestao.executar({ avId, secao }),
    },
  };
}
