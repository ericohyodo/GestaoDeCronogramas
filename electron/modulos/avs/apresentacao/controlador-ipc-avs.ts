import { z } from 'zod';
import {
  AREAS_AV,
  AREAS_COM_PADRAO_AV,
  AREAS_EQUIPE_AV,
  COMPOSICOES_AV,
  MAXIMO_DE_ITENS_DA_AV,
  CLASSIFICACOES_INVESTIMENTO,
  PAGADORES_INVESTIMENTO,
  SECOES_APLICAVEIS_AO_GRUPO,
  TIPOS_NO_ESTRUTURA,
  TIPOS_TEMPLATE_AV,
  ETAPAS_DE_DECLINIO,
  INCOTERMS,
  SECOES_CUSTO_MATERIAL,
  TIPOS_COLUNA_PLANILHA,
  PAPEIS_AV,
  PAPEIS_ESPECIAIS,
  SECOES_VERIFICADAS,
} from '@contratos/avs.contrato';
import { CANAIS } from '@contratos/canais';
import { TAMANHO_MAXIMO_ASSINATURA_ALERTA, TAMANHO_MAXIMO_CHAVE_ALERTA } from '@contratos/avs.contrato';
import { esquemaId, esquemaSemEntrada } from '../../../nucleo/infraestrutura/ipc/esquemas';
import type { RegistradorIpc } from '../../../nucleo/infraestrutura/ipc/registrador-ipc';
import type { AbrirCaminho } from '../aplicacao/casos-de-uso/abrir-caminho';
import type { VerificarAv } from '../aplicacao/casos-de-uso/verificar-av';
import type { JustificarAlertas } from '../aplicacao/casos-de-uso/justificar-alertas';
import type { ListarAlertasJustificados } from '../aplicacao/casos-de-uso/listar-alertas-justificados';
import type {
  ObterConfigVerificacao,
  SalvarConfigVerificacao,
} from '../aplicacao/casos-de-uso/configurar-verificacao';
import type { AtualizarComercial } from '../aplicacao/casos-de-uso/atualizar-comercial';
import type { ListarPerfisAv, ObterMeuPerfilAv, SalvarPerfilAv } from '../aplicacao/casos-de-uso/perfis-av';
import type { AtualizarEquipe } from '../aplicacao/casos-de-uso/atualizar-equipe';
import type { AvancarEtapa } from '../aplicacao/casos-de-uso/avancar-etapa';
import type { ObterContatosAv, SalvarContatosAv } from '../aplicacao/casos-de-uso/contatos-av';
import type { CriarAv } from '../aplicacao/casos-de-uso/criar-av';
import type { DeclinarAv } from '../aplicacao/casos-de-uso/declinar-av';
import type { ExcluirAv, ListarExclusoesAv, RestaurarAv } from '../aplicacao/casos-de-uso/excluir-av';
import type { ObterCenariosMarkup, SalvarCenariosMarkup } from '../aplicacao/casos-de-uso/cenarios-markup';
import type { AbrirAnexo } from '../aplicacao/casos-de-uso/abrir-anexo';
import type { DefinirDesenhoDoAnexo } from '../aplicacao/casos-de-uso/definir-desenho-do-anexo';
import type { ExcluirAnexo } from '../aplicacao/casos-de-uso/excluir-anexo';
import type {
  AplicarAoGrupo,
  CriarGrupoDeAvs,
  ListarGruposAv,
} from '../aplicacao/casos-de-uso/grupos-av';
import type { FinalizarECriarPreSd } from '../aplicacao/casos-de-uso/finalizar-e-criar-pre-sd';
import type { InformarEnvioDaProposta } from '../aplicacao/casos-de-uso/informar-envio-da-proposta';
import type { GerarAvsExemplo } from '../aplicacao/casos-de-uso/gerar-avs-exemplo';
import type {
  ExcluirTemplateAv,
  ListarTemplatesAv,
  SalvarTemplateAv,
} from '../aplicacao/casos-de-uso/templates-av';
import type { ListarAnexos } from '../aplicacao/casos-de-uso/listar-anexos';
import type { ListarAvs } from '../aplicacao/casos-de-uso/listar-avs';
import type { ListarAlteracoesDeOutros } from '../aplicacao/casos-de-uso/alteracoes-de-outros';
import type { ListarHistoricoAv } from '../aplicacao/casos-de-uso/listar-historico';
import type { SalvarEmbalagens } from '../aplicacao/casos-de-uso/salvar-embalagens';
import type {
  DecidirPropostaDesign,
  EnviarPropostaDesign,
  ListarDesenhosDaAv,
  SalvarPropostaDesign,
} from '../aplicacao/casos-de-uso/proposta-design';
import type { ListarMembros } from '../aplicacao/casos-de-uso/listar-membros';
import type { ListarCandidatosDaEquipe, ObterEquipePadrao, SalvarEquipePadrao } from '../aplicacao/casos-de-uso/equipe-padrao-config';
import type { ObterAv } from '../aplicacao/casos-de-uso/obter-av';
import type { ObterCatalogoCusto } from '../aplicacao/casos-de-uso/obter-catalogo-custo';
import type { ObterConteudoAnexo } from '../aplicacao/casos-de-uso/obter-conteudo-anexo';
import type { ObterDashboard } from '../aplicacao/casos-de-uso/obter-dashboard';
import type { ObterEntregasNoPrazo } from '../aplicacao/casos-de-uso/obter-entregas-no-prazo';
import type { ObterPrazosConfig, SalvarPrazosConfig } from '../aplicacao/casos-de-uso/configurar-prazos-das-areas';
import type { ObterCapacidadeConfig, SalvarCapacidadeConfig } from '../aplicacao/casos-de-uso/configurar-capacidade';
import type {
  AbrirDaPasta,
  AnexarDocumentosDoCliente,
  ListarDocumentosDoCliente,
  CriarPastaDaAv,
  SalvarAnexosNaPasta,
  ListarArquivosDaPasta,
  ObterPastaConfig,
  SalvarPastaConfig,
  SelecionarPastaRaiz,
} from '../aplicacao/casos-de-uso/pasta-da-av';
import type { ObterSecaoCusto } from '../aplicacao/casos-de-uso/obter-secao-custo';
import type { ObterSecaoProcesso } from '../aplicacao/casos-de-uso/obter-secao-processo';
import type { ObterSecaoProduto } from '../aplicacao/casos-de-uso/obter-secao-produto';
import type { ObterRelatorioAvs } from '../aplicacao/casos-de-uso/obter-relatorio-avs';
import type { ObterSecaoPcp, SalvarSecaoPcp } from '../aplicacao/casos-de-uso/secao-pcp';
import type { SalvarSecaoCusto } from '../aplicacao/casos-de-uso/salvar-secao-custo';
import type { ExportarMapaCustoExcel } from '../aplicacao/casos-de-uso/exportar-mapa-custo-excel';
import type { SalvarSecaoProcesso } from '../aplicacao/casos-de-uso/salvar-secao-processo';
import type {
  BuscarItemSimilar,
  CarregarRoteiroSafer,
  ListarSugestoesItemSimilar,
  ObterEficienciasDasMaquinas,
  ObterSaferConfig,
  SalvarSaferConfig,
} from '../aplicacao/casos-de-uso/safer';
import type { SalvarSecaoProduto } from '../aplicacao/casos-de-uso/salvar-secao-produto';
import type { SelecionarCaminho } from '../aplicacao/casos-de-uso/selecionar-caminho';
import type { SelecionarEAnexar } from '../aplicacao/casos-de-uso/selecionar-e-anexar';
import type { CopiarAnexosDeOutraAv } from '../aplicacao/casos-de-uso/copiar-anexos-de-outra-av';

export interface CasosDeUsoAvs {
  listar: ListarAvs;
  obter: ObterAv;
  criar: CriarAv;
  atualizarComercial: Pick<AtualizarComercial, 'executar'>;
  atualizarEquipe: AtualizarEquipe;
  listarMembros: ListarMembros;
  listarCandidatosDaEquipe: ListarCandidatosDaEquipe;
  obterEquipePadrao: ObterEquipePadrao;
  salvarEquipePadrao: SalvarEquipePadrao;
  obterDashboard: ObterDashboard;
  obterPrazosConfig: ObterPrazosConfig;
  entregasNoPrazo: ObterEntregasNoPrazo;
  salvarPrazosConfig: SalvarPrazosConfig;
  obterCapacidadeConfig: ObterCapacidadeConfig;
  salvarCapacidadeConfig: SalvarCapacidadeConfig;
  obterPastaConfig: ObterPastaConfig;
  salvarPastaConfig: SalvarPastaConfig;
  selecionarPastaRaiz: SelecionarPastaRaiz;
  criarPasta: CriarPastaDaAv;
  salvarAnexosNaPasta: SalvarAnexosNaPasta;
  listarArquivosDaPasta: ListarArquivosDaPasta;
  abrirDaPasta: AbrirDaPasta;
  listarDocumentosDoCliente: ListarDocumentosDoCliente;
  listarDesenhos: ListarDesenhosDaAv;
  salvarPropostaDesign: Pick<SalvarPropostaDesign, 'executar'>;
  enviarPropostaDesign: Pick<EnviarPropostaDesign, 'executar'>;
  decidirPropostaDesign: DecidirPropostaDesign;
  anexarDocumentosDoCliente: Pick<AnexarDocumentosDoCliente, 'executar'>;
  avancarEtapa: Pick<AvancarEtapa, 'executar'>;
  declinar: DeclinarAv;
  excluir: Pick<ExcluirAv, 'executar'>;
  restaurar: Pick<RestaurarAv, 'executar'>;
  listarExclusoes: Pick<ListarExclusoesAv, 'executar'>;
  obterCenariosMarkup: Pick<ObterCenariosMarkup, 'executar'>;
  salvarCenariosMarkup: Pick<SalvarCenariosMarkup, 'executar'>;
  listarHistorico: ListarHistoricoAv;
  listarAlteracoesDeOutros: ListarAlteracoesDeOutros;
  obterCatalogoCusto: ObterCatalogoCusto;
  obterSecaoCusto: ObterSecaoCusto;
  salvarSecaoCusto: Pick<SalvarSecaoCusto, 'executar'>;
  exportarMapaCustoExcel: ExportarMapaCustoExcel;
  obterSecaoProduto: ObterSecaoProduto;
  salvarSecaoProduto: Pick<SalvarSecaoProduto, 'executar'>;
  salvarEmbalagens: Pick<SalvarEmbalagens, 'executar'>;
  obterSecaoProcesso: ObterSecaoProcesso;
  salvarSecaoProcesso: Pick<SalvarSecaoProcesso, 'executar'>;
  obterSaferConfig: ObterSaferConfig;
  salvarSaferConfig: SalvarSaferConfig;
  buscarItemSimilar: BuscarItemSimilar;
  listarSugestoesItemSimilar: ListarSugestoesItemSimilar;
  carregarRoteiroSafer: CarregarRoteiroSafer;
  obterEficienciasSafer: ObterEficienciasDasMaquinas;
  verificar: Pick<VerificarAv, 'executar'>;
  justificarAlertas: Pick<JustificarAlertas, 'executar'>;
  listarAlertasJustificados: Pick<ListarAlertasJustificados, 'executar'>;
  obterConfigVerificacao: ObterConfigVerificacao;
  salvarConfigVerificacao: SalvarConfigVerificacao;
  abrirCaminho: AbrirCaminho;
  selecionarCaminho: SelecionarCaminho;
  listarAnexos: ListarAnexos;
  selecionarEAnexar: Pick<SelecionarEAnexar, 'executar'>;
  definirDesenhoDoAnexo: Pick<DefinirDesenhoDoAnexo, 'executar'>;
  copiarAnexosDeOutraAv: Pick<CopiarAnexosDeOutraAv, 'executar'>;
  obterConteudoAnexo: ObterConteudoAnexo;
  excluirAnexo: Pick<ExcluirAnexo, 'executar'>;
  abrirAnexo: AbrirAnexo;
  gerarExemplos: GerarAvsExemplo;
  finalizarECriarPreSd: Pick<FinalizarECriarPreSd, 'executar'>;
  informarEnvioDaProposta: Pick<InformarEnvioDaProposta, 'executar'>;
  listarGrupos: ListarGruposAv;
  criarGrupo: Pick<CriarGrupoDeAvs, 'executar'>;
  aplicarAoGrupo: AplicarAoGrupo;
  relatorio: ObterRelatorioAvs;
  obterSecaoPcp: ObterSecaoPcp;
  salvarSecaoPcp: Pick<SalvarSecaoPcp, 'executar'>;
  obterContatos: ObterContatosAv;
  salvarContatos: Pick<SalvarContatosAv, 'executar'>;
  listarTemplates: ListarTemplatesAv;
  salvarTemplate: SalvarTemplateAv;
  excluirTemplate: ExcluirTemplateAv;
  listarPerfis: ListarPerfisAv;
  salvarPerfil: SalvarPerfilAv;
  obterMeuPerfil: ObterMeuPerfilAv;
}

/** Chave de um desenho da AV: vazia, id do item ou `cod:…`/`desc:…` (código ou descrição do componente). */
const esquemaChaveDoDesenho = z.string().max(600);

const esquemaVersao = z.number().int().positive().nullish();

const esquemaMembros = z.object(Object.fromEntries(AREAS_EQUIPE_AV.map((area) => [area, z.string().nullish()])));

/** Produtos da AV de múltiplos itens: quantidade mínima, repetidos e vazios são conferidos no domínio. */
const esquemaItensDaAv = z
  .array(
    z.object({
      id: z.string().max(100).nullish(),
      codigo: z.string().max(200),
      descricao: z.string().max(400),
      volumeAnual: z.number().finite().nullish(),
    }),
  )
  .max(MAXIMO_DE_ITENS_DA_AV);

const esquemaCriar = z.object({
  composicao: z.enum(COMPOSICOES_AV).optional(),
  itens: esquemaItensDaAv.optional(),
  componentes: z.array(z.object({ codigo: z.string().max(200), descricao: z.string().max(400) })).max(100).optional(),
  volumeAnual: z.number().finite().nullish(),
  tipo: z.enum(['completa', 'portfolio']).optional(),
  itemPortfolioId: z.string().min(1).nullish(),
  descricao: z.string(),
  cliente: z.string().nullish(),
  codigo: z.string().nullish(),
  complexidade: z.string().nullish(),
  solicitante: z.string().nullish(),
  prazoCliente: z.string().nullish(),
  membros: esquemaMembros.partial().optional(),
});

const esquemaAtualizarComercial = z.object({
  avId: esquemaId,
  itens: esquemaItensDaAv.optional(),
  versaoEsperada: esquemaVersao,
  cliente: z.string().nullish(),
  codigo: z.string().nullish(),
  descricao: z.string().optional(),
  complexidade: z.string().nullish(),
  solicitante: z.string().nullish(),
  prazoCliente: z.string().nullish(),
  desenhoClienteRef: z.string().nullish(),
  contatoComercial: z.string().nullish(),
  emailComercial: z.string().nullish(),
  foneComercial: z.string().nullish(),
  contatoTecnico: z.string().nullish(),
  dataFechamento: z.string().nullish(),
  programa: z.string().nullish(),
  volumeAnual: z.number().nullish(),
  anoSopEop: z.string().nullish(),
  respAbertura: z.string().nullish(),
  linha: z.string().nullish(),
  origemProjeto: z.string().nullish(),
  familia: z.string().nullish(),
  localEntrega: z.string().nullish(),
  conceitoLogistico: z.string().nullish(),
  respEmbalagem: z.string().nullish(),
  infoComplementarComercial: z.string().nullish(),
});

const esquemaAtualizarEquipe = z.object({
  avId: esquemaId,
  membros: esquemaMembros.partial(),
});

const esquemaAvancarEtapa = z.object({
  avId: esquemaId,
  comentario: z.string().nullish(),
});

const esquemaInformarEnvioDaProposta = z.object({
  avId: esquemaId,
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
});

const esquemaDeclinar = z.object({
  avId: esquemaId,
  etapa: z.enum(ETAPAS_DE_DECLINIO),
  motivo: z.string(),
  comentario: z.string().nullish(),
});

/** Excluir e restaurar: o tamanho da justificativa é conferido no domínio, com mensagem própria. */
const esquemaJustificada = z.object({ avId: esquemaId, justificativa: z.string().max(2000) });

const esquemaCenariosMarkup = z.object({
  avId: esquemaId,
  versaoEsperada: z.number().int().nullish(),
  cenarios: z
    .array(z.object({ nome: z.string().max(200), markup: z.number(), escolhido: z.boolean() }))
    .max(50),
});

const esquemaItemMaterial = z.object({
  secao: z.enum(SECOES_CUSTO_MATERIAL),
  codigoItem: z.string().nullish(),
  descricao: z.string(),
  qtdeBruta: z.number().nullish(),
  qtdeNet: z.number().nullish(),
  unidadeMedida: z.string().nullish(),
  custoUnitario: z.number().nullish(),
  custoTotal: z.number().nullish(),
  itemId: z.string().max(100).nullish(),
  bloco: z.string().max(300).nullish(),
});

const esquemaItemProcesso = z.object({
  processo: z.string().nullish(),
  maquina: z.string().nullish(),
  pecasHora: z.number().nullish(),
  eficiencia: z.number().min(0).max(200).nullish(),
  qtdeColaboradores: z.number().nullish(),
  taxaMod: z.number().nullish(),
  taxaMoi: z.number().nullish(),
  taxaGgf: z.number().nullish(),
  custoTotal: z.number().nullish(),
  bloco: z.string().max(300).nullish(),
  quantidade: z.number().positive().max(1_000_000).nullish(),
});

const esquemaSalvarSecaoCusto = z.object({
  avId: esquemaId,
  versaoEsperada: esquemaVersao,
  incoterm: z.enum(INCOTERMS).nullish(),
  observacoes: z.string().nullish(),
  materiais: z.array(esquemaItemMaterial),
  processo: z.array(esquemaItemProcesso),
});

// Exportação em Excel: limites folgados para uma AV real, mas que barram pedidos absurdos.
const TEXTO_DA_PLANILHA = z.string().max(2_000);
const esquemaColunaPlanilha = z.object({ titulo: z.string().min(1).max(80), tipo: z.enum(TIPOS_COLUNA_PLANILHA) });
const esquemaTabelaPlanilha = z.object({
  titulo: z.string().min(1).max(120),
  colunas: z.array(esquemaColunaPlanilha).min(1).max(15),
  linhas: z.array(z.array(z.union([TEXTO_DA_PLANILHA, z.number(), z.null()])).max(15)).max(2_000),
  subtotal: z.number().nullable(),
});
const esquemaExportarMapaCustoExcel = z.object({
  avId: esquemaId,
  incoterm: z.string().max(20).nullable(),
  observacoes: z.string().max(10_000).nullable(),
  tabelas: z.array(esquemaTabelaPlanilha).max(20),
  resumo: z
    .array(z.object({ rotulo: z.string().min(1).max(120), valor: z.number(), tipo: z.enum(['moeda_peca', 'moeda']) }))
    .max(20),
});

const esquemaInvestimento = z.object({
  descricao: z.string(),
  classificacao: z.enum(CLASSIFICACOES_INVESTIMENTO).nullish(),
  valor: z.number().nullish(),
});

const esquemaNoEstrutura = z.object({
  chave: z.string().min(1).max(100),
  paiChave: z.string().max(100).nullable(),
  tipo: z.enum(TIPOS_NO_ESTRUTURA),
  codigo: z.string().nullish(),
  descricao: z.string(),
  quantidade: z.number().nullish(),
  unidade: z.string().nullish(),
  pecasPorEmbalagem: z.number().int().min(1).max(10_000_000).nullish(),
  qtdEmbalagens: z.number().int().min(1).max(10_000_000).nullish(),
  itemId: z.string().max(100).nullish(),
});

const esquemaSalvarSecaoProduto = z.object({
  avId: esquemaId,
  versaoEsperada: esquemaVersao,
  descritivoTecnicoExistente: z.boolean().nullish(),
  descritivoTecnicoDisponivel: z.boolean().nullish(),
  descritivoTecnicoNaoAplica: z.boolean().nullish(),
  desenho2dExistente: z.boolean().nullish(),
  desenho2dDisponivel: z.boolean().nullish(),
  desenho2dNaoAplica: z.boolean().nullish(),
  desenho3dExistente: z.boolean().nullish(),
  desenho3dDisponivel: z.boolean().nullish(),
  desenho3dNaoAplica: z.boolean().nullish(),
  desenhoInterfacesExistente: z.boolean().nullish(),
  desenhoInterfacesDisponivel: z.boolean().nullish(),
  desenhoInterfacesNaoAplica: z.boolean().nullish(),
  normasTecnicasExistente: z.boolean().nullish(),
  normasTecnicasDisponivel: z.boolean().nullish(),
  normasTecnicasNaoAplica: z.boolean().nullish(),
  requisitosClienteExistente: z.boolean().nullish(),
  requisitosClienteDisponivel: z.boolean().nullish(),
  requisitosClienteNaoAplica: z.boolean().nullish(),
  requisitosGarantiaExistente: z.boolean().nullish(),
  requisitosGarantiaDisponivel: z.boolean().nullish(),
  requisitosGarantiaNaoAplica: z.boolean().nullish(),
  descritivoTecnicoLink: z.string().nullish(),
  desenho2dLink: z.string().nullish(),
  desenho3dLink: z.string().nullish(),
  desenhoInterfacesLink: z.string().nullish(),
  normasTecnicasLink: z.string().nullish(),
  requisitosClienteLink: z.string().nullish(),
  requisitosGarantiaLink: z.string().nullish(),
  escopoTecnico: z.string().nullish(),
  riscosProjeto: z.string().nullish(),
  premissasProjeto: z.string().nullish(),
  recursosProjeto: z.string().nullish(),
  restricoesProjeto: z.string().nullish(),
  infoComplementar: z.string().nullish(),
  prazoPrototipoDias: z.number().nullish(),
  itemSimilar: z.boolean().nullish(),
  itensSimilares: z
    .array(z.object({ texto: z.string().max(200), desenho: esquemaChaveDoDesenho.nullable() }))
    .max(50)
    .optional(),
  complexidade: z.string().nullish(),
  // A lista é conferida no caso de uso (mensagem em português para a tela).
  materialPrincipal: z.string().max(100).nullish(),
  processoPrincipal: z.string().max(100).nullish(),
  estrutura: z.array(esquemaNoEstrutura).max(500),
  investimentos: z.array(esquemaInvestimento),
});

const esquemaSalvarEmbalagens = z.object({
  avId: esquemaId,
  embalagens: z.array(esquemaNoEstrutura).max(500),
});

const esquemaInvestimentoOperacao = z
  .object({
    valor: z.number().nullish(),
    descricao: z.string().max(400).nullish(),
    pagoPor: z.enum(PAGADORES_INVESTIMENTO).nullish(),
  })
  .nullish();

const esquemaOperacao = z.object({
  descricao: z.string(),
  maquina: z.string().nullish(),
  pecasHora: z.number().nullish(),
  pecasHoraOrigem: z.enum(['manual', 'maquina', 'folha', 'template', 'av', 'ia']).nullish(),
  pecasHoraReferencia: z.string().max(200).nullish(),
  bloco: z.string().max(200).nullish(),
  setor: z.string().max(200).nullish(),
  indireta: z.boolean().optional(),
  qtdeOperadores: z.number().nullish(),
  eficiencia: z.number().nullish(),
  eficienciaOrigem: z.enum(['safer', 'manual', 'padrao']).nullish(),
  eficienciaLidaEm: z.string().max(40).nullish(),
  // ~3 MB de imagem em base64; o domínio valida o formato.
  croqui: z.string().max(4_000_000).nullish(),
  investimentos: z
    .object({
      acessorios: esquemaInvestimentoOperacao,
      ferramental: esquemaInvestimentoOperacao,
      maquina: esquemaInvestimentoOperacao,
      dispositivo: esquemaInvestimentoOperacao,
    })
    .nullish(),
});

const esquemaBlocoProcesso = z.object({
  chave: z.string().min(1).max(200),
  codigoFerkoda: z.string().max(200).nullable(),
  // ~3 MB de imagem em base64; o domínio valida o formato.
  croqui: z.string().max(4_000_000).nullable(),
  baseOrigem: z.string().max(400).nullable(),
});

const esquemaTemplate = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('operacoes'), nome: z.string(), itens: z.array(esquemaOperacao) }),
  z.object({ tipo: z.literal('custo_processo'), nome: z.string(), itens: z.array(esquemaItemProcesso) }),
]);

const esquemaSalvarSecaoProcesso = z.object({
  avId: esquemaId,
  versaoEsperada: esquemaVersao,
  prazoProducaoDias: z.number().nullish(),
  layoutSemAlteracoes: z.boolean().optional(),
  blocos: z.array(esquemaBlocoProcesso).max(200).optional(),
  operacoes: z.array(esquemaOperacao).max(500),
  investimentos: z.array(esquemaInvestimento),
});

const esquemaSaferConfig = z.object({
  arquivoFolhaProcesso: z.string().max(260).nullable(),
  arquivoProdutos: z.string().max(260).nullable(),
});

const esquemaSelecionarEAnexar = z.object({
  avId: esquemaId,
  secao: z.enum(AREAS_AV),
  desenho: esquemaChaveDoDesenho.optional(),
});

const esquemaCopiarAnexosDeOutraAv = z.object({
  avIdDestino: esquemaId,
  avIdOrigem: esquemaId,
  secao: z.enum(AREAS_AV),
});

export function registrarIpcAvs(ipc: RegistradorIpc, casos: CasosDeUsoAvs): void {
  ipc.registrar(CANAIS.avs.listar, 'leitura', esquemaSemEntrada, () => casos.listar.executar());
  ipc.registrar(CANAIS.avs.obter, 'leitura', esquemaId, (id) => casos.obter.executar(id));
  ipc.registrar(CANAIS.avs.criar, 'tarefas', esquemaCriar, (entrada) => casos.criar.executar(entrada));
  ipc.registrar(CANAIS.avs.atualizarComercial, 'tarefas', esquemaAtualizarComercial, (entrada) =>
    casos.atualizarComercial.executar(entrada),
  );
  ipc.registrar(CANAIS.avs.atualizarEquipe, 'tarefas', esquemaAtualizarEquipe, (entrada) =>
    casos.atualizarEquipe.executar(entrada),
  );
  ipc.registrar(CANAIS.avs.listarCandidatosDaEquipe, 'leitura', esquemaSemEntrada, () =>
    casos.listarCandidatosDaEquipe.executar(),
  );
  ipc.registrar(CANAIS.avs.obterEquipePadrao, 'leitura', esquemaSemEntrada, () => casos.obterEquipePadrao.executar());
  ipc.registrar(
    CANAIS.avs.salvarEquipePadrao,
    'administracao',
    z
      .array(z.object({ area: z.enum(AREAS_COM_PADRAO_AV), linha: z.string().max(60), usuarioId: esquemaId }))
      .max(50),
    (padroes) => casos.salvarEquipePadrao.executar(padroes),
  );
  ipc.registrar(CANAIS.avs.listarMembros, 'leitura', esquemaSemEntrada, () =>
    casos.listarMembros.executar(),
  );
  ipc.registrar(CANAIS.avs.obterDashboard, 'leitura', esquemaSemEntrada, () =>
    casos.obterDashboard.executar(),
  );
  ipc.registrar(CANAIS.avs.obterPrazosConfig, 'leitura', esquemaSemEntrada, () => casos.obterPrazosConfig.executar());
  ipc.registrar(CANAIS.avs.obterCapacidadeConfig, 'leitura', esquemaSemEntrada, () =>
    casos.obterCapacidadeConfig.executar(),
  );
  // Pasta da AV no Windows: raiz (administrador), criação (Comercial), visualizador e abertura (leitura).
  ipc.registrar(CANAIS.avs.obterPastaConfig, 'leitura', esquemaSemEntrada, () => casos.obterPastaConfig.executar());
  ipc.registrar(
    CANAIS.avs.salvarPastaConfig,
    'administracao',
    z.object({ pastaRaiz: z.string().max(200).nullable() }),
    (entrada) => casos.salvarPastaConfig.executar(entrada),
  );
  ipc.registrar(CANAIS.avs.selecionarPastaRaiz, 'administracao', esquemaSemEntrada, () =>
    casos.selecionarPastaRaiz.executar(),
  );
  ipc.registrar(CANAIS.avs.criarPasta, 'tarefas', esquemaId, (avId) => casos.criarPasta.executar(avId));
  ipc.registrar(CANAIS.avs.salvarAnexosNaPasta, 'tarefas', esquemaId, (avId) => casos.salvarAnexosNaPasta.executar(avId));
  ipc.registrar(CANAIS.avs.listarDesenhos, 'leitura', esquemaId, (avId) => casos.listarDesenhos.executar(avId));
  ipc.registrar(
    CANAIS.avs.salvarPropostaDesign,
    'tarefas',
    z.object({
      avId: esquemaId,
      desenho: esquemaChaveDoDesenho.optional(),
      haProposta: z.boolean(),
      justificativa: z.string().max(4000).nullish(),
      desenhoAceito: z.boolean().optional(),
    }),
    (entrada) => casos.salvarPropostaDesign.executar(entrada),
  );
  ipc.registrar(
    CANAIS.avs.enviarPropostaDesign,
    'tarefas',
    z.object({ avId: esquemaId, desenho: esquemaChaveDoDesenho.optional() }),
    (entrada) => casos.enviarPropostaDesign.executar(entrada),
  );
  ipc.registrar(
    CANAIS.avs.decidirPropostaDesign,
    'tarefas',
    z.object({ avId: esquemaId, desenho: esquemaChaveDoDesenho.optional(), aprovar: z.boolean(), motivo: z.string().max(1000).nullish() }),
    (entrada) => casos.decidirPropostaDesign.executar(entrada),
  );
  ipc.registrar(CANAIS.avs.listarDocumentosDoCliente, 'leitura', esquemaId, (avId) =>
    casos.listarDocumentosDoCliente.executar(avId),
  );
  ipc.registrar(
    CANAIS.avs.anexarDocumentosDoCliente,
    'tarefas',
    z.object({
      avId: esquemaId,
      // 25 MB em base64 ≈ 35 milhões de caracteres; até 20 arquivos por vez.
      arquivos: z.array(z.object({ nome: z.string().min(1).max(260), base64: z.string().max(36_000_000) })).max(20).optional(),
    }),
    (entrada) => casos.anexarDocumentosDoCliente.executar(entrada),
  );
  ipc.registrar(CANAIS.avs.listarArquivosDaPasta, 'leitura', esquemaId, (avId) =>
    casos.listarArquivosDaPasta.executar(avId),
  );
  ipc.registrar(
    CANAIS.avs.abrirDaPasta,
    'leitura',
    z.object({ avId: esquemaId, caminhoRelativo: z.string().max(400).nullish() }),
    (entrada) => casos.abrirDaPasta.executar(entrada),
  );
  ipc.registrar(
    CANAIS.avs.salvarCapacidadeConfig,
    'administracao',
    z.object({ horasPorTurno: z.number().positive().max(24), diasProdutivosMes: z.number().int().min(1).max(31) }),
    (entrada) => casos.salvarCapacidadeConfig.executar(entrada),
  );
  ipc.registrar(CANAIS.avs.entregasNoPrazo, 'leitura', esquemaSemEntrada, () => casos.entregasNoPrazo.executar());
  const diasUteis = z.number().int().min(1).max(30);
  ipc.registrar(
    CANAIS.avs.salvarPrazosConfig,
    'administracao',
    z.object({ produto: diasUteis, processo: diasUteis, pcp: diasUteis, custo: diasUteis }),
    (entrada) => casos.salvarPrazosConfig.executar(entrada),
  );
  ipc.registrar(CANAIS.avs.avancarEtapa, 'tarefas', esquemaAvancarEtapa, (entrada) =>
    casos.avancarEtapa.executar(entrada),
  );
  ipc.registrar(CANAIS.avs.declinar, 'tarefas', esquemaDeclinar, (entrada) =>
    casos.declinar.executar(entrada),
  );
  ipc.registrar(CANAIS.avs.excluir, 'tarefas', esquemaJustificada, (entrada) => casos.excluir.executar(entrada));
  ipc.registrar(CANAIS.avs.restaurar, 'tarefas', esquemaJustificada, (entrada) => casos.restaurar.executar(entrada));
  ipc.registrar(CANAIS.avs.listarExclusoes, 'leitura', esquemaSemEntrada, () => casos.listarExclusoes.executar());
  ipc.registrar(CANAIS.avs.obterCenariosMarkup, 'leitura', esquemaId, (avId) =>
    casos.obterCenariosMarkup.executar(avId),
  );
  ipc.registrar(CANAIS.avs.salvarCenariosMarkup, 'tarefas', esquemaCenariosMarkup, (entrada) =>
    casos.salvarCenariosMarkup.executar(entrada),
  );
  ipc.registrar(CANAIS.avs.listarHistorico, 'leitura', esquemaId, (avId) =>
    casos.listarHistorico.executar(avId),
  );
  ipc.registrar(CANAIS.avs.listarAlteracoesDeOutros, 'leitura', esquemaId, (avId) =>
    casos.listarAlteracoesDeOutros.executar(avId),
  );
  ipc.registrar(CANAIS.avs.obterCatalogoCusto, 'leitura', esquemaSemEntrada, () =>
    casos.obterCatalogoCusto.executar(),
  );
  ipc.registrar(CANAIS.avs.obterSecaoCusto, 'leitura', esquemaId, (avId) =>
    casos.obterSecaoCusto.executar(avId),
  );
  ipc.registrar(CANAIS.avs.salvarSecaoCusto, 'tarefas', esquemaSalvarSecaoCusto, (entrada) =>
    casos.salvarSecaoCusto.executar(entrada),
  );
  // Quem edita o Custo exporta (conferido também no caso de uso).
  ipc.registrar(CANAIS.avs.exportarMapaCustoExcel, 'tarefas', esquemaExportarMapaCustoExcel, (entrada) =>
    casos.exportarMapaCustoExcel.executar(entrada),
  );
  ipc.registrar(CANAIS.avs.obterSecaoProduto, 'leitura', esquemaId, (avId) =>
    casos.obterSecaoProduto.executar(avId),
  );
  ipc.registrar(CANAIS.avs.salvarEmbalagens, 'tarefas', esquemaSalvarEmbalagens, (entrada) =>
    casos.salvarEmbalagens.executar(entrada),
  );
  ipc.registrar(CANAIS.avs.salvarSecaoProduto, 'tarefas', esquemaSalvarSecaoProduto, (entrada) =>
    casos.salvarSecaoProduto.executar(entrada),
  );
  ipc.registrar(CANAIS.avs.obterSecaoProcesso, 'leitura', esquemaId, (avId) =>
    casos.obterSecaoProcesso.executar(avId),
  );
  ipc.registrar(CANAIS.avs.salvarSecaoProcesso, 'tarefas', esquemaSalvarSecaoProcesso, (entrada) =>
    casos.salvarSecaoProcesso.executar(entrada),
  );
  // SAFER (bancos Access da fábrica, só leitura): configuração (administrador), item similar e eficiências.
  ipc.registrar(CANAIS.avs.obterSaferConfig, 'leitura', esquemaSemEntrada, () => casos.obterSaferConfig.executar());
  ipc.registrar(CANAIS.avs.salvarSaferConfig, 'administracao', esquemaSaferConfig, (entrada) =>
    casos.salvarSaferConfig.executar(entrada),
  );
  ipc.registrar(
    CANAIS.avs.buscarItemSimilar,
    'leitura',
    z.object({ termo: z.string().max(100), avId: z.string().max(100).nullish() }),
    (entrada) => casos.buscarItemSimilar.executar(entrada),
  );
  ipc.registrar(
    CANAIS.avs.listarSugestoesItemSimilar,
    'leitura',
    z.object({ avId: z.string().max(100).nullish() }),
    (entrada) => casos.listarSugestoesItemSimilar.executar(entrada),
  );
  ipc.registrar(
    CANAIS.avs.carregarRoteiroSafer,
    'leitura',
    z.object({ cliente: z.string().max(100), codigo: z.string().min(1).max(100) }),
    (entrada) => casos.carregarRoteiroSafer.executar(entrada),
  );
  ipc.registrar(CANAIS.avs.obterEficienciasSafer, 'leitura', z.array(z.string().max(100)).max(500), (maquinas) =>
    casos.obterEficienciasSafer.executar(maquinas),
  );
  ipc.registrar(
    CANAIS.avs.verificar,
    'leitura',
    z.object({ avId: z.string().min(1).max(64), secao: z.enum(SECOES_VERIFICADAS).optional() }),
    (entrada) => casos.verificar.executar(entrada),
  );
  ipc.registrar(
    CANAIS.avs.justificarAlertas,
    'tarefas',
    z.object({
      avId: z.string().min(1).max(64),
      itens: z
        .array(z.object({
            chave: z.string().min(1).max(TAMANHO_MAXIMO_CHAVE_ALERTA),
            assinatura: z.string().min(1).max(TAMANHO_MAXIMO_ASSINATURA_ALERTA),
            motivo: z.string().max(500),
          }),)
        .min(1)
        .max(100),
    }),
    (entrada) => casos.justificarAlertas.executar(entrada),
  );
  ipc.registrar(CANAIS.avs.listarAlertasJustificados, 'leitura', z.string().min(1).max(64), (avId) =>
    casos.listarAlertasJustificados.executar(avId),
  );
  ipc.registrar(CANAIS.avs.obterConfigVerificacao, 'leitura', esquemaSemEntrada, () => casos.obterConfigVerificacao.executar());
  ipc.registrar(
    CANAIS.avs.salvarConfigVerificacao,
    'administracao',
    z.object({
      toleranciaPecasHoraPct: z.number(),
      diferencaEficienciaPp: z.number(),
      toleranciaMaterialPct: z.number(),
      toleranciaCustoTotalPct: z.number(),
      minimoReferencias: z.number().int(),
      presencaMinimaPct: z.number(),
    }),
    (entrada) => casos.salvarConfigVerificacao.executar(entrada),
  );
  ipc.registrar(CANAIS.avs.abrirCaminho, 'leitura', esquemaId, (caminho) =>
    casos.abrirCaminho.executar(caminho),
  );
  ipc.registrar(CANAIS.avs.selecionarCaminho, 'leitura', esquemaSemEntrada, () =>
    casos.selecionarCaminho.executar(),
  );
  ipc.registrar(CANAIS.avs.listarAnexos, 'leitura', esquemaId, (avId) =>
    casos.listarAnexos.executar(avId),
  );
  ipc.registrar(CANAIS.avs.selecionarEAnexar, 'tarefas', esquemaSelecionarEAnexar, (entrada) =>
    casos.selecionarEAnexar.executar(entrada),
  );
  ipc.registrar(
    CANAIS.avs.definirDesenhoDoAnexo,
    'tarefas',
    z.object({ anexoId: esquemaId, desenho: esquemaChaveDoDesenho }),
    (entrada) => casos.definirDesenhoDoAnexo.executar(entrada),
  );
  ipc.registrar(CANAIS.avs.copiarAnexosDeOutraAv, 'tarefas', esquemaCopiarAnexosDeOutraAv, (entrada) =>
    casos.copiarAnexosDeOutraAv.executar(entrada),
  );
  ipc.registrar(CANAIS.avs.obterConteudoAnexo, 'leitura', esquemaId, (anexoId) =>
    casos.obterConteudoAnexo.executar(anexoId),
  );
  ipc.registrar(CANAIS.avs.excluirAnexo, 'tarefas', esquemaId, (anexoId) =>
    casos.excluirAnexo.executar(anexoId),
  );
  ipc.registrar(CANAIS.avs.abrirAnexo, 'leitura', esquemaId, (anexoId) => casos.abrirAnexo.executar(anexoId));
  ipc.registrar(CANAIS.avs.gerarExemplos, 'administracao', esquemaSemEntrada, () =>
    casos.gerarExemplos.executar(),
  );
  ipc.registrar(CANAIS.avs.finalizarECriarPreSd, 'tarefas', esquemaId, (avId) =>
    casos.finalizarECriarPreSd.executar(avId),
  );
  ipc.registrar(CANAIS.avs.informarEnvioDaProposta, 'tarefas', esquemaInformarEnvioDaProposta, (entrada) =>
    casos.informarEnvioDaProposta.executar(entrada),
  );
  ipc.registrar(CANAIS.avs.listarTemplates, 'leitura', z.enum(TIPOS_TEMPLATE_AV), (tipo) =>
    casos.listarTemplates.executar(tipo),
  );
  ipc.registrar(CANAIS.avs.salvarTemplate, 'tarefas', esquemaTemplate, (entrada) =>
    casos.salvarTemplate.executar(entrada),
  );
  ipc.registrar(CANAIS.avs.excluirTemplate, 'tarefas', esquemaId, (id) => casos.excluirTemplate.executar(id));
  ipc.registrar(CANAIS.avs.listarGrupos, 'leitura', esquemaSemEntrada, () => casos.listarGrupos.executar());
  ipc.registrar(
    CANAIS.avs.criarGrupo,
    'tarefas',
    z.object({ nome: z.string(), quantidade: z.number() }),
    (entrada) => casos.criarGrupo.executar(entrada),
  );
  ipc.registrar(
    CANAIS.avs.aplicarAoGrupo,
    'tarefas',
    z.object({ avId: esquemaId, secao: z.enum(SECOES_APLICAVEIS_AO_GRUPO) }),
    (entrada) => casos.aplicarAoGrupo.executar(entrada),
  );
  ipc.registrar(CANAIS.avs.relatorio, 'leitura', esquemaSemEntrada, () => casos.relatorio.executar());
  ipc.registrar(CANAIS.avs.obterSecaoPcp, 'leitura', esquemaId, (avId) => casos.obterSecaoPcp.executar(avId));
  ipc.registrar(
    CANAIS.avs.salvarSecaoPcp,
    'tarefas',
    z.object({
      avId: esquemaId,
      versaoEsperada: esquemaVersao,
      observacoes: z.string().nullish(),
      cargas: z.array(
        z.object({
          operacao: z.string(),
          maquina: z.string().nullish(),
          pecasHora: z.number().min(0).nullish(),
          conversao: z.number().positive().nullish(),
          cargaAtualPecas: z.number().min(0).nullish(),
          eficiencia: z.number().positive().max(150).nullish(),
          // Leitura do SAFER (não digitada): fora da faixa é descartada no caso de uso, sem recusar a aba.
          oeeVigente: z.number().nullish(),
          oeeVigenteReferencia: z.string().max(20).nullish(),
        }),
      ),
      custos: z.array(z.object({ descricao: z.string(), valor: z.number().nullish() })),
      custosSemAlteracoes: z.boolean().optional(),
      observacoesSemAlteracoes: z.boolean().optional(),
    }),
    (entrada) => casos.salvarSecaoPcp.executar(entrada),
  );
  ipc.registrar(CANAIS.avs.obterContatos, 'leitura', esquemaId, (avId) => casos.obterContatos.executar(avId));
  ipc.registrar(
    CANAIS.avs.salvarContatos,
    'tarefas',
    z.object({
      avId: esquemaId,
      contatos: z.array(
        z.object({
          nome: z.string(),
          area: z.string().nullish(),
          telefone: z.string().nullish(),
          email: z.string().nullish(),
        }),
      ),
    }),
    (entrada) => casos.salvarContatos.executar(entrada),
  );
  ipc.registrar(CANAIS.avs.listarPerfis, 'administracao', esquemaSemEntrada, () => casos.listarPerfis.executar());
  ipc.registrar(
    CANAIS.avs.salvarPerfil,
    'administracao',
    z.object({
      usuarioId: esquemaId,
      papelAv: z.enum(PAPEIS_AV),
      competencias: z.array(z.enum(AREAS_AV)).max(AREAS_AV.length),
      papeisEspeciais: z.array(z.enum(PAPEIS_ESPECIAIS)).max(PAPEIS_ESPECIAIS.length),
    }),
    (entrada) => casos.salvarPerfil.executar(entrada),
  );
  ipc.registrar(CANAIS.avs.obterMeuPerfil, 'leitura', esquemaSemEntrada, () => casos.obterMeuPerfil.executar());
}
