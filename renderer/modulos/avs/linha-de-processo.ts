/** Linha da tabela "Mão de obra por processo" do Mapa de Custo e a regra do custo total automático. */
export interface LinhaProcessoEditavel {
  chave: string;
  processo: string;
  maquina: string;
  pecasHora: string;
  /** Eficiência (OEE, %) trazida da Eng. Processo junto com a operação; vazio quando não informada. */
  eficiencia: string;
  qtdeColaboradores: string;
  taxaMod: string;
  taxaMoi: string;
  taxaGgf: string;
  custoTotal: string;
  /** `true` quando o custo foi digitado à mão; senão ele acompanha o cálculo automático. Não é gravado. */
  custoManual: boolean;
  /** Conjunto: peça a que a operação pertence. */
  grupo?: string;
  /** Conjunto: peças do componente em cada conjunto; vazio = 1. */
  quantidade?: string;
}

/**
 * Custo automático da operação por peça: (taxa MOD + taxa MOI + taxa GGF) ÷ peças por hora. No conjunto, vezes
 * as peças do componente em cada conjunto. Sem peças/hora
 * (ou sem nenhuma taxa) não há como calcular e o resultado é vazio.
 */
export function custoAutomatico(
  linha: Pick<LinhaProcessoEditavel, 'taxaMod' | 'taxaMoi' | 'taxaGgf' | 'pecasHora' | 'quantidade'>,
): string {
  const taxas = [linha.taxaMod, linha.taxaMoi, linha.taxaGgf];
  const pecasPorHora = Number(linha.pecasHora);
  if (taxas.every((taxa) => taxa.trim() === '') || !(pecasPorHora > 0)) return '';
  const somaDasTaxas = taxas.reduce((total, taxa) => total + (Number(taxa) || 0), 0);
  const quantidade = linha.quantidade?.trim() ? Number(linha.quantidade) || 0 : 1;
  return String(Math.round((somaDasTaxas / pecasPorHora) * quantidade * 10_000) / 10_000);
}

/** Um custo salvo diferente do cálculo automático foi digitado à mão e deve ser mantido assim. */
export function custoEhManual(linha: Omit<LinhaProcessoEditavel, 'custoManual'>): boolean {
  if (linha.custoTotal.trim() === '') return false;
  return Math.abs(Number(linha.custoTotal) - Number(custoAutomatico(linha) || 0)) > 0.00005;
}

/**
 * Altera um campo da linha. O custo total segue o cálculo automático enquanto não for editado; ao digitar
 * nele passa a valer o valor digitado, e apagá-lo devolve o cálculo automático.
 */
export function alterarLinhaProcesso(
  linha: LinhaProcessoEditavel,
  campo: keyof LinhaProcessoEditavel,
  valor: string,
): LinhaProcessoEditavel {
  const proxima = { ...linha, [campo]: valor } as LinhaProcessoEditavel;
  if (campo === 'custoTotal') proxima.custoManual = valor.trim() !== '';
  const afetaOCalculo = ['custoTotal', 'taxaMod', 'taxaMoi', 'taxaGgf', 'pecasHora', 'quantidade'].includes(campo);
  if (!proxima.custoManual && afetaOCalculo) proxima.custoTotal = custoAutomatico(proxima);
  return proxima;
}

/** Volta o custo total ao cálculo automático, descartando um valor digitado à mão. */
export function calcularLinhaProcesso(linha: LinhaProcessoEditavel): LinhaProcessoEditavel {
  return { ...linha, custoManual: false, custoTotal: custoAutomatico(linha) };
}

export function novaLinhaProcesso(chave: string, grupo?: string): LinhaProcessoEditavel {
  return {
    chave,
    processo: '',
    maquina: '',
    pecasHora: '',
    eficiencia: '',
    qtdeColaboradores: '',
    taxaMod: '',
    taxaMoi: '',
    taxaGgf: '',
    custoTotal: '',
    custoManual: false,
    ...(grupo ? { grupo } : {}),
  };
}

/**
 * Peças por hora considerando a eficiência (OEE) da Eng. Processo: pç/h × eficiência ÷ 100, arredondado
 * (a mesma conta da coluna "Pç/h OEE" da Eng. Processo).
 * @returns o valor, ou `null` sem pç/h ou sem eficiência
 */
export function pecasHoraOeeDaLinha(linha: Pick<LinhaProcessoEditavel, 'pecasHora' | 'eficiencia'>): number | null {
  const pecas = Number(linha.pecasHora);
  const eficiencia = Number(linha.eficiencia);
  if (linha.pecasHora.trim() === '' || linha.eficiencia.trim() === '' || !Number.isFinite(pecas) || !Number.isFinite(eficiencia)) {
    return null;
  }
  return Math.round((pecas * eficiencia) / 100);
}
