'use client';

import clsx from 'clsx';
import { type ComponentProps, useEffect, useId, useRef, useState } from 'react';
import { CASAS_MINIMAS_MOEDA, formatarNumeroBr, lerNumeroBr } from '../numero';
import { CLASSE_CAMPO, Campo } from './Campos';

// =====================================================================================================
// Entrada numérica em pt-BR ("500.000", "1,5"), no lugar do <input type="number">: este depende do idioma do
// navegador, não mostra separador de milhar e muda o valor com as setas e a roda do mouse.
// O formulário continua guardando o texto canônico (ponto decimal, sem milhar), então os parsers, a detecção
// de alterações e as sugestões da IA não mudam.
// =====================================================================================================

type PropsEntradaNumero = Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'type' | 'min' | 'max' | 'step'> & {
  /** Texto canônico do formulário ("1234.5"); "" = vazio. */
  valor: string;
  /** Recebe o texto canônico a cada digitação aceita. */
  aoMudar: (valor: string) => void;
  /** Casas decimais aceitas (0 = inteiro). */
  casas?: number;
  /** Mostra sempre todas as casas ao sair do campo ("1,000"). */
  casasFixas?: boolean;
  /** Valor em R$ (taxa, preço, custo): ao sair do campo mostra sempre ao menos 2 casas ("1,50", "0,00"). */
  moeda?: boolean;
  /** Aceita valores negativos. */
  negativo?: boolean;
  /** Valor máximo aceito. */
  maximo?: number;
};

/**
 * Entrada numérica sem rótulo (células de tabela). Enquanto a pessoa digita, mostra o que ela digitou; ao sair,
 * formata em pt-BR. Digitação que não forma um número aceito é ignorada.
 * @param valor texto canônico
 * @param aoMudar callback com o texto canônico
 * @param casas casas decimais (padrão 0)
 */
export function EntradaNumero({
  valor,
  aoMudar,
  casas = 0,
  casasFixas = false,
  moeda = false,
  negativo = false,
  maximo,
  onBlur,
  onFocus,
  className,
  ...props
}: PropsEntradaNumero) {
  const opcoesDeFormato = { fixas: casasFixas, minimas: moeda ? CASAS_MINIMAS_MOEDA : 0 };
  const formatar = (texto: string) => formatarNumeroBr(texto, casas, opcoesDeFormato);
  const [texto, setTexto] = useState(() => formatar(valor));
  const focado = useRef(false);

  // Valor mudou por fora (outro campo, recarga, IA): reformata, exceto durante a digitação.
  useEffect(() => {
    if (!focado.current) setTexto(formatarNumeroBr(valor, casas, { fixas: casasFixas, minimas: moeda ? CASAS_MINIMAS_MOEDA : 0 }));
  }, [valor, casas, casasFixas, moeda]);

  return (
    <input
      type="text"
      inputMode={casas > 0 ? 'decimal' : 'numeric'}
      autoComplete="off"
      className={clsx('tabular-nums', className)}
      {...props}
      value={texto}
      onFocus={(e) => {
        focado.current = true;
        onFocus?.(e);
      }}
      onChange={(e) => {
        const lido = lerNumeroBr(e.target.value, casas, { negativo, maximo });
        if (lido === null) return;
        setTexto(e.target.value.trimStart());
        aoMudar(lido);
      }}
      onBlur={(e) => {
        focado.current = false;
        setTexto(formatar(valor));
        onBlur?.(e);
      }}
    />
  );
}

type PropsCampoNumero = PropsEntradaNumero & {
  rotulo: string;
  ajuda?: string;
  dica?: string;
  erro?: string;
  classeContainer?: string;
};

/**
 * Campo numérico com rótulo, no mesmo visual do `CampoTexto`.
 * @param rotulo texto do rótulo
 */
export function CampoNumero({ rotulo, ajuda, dica, erro, classeContainer, className, ...props }: PropsCampoNumero) {
  const id = useId();
  return (
    <Campo id={id} rotulo={rotulo} ajuda={ajuda} dica={dica} erro={erro} className={classeContainer}>
      <EntradaNumero
        id={id}
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro ? `${id}-erro` : undefined}
        className={clsx(CLASSE_CAMPO, 'h-9', className)}
        {...props}
      />
    </Campo>
  );
}
