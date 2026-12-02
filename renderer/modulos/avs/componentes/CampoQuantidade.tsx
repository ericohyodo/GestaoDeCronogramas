'use client';

import { type ComponentProps, useEffect, useRef, useState } from 'react';
import { formatarQuantidade, lerQuantidadeDigitada } from '../quantidade-da-embalagem';

// =====================================================================================================
// Campo de quantidade da estrutura: vírgula decimal e 3 casas fixas (0,065 kg não vira 0,07).
// Substitui o <input type="number">, que depende do idioma do navegador para entender a vírgula.
// =====================================================================================================

type PropsCampoQuantidade = Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'type'> & {
  /** Texto do formulário com ponto decimal ("0.065"); "" = vazio. */
  valor: string;
  /** Recebe o texto com ponto decimal a cada digitação válida. */
  aoMudar: (valor: string) => void;
};

/**
 * Entrada de quantidade com até 3 casas. Enquanto a pessoa digita, mostra o que ela digitou; ao sair do
 * campo, formata com 3 casas ("0,065", "1,000"). Caracteres inválidos e a 4ª casa são ignorados.
 * @param valor texto com ponto decimal
 * @param aoMudar callback com o texto com ponto decimal
 */
export function CampoQuantidade({ valor, aoMudar, onBlur, onFocus, ...props }: PropsCampoQuantidade) {
  const [texto, setTexto] = useState(() => formatarQuantidade(valor));
  const focado = useRef(false);

  // Valor mudou por fora (outro campo, recarga): reformata, exceto durante a digitação.
  useEffect(() => {
    if (!focado.current) setTexto(formatarQuantidade(valor));
  }, [valor]);

  return (
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      {...props}
      value={texto}
      onFocus={(e) => {
        focado.current = true;
        onFocus?.(e);
      }}
      onChange={(e) => {
        const lido = lerQuantidadeDigitada(e.target.value);
        if (lido === null) return;
        setTexto(e.target.value.trim());
        aoMudar(lido);
      }}
      onBlur={(e) => {
        focado.current = false;
        setTexto(formatarQuantidade(valor));
        onBlur?.(e);
      }}
    />
  );
}
