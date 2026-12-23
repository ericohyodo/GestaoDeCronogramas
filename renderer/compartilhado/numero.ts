// =====================================================================================================
// Números em pt-BR nos campos de digitação: milhar com ponto ("500.000") e decimal com vírgula ("1,5").
// O formulário guarda o texto canônico (ponto decimal, sem milhar: "500000", "1.5"); só o campo formata.
// =====================================================================================================

/** Opções de exibição. */
export interface OpcoesFormatacao {
  /** Mostra sempre todas as casas ("1,000"); padrão: só as que existem ("1,5"). */
  fixas?: boolean;
  /** Casas sempre mostradas, mesmo zeradas ("1,50"); as demais, até `casas`, só se existirem ("0,0234"). */
  minimas?: number;
}

/** Valores em R$ (taxas, preços, custos) mostram sempre ao menos 2 casas: "1,50", "0,00". */
export const CASAS_MINIMAS_MOEDA = 2;

/** Opções de leitura. */
export interface OpcoesLeitura {
  /** Aceita sinal de menos; padrão: não. */
  negativo?: boolean;
  /** Valor máximo aceito (inclusive). */
  maximo?: number;
}

/**
 * Número para exibição em pt-BR.
 * @param valor texto canônico ("1234.5") ou número; vazio/null/inválido → ""
 * @param casas casas decimais máximas (0 a 4)
 * @param opcoes `fixas` para sempre mostrar todas as casas; `minimas` para um mínimo de casas
 * @returns o número formatado ("1.234,5") ou ""
 */
export function formatarNumeroBr(valor: string | number | null | undefined, casas: number, opcoes: OpcoesFormatacao = {}): string {
  if (valor === null || valor === undefined) return '';
  if (typeof valor === 'string' && valor.trim() === '') return '';
  const numero = typeof valor === 'number' ? valor : Number(valor);
  if (!Number.isFinite(numero)) return '';
  return numero.toLocaleString('pt-BR', {
    minimumFractionDigits: opcoes.fixas ? casas : Math.min(opcoes.minimas ?? 0, casas),
    maximumFractionDigits: casas,
  });
}

/**
 * Lê o que a pessoa digitou. Com vírgula, a vírgula é o decimal e os pontos são milhar ("1.234,56").
 * Sem vírgula, um ponto seguido de exatamente 3 dígitos é milhar ("15.900"); seguido de outra quantidade de
 * dígitos, ou depois de "0"/nada, é decimal ("38.96", "0.065", ".5"). Mais de um ponto: todos são milhar.
 * @param texto texto digitado
 * @param casas casas decimais permitidas (0 = inteiro)
 * @param opcoes `negativo` e `maximo`
 * @returns o texto canônico ("1234.56"), "" se vazio, ou `null` se não for um número aceito (a digitação é recusada)
 */
export function lerNumeroBr(texto: string, casas: number, opcoes: OpcoesLeitura = {}): string | null {
  let limpo = texto.replace(/\s/g, '');
  let sinal = '';
  if (limpo.startsWith('-')) {
    if (!opcoes.negativo) return null;
    sinal = '-';
    limpo = limpo.slice(1);
  }
  if (limpo === '') return '';

  let inteiro: string;
  let decimal: string;
  if (limpo.includes(',')) {
    const partes = limpo.split(',');
    if (partes.length !== 2) return null;
    [inteiro, decimal] = partes as [string, string];
    if (!/^\d{0,3}(\.?\d{3})*$|^\d*$/.test(inteiro)) return null;
    inteiro = inteiro.replace(/\./g, '');
  } else {
    const grupos = limpo.split('.');
    if (grupos.length === 1) {
      inteiro = limpo;
      decimal = '';
    } else if (grupos.length === 2) {
      const [antes, depois] = grupos as [string, string];
      const ehMilhar = depois.length === 3 && antes !== '' && antes !== '0' && (casas === 0 || !/^0+$/.test(antes));
      if (ehMilhar || casas === 0) {
        if (!ehMilhar && casas === 0 && depois.length > 3) return null;
        inteiro = antes + depois;
        decimal = '';
      } else {
        inteiro = antes;
        decimal = depois;
      }
    } else {
      // Vários pontos: todos são milhar; os grupos depois do primeiro têm no máximo 3 dígitos (completos, exceto o último).
      const [primeiro, ...resto] = grupos as [string, ...string[]];
      if (primeiro === '' || resto.slice(0, -1).some((g) => g.length !== 3) || (resto.at(-1) ?? '').length > 3) return null;
      inteiro = grupos.join('');
      decimal = '';
    }
  }

  if (!/^\d*$/.test(inteiro) || !/^\d*$/.test(decimal)) return null;
  if (decimal.length > casas) return null;
  if (inteiro === '' && decimal === '') return null;

  const inteiroNormalizado = inteiro.replace(/^0+(?=\d)/, '') || '0';
  const canonico = `${sinal}${inteiroNormalizado}${decimal ? `.${decimal}` : ''}`;
  if (opcoes.maximo !== undefined && Number(canonico) > opcoes.maximo) return null;
  return canonico;
}
