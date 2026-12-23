import { ErroDeValidacao } from '../../../nucleo/dominio/erro-de-dominio';
import { exigirTexto, normalizarTextoOpcional } from '../../../nucleo/dominio/texto';
import { AREAS_EQUIPE, type AreaEquipe } from './area';
import {
  codigosDosItens,
  montarItensDaAv,
  volumeDosItens,
  type ComposicaoAv,
  type DadosDoItemDaAv,
  type ItemDaAv,
} from './composicao-av';
import { ETAPA_INICIAL } from './etapa-av';

const TAMANHO_MAXIMO_DESCRICAO = 200;

export interface CamposComerciaisAv {
  cliente: string | null;
  codigo: string | null;
  descricao: string;
  complexidade: string | null;
  solicitante: string | null;
  prazoCliente: string | null;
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
}

/** AV completa (desenvolvimento novo) ou de Item de Portfólio (versão light para itens já desenvolvidos). */
export type TipoAv = 'completa' | 'portfolio';

export interface PropsAv extends CamposComerciaisAv {
  id: string;
  tipo: TipoAv;
  composicao: ComposicaoAv;
  /** Produtos da AV de múltiplos itens; vazio nas demais. */
  itens: ItemDaAv[];
  /** Item de portfólio escolhido na abertura (só na AV de portfólio). */
  itemPortfolioId: string | null;
  /** Pasta da AV no Windows (entradas do Comercial); `null` enquanto não foi criada. */
  pasta: string | null;
  numero: string;
  sequencial: number;
  ano: number;
  etapaAtual: number;
  membros: Partial<Record<AreaEquipe, string>>;
  propostaEnviada: boolean;
  dataProposta: Date | null;
  cronogramaId: string | null;
  criadoPor: string | null;
  criadoEm: Date;
  /** Grupo de AVs; só leitura aqui — quem muda o vínculo é o repositório de grupos. */
  grupoId: string | null;
  grupoNome: string | null;
  /** Campos a preencher à mão depois de herdar dados do grupo; `null` = nunca herdou. */
  camposPendentes: string[] | null;
  /** Criada antes do uso multiusuário (migração 0042): aba própria e fora dos contadores; segue editável. */
  historico: boolean;
}

/** Campos que mudam de produto para produto: não são herdados do grupo e ficam em alerta até serem preenchidos. */
/** Campos próprios de cada produto (não herdados do grupo). O Programa saiu da tela na 0.18.0: não é herdado
 * (`marcarHerdadoDoGrupo` o esvazia), mas também não fica pendente. */
export const CAMPOS_DO_PRODUTO = ['descricao', 'codigo', 'volumeAnual', 'linha'] as const;

export interface DadosNovaAv {
  id: string;
  numero: string;
  sequencial: number;
  ano: number;
  descricao: string;
  cliente?: string | null;
  codigo?: string | null;
  complexidade?: string | null;
  solicitante?: string | null;
  prazoCliente?: string | null;
  membros?: Partial<Record<AreaEquipe, string | null>>;
  criadoPor: string | null;
  agora: Date;
  /** Padrão: completa. */
  tipo?: TipoAv;
  /** Padrão: item único. A AV de portfólio é sempre item único. */
  composicao?: ComposicaoAv;
  /** Só em múltiplos itens: código e volume da AV passam a vir daqui. */
  itens?: ItemDaAv[];
  volumeAnual?: number | null;
  itemPortfolioId?: string | null;
  /** Dados herdados do item de portfólio. */
  programa?: string | null;
  linha?: string | null;
  familia?: string | null;
}

export class Av {
  private constructor(
    private props: PropsAv,
    private mudouItens = false,
  ) {}

  static criar(dados: DadosNovaAv): Av {
    const tipo = dados.tipo ?? 'completa';
    if (tipo === 'portfolio' && !dados.itemPortfolioId) {
      throw new ErroDeValidacao('Escolha o item de portfólio da AV.');
    }
    const composicao = tipo === 'portfolio' ? 'unico' : (dados.composicao ?? 'unico');
    const itens = composicao === 'multiplo' ? (dados.itens ?? []) : [];
    if (composicao === 'multiplo' && itens.length === 0) {
      throw new ErroDeValidacao('Informe os itens da AV.');
    }
    return new Av({
      id: dados.id,
      tipo,
      composicao,
      itens,
      itemPortfolioId: tipo === 'portfolio' ? (dados.itemPortfolioId ?? null) : null,
      pasta: null,
      numero: dados.numero,
      sequencial: dados.sequencial,
      ano: dados.ano,
      descricao: exigirTexto(dados.descricao, 'A descrição', TAMANHO_MAXIMO_DESCRICAO),
      cliente: normalizarTextoOpcional(dados.cliente),
      codigo: composicao === 'multiplo' ? codigosDosItens(itens) : normalizarTextoOpcional(dados.codigo),
      complexidade: normalizarTextoOpcional(dados.complexidade),
      solicitante: normalizarTextoOpcional(dados.solicitante),
      prazoCliente: normalizarTextoOpcional(dados.prazoCliente),
      desenhoClienteRef: null,
      contatoComercial: null,
      emailComercial: null,
      foneComercial: null,
      contatoTecnico: null,
      dataFechamento: null,
      programa: normalizarTextoOpcional(dados.programa),
      volumeAnual: composicao === 'multiplo' ? volumeDosItens(itens) : validarVolume(dados.volumeAnual),
      anoSopEop: null,
      respAbertura: null,
      linha: normalizarTextoOpcional(dados.linha),
      origemProjeto: null,
      familia: normalizarTextoOpcional(dados.familia),
      localEntrega: null,
      conceitoLogistico: null,
      respEmbalagem: null,
      infoComplementarComercial: null,
      etapaAtual: ETAPA_INICIAL,
      membros: normalizarMembros(dados.membros),
      propostaEnviada: false,
      dataProposta: null,
      cronogramaId: null,
      criadoPor: dados.criadoPor,
      criadoEm: dados.agora,
      grupoId: null,
      grupoNome: null,
      camposPendentes: null,
      historico: false,
    }, itens.length > 0);
  }

  static reconstituir(props: PropsAv): Av {
    return new Av({ ...props, membros: { ...props.membros }, itens: props.itens.map((item) => ({ ...item })) });
  }

  get id(): string {
    return this.props.id;
  }
  get numero(): string {
    return this.props.numero;
  }
  get tipo(): TipoAv {
    return this.props.tipo;
  }
  get composicao(): ComposicaoAv {
    return this.props.composicao;
  }
  /** Produtos da AV de múltiplos itens; vazio nas demais. */
  get itens(): ItemDaAv[] {
    return this.props.itens.map((item) => ({ ...item }));
  }
  /** Os itens foram definidos nesta instância: só então o repositório os regrava (e apaga os que saíram). */
  get itensAlterados(): boolean {
    return this.mudouItens;
  }
  get itemPortfolioId(): string | null {
    return this.props.itemPortfolioId;
  }
  get ehPortfolio(): boolean {
    return this.props.tipo === 'portfolio';
  }
  get pasta(): string | null {
    return this.props.pasta;
  }

  /** Grava o caminho da pasta criada no Windows para esta AV. */
  definirPasta(caminho: string): void {
    this.props.pasta = caminho;
  }
  get sequencial(): number {
    return this.props.sequencial;
  }
  get ano(): number {
    return this.props.ano;
  }
  get cliente(): string | null {
    return this.props.cliente;
  }
  get codigo(): string | null {
    return this.props.codigo;
  }
  get descricao(): string {
    return this.props.descricao;
  }
  get complexidade(): string | null {
    return this.props.complexidade;
  }
  get solicitante(): string | null {
    return this.props.solicitante;
  }
  get prazoCliente(): string | null {
    return this.props.prazoCliente;
  }
  get desenhoClienteRef(): string | null {
    return this.props.desenhoClienteRef;
  }
  get contatoComercial(): string | null {
    return this.props.contatoComercial;
  }
  get emailComercial(): string | null {
    return this.props.emailComercial;
  }
  get foneComercial(): string | null {
    return this.props.foneComercial;
  }
  get contatoTecnico(): string | null {
    return this.props.contatoTecnico;
  }
  get dataFechamento(): string | null {
    return this.props.dataFechamento;
  }
  get programa(): string | null {
    return this.props.programa;
  }
  get volumeAnual(): number | null {
    return this.props.volumeAnual;
  }
  get anoSopEop(): string | null {
    return this.props.anoSopEop;
  }
  get respAbertura(): string | null {
    return this.props.respAbertura;
  }
  get linha(): string | null {
    return this.props.linha;
  }
  get origemProjeto(): string | null {
    return this.props.origemProjeto;
  }
  get familia(): string | null {
    return this.props.familia;
  }
  get localEntrega(): string | null {
    return this.props.localEntrega;
  }
  get conceitoLogistico(): string | null {
    return this.props.conceitoLogistico;
  }
  get respEmbalagem(): string | null {
    return this.props.respEmbalagem;
  }
  get infoComplementarComercial(): string | null {
    return this.props.infoComplementarComercial;
  }
  get etapaAtual(): number {
    return this.props.etapaAtual;
  }
  get membros(): Partial<Record<AreaEquipe, string>> {
    return { ...this.props.membros };
  }
  get propostaEnviada(): boolean {
    return this.props.propostaEnviada;
  }
  get dataProposta(): Date | null {
    return this.props.dataProposta;
  }
  get cronogramaId(): string | null {
    return this.props.cronogramaId;
  }
  get criadoPor(): string | null {
    return this.props.criadoPor;
  }
  get criadoEm(): Date {
    return this.props.criadoEm;
  }
  get grupoId(): string | null {
    return this.props.grupoId;
  }
  get grupoNome(): string | null {
    return this.props.grupoNome;
  }
  get historico(): boolean {
    return this.props.historico;
  }
  get camposPendentes(): string[] | null {
    return this.props.camposPendentes ? [...this.props.camposPendentes] : null;
  }

  /**
   * Chamado quando a AV recebe dados do grupo pela primeira vez: os campos do produto são esvaziados
   * (a descrição fica, pois é obrigatória) e passam a constar como pendentes até serem preenchidos.
   */
  marcarHerdadoDoGrupo(): void {
    this.props.linha = null;
    this.props.programa = null;
    if (this.props.composicao === 'multiplo') {
      // Código e volume vêm dos itens da própria AV: não são herdados nem ficam pendentes.
      this.props.camposPendentes = ['descricao', 'linha'];
      return;
    }
    this.props.codigo = null;
    this.props.volumeAnual = null;
    this.props.camposPendentes = [...CAMPOS_DO_PRODUTO];
  }

  /**
   * Grava os produtos de uma AV de múltiplos itens. Numa AV de item único, é o "Separar em itens": ela passa a
   * ser de múltiplos itens. Código e volume da AV passam a ser os dos itens.
   * @param dados linhas da tela, na ordem
   * @param gerarId gera o id dos itens novos
   * @returns `true` se a AV mudou de tipo ou perdeu itens (a estrutura e o custo gravados mudam junto)
   * @throws ErroDeValidacao em AV de conjunto ou de portfólio, ou com itens inválidos
   */
  definirItens(dados: readonly DadosDoItemDaAv[], gerarId: () => string): boolean {
    if (this.props.composicao === 'conjunto' || this.ehPortfolio) {
      throw new ErroDeValidacao('Só uma AV de item único pode ser separada em itens.');
    }
    const anteriores = this.props.itens;
    const itens = montarItensDaAv(dados, anteriores, gerarId);
    const mantidos = new Set(itens.map((item) => item.id));
    const mudou = this.props.composicao !== 'multiplo' || anteriores.some((item) => !mantidos.has(item.id));
    this.props.composicao = 'multiplo';
    this.props.itens = itens;
    this.mudouItens = true;
    this.props.codigo = codigosDosItens(itens);
    this.props.volumeAnual = volumeDosItens(itens);
    this.props.camposPendentes =
      this.props.camposPendentes?.filter((campo) => campo !== 'codigo' && campo !== 'volumeAnual') ?? null;
    return mudou;
  }

  /** Um campo pendente deixa de ser pendente quando recebe um valor diferente do atual. */
  private resolverPendencias(campos: Partial<CamposComerciaisAv>): void {
    const pendentes = this.props.camposPendentes;
    if (!pendentes || pendentes.length === 0) return;
    const atuais: Record<string, unknown> = {
      descricao: this.props.descricao,
      codigo: this.props.codigo,
      volumeAnual: this.props.volumeAnual,
      linha: this.props.linha,
      programa: this.props.programa,
    };
    const texto = (valor: unknown) => (valor === null || valor === undefined ? '' : String(valor).trim());
    this.props.camposPendentes = pendentes.filter((campo) => {
      const novo = (campos as Record<string, unknown>)[campo];
      if (novo === undefined) return true;
      return texto(novo) === '' || texto(novo) === texto(atuais[campo]);
    });
  }

  atualizarComercial(campos: Partial<CamposComerciaisAv>): void {
    this.resolverPendencias(campos);
    if (campos.descricao !== undefined) {
      this.props.descricao = exigirTexto(campos.descricao, 'A descrição', TAMANHO_MAXIMO_DESCRICAO);
    }
    if (campos.cliente !== undefined) this.props.cliente = normalizarTextoOpcional(campos.cliente);
    // Em múltiplos itens, código e volume vêm dos itens (ver definirItens).
    const doProduto = this.props.composicao !== 'multiplo';
    if (doProduto && campos.codigo !== undefined) this.props.codigo = normalizarTextoOpcional(campos.codigo);
    if (campos.complexidade !== undefined) {
      this.props.complexidade = normalizarTextoOpcional(campos.complexidade);
    }
    if (campos.solicitante !== undefined) {
      this.props.solicitante = normalizarTextoOpcional(campos.solicitante);
    }
    if (campos.prazoCliente !== undefined) {
      this.props.prazoCliente = normalizarTextoOpcional(campos.prazoCliente);
    }
    if (campos.desenhoClienteRef !== undefined) {
      this.props.desenhoClienteRef = normalizarTextoOpcional(campos.desenhoClienteRef);
    }
    if (campos.contatoComercial !== undefined) {
      this.props.contatoComercial = normalizarTextoOpcional(campos.contatoComercial);
    }
    if (campos.emailComercial !== undefined) {
      this.props.emailComercial = validarEmailOpcional(campos.emailComercial);
    }
    if (campos.foneComercial !== undefined) {
      this.props.foneComercial = normalizarTextoOpcional(campos.foneComercial);
    }
    if (campos.contatoTecnico !== undefined) {
      this.props.contatoTecnico = normalizarTextoOpcional(campos.contatoTecnico);
    }
    if (campos.dataFechamento !== undefined) this.props.dataFechamento = campos.dataFechamento;
    if (campos.programa !== undefined) this.props.programa = normalizarTextoOpcional(campos.programa);
    if (doProduto && campos.volumeAnual !== undefined) this.props.volumeAnual = campos.volumeAnual;
    if (campos.anoSopEop !== undefined) {
      this.props.anoSopEop = normalizarTextoOpcional(campos.anoSopEop);
    }
    if (campos.respAbertura !== undefined) {
      this.props.respAbertura = normalizarTextoOpcional(campos.respAbertura);
    }
    if (campos.linha !== undefined) this.props.linha = normalizarTextoOpcional(campos.linha);
    if (campos.familia !== undefined) this.props.familia = normalizarTextoOpcional(campos.familia);
    if (campos.origemProjeto !== undefined) {
      this.props.origemProjeto = normalizarTextoOpcional(campos.origemProjeto);
    }
    if (campos.localEntrega !== undefined) {
      this.props.localEntrega = normalizarTextoOpcional(campos.localEntrega);
    }
    if (campos.conceitoLogistico !== undefined) {
      this.props.conceitoLogistico = normalizarTextoOpcional(campos.conceitoLogistico);
    }
    if (campos.respEmbalagem !== undefined) {
      this.props.respEmbalagem = normalizarTextoOpcional(campos.respEmbalagem);
    }
    if (campos.infoComplementarComercial !== undefined) {
      this.props.infoComplementarComercial = normalizarTextoOpcional(campos.infoComplementarComercial);
    }
  }

  atualizarEquipe(membros: Partial<Record<AreaEquipe, string | null>>): void {
    for (const area of AREAS_EQUIPE) {
      if (membros[area] === undefined) continue;
      const valor = membros[area];
      if (valor) this.props.membros[area] = valor;
      else delete this.props.membros[area];
    }
  }

  /** O motor sequencial só chama isto depois de validar a transição — a entidade não conhece o catálogo de etapas. */
  moverParaEtapa(numero: number): void {
    this.props.etapaAtual = numero;
  }

  /** Aceite da SD: a AV passa a apontar para o projeto criado. */
  vincularProjeto(cronogramaId: string): void {
    this.props.cronogramaId = cronogramaId;
  }

  /**
   * Registra (ou desfaz) o envio da proposta ao cliente, informado pelo Comercial na Finalização Comercial.
   * @param data dia do envio (instante ao meio-dia local) ou `null` para desfazer
   */
  informarEnvioDaProposta(data: Date | null): void {
    this.props.propostaEnviada = data !== null;
    this.props.dataProposta = data;
  }
}

function normalizarMembros(
  membros?: Partial<Record<AreaEquipe, string | null>>,
): Partial<Record<AreaEquipe, string>> {
  const resultado: Partial<Record<AreaEquipe, string>> = {};
  if (!membros) return resultado;
  for (const area of AREAS_EQUIPE) {
    const valor = membros[area];
    if (valor) resultado[area] = valor;
  }
  return resultado;
}

/** Volume informado na abertura: maior que zero, ou vazio (o Comercial preenche depois). */
function validarVolume(volume: number | null | undefined): number | null {
  if (volume === null || volume === undefined) return null;
  if (!Number.isFinite(volume) || volume <= 0) throw new ErroDeValidacao('O volume anual deve ser maior que zero.');
  return volume;
}

function validarEmailOpcional(email: string | null | undefined): string | null {
  const texto = normalizarTextoOpcional(email);
  if (texto !== null && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(texto)) {
    throw new ErroDeValidacao('E-mail comercial inválido.');
  }
  return texto;
}

/**
 * Número da AV no formato unificado `AV AA-SSS` (ex.: `AV 26-001`). O mesmo sufixo acompanha a SD
 * (`SD 26-001`) e o projeto (`PRO 26-001`). Acima de 999 AVs no ano o sequencial cresce para 4 dígitos.
 * @param sequencial sequencial da AV dentro do ano (recomeça a cada ano)
 * @param ano ano de abertura com 4 dígitos
 */
export function gerarNumeroAv(sequencial: number, ano: number): string {
  const anoCurto = String(ano % 100).padStart(2, '0');
  return `AV ${anoCurto}-${String(sequencial).padStart(3, '0')}`;
}
