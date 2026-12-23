// =====================================================================================================
// Capacidade do PCP: regras puras compartilhadas entre o main (decide e avisa) e o renderer (mostra).
//
// - Ligação de uma linha da carga do PCP com as operações da Eng. Processo: operação + máquina, sem
//   diferenciar maiúsculas e sem espaços nas pontas (os ids das operações mudam a cada salvamento).
// - Máquina nova: máquina com investimento em "Máquina" em qualquer operação da Eng. Processo; todas as
//   linhas dessa máquina ficam fora da análise de carga.
// - Eficiência efetiva: a do PCP; senão o OEE vigente da máquina no SAFER gravado na linha (lido ao abrir a
//   aba PCP e gravado ao salvar); senão a da Eng. Processo (> 0); senão o padrão de 65%.
// - Operação indireta (mão de obra indireta, rateio) fica fora: não liga linha nem cobra carga.
// - Estouro: turnos com o item acima de TURNOS_MAXIMOS_POR_DIA, agrupado por máquina (maior valor).
// =====================================================================================================

/** Acima disso a operação não cabe num dia (3 turnos). */
export const TURNOS_MAXIMOS_POR_DIA = 3;

export interface ParametrosCapacidade {
  horasPorTurno: number;
  diasProdutivosMes: number;
}

/** Operação da Eng. Processo, no que interessa ao PCP. */
export interface OperacaoDeReferencia {
  descricao: string;
  maquina: string | null;
  /** Eficiência em % (0 ou nula = sem eficiência). */
  eficiencia: number | null;
  /** Valor do investimento na categoria "Máquina" (> 0 = máquina em aquisição). */
  investimentoMaquina: number | null;
  /** Mão de obra indireta (rateio): fica fora do PCP. */
  indireta?: boolean;
}

/** OEE vigente de uma máquina no SAFER (eficiência de custo robusta do mês mais recente). */
export interface OeeVigente {
  /** Eficiência em %. */
  eficiencia: number;
  /** Mês de referência (AAAA-MM), quando conhecido. */
  referencia: string | null;
}

export interface ReferenciaDoProcesso {
  /** Chaves operação|máquina existentes na Eng. Processo. */
  chaves: Set<string>;
  /** Máquinas (normalizadas) em aquisição. */
  maquinasNovas: Set<string>;
  /** Eficiência (> 0) por chave operação|máquina. */
  eficiencias: Map<string, number>;
  /** Chaves com eficiência 0 lançada na Eng. Processo (a conta usa o padrão de 65%; a tela alerta). */
  eficienciasZeradas: Set<string>;
}

export interface ClassificacaoDaLinha {
  ligadaAoProcesso: boolean;
  maquinaNova: boolean;
  eficienciaReferencia: number | null;
  /** A Eng. Processo lançou eficiência 0 (e nenhuma maior) para a operação: a tela pede para informar. */
  eficienciaReferenciaZerada: boolean;
}

/** Linha da carga com números (no main vem do banco; no renderer, dos campos convertidos). */
export interface LinhaDeCarga {
  operacao: string;
  maquina: string | null;
  pecasHora: number | null;
  /** Peças do produto por unidade da operação; nula = 1. */
  conversao: number | null;
  cargaAtual: number | null;
  /** Eficiência própria do PCP, em %; nula = referência. */
  eficiencia: number | null;
  /** OEE vigente da máquina no SAFER gravado na linha (%); vence a eficiência da Eng. Processo. */
  oeeVigente?: number | null;
}

export interface Estouro {
  /** Máquina normalizada (ou a operação, sem máquina): identifica o estouro entre salvamentos. */
  identificador: string;
  /** Nome como digitado, para a mensagem. */
  rotulo: string;
  /** Maior número de turnos por dia com o item entre as linhas da máquina. */
  turnos: number;
}

/**
 * Nome para comparação: sem espaços nas pontas e em minúsculas.
 * @param texto nome da operação ou da máquina
 * @returns texto normalizado ('' quando vazio)
 */
export function normalizarNome(texto: string | null | undefined): string {
  return (texto ?? '').trim().toLocaleLowerCase('pt-BR');
}

const chaveDa = (operacao: string | null | undefined, maquina: string | null | undefined) =>
  `${normalizarNome(operacao)}|${normalizarNome(maquina)}`;

/**
 * Prepara as operações da Eng. Processo para classificar as linhas do PCP.
 * @param operacoes operações na ordem dos blocos
 * @returns chaves, máquinas novas e eficiências por chave
 */
export function referenciaDoProcesso(operacoes: readonly OperacaoDeReferencia[]): ReferenciaDoProcesso {
  const referencia: ReferenciaDoProcesso = {
    chaves: new Set(),
    maquinasNovas: new Set(),
    eficiencias: new Map(),
    eficienciasZeradas: new Set(),
  };
  for (const operacao of operacoes) {
    if (operacao.indireta) continue;
    const chave = chaveDa(operacao.descricao, operacao.maquina);
    referencia.chaves.add(chave);
    const maquina = normalizarNome(operacao.maquina);
    if (maquina && (operacao.investimentoMaquina ?? 0) > 0) referencia.maquinasNovas.add(maquina);
    if ((operacao.eficiencia ?? 0) > 0 && !referencia.eficiencias.has(chave)) {
      referencia.eficiencias.set(chave, operacao.eficiencia as number);
    }
    if (operacao.eficiencia === 0) referencia.eficienciasZeradas.add(chave);
  }
  return referencia;
}

/**
 * Situação de uma linha do PCP em relação à Eng. Processo.
 * @param linha operação e máquina da linha
 * @param referencia operações da Eng. Processo preparadas (`null` = sem Eng. Processo, ex.: AVP)
 * @returns se está ligada, se é máquina nova e a eficiência de referência
 */
export function classificarLinha(
  linha: { operacao: string; maquina: string | null },
  referencia: ReferenciaDoProcesso | null,
): ClassificacaoDaLinha {
  if (!referencia) {
    return { ligadaAoProcesso: false, maquinaNova: false, eficienciaReferencia: null, eficienciaReferenciaZerada: false };
  }
  const chave = chaveDa(linha.operacao, linha.maquina);
  const maquina = normalizarNome(linha.maquina);
  const eficienciaReferencia = referencia.eficiencias.get(chave) ?? null;
  return {
    ligadaAoProcesso: referencia.chaves.has(chave),
    maquinaNova: maquina !== '' && referencia.maquinasNovas.has(maquina),
    eficienciaReferencia,
    eficienciaReferenciaZerada: eficienciaReferencia === null && referencia.eficienciasZeradas.has(chave),
  };
}

/**
 * Eficiência (%) usada quando não há valor robusto: o SAFER sem eficiência de custo para a máquina (sem valor,
 * zero ou máquina desconhecida) e, no PCP, operação sem eficiência nenhuma. Decisão do Érico em 10/12/2026.
 */
export const EFICIENCIA_PADRAO = 65;

/**
 * Eficiência de referência de uma linha da carga (quando o PCP não digitou a própria).
 * @param linha OEE vigente gravado na linha
 * @param classificacao situação da linha diante da Eng. Processo
 * @returns o OEE vigente (> 0), senão a eficiência da Eng. Processo, senão `null`
 */
export function eficienciaDeReferenciaDaLinha(
  linha: { oeeVigente?: number | null },
  classificacao: Pick<ClassificacaoDaLinha, 'eficienciaReferencia'>,
): number | null {
  return linha.oeeVigente != null && linha.oeeVigente > 0 ? linha.oeeVigente : classificacao.eficienciaReferencia;
}

/**
 * Eficiência usada na conta de turnos.
 * @param propria eficiência digitada no PCP (%)
 * @param referencia eficiência da Eng. Processo (%)
 * @returns a própria (> 0), senão a referência (> 0), senão o padrão de 65%
 */
export function eficienciaEfetiva(propria: number | null, referencia: number | null): number {
  if (propria != null && propria > 0) return propria;
  if (referencia != null && referencia > 0) return referencia;
  return EFICIENCIA_PADRAO;
}

/**
 * Turnos por dia para produzir a carga mensal.
 * @param cargaMensal unidades da operação por mês
 * @param pecasHora unidades por hora a 100%
 * @param eficienciaPct eficiência em %
 * @param parametros horas por turno e dias produtivos por mês
 * @returns turnos (decimal), ou `null` sem peças/hora ou eficiência válidas
 */
export function turnosPorDia(
  cargaMensal: number,
  pecasHora: number | null,
  eficienciaPct: number,
  parametros: ParametrosCapacidade,
): number | null {
  if (pecasHora == null || !(pecasHora > 0) || !(eficienciaPct > 0)) return null;
  return cargaMensal / (pecasHora * (eficienciaPct / 100) * parametros.horasPorTurno * parametros.diasProdutivosMes);
}

/**
 * Máquinas que passam do limite de turnos com o item novo.
 * @param linhas carga do PCP
 * @param volumeAnual volume anual da AV (peças do produto)
 * @param parametros horas por turno e dias produtivos
 * @param referencia operações da Eng. Processo preparadas (ou `null`)
 * @returns um estouro por máquina, com o maior número de turnos
 */
export function estourosDaCarga(
  linhas: readonly LinhaDeCarga[],
  volumeAnual: number | null,
  parametros: ParametrosCapacidade,
  referencia: ReferenciaDoProcesso | null,
): Estouro[] {
  if (volumeAnual == null || !(volumeAnual > 0)) return [];
  const porMaquina = new Map<string, Estouro>();
  for (const linha of linhas) {
    const classificacao = classificarLinha(linha, referencia);
    if (classificacao.maquinaNova || linha.cargaAtual == null || linha.cargaAtual < 0) continue;
    const conversao = linha.conversao ?? 1;
    if (!(conversao > 0)) continue;
    const eficiencia = eficienciaEfetiva(linha.eficiencia, eficienciaDeReferenciaDaLinha(linha, classificacao));
    const turnos = turnosPorDia(linha.cargaAtual + volumeAnual / 12 / conversao, linha.pecasHora, eficiencia, parametros);
    if (turnos === null || turnos <= TURNOS_MAXIMOS_POR_DIA) continue;
    const temMaquina = normalizarNome(linha.maquina) !== '';
    const identificador = temMaquina ? normalizarNome(linha.maquina) : normalizarNome(linha.operacao);
    const rotulo = (temMaquina ? linha.maquina : linha.operacao)?.trim() ?? '';
    const atual = porMaquina.get(identificador);
    if (!atual || turnos > atual.turnos) porMaquina.set(identificador, { identificador, rotulo, turnos });
  }
  return [...porMaquina.values()];
}

/**
 * Estouros ainda não avisados.
 * @param atuais identificadores estourados agora
 * @param avisados identificadores avisados no salvamento anterior
 * @returns os atuais que não estavam avisados
 */
export function estourosNovos(atuais: readonly string[], avisados: readonly string[]): string[] {
  const jaAvisados = new Set(avisados);
  return atuais.filter((identificador) => !jaAvisados.has(identificador));
}
