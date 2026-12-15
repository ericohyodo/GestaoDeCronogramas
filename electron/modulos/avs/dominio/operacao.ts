import { ErroDeValidacao } from '../../../nucleo/dominio/erro-de-dominio';
import { normalizarTextoOpcional } from '../../../nucleo/dominio/texto';

// =====================================================================================================
// Operação da sequência de fabricação (Eng. Processo), no formato do "Descritivo de Processo":
// cada operação pertence a um bloco (peça), tem máquina, setor, operadores, pç/h a 100%, eficiência e
// os investimentos que ela exige (acessórios/layout, ferramental, máquina e dispositivo de controle).
// =====================================================================================================

export const CATEGORIAS_INVESTIMENTO_OPERACAO = ['acessorios', 'ferramental', 'maquina', 'dispositivo'] as const;
export type CategoriaInvestimentoOperacao = (typeof CATEGORIAS_INVESTIMENTO_OPERACAO)[number];

export const PAGADORES_INVESTIMENTO = ['ferkoda', 'cliente'] as const;
export type PagadorInvestimento = (typeof PAGADORES_INVESTIMENTO)[number];

export type OrigemEficiencia = 'safer' | 'manual' | 'padrao';

/** De onde veio a pç/h: padrão da máquina no SAFER, folha de processo de um item, template, outra AV, IA ou digitada. */
export const ORIGENS_PECAS_HORA = ['manual', 'maquina', 'folha', 'template', 'av', 'ia'] as const;
export type OrigemPecasHora = (typeof ORIGENS_PECAS_HORA)[number];

/** Um investimento de uma categoria dentro da operação. Valor `null` = existente (não precisa investir). */
export interface InvestimentoDaOperacao {
  valor: number | null;
  descricao: string | null;
  pagoPor: PagadorInvestimento | null;
}

export type InvestimentosDaOperacao = Record<CategoriaInvestimentoOperacao, InvestimentoDaOperacao>;

/** Bloco da peça principal / montagem final (sempre existe). */
export const BLOCO_RAIZ = 'raiz';

/** Uma etapa da sequência de fabricação definida pela Eng. Processo. */
export interface Operacao {
  id: string;
  avId: string;
  ordem: number;
  /** Bloco (peça) da operação: `raiz` ou a chave do conjunto/componente da Estrutura de Produto. */
  bloco: string;
  descricao: string;
  maquina: string | null;
  /** Setor/célula da máquina (ex.: Corte de fogão). */
  setor: string | null;
  /**
   * Mão de obra indireta (ex.: Recebimento): vai para o rateio. Não exige máquina nem pç/h e fica fora da
   * Carga Máquina do PCP e do Mapa de Custo.
   */
  indireta: boolean;
  qtdeOperadores: number | null;
  /** Peças por hora a 100%. */
  pecasHora: number | null;
  pecasHoraOrigem: OrigemPecasHora | null;
  /** Referência da pç/h (ex.: "OEE vigente 07/2026", "AV 26-012"). */
  pecasHoraReferencia: string | null;
  /** Eficiência em % (ex.: 72,87). */
  eficiencia: number | null;
  eficienciaOrigem: OrigemEficiencia | null;
  /** Quando a eficiência foi lida do SAFER. */
  eficienciaLidaEm: Date | null;
  investimentos: InvestimentosDaOperacao;
  /** Croqui da operação (data URL PNG, JPEG ou WEBP). */
  croqui: string | null;
}

const TAMANHO_MAXIMO_DESCRICAO = 200;
const TAMANHO_MAXIMO_BLOCO = 120;
const TAMANHO_MAXIMO_TEXTO_CURTO = 100;
const VALOR_MAXIMO_INVESTIMENTO = 1_000_000_000;

/**
 * Descrição obrigatória da operação.
 * @param descricao texto digitado
 * @returns o texto sem espaços nas pontas
 * @throws ErroDeValidacao se vazia ou longa demais
 */
export function validarDescricaoDaOperacao(descricao: string): string {
  const texto = descricao.trim();
  if (!texto) throw new ErroDeValidacao('A descrição da operação é obrigatória.');
  if (texto.length > TAMANHO_MAXIMO_DESCRICAO) {
    throw new ErroDeValidacao(`A descrição da operação deve ter no máximo ${TAMANHO_MAXIMO_DESCRICAO} caracteres.`);
  }
  return texto;
}

export function normalizarMaquinaDaOperacao(maquina: string | null | undefined): string | null {
  return textoCurtoOpcional(maquina, 'O nome da máquina');
}

/**
 * Chave do bloco da operação; vazia vira o bloco raiz.
 * @param bloco chave enviada pela tela
 * @returns chave validada
 */
export function normalizarBlocoDaOperacao(bloco: string | null | undefined): string {
  const texto = bloco?.trim();
  if (!texto) return BLOCO_RAIZ;
  if (texto.length > TAMANHO_MAXIMO_BLOCO) throw new ErroDeValidacao('A identificação da peça da operação é longa demais.');
  return texto;
}

/**
 * Texto curto opcional (setor, máquina).
 * @param valor texto digitado
 * @param campo nome do campo para a mensagem
 * @returns texto ou `null`
 */
export function textoCurtoOpcional(valor: string | null | undefined, campo: string): string | null {
  const texto = normalizarTextoOpcional(valor);
  if (texto && texto.length > TAMANHO_MAXIMO_TEXTO_CURTO) {
    throw new ErroDeValidacao(`${campo} deve ter no máximo ${TAMANHO_MAXIMO_TEXTO_CURTO} caracteres.`);
  }
  return texto;
}

/**
 * Número opcional não negativo.
 * @param valor número ou `null`
 * @param campo nome do campo para a mensagem
 * @param maximo limite superior (inclusive)
 * @returns o número ou `null`
 */
export function numeroOpcionalNaoNegativo(valor: number | null | undefined, campo: string, maximo: number): number | null {
  if (valor == null) return null;
  if (!Number.isFinite(valor) || valor < 0) throw new ErroDeValidacao(`${campo} não pode ser negativo.`);
  if (valor > maximo) throw new ErroDeValidacao(`${campo} está acima do limite (${maximo}).`);
  return valor;
}

/**
 * Eficiência em % (acima de 100% é aceita até 150%: apontamentos acima do padrão acontecem).
 * @param valor eficiência em %
 * @returns a eficiência ou `null`
 */
export function validarEficiencia(valor: number | null | undefined): number | null {
  return numeroOpcionalNaoNegativo(valor, 'A eficiência', 150);
}

/** Investimentos vazios (tudo existente). */
export function investimentosVazios(): InvestimentosDaOperacao {
  return {
    acessorios: { valor: null, descricao: null, pagoPor: null },
    ferramental: { valor: null, descricao: null, pagoPor: null },
    maquina: { valor: null, descricao: null, pagoPor: null },
    dispositivo: { valor: null, descricao: null, pagoPor: null },
  };
}

/**
 * Valida os investimentos de uma operação; categorias ausentes ficam vazias.
 * Com valor informado e sem "pago por", assume Ferkoda (o caso comum no Descritivo de Processo).
 * @param entrada investimentos por categoria (parciais)
 * @returns as quatro categorias validadas
 */
export function validarInvestimentosDaOperacao(
  entrada: Partial<Record<CategoriaInvestimentoOperacao, Partial<InvestimentoDaOperacao> | null | undefined>> | null | undefined,
): InvestimentosDaOperacao {
  const resultado = investimentosVazios();
  if (!entrada) return resultado;
  for (const categoria of CATEGORIAS_INVESTIMENTO_OPERACAO) {
    const item = entrada[categoria];
    if (!item) continue;
    const valor = numeroOpcionalNaoNegativo(item.valor, 'O valor do investimento', VALOR_MAXIMO_INVESTIMENTO);
    const descricao = normalizarTextoOpcional(item.descricao);
    if (descricao && descricao.length > TAMANHO_MAXIMO_DESCRICAO) {
      throw new ErroDeValidacao(`A descrição do investimento deve ter no máximo ${TAMANHO_MAXIMO_DESCRICAO} caracteres.`);
    }
    const pagoPor = item.pagoPor ?? null;
    if (pagoPor !== null && !(PAGADORES_INVESTIMENTO as readonly string[]).includes(pagoPor)) {
      throw new ErroDeValidacao('Quem paga o investimento deve ser Ferkoda ou Cliente.');
    }
    resultado[categoria] = { valor, descricao, pagoPor: valor != null && valor > 0 ? (pagoPor ?? 'ferkoda') : pagoPor };
  }
  return resultado;
}

/** Soma dos investimentos da operação (R$). */
export function totalDosInvestimentos(investimentos: InvestimentosDaOperacao): number {
  return CATEGORIAS_INVESTIMENTO_OPERACAO.reduce((soma, categoria) => soma + (investimentos[categoria].valor ?? 0), 0);
}
