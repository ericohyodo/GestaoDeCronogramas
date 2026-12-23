'use client';

import { UserPen } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AlteracaoDeOutroDTO, AreaEquipeAvDTO } from '@contratos/avs.contrato';
import { clienteDesktop } from '@/compartilhado/api/cliente-desktop';

/** "12/12/26 13:40h" */
function formatarQuando(iso: string): string {
  const data = new Date(iso);
  const dia = data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
  return `${dia} ${data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}h`;
}

/**
 * Assinala quem alterou a área sem ser o responsável por ela: "Alterado por Fulano, em 12/12/26 13:40h", com a
 * última alteração de cada pessoa. Não mostra nada quando só o responsável mexeu.
 * @param recarga muda depois de cada gravação, para reler o registro
 */
export function AlteradoPorOutro({ avId, area, recarga }: { avId: string; area: AreaEquipeAvDTO; recarga: unknown }) {
  const [alteracoes, setAlteracoes] = useState<AlteracaoDeOutroDTO[]>([]);

  useEffect(() => {
    let vivo = true;
    clienteDesktop.avs
      .listarAlteracoesDeOutros(avId)
      .then((lista) => vivo && setAlteracoes(lista))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [avId, recarga]);

  const daArea = alteracoes.filter((alteracao) => alteracao.area === area);
  if (daArea.length === 0) return null;
  return (
    <ul className="etiqueta tom-alerta flex flex-col gap-1 rounded-xl px-3.5 py-2.5 text-sm">
      {daArea.map((alteracao) => (
        <li key={alteracao.usuarioNome} className="flex items-center gap-2">
          <UserPen className="size-4 shrink-0" aria-hidden />
          <span>
            Alterado por <span className="font-semibold">{alteracao.usuarioNome}</span>, em{' '}
            <span className="tabular-nums">{formatarQuando(alteracao.alteradoEm)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
