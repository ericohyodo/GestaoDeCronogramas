import '@fontsource-variable/inter';
import './globals.css';

import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AppShell } from './app-shell';
import { EH_MODO_DEV, PREFIXO_DO_TITULO_DEV } from '@/compartilhado/ambiente';

export const metadata: Metadata = {
  // No dev o título da janela (e da barra de tarefas) começa com [DEV], para não confundir com o app real.
  title: `${EH_MODO_DEV ? PREFIXO_DO_TITULO_DEV : ''}Gestão de Novos Desenvolvimentos (AV-SD-PRO)`,
  description: 'Gestão de novos desenvolvimentos: AV → SD → Projeto',
};

export default function LayoutRaiz({ children }: { children: ReactNode }) {
  return (
    // O preload adiciona `data-vidro-nativo` ao <html> antes da hidratação.
    <html lang="pt-BR" suppressHydrationWarning>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
