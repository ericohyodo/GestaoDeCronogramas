import {
  BLOCO_PROCESSO_RAIZ,
  CATEGORIAS_INVESTIMENTO_OPERACAO,
  type BlocoProcessoDTO,
  type CategoriaInvestimentoOperacaoDTO,
  type ComposicaoAvDTO,
  type EficienciaMaquinaDTO,
  type NoEstruturaDTO,
  type OperacaoDTO,
  type OperacaoEntrada,
  type OrigemEficienciaDTO,
  type OrigemPecasHoraDTO,
  type PagadorInvestimentoDTO,
} from '@contratos/avs.contrato';

// =====================================================================================================
// Modelo da aba Eng. Processo (funções puras, sem React): blocos por peça vindos da Estrutura de Produto,
// linhas de operação editáveis (texto, como nos demais formulários), pç/h OEE, gargalo e totais.
// =====================================================================================================

export type Categoria = CategoriaInvestimentoOperacaoDTO;
export type Pagador = PagadorInvestimentoDTO;

export const ROTULO_CATEGORIA: Record<Categoria, string> = {
  acessorios: 'Acessórios / layout',
  ferramental: 'Ferramental',
  maquina: 'Máquina / equipamento',
  dispositivo: 'Disp. de controle',
};

export const AJUDA_CATEGORIA: Record<Categoria, string> = {
  acessorios:
    'Acessórios, adequações de layout e de fábrica, e embalagens (internas, externas e retornáveis) necessárias para esta operação.',
  ferramental: 'Ferramentas, matrizes, berços e dispositivos de fabricação desta operação.',
  maquina: 'Máquina ou equipamento novo (ou reforma) necessário para esta operação.',
  dispositivo: 'Dispositivos de controle e calibradores para medir a peça nesta operação.',
};

export interface InvestimentoEditavel {
  valor: string;
  descricao: string;
  pagoPor: Pagador;
}

/** Operação como está no formulário (números como texto, igual aos demais formulários). */
export interface LinhaOperacaoProcesso {
  chave: string;
  descricao: string;
  maquina: string;
  setor: string;
  /** Mão de obra indireta (ex.: Recebimento): vai para o rateio, fora do PCP e do Mapa de Custo. */
  indireta: boolean;
  qtdeOperadores: string;
  pecasHora: string;
  /** De onde veio a pç/h (`null` = sem pç/h). */
  pecasHoraOrigem: OrigemPecasHoraDTO | null;
  /** Referência da pç/h (ex.: "OEE vigente 07/2026", "AV 26-012"). */
  pecasHoraReferencia: string | null;
  /** Eficiência em %. */
  eficiencia: string;
  eficienciaOrigem: OrigemEficienciaDTO | null;
  eficienciaLidaEm: string | null;
  investimentos: Record<Categoria, InvestimentoEditavel>;
  /** Croqui da operação (data URL) ou `null`. */
  croqui: string | null;
}

export interface BlocoEditavel {
  chave: string;
  codigoFerkoda: string;
  croqui: string | null;
  baseOrigem: string | null;
  operacoes: LinhaOperacaoProcesso[];
}

/** Bloco como aparece na tela: de onde vem e como se chama. */
export interface DefinicaoDeBloco {
  chave: string;
  tipo: 'raiz' | 'conjunto' | 'componente' | 'avulso';
  /** "Componente 1", "Conjunto · montagem final"… */
  titulo: string;
  /** Código do cliente (AV na peça principal; Estrutura de Produto nos componentes). */
  codigoCliente: string | null;
  descricao: string | null;
}

let contador = 0;
/** Chave local para linhas novas (não vai para o banco). */
export const chaveLocal = (): string => `local-${Date.now()}-${contador++}`;

/**
 * Chave estável do bloco de um conjunto/componente: pelo código, ou pela descrição se não houver código.
 * Os ids da estrutura mudam a cada gravação da Eng. Produto; o código/descrição não.
 * @param no item da Estrutura de Produto
 * @returns chave "cod:<CÓDIGO>" ou "desc:<DESCRIÇÃO>"
 */
export function chaveDoNo(no: Pick<NoEstruturaDTO, 'codigo' | 'descricao'>): string {
  const codigo = no.codigo?.trim();
  return codigo ? `cod:${codigo.toUpperCase()}` : `desc:${no.descricao.trim().toUpperCase()}`;
}

/**
 * Blocos da aba a partir da Estrutura de Produto: um por conjunto/componente, na ordem da árvore, mais a peça
 * principal (montagem final). Chaves com operações gravadas que sumiram da estrutura viram blocos "avulsos"
 * para nada se perder.
 * @param estrutura itens da Estrutura de Produto
 * @param av código do cliente e descrição da AV (peça principal)
 * @param chavesComDados chaves de bloco que têm operações ou dados gravados
 */
export function definirBlocos(
  estrutura: readonly NoEstruturaDTO[],
  av: { codigo: string | null; descricao: string; composicao?: ComposicaoAvDTO },
  chavesComDados: Iterable<string>,
): DefinicaoDeBloco[] {
  const blocos: DefinicaoDeBloco[] = [];
  const vistas = new Set<string>();
  let componentes = 0;
  let conjuntos = 0;
  // Múltiplos itens: um roteiro só, que vale para todos. Componente dentro de um item é material.
  const multiplo = av.composicao === 'multiplo';
  for (const no of multiplo ? [] : estrutura) {
    if (no.tipo !== 'componente' && no.tipo !== 'conjunto') continue;
    const chave = chaveDoNo(no);
    if (vistas.has(chave)) continue;
    vistas.add(chave);
    const numero = no.tipo === 'componente' ? ++componentes : ++conjuntos;
    blocos.push({
      chave,
      tipo: no.tipo,
      titulo: `${no.tipo === 'componente' ? 'Componente' : 'Subconjunto'} ${numero}`,
      codigoCliente: no.codigo,
      descricao: no.descricao,
    });
  }
  const raiz: DefinicaoDeBloco = {
    chave: BLOCO_PROCESSO_RAIZ,
    tipo: 'raiz',
    titulo: multiplo ? 'Todos os itens' : blocos.length > 0 ? 'Conjunto · montagem final' : 'Peça',
    codigoCliente: av.codigo,
    descricao: av.descricao,
  };
  const avulsos: DefinicaoDeBloco[] = [];
  for (const chave of chavesComDados) {
    if (chave === BLOCO_PROCESSO_RAIZ || vistas.has(chave)) continue;
    vistas.add(chave);
    avulsos.push({
      chave,
      tipo: 'avulso',
      titulo: 'Fora da Estrutura de Produto',
      codigoCliente: chave.startsWith('cod:') ? chave.slice(4) : null,
      descricao: chave.startsWith('desc:') ? chave.slice(5) : null,
    });
  }
  // Componentes primeiro (sequência de fabricação), montagem final por último.
  return blocos.length > 0 ? [...blocos, ...avulsos, raiz] : [raiz, ...avulsos];
}

const textoDeNumero = (valor: number | null | undefined): string => (valor == null ? '' : String(valor));

/** Investimentos vazios (tudo existente). */
export function investimentosVazios(): Record<Categoria, InvestimentoEditavel> {
  return {
    acessorios: { valor: '', descricao: '', pagoPor: 'ferkoda' },
    ferramental: { valor: '', descricao: '', pagoPor: 'ferkoda' },
    maquina: { valor: '', descricao: '', pagoPor: 'ferkoda' },
    dispositivo: { valor: '', descricao: '', pagoPor: 'ferkoda' },
  };
}

/** Operação nova em branco. */
export function novaLinhaOperacao(chave: string = chaveLocal()): LinhaOperacaoProcesso {
  return {
    chave,
    descricao: '',
    maquina: '',
    setor: '',
    indireta: false,
    qtdeOperadores: '',
    pecasHora: '',
    pecasHoraOrigem: null,
    pecasHoraReferencia: null,
    eficiencia: '',
    eficienciaOrigem: null,
    eficienciaLidaEm: null,
    investimentos: investimentosVazios(),
    croqui: null,
  };
}

/** Fonte de onde a operação foi carregada (template, outra AV, folha do SAFER, IA), para marcar a origem da pç/h. */
export interface FonteDaPecasHora {
  origem: OrigemPecasHoraDTO;
  referencia: string | null;
}

/**
 * Operação vinda do banco, de template, do SAFER ou de outra AV → linha do formulário.
 * @param item operação (DTO ou entrada)
 * @param chave chave da linha
 * @param fonte quando a operação vem de outra fonte (template, outra AV, SAFER, IA): a pç/h passa a ter essa origem
 */
export function paraLinha(
  item: OperacaoDTO | OperacaoEntrada,
  chave: string = chaveLocal(),
  fonte?: FonteDaPecasHora,
): LinhaOperacaoProcesso {
  const temPecasHora = item.pecasHora != null;
  const investimentos = investimentosVazios();
  for (const categoria of CATEGORIAS_INVESTIMENTO_OPERACAO) {
    const origem = item.investimentos?.[categoria];
    if (!origem) continue;
    investimentos[categoria] = {
      valor: textoDeNumero(origem.valor),
      descricao: origem.descricao ?? '',
      pagoPor: origem.pagoPor ?? 'ferkoda',
    };
  }
  return {
    chave,
    descricao: item.descricao,
    maquina: item.maquina ?? '',
    setor: item.setor ?? '',
    indireta: item.indireta ?? false,
    qtdeOperadores: textoDeNumero(item.qtdeOperadores),
    pecasHora: textoDeNumero(item.pecasHora),
    pecasHoraOrigem: !temPecasHora ? null : (fonte?.origem ?? item.pecasHoraOrigem ?? 'manual'),
    // A referência é guardada com até 100 caracteres (ex.: "Item … do SAFER, lido em …" pode ser maior).
    pecasHoraReferencia: !temPecasHora ? null : ((fonte ? fonte.referencia : item.pecasHoraReferencia) ?? null)?.slice(0, 100) ?? null,
    eficiencia: textoDeNumero(item.eficiencia),
    eficienciaOrigem: item.eficiencia != null ? (item.eficienciaOrigem ?? 'manual') : null,
    eficienciaLidaEm: item.eficienciaLidaEm ?? null,
    investimentos,
    croqui: item.croqui ?? null,
  };
}

/** Texto do formulário → número (vírgula ou ponto); vazio ou inválido → `null`. */
export function paraNumero(texto: string): number | null {
  const limpo = texto.trim().replace(',', '.');
  if (!limpo) return null;
  const numero = Number(limpo);
  return Number.isFinite(numero) ? numero : null;
}

/**
 * Linha do formulário → entrada do salvamento.
 * @param linha operação editada
 * @param bloco chave do bloco
 * @param comInvestimentos `false` para templates (investimento e croqui são da AV, não da sequência)
 */
export function paraEntrada(linha: LinhaOperacaoProcesso, bloco: string, comInvestimentos = true): OperacaoEntrada {
  const eficiencia = paraNumero(linha.eficiencia);
  const pecasHora = paraNumero(linha.pecasHora);
  return {
    bloco,
    descricao: linha.descricao.trim(),
    maquina: linha.maquina.trim() || null,
    setor: linha.setor.trim() || null,
    indireta: linha.indireta,
    qtdeOperadores: paraNumero(linha.qtdeOperadores),
    pecasHora,
    pecasHoraOrigem: pecasHora == null ? null : (linha.pecasHoraOrigem ?? 'manual'),
    pecasHoraReferencia: pecasHora == null ? null : linha.pecasHoraReferencia,
    eficiencia,
    eficienciaOrigem: eficiencia == null ? null : (linha.eficienciaOrigem ?? 'manual'),
    eficienciaLidaEm: eficiencia == null ? null : linha.eficienciaLidaEm,
    investimentos: comInvestimentos
      ? Object.fromEntries(
          CATEGORIAS_INVESTIMENTO_OPERACAO.map((categoria) => {
            const item = linha.investimentos[categoria];
            return [categoria, { valor: paraNumero(item.valor), descricao: item.descricao.trim() || null, pagoPor: item.pagoPor }];
          }),
        )
      : null,
    croqui: comInvestimentos ? linha.croqui : null,
  };
}

/** Bloco vazio para a chave. */
export function blocoVazio(chave: string): BlocoEditavel {
  return { chave, codigoFerkoda: '', croqui: null, baseOrigem: null, operacoes: [] };
}

/**
 * Agrupa o que veio do banco em blocos editáveis.
 * @param blocos dados próprios dos blocos
 * @param operacoes operações de todos os blocos, em ordem
 */
export function agruparPorBloco(blocos: readonly BlocoProcessoDTO[], operacoes: readonly OperacaoDTO[]): Map<string, BlocoEditavel> {
  const mapa = new Map<string, BlocoEditavel>();
  const obter = (chave: string) => {
    let bloco = mapa.get(chave);
    if (!bloco) {
      bloco = blocoVazio(chave);
      mapa.set(chave, bloco);
    }
    return bloco;
  };
  for (const dados of blocos) {
    const bloco = obter(dados.chave);
    bloco.codigoFerkoda = dados.codigoFerkoda ?? '';
    bloco.croqui = dados.croqui;
    bloco.baseOrigem = dados.baseOrigem;
  }
  for (const operacao of operacoes) obter(operacao.bloco || BLOCO_PROCESSO_RAIZ).operacoes.push(paraLinha(operacao, operacao.id));
  return mapa;
}

/** Peças por hora considerando a eficiência (pç/h 100% × eficiência); `null` sem os dois valores. */
export function pecasHoraOee(linha: Pick<LinhaOperacaoProcesso, 'pecasHora' | 'eficiencia'>): number | null {
  const pecas = paraNumero(linha.pecasHora);
  const eficiencia = paraNumero(linha.eficiencia);
  if (pecas == null || eficiencia == null) return null;
  return Math.round((pecas * eficiencia) / 100);
}

/**
 * Operação gargalo do bloco: a de menor pç/h OEE (sem eficiência, usa a pç/h a 100%).
 * @returns chave da linha e a cadência, ou `null` se nenhuma operação tem pç/h
 */
export function gargaloDoBloco(linhas: readonly LinhaOperacaoProcesso[]): { chave: string; pecasHora: number; maquina: string } | null {
  let gargalo: { chave: string; pecasHora: number; maquina: string } | null = null;
  for (const linha of linhas) {
    if (linha.indireta) continue;
    const cadencia = pecasHoraOee(linha) ?? paraNumero(linha.pecasHora);
    if (cadencia == null || cadencia <= 0) continue;
    if (!gargalo || cadencia < gargalo.pecasHora) gargalo = { chave: linha.chave, pecasHora: cadencia, maquina: linha.maquina };
  }
  return gargalo;
}

/** Soma dos investimentos da operação (R$). */
export function totalDaOperacao(linha: LinhaOperacaoProcesso): number {
  return CATEGORIAS_INVESTIMENTO_OPERACAO.reduce((soma, categoria) => soma + (paraNumero(linha.investimentos[categoria].valor) ?? 0), 0);
}

/** Soma dos investimentos de várias operações (R$). */
export const totalDasOperacoes = (linhas: readonly LinhaOperacaoProcesso[]): number =>
  linhas.reduce((soma, linha) => soma + totalDaOperacao(linha), 0);

/** Soma dos operadores (as operações sem número não contam). */
export const totalDeOperadores = (linhas: readonly LinhaOperacaoProcesso[]): number =>
  linhas.reduce((soma, linha) => soma + (paraNumero(linha.qtdeOperadores) ?? 0), 0);

export type MatrizDeInvestimentos = Record<Categoria, Record<Pagador, number>>;

/** Investimentos de todas as operações por categoria × quem paga. */
export function matrizDeInvestimentos(linhas: readonly LinhaOperacaoProcesso[]): MatrizDeInvestimentos {
  const matriz = Object.fromEntries(
    CATEGORIAS_INVESTIMENTO_OPERACAO.map((categoria) => [categoria, { ferkoda: 0, cliente: 0 }]),
  ) as MatrizDeInvestimentos;
  for (const linha of linhas) {
    for (const categoria of CATEGORIAS_INVESTIMENTO_OPERACAO) {
      const item = linha.investimentos[categoria];
      matriz[categoria][item.pagoPor] += paraNumero(item.valor) ?? 0;
    }
  }
  return matriz;
}

/**
 * Operação completa para a liberação do bloco: descrição e pç/h. A máquina é opcional (há operações manuais,
 * como embalar); a operação indireta (rateio) só precisa da descrição.
 */
export const operacaoCompleta = (linha: LinhaOperacaoProcesso): boolean =>
  !!linha.descricao.trim() && (linha.indireta || paraNumero(linha.pecasHora) != null);

/**
 * Mês do OEE vigente do SAFER como referência ("2026-07" → "OEE vigente 07/2026").
 * @param referencia mês aaaa-mm
 * @returns o texto, ou `null` sem mês
 */
export function oeeVigente(referencia: string | null): string | null {
  const [ano, mes] = (referencia ?? '').split('-');
  return ano && mes ? `OEE vigente ${mes}/${ano}` : null;
}

/**
 * Botão "Puxar dados da máquina" da linha: grava as pçs/h padrão e a eficiência do SAFER (ou o padrão de 65%),
 * mesmo sobre valores digitados, porque é um pedido explícito para aquela operação.
 * @param linha operação da tela
 * @param dados resposta do SAFER para a máquina da linha
 * @param lidaEm instante da leitura (ISO)
 * @returns a linha atualizada; sem pçs/h no SAFER, mantém as da linha
 */
export function aplicarDadosDaMaquina(linha: LinhaOperacaoProcesso, dados: EficienciaMaquinaDTO, lidaEm: string): LinhaOperacaoProcesso {
  return {
    ...linha,
    ...(dados.pecasHora != null
      ? { pecasHora: String(dados.pecasHora), pecasHoraOrigem: 'maquina' as const, pecasHoraReferencia: oeeVigente(dados.referencia) }
      : {}),
    eficiencia: String(dados.eficiencia),
    eficienciaOrigem: dados.eficienciaOrigem,
    eficienciaLidaEm: lidaEm,
  };
}

/**
 * Botão "Atualizar eficiências" (todas as operações): a eficiência do SAFER substitui o que houver; o padrão
 * de 65% só preenche operação sem eficiência digitada (valor manual é escolha de quem digitou).
 * @param linha operação da tela
 * @param dados resposta do SAFER para a máquina da linha
 * @param lidaEm instante da leitura (ISO)
 * @returns a linha atualizada, ou a mesma linha quando nada muda
 */
export function aplicarEficienciaEmLote(linha: LinhaOperacaoProcesso, dados: EficienciaMaquinaDTO, lidaEm: string): LinhaOperacaoProcesso {
  if (dados.eficienciaOrigem === 'padrao' && linha.eficienciaOrigem === 'manual') return linha;
  return { ...linha, eficiencia: String(dados.eficiencia), eficienciaOrigem: dados.eficienciaOrigem, eficienciaLidaEm: lidaEm };
}
