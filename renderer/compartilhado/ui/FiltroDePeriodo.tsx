'use client';

import { PERIODOS, periodoInvertido, type PeriodoDoFiltro, type ValorDoPeriodo } from '../periodo-do-filtro';
import { CampoData, Selecao } from './Campos';

/**
 * Filtro de período das listas: atalhos (hoje, 7 e 30 dias) ou datas escolhidas.
 * @param valor período atual
 * @param aoMudar recebe o novo período
 */
export function FiltroDePeriodo({ valor, aoMudar }: { valor: ValorDoPeriodo; aoMudar: (valor: ValorDoPeriodo) => void }) {
  return (
    <>
      <Selecao
        rotulo="Período"
        classeContainer="w-44"
        opcoes={PERIODOS}
        value={valor.periodo}
        onChange={(e) => aoMudar({ ...valor, periodo: e.target.value as PeriodoDoFiltro })}
      />
      {valor.periodo === 'personalizado' && (
        <>
          <CampoData
            rotulo="De"
            classeContainer="w-40"
            value={valor.de}
            onChange={(e) => aoMudar({ ...valor, de: e.target.value })}
          />
          <CampoData
            rotulo="Até"
            classeContainer="w-40"
            value={valor.ate}
            erro={periodoInvertido(valor) ? 'Antes da data inicial.' : undefined}
            onChange={(e) => aoMudar({ ...valor, ate: e.target.value })}
          />
        </>
      )}
    </>
  );
}
