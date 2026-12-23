'use client';

import clsx from 'clsx';
import { type ComponentProps, type ReactNode, useId } from 'react';
import { Ajuda } from './Ajuda';

export const CLASSE_CAMPO =
  'w-full rounded-lg border border-borda bg-superficie-solida/80 px-3 text-sm text-texto ' +
  'placeholder:text-texto-sutil transition-colors ' +
  'focus:border-primaria focus:outline-none focus:ring-3 focus:ring-primaria/20 ' +
  'disabled:opacity-60 aria-invalid:border-perigo';

interface PropsCampo {
  id: string;
  rotulo: string;
  /** Explicação do que se espera neste campo, exibida ao passar o mouse no ícone de ajuda. */
  ajuda?: string;
  dica?: string;
  erro?: string;
  className?: string;
  children: ReactNode;
}

export function Campo({ id, rotulo, ajuda, dica, erro, className, children }: PropsCampo) {
  return (
    <div className={clsx('flex flex-col gap-1.5', className)}>
      <div className="flex items-center gap-1.5">
        <label htmlFor={id} className="text-xs font-medium text-texto-secundario">
          {rotulo}
        </label>
        {ajuda && <Ajuda texto={ajuda} />}
      </div>
      {children}
      {erro ? (
        <p id={`${id}-erro`} className="text-xs text-perigo">
          {erro}
        </p>
      ) : (
        dica && <p className="text-xs text-texto-sutil">{dica}</p>
      )}
    </div>
  );
}

type PropsComuns = { rotulo: string; ajuda?: string; dica?: string; erro?: string; classeContainer?: string };

export function CampoTexto({
  rotulo,
  ajuda,
  dica,
  erro,
  classeContainer,
  className,
  ...props
}: PropsComuns & ComponentProps<'input'>) {
  const id = useId();
  return (
    <Campo id={id} rotulo={rotulo} ajuda={ajuda} dica={dica} erro={erro} className={classeContainer}>
      <input
        id={id}
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro ? `${id}-erro` : undefined}
        className={clsx(CLASSE_CAMPO, 'h-9', className)}
        {...props}
      />
    </Campo>
  );
}

export function CampoData(props: PropsComuns & Omit<ComponentProps<'input'>, 'type'>) {
  return <CampoTexto type="date" className="tabular-nums" {...props} />;
}

export function AreaTexto({
  rotulo,
  ajuda,
  dica,
  erro,
  classeContainer,
  className,
  ...props
}: PropsComuns & ComponentProps<'textarea'>) {
  const id = useId();
  return (
    <Campo id={id} rotulo={rotulo} ajuda={ajuda} dica={dica} erro={erro} className={classeContainer}>
      <textarea
        id={id}
        rows={3}
        aria-invalid={erro ? true : undefined}
        className={clsx(CLASSE_CAMPO, 'resize-none py-2', className)}
        {...props}
      />
    </Campo>
  );
}

export interface OpcaoSelecao {
  valor: string;
  rotulo: string;
}

export function Selecao({
  rotulo,
  ajuda,
  dica,
  erro,
  classeContainer,
  className,
  opcoes,
  ...props
}: PropsComuns & ComponentProps<'select'> & { opcoes: readonly OpcaoSelecao[] }) {
  const id = useId();
  return (
    <Campo id={id} rotulo={rotulo} ajuda={ajuda} dica={dica} erro={erro} className={classeContainer}>
      <select
        id={id}
        aria-invalid={erro ? true : undefined}
        className={clsx(CLASSE_CAMPO, 'h-9', className)}
        {...props}
      >
        {opcoes.map((opcao) => (
          <option key={opcao.valor} value={opcao.valor}>
            {opcao.rotulo}
          </option>
        ))}
      </select>
    </Campo>
  );
}
