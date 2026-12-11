import clsx from 'clsx';
import type { ReactNode } from 'react';
import { EH_MODO_DEV } from '../ambiente';
import { IconeDoApp } from '../ui/IconeDoApp';

/**
 * Barra de título própria (titleBarStyle: 'hidden'). A área toda arrasta a janela;
 * os botões nativos do Windows ficam sobrepostos à direita, e o padding reserva esse espaço
 * usando as variáveis `titlebar-area-*` do Window Controls Overlay.
 */
export function BarraDeTitulo({ acoes }: { acoes?: ReactNode }) {
  return (
    <header
      className={clsx(
        'regiao-arrasto flex h-10 shrink-0 select-none items-center gap-3 pl-4',
        // Dev: barra tingida de vermelho, para nunca confundir com o app de produção.
        EH_MODO_DEV && 'bg-perigo/15',
      )}
      style={{ paddingRight: 'calc(100vw - env(titlebar-area-width, 100vw) + 0.75rem)' }}
    >
      <IconeDoApp className="size-6" />
      <span className="text-xs font-semibold tracking-wide text-texto-secundario">
        Gestão de Novos Desenvolvimentos (AV-SD-PRO)
      </span>
      <span
        className="rounded-md bg-superficie-solida/70 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-texto-sutil"
        title="Versão do aplicativo"
      >
        v{process.env.NEXT_PUBLIC_VERSAO_DO_APP}
      </span>
      {EH_MODO_DEV && (
        <span
          className="rounded-md bg-perigo px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white"
          title="Rodando com npm run dev: banco de teste (pasta dados-dev), não é o app de produção"
        >
          Modo DEV · banco de teste
        </span>
      )}
      <div className="flex-1" />
      {acoes && <div className="sem-arrasto flex items-center gap-2">{acoes}</div>}
    </header>
  );
}
