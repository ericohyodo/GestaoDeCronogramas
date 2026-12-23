'use client';

import { Sparkles } from 'lucide-react';

/**
 * Aviso discreto sob um campo ou tabela que recebeu sugestão aceita da IA, até o "Salvar".
 * @param origem rótulo da origem (ex.: "Baseado na AV 26-012")
 */
export function SeloSugerido({ origem }: { origem: string | undefined }) {
  if (!origem) return null;
  return (
    <p className="flex items-center gap-1 text-[11px] text-primaria">
      <Sparkles aria-hidden className="size-3" />
      Sugestão aceita ({origem}). Revise e salve para gravar.
    </p>
  );
}
