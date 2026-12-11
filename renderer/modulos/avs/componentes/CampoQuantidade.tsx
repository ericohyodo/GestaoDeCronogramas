'use client';

import type { ComponentProps } from 'react';
import { EntradaNumero } from '@/compartilhado/ui/CampoNumero';
import { CASAS_DA_QUANTIDADE } from '../quantidade-da-embalagem';

// =====================================================================================================
// Campo de quantidade da estrutura: vírgula decimal e 3 casas fixas (0,065 kg não vira 0,07).
// Usa a entrada numérica comum (milhar com ponto: 1.000 não trava mais a digitação).
// =====================================================================================================

type PropsCampoQuantidade = Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'type' | 'min' | 'max' | 'step'> & {
  /** Texto do formulário com ponto decimal ("0.065"); "" = vazio. */
  valor: string;
  /** Recebe o texto com ponto decimal a cada digitação válida. */
  aoMudar: (valor: string) => void;
};

/**
 * Entrada de quantidade com até 3 casas. Enquanto a pessoa digita, mostra o que ela digitou; ao sair do
 * campo, formata com 3 casas ("0,065", "1.000,000").
 * @param valor texto com ponto decimal
 * @param aoMudar callback com o texto com ponto decimal
 */
export function CampoQuantidade({ valor, aoMudar, ...props }: PropsCampoQuantidade) {
  return <EntradaNumero valor={valor} aoMudar={aoMudar} casas={CASAS_DA_QUANTIDADE} casasFixas {...props} />;
}
