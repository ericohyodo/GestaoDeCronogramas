/** Tipos e utilitários das verificações por regra das AVs (versão 0.16.0). */
import { TAMANHO_MAXIMO_ASSINATURA_ALERTA, TAMANHO_MAXIMO_CHAVE_ALERTA } from '@contratos/avs.contrato';
import { normalizarNome, type OperacaoDeReferencia, type ParametrosCapacidade } from '@contratos/capacidade-pcp';
import type { ComposicaoAv, ItemDaAv } from '../../dominio/composicao-av';
import type { NoEstrutura } from '../../dominio/estrutura-produto';
import type { Operacao } from '../../dominio/operacao';
import type { DadosSecaoCusto } from '../../dominio/repositorio-secao-custo';
import type { DadosSecaoProcesso } from '../../dominio/repositorio-secao-processo';
import type { DadosSecaoProduto } from '../../dominio/repositorio-secao-produto';
import type { DadosSecaoPcp } from '../../dominio/secao-pcp';
import type { ConfigVerificacao } from './config';

/** Seções da AV que passam por verificação. */
export type SecaoVerificada = 'produto' | 'processo' | 'pcp' | 'custo';

/** Só `atencao` exige justificativa para avançar; `info` nunca bloqueia. */
export type Gravidade = 'atencao' | 'info';

export interface Alerta {
  /** Regra + alvo por nome normalizado (estável entre salvamentos: os ids das linhas mudam). */
  chave: string;
  secao: SecaoVerificada;
  /** Código da regra (P1a, K4, C5…). */
  regra: string;
  gravidade: Gravidade;
  /** Texto para a tela, com os números medidos e os de referência. */
  mensagem: string;
  /** Linha ou item da AV a que o alerta se refere, como aparece na tela (ou `null` para a seção inteira). */
  alvo: string | null;
  /** De onde veio a comparação: números das AVs similares ou "SAFER". */
  referencias: string[];
  /** Impressão dos valores medidos na AV: se mudarem, a justificativa antiga deixa de valer. */
  assinatura: string;
}

/** Uma AV similar, com as seções que já passou. */
export interface Referencia {
  numero: string;
  produto: DadosSecaoProduto | null;
  processo: DadosSecaoProcesso | null;
  pcp: DadosSecaoPcp | null;
  custo: DadosSecaoCusto | null;
}

/** O que o SAFER diz de uma máquina. */
export interface MaquinaNoSafer {
  /** Pç/h padrão da máquina (a 100%); `null` sem cadastro. */
  pecasHora: number | null;
  eficiencia: number;
  /** `padrao` = o SAFER não tem eficiência robusta (vale 65%). */
  eficienciaOrigem: 'safer' | 'padrao';
  /** Mês do OEE vigente no SAFER ("2026-07"); `null` sem mês. */
  referencia?: string | null;
}

export interface ContextoDeVerificacao {
  /** Como a AV é composta (sem valor = item único). */
  composicao?: ComposicaoAv;
  /** Produtos da AV de múltiplos itens. */
  itens?: readonly ItemDaAv[];
  volumeAnual: number | null;
  produto: DadosSecaoProduto | null;
  processo: DadosSecaoProcesso | null;
  pcp: DadosSecaoPcp | null;
  custo: DadosSecaoCusto | null;
  /** Até 5 AVs similares por seção, só as que já passaram da etapa. */
  referencias: Record<SecaoVerificada, Referencia[]>;
  /** Chave = normalizarNome(máquina); `null` = SAFER indisponível (as regras dele não rodam). */
  safer: Map<string, MaquinaNoSafer> | null;
  capacidade: ParametrosCapacidade;
  config: ConfigVerificacao;
}

/**
 * Assinatura estável dos valores medidos: JSON com as chaves em ordem e números arredondados a 2 casas.
 * @param valores valores da AV que o alerta mediu
 */
export function assinar(valores: Record<string, unknown>): string {
  const arredondar = (valor: unknown) => (typeof valor === 'number' ? Math.round(valor * 100) / 100 : (valor ?? null));
  const texto = JSON.stringify(
    Object.keys(valores)
      .sort()
      .map((chave) => [chave, arredondar(valores[chave])]),
  );
  return texto.length <= TAMANHO_MAXIMO_ASSINATURA_ALERTA ? texto : `h:${resumo(texto)}`;
}

/**
 * Resumo estável de um texto longo (4 passadas do cyrb53, cerca de 200 bits em hexadecimal). Não é criptográfico:
 * só identifica o alerta dentro da AV, para chaves e assinaturas longas caberem nos limites do canal.
 * (A camada de aplicação não pode importar `node:crypto`.)
 */
function resumo(texto: string): string {
  const cyrb53 = (semente: number): string => {
    let h1 = 0xdeadbeef ^ semente;
    let h2 = 0x41c6ce57 ^ semente;
    for (let i = 0; i < texto.length; i++) {
      const c = texto.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 2654435761);
      h2 = Math.imul(h2 ^ c, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
  };
  return [1, 2, 3, 4].map(cyrb53).join('');
}

/**
 * Texto para comparar itens e materiais: sem acento, minúsculo, espaços simples.
 * @returns '' quando vazio
 */
export function normalizarTexto(texto: string | null | undefined): string {
  return (texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Chave operação|máquina, a mesma que liga o PCP à Eng. Processo. */
export const chaveOperacaoMaquina = (operacao: string | null | undefined, maquina: string | null | undefined): string =>
  `${normalizarNome(operacao)}|${normalizarNome(maquina)}`;

/**
 * Chave estável de um conjunto/componente da Estrutura: a mesma dos blocos da Eng. Processo.
 * @returns "cod:<CÓDIGO>" ou "desc:<DESCRIÇÃO>"
 */
export function chaveDoNo(no: Pick<NoEstrutura, 'codigo' | 'descricao'>): string {
  const codigo = no.codigo?.trim();
  return codigo ? `cod:${codigo.toUpperCase()}` : `desc:${no.descricao.trim().toUpperCase()}`;
}

/** Operação da Eng. Processo no formato das regras de capacidade do PCP. */
export function paraOperacaoDeReferencia(operacao: Operacao): OperacaoDeReferencia {
  return {
    descricao: operacao.descricao,
    maquina: operacao.maquina,
    eficiencia: operacao.eficiencia,
    investimentoMaquina: operacao.investimentos.maquina.valor,
    indireta: operacao.indireta,
  };
}

/** Número positivo (pç/h, custo, eficiência). */
export const positivo = (valor: number | null | undefined): valor is number => valor != null && valor > 0;

/** Número para a mensagem (até 2 casas, padrão brasileiro). */
export const formatar = (valor: number): string => valor.toLocaleString('pt-BR', { maximumFractionDigits: 2 });

/** Junta os alertas de uma seção; a primeira ocorrência de cada chave vale. */
export class ColecaoDeAlertas {
  private readonly alertas = new Map<string, Alerta>();

  constructor(private readonly secao: SecaoVerificada) {}

  /**
   * @param regra código da regra
   * @param gravidade atenção ou info
   * @param alvoDaChave parte da chave depois da regra (nomes normalizados)
   * @param mensagem texto para a tela
   * @param alvo rótulo da linha na tela
   * @param referencias AVs ou "SAFER"
   * @param valores valores medidos (viram a assinatura)
   */
  adicionar(
    regra: string,
    gravidade: Gravidade,
    alvoDaChave: string,
    mensagem: string,
    alvo: string | null,
    referencias: string[],
    valores: Record<string, unknown>,
  ): void {
    const completa = `${regra}:${alvoDaChave}`;
    const chave = completa.length <= TAMANHO_MAXIMO_CHAVE_ALERTA ? completa : `${regra}:#${resumo(alvoDaChave)}`;
    if (this.alertas.has(chave)) return;
    this.alertas.set(chave, { chave, secao: this.secao, regra, gravidade, mensagem, alvo, referencias, assinatura: assinar(valores) });
  }

  lista(): Alerta[] {
    return [...this.alertas.values()];
  }
}
