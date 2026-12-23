import type { AvDetalheDTO } from '@contratos/avs.contrato';
import { formatarData } from '@/compartilhado/formatacao';
import { ROTULO_COMPOSICAO } from '../itens-da-av';

/**
 * Identificação no topo da AV, visível em todas as abas: número, cliente, descrição e os dados da aba
 * Comercial que já foram preenchidos.
 * @param av AV aberta
 */
export function IdentificacaoDaAv({ av }: { av: AvDetalheDTO }) {
  const dados = [
    ['Tipo', av.composicao === 'unico' ? null : av.composicao === 'multiplo' ? `${ROTULO_COMPOSICAO.multiplo} (${av.itens.length})` : ROTULO_COMPOSICAO.conjunto],
    [av.composicao === 'multiplo' ? 'Códigos' : av.composicao === 'conjunto' ? 'Código do conjunto' : 'Código do cliente', av.codigo],
    ['Linha', av.linha],
    ['Família', av.familia],
    ['Programa', av.programa],
    ['Volume anual', av.volumeAnual ? `${av.volumeAnual.toLocaleString('pt-BR')} pç` : null],
    ['Prazo para AV', av.prazoCliente ? formatarData(av.prazoCliente) : null],
  ].filter((dado): dado is [string, string] => Boolean(dado[1]));

  return (
    <>
      <h1 className="flex flex-wrap items-baseline gap-x-3 text-xl font-semibold">
        <span className="tabular-nums">{av.numero}</span>
        {av.cliente && <span className="[overflow-wrap:anywhere]">{av.cliente}</span>}
      </h1>
      <p className="mt-0.5 text-sm text-texto-secundario [overflow-wrap:anywhere]">{av.descricao}</p>
      {dados.length > 0 && (
        <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs">
          {dados.map(([rotulo, valor]) => (
            <div key={rotulo} className="flex gap-1.5">
              <dt className="text-texto-sutil">{rotulo}</dt>
              <dd className="font-medium tabular-nums [overflow-wrap:anywhere]">{valor}</dd>
            </div>
          ))}
        </dl>
      )}
    </>
  );
}
