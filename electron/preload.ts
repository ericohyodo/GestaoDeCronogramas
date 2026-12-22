/**
 * Ponte segura entre o renderer e o processo principal (contextIsolation + sandbox).
 * Expõe apenas `window.api`, com o formato definido em contratos/api-desktop.ts.
 */
import { contextBridge, ipcRenderer } from 'electron';
import type { ApiDesktop } from '@contratos/api-desktop';
import type { AparenciaDTO } from '@contratos/aparencia.contrato';
import { CANAIS } from '@contratos/canais';

const invocar = <T>(canal: string, entrada?: unknown): Promise<T> =>
  ipcRenderer.invoke(canal, entrada) as Promise<T>;

// Leitura síncrona: a aparência precisa estar disponível antes da primeira pintura.
const aparencia = ipcRenderer.sendSync(CANAIS.aparencia.obter) as AparenciaDTO;

const api: ApiDesktop = {
  apresentacao: {
    obterEstado: () => invocar(CANAIS.apresentacao.obterEstado),
    entrar: () => invocar(CANAIS.apresentacao.entrar),
    sair: () => invocar(CANAIS.apresentacao.sair),
  },
  atualizacao: {
    obterEstado: () => invocar(CANAIS.atualizacao.obterEstado),
    fecharAgora: () => invocar(CANAIS.atualizacao.fecharAgora),
    solicitar: (entrada) => invocar(CANAIS.atualizacao.solicitar, entrada),
    cancelar: () => invocar(CANAIS.atualizacao.cancelar),
    listarAppsAbertos: () => invocar(CANAIS.atualizacao.listarAppsAbertos),
  },
  email: {
    estado: () => invocar(CANAIS.email.estado),
    salvar: (entrada) => invocar(CANAIS.email.salvar, entrada),
    enviarTeste: (entrada) => invocar(CANAIS.email.enviarTeste, entrada),
    obterModelos: () => invocar(CANAIS.email.obterModelos),
    salvarModelos: (modelos) => invocar(CANAIS.email.salvarModelos, modelos),
    listarLog: (entrada) => invocar(CANAIS.email.listarLog, entrada),
    obterDoLog: (entrada) => invocar(CANAIS.email.obterDoLog, entrada),
  },
  notificacoes: {
    obterCaixa: () => invocar(CANAIS.notificacoes.obterCaixa),
    marcarLida: (id) => invocar(CANAIS.notificacoes.marcarLida, id),
    marcarTodasLidas: () => invocar(CANAIS.notificacoes.marcarTodasLidas),
  },
  sessao: {
    obter: () => invocar(CANAIS.sessao.obter),
    entrar: (entrada) => invocar(CANAIS.sessao.entrar, entrada),
    sair: () => invocar(CANAIS.sessao.sair),
    presenca: () => invocar(CANAIS.sessao.presenca),
    primeiroAcesso: (entrada) => invocar(CANAIS.sessao.primeiroAcesso, entrada),
    concluirPrimeiroAcesso: (entrada) => invocar(CANAIS.sessao.concluirPrimeiroAcesso, entrada),
    solicitarCodigo: (entrada) => invocar(CANAIS.sessao.solicitarCodigo, entrada),
    redefinirPorCodigo: (entrada) => invocar(CANAIS.sessao.redefinirPorCodigo, entrada),
  },
  usuarios: {
    listar: () => invocar(CANAIS.usuarios.listar),
    listarOnline: () => invocar(CANAIS.usuarios.listarOnline),
    criar: (entrada) => invocar(CANAIS.usuarios.criar, entrada),
    atualizar: (entrada) => invocar(CANAIS.usuarios.atualizar, entrada),
    alterarSenha: (entrada) => invocar(CANAIS.usuarios.alterarSenha, entrada),
    excluir: (id) => invocar(CANAIS.usuarios.excluir, id),
    obterMeuPerfil: () => invocar(CANAIS.usuarios.obterMeuPerfil),
    salvarMeuPerfil: (entrada) => invocar(CANAIS.usuarios.salvarMeuPerfil, entrada),
  },
  responsaveis: {
    listar: () => invocar(CANAIS.responsaveis.listar),
    criar: (entrada) => invocar(CANAIS.responsaveis.criar, entrada),
    atualizar: (entrada) => invocar(CANAIS.responsaveis.atualizar, entrada),
    excluir: (id) => invocar(CANAIS.responsaveis.excluir, id),
  },
  portfolio: {
    listarItens: (filtro) => invocar(CANAIS.portfolio.listarItens, filtro),
    obterItem: (id) => invocar(CANAIS.portfolio.obterItem, id),
    salvarItem: (entrada) => invocar(CANAIS.portfolio.salvarItem, entrada),
    definirAtivo: (entrada) => invocar(CANAIS.portfolio.definirAtivo, entrada),
    anexarDesenho: (itemId) => invocar(CANAIS.portfolio.anexarDesenho, itemId),
    excluirDesenho: (anexoId) => invocar(CANAIS.portfolio.excluirDesenho, anexoId),
    obterConteudoDesenho: (anexoId) => invocar(CANAIS.portfolio.obterConteudoDesenho, anexoId),
    abrirDesenho: (anexoId) => invocar(CANAIS.portfolio.abrirDesenho, anexoId),
    obterDaAv: (avId) => invocar(CANAIS.portfolio.obterDaAv, avId),
    salvarChecagem: (entrada) => invocar(CANAIS.portfolio.salvarChecagem, entrada),
    concluirAv: (entrada) => invocar(CANAIS.portfolio.concluirAv, entrada),
  },
  reportes: {
    criar: (entrada) => invocar(CANAIS.reportes.criar, entrada),
    listar: (filtro) => invocar(CANAIS.reportes.listar, filtro),
    obter: (id) => invocar(CANAIS.reportes.obter, id),
    registrarAndamento: (entrada) => invocar(CANAIS.reportes.registrarAndamento, entrada),
    obterImagem: (imagemId) => invocar(CANAIS.reportes.obterImagem, imagemId),
  },
  sds: {
    listar: () => invocar(CANAIS.sds.listar),
    obterPorAv: (avId) => invocar(CANAIS.sds.obterPorAv, avId),
    obter: (id) => invocar(CANAIS.sds.obter, id),
    salvar: (entrada) => invocar(CANAIS.sds.salvar, entrada),
    abrir: (id) => invocar(CANAIS.sds.abrir, id),
    aceitar: (entrada) => invocar(CANAIS.sds.aceitar, entrada),
    devolver: (entrada) => invocar(CANAIS.sds.devolver, entrada),
    listarEvidencias: (sdId) => invocar(CANAIS.sds.listarEvidencias, sdId),
    anexarEvidencias: (sdId) => invocar(CANAIS.sds.anexarEvidencias, sdId),
    abrirEvidencia: (anexoId) => invocar(CANAIS.sds.abrirEvidencia, anexoId),
    excluirEvidencia: (anexoId) => invocar(CANAIS.sds.excluirEvidencia, anexoId),
  },
  avs: {
    listar: () => invocar(CANAIS.avs.listar),
    obter: (id) => invocar(CANAIS.avs.obter, id),
    criar: (entrada) => invocar(CANAIS.avs.criar, entrada),
    atualizarComercial: (entrada) => invocar(CANAIS.avs.atualizarComercial, entrada),
    atualizarEquipe: (entrada) => invocar(CANAIS.avs.atualizarEquipe, entrada),
    listarMembros: () => invocar(CANAIS.avs.listarMembros),
    listarCandidatosDaEquipe: () => invocar(CANAIS.avs.listarCandidatosDaEquipe),
    obterEquipePadrao: () => invocar(CANAIS.avs.obterEquipePadrao),
    salvarEquipePadrao: (padroes) => invocar(CANAIS.avs.salvarEquipePadrao, padroes),
    obterDashboard: () => invocar(CANAIS.avs.obterDashboard),
    obterPrazosConfig: () => invocar(CANAIS.avs.obterPrazosConfig),
    entregasNoPrazo: () => invocar(CANAIS.avs.entregasNoPrazo),
    salvarPrazosConfig: (entrada) => invocar(CANAIS.avs.salvarPrazosConfig, entrada),
    obterCapacidadeConfig: () => invocar(CANAIS.avs.obterCapacidadeConfig),
    salvarCapacidadeConfig: (entrada) => invocar(CANAIS.avs.salvarCapacidadeConfig, entrada),
    obterPastaConfig: () => invocar(CANAIS.avs.obterPastaConfig),
    salvarPastaConfig: (entrada) => invocar(CANAIS.avs.salvarPastaConfig, entrada),
    selecionarPastaRaiz: () => invocar(CANAIS.avs.selecionarPastaRaiz),
    criarPasta: (avId) => invocar(CANAIS.avs.criarPasta, avId),
    salvarAnexosNaPasta: (avId) => invocar(CANAIS.avs.salvarAnexosNaPasta, avId),
    listarArquivosDaPasta: (avId) => invocar(CANAIS.avs.listarArquivosDaPasta, avId),
    abrirDaPasta: (entrada) => invocar(CANAIS.avs.abrirDaPasta, entrada),
    listarDocumentosDoCliente: (avId) => invocar(CANAIS.avs.listarDocumentosDoCliente, avId),
    obterPropostaDesign: (avId) => invocar(CANAIS.avs.obterPropostaDesign, avId),
    salvarPropostaDesign: (entrada) => invocar(CANAIS.avs.salvarPropostaDesign, entrada),
    enviarPropostaDesign: (avId) => invocar(CANAIS.avs.enviarPropostaDesign, avId),
    decidirPropostaDesign: (entrada) => invocar(CANAIS.avs.decidirPropostaDesign, entrada),
    anexarDocumentosDoCliente: (entrada) => invocar(CANAIS.avs.anexarDocumentosDoCliente, entrada),
    avancarEtapa: (entrada) => invocar(CANAIS.avs.avancarEtapa, entrada),
    declinar: (entrada) => invocar(CANAIS.avs.declinar, entrada),
    excluir: (entrada) => invocar(CANAIS.avs.excluir, entrada),
    restaurar: (entrada) => invocar(CANAIS.avs.restaurar, entrada),
    listarExclusoes: () => invocar(CANAIS.avs.listarExclusoes),
    obterCenariosMarkup: (avId) => invocar(CANAIS.avs.obterCenariosMarkup, avId),
    salvarCenariosMarkup: (entrada) => invocar(CANAIS.avs.salvarCenariosMarkup, entrada),
    listarHistorico: (avId) => invocar(CANAIS.avs.listarHistorico, avId),
    obterCatalogoCusto: () => invocar(CANAIS.avs.obterCatalogoCusto),
    obterSecaoCusto: (avId) => invocar(CANAIS.avs.obterSecaoCusto, avId),
    salvarSecaoCusto: (entrada) => invocar(CANAIS.avs.salvarSecaoCusto, entrada),
    exportarMapaCustoExcel: (entrada) => invocar(CANAIS.avs.exportarMapaCustoExcel, entrada),
    obterSecaoProduto: (avId) => invocar(CANAIS.avs.obterSecaoProduto, avId),
    salvarSecaoProduto: (entrada) => invocar(CANAIS.avs.salvarSecaoProduto, entrada),
    salvarEmbalagens: (entrada) => invocar(CANAIS.avs.salvarEmbalagens, entrada),
    obterSecaoProcesso: (avId) => invocar(CANAIS.avs.obterSecaoProcesso, avId),
    salvarSecaoProcesso: (entrada) => invocar(CANAIS.avs.salvarSecaoProcesso, entrada),
    obterSaferConfig: () => invocar(CANAIS.avs.obterSaferConfig),
    salvarSaferConfig: (entrada) => invocar(CANAIS.avs.salvarSaferConfig, entrada),
    buscarItemSimilar: (entrada) => invocar(CANAIS.avs.buscarItemSimilar, entrada),
    listarSugestoesItemSimilar: (entrada) => invocar(CANAIS.avs.listarSugestoesItemSimilar, entrada),
    carregarRoteiroSafer: (entrada) => invocar(CANAIS.avs.carregarRoteiroSafer, entrada),
    obterEficienciasSafer: (maquinas) => invocar(CANAIS.avs.obterEficienciasSafer, maquinas),
    verificar: (entrada) => invocar(CANAIS.avs.verificar, entrada),
    justificarAlertas: (entrada) => invocar(CANAIS.avs.justificarAlertas, entrada),
    listarAlertasJustificados: (avId) => invocar(CANAIS.avs.listarAlertasJustificados, avId),
    obterConfigVerificacao: () => invocar(CANAIS.avs.obterConfigVerificacao),
    salvarConfigVerificacao: (entrada) => invocar(CANAIS.avs.salvarConfigVerificacao, entrada),
    abrirCaminho: (caminho) => invocar(CANAIS.avs.abrirCaminho, caminho),
    selecionarCaminho: () => invocar(CANAIS.avs.selecionarCaminho),
    listarAnexos: (avId) => invocar(CANAIS.avs.listarAnexos, avId),
    selecionarEAnexar: (entrada) => invocar(CANAIS.avs.selecionarEAnexar, entrada),
    copiarAnexosDeOutraAv: (entrada) => invocar(CANAIS.avs.copiarAnexosDeOutraAv, entrada),
    obterConteudoAnexo: (anexoId) => invocar(CANAIS.avs.obterConteudoAnexo, anexoId),
    abrirAnexo: (anexoId) => invocar(CANAIS.avs.abrirAnexo, anexoId),
    excluirAnexo: (anexoId) => invocar(CANAIS.avs.excluirAnexo, anexoId),
    gerarExemplos: () => invocar(CANAIS.avs.gerarExemplos),
    listarTemplates: (tipo) => invocar(CANAIS.avs.listarTemplates, tipo),
    salvarTemplate: (entrada) => invocar(CANAIS.avs.salvarTemplate, entrada),
    excluirTemplate: (id) => invocar(CANAIS.avs.excluirTemplate, id),
    finalizarECriarPreSd: (avId) => invocar(CANAIS.avs.finalizarECriarPreSd, avId),
    informarEnvioDaProposta: (entrada) => invocar(CANAIS.avs.informarEnvioDaProposta, entrada),
    listarGrupos: () => invocar(CANAIS.avs.listarGrupos),
    criarGrupo: (entrada) => invocar(CANAIS.avs.criarGrupo, entrada),
    relatorio: () => invocar(CANAIS.avs.relatorio),
    obterSecaoPcp: (avId) => invocar(CANAIS.avs.obterSecaoPcp, avId),
    salvarSecaoPcp: (entrada) => invocar(CANAIS.avs.salvarSecaoPcp, entrada),
    obterContatos: (avId) => invocar(CANAIS.avs.obterContatos, avId),
    salvarContatos: (entrada) => invocar(CANAIS.avs.salvarContatos, entrada),
    aplicarAoGrupo: (entrada) => invocar(CANAIS.avs.aplicarAoGrupo, entrada),
    listarPerfis: () => invocar(CANAIS.avs.listarPerfis),
    salvarPerfil: (entrada) => invocar(CANAIS.avs.salvarPerfil, entrada),
    obterMeuPerfil: () => invocar(CANAIS.avs.obterMeuPerfil),
  },
  cronogramas: {
    listar: () => invocar(CANAIS.cronogramas.listar),
    obter: (id) => invocar(CANAIS.cronogramas.obter, id),
    criar: (entrada) => invocar(CANAIS.cronogramas.criar, entrada),
    atualizar: (entrada) => invocar(CANAIS.cronogramas.atualizar, entrada),
    excluir: (id) => invocar(CANAIS.cronogramas.excluir, id),
  },
  tarefas: {
    obterEstrutura: (cronogramaId) => invocar(CANAIS.tarefas.obterEstrutura, cronogramaId),
    criar: (entrada) => invocar(CANAIS.tarefas.criar, entrada),
    atualizar: (entrada) => invocar(CANAIS.tarefas.atualizar, entrada),
    excluir: (id) => invocar(CANAIS.tarefas.excluir, id),
    deslocarSucessoras: (entrada) => invocar(CANAIS.tarefas.deslocarSucessoras, entrada),
    ajustarDatasDaFase: (entrada) => invocar(CANAIS.tarefas.ajustarDatasDaFase, entrada),
    criarFase: (entrada) => invocar(CANAIS.tarefas.criarFase, entrada),
    atualizarFase: (entrada) => invocar(CANAIS.tarefas.atualizarFase, entrada),
    excluirFase: (id) => invocar(CANAIS.tarefas.excluirFase, id),
    reordenar: (entrada) => invocar(CANAIS.tarefas.reordenar, entrada),
    duplicar: (id) => invocar(CANAIS.tarefas.duplicar, id),
    copiarEstrutura: (entrada) => invocar(CANAIS.tarefas.copiarEstrutura, entrada),
    listarAgenda: () => invocar(CANAIS.tarefas.listarAgenda),
  },
  impressao: {
    exportarPdf: (cronogramaId) => invocar(CANAIS.impressao.exportarPdf, cronogramaId),
    exportarAnalisePdf: (analiseId) => invocar(CANAIS.impressao.exportarAnalisePdf, analiseId),
  },
  ia: {
    estado: () => invocar(CANAIS.ia.estado),
    configurar: (entrada) => invocar(CANAIS.ia.configurar, entrada),
    removerChave: () => invocar(CANAIS.ia.removerChave),
    analisar: (cronogramaId) => invocar(CANAIS.ia.analisar, cronogramaId),
    analisarPortfolio: () => invocar(CANAIS.ia.analisarPortfolio),
    conversar: (entrada) => invocar(CANAIS.ia.conversar, entrada),
    listarAnalises: () => invocar(CANAIS.ia.listarAnalises),
    obterAnalise: (id) => invocar(CANAIS.ia.obterAnalise, id),
    ultimaAnalise: (entrada) => invocar(CANAIS.ia.ultimaAnalise, entrada),
    excluirAnalise: (id) => invocar(CANAIS.ia.excluirAnalise, id),
    obterInstrucoes: () => invocar(CANAIS.ia.obterInstrucoes),
    salvarInstrucoes: (entrada) => invocar(CANAIS.ia.salvarInstrucoes, entrada),
    restaurarChecklist: () => invocar(CANAIS.ia.restaurarChecklist),
    estadoAvs: () => invocar(CANAIS.ia.estadoAvs),
    configurarAvs: (entrada) => invocar(CANAIS.ia.configurarAvs, entrada),
    removerChaveAvs: () => invocar(CANAIS.ia.removerChaveAvs),
    analisarAvs: () => invocar(CANAIS.ia.analisarAvs),
    ultimaAnaliseAvs: () => invocar(CANAIS.ia.ultimaAnaliseAvs),
    conversarAvs: (entrada) => invocar(CANAIS.ia.conversarAvs, entrada),
    sugerirSecaoAv: (entrada) => invocar(CANAIS.ia.sugerirSecaoAv, entrada),
    gastoDoMes: () => invocar(CANAIS.ia.gastoDoMes),
    listarConversas: (escopo) => invocar(CANAIS.ia.listarConversas, escopo),
    obterConversa: (id) => invocar(CANAIS.ia.obterConversa, id),
    excluirConversa: (id) => invocar(CANAIS.ia.excluirConversa, id),
    aplicarProposta: (id) => invocar(CANAIS.ia.aplicarProposta, id),
    descartarProposta: (id) => invocar(CANAIS.ia.descartarProposta, id),
    obterInstrucoesAvs: () => invocar(CANAIS.ia.obterInstrucoesAvs),
    salvarInstrucoesAvs: (entrada) => invocar(CANAIS.ia.salvarInstrucoesAvs, entrada),
    restaurarChecklistAvs: () => invocar(CANAIS.ia.restaurarChecklistAvs),
  },
  preferencias: {
    obter: () => invocar(CANAIS.preferencias.obter),
    definirTema: (tema) => invocar(CANAIS.preferencias.definirTema, tema),
  },
  aparencia,
};

contextBridge.exposeInMainWorld('api', api);

// Marca <html data-vidro-nativo> assim que o elemento existir, antes do CSS ser aplicado,
// para o fundo transparente (Acrylic) valer já na primeira pintura.
if (aparencia.vidroNativo) {
  quandoHouverHtml((html) => html.setAttribute('data-vidro-nativo', ''));
}

function quandoHouverHtml(acao: (html: HTMLElement) => void): void {
  if (document.documentElement) {
    acao(document.documentElement);
    return;
  }
  const observador = new MutationObserver(() => {
    if (!document.documentElement) return;
    observador.disconnect();
    acao(document.documentElement);
  });
  observador.observe(document, { childList: true });
}
