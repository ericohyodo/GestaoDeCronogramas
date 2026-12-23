import { dataLocal, somarDias } from './formatacao';

// =====================================================================================================
// Período dos filtros e agrupamento por data das listas (Notificações, E-mails enviados)
// =====================================================================================================

export const PERIODOS = [
  { valor: 'tudo', rotulo: 'Todo o período' },
  { valor: 'hoje', rotulo: 'Hoje' },
  { valor: '7', rotulo: 'Últimos 7 dias' },
  { valor: '30', rotulo: 'Últimos 30 dias' },
  { valor: 'personalizado', rotulo: 'Personalizado' },
] as const;

export type PeriodoDoFiltro = (typeof PERIODOS)[number]['valor'];

export interface ValorDoPeriodo {
  periodo: PeriodoDoFiltro;
  /** Só no personalizado (AAAA-MM-DD; vazio = sem limite). */
  de: string;
  ate: string;
}

export const PERIODO_INICIAL: ValorDoPeriodo = { periodo: 'tudo', de: '', ate: '' };

/**
 * Converte a escolha da tela nas datas da consulta.
 * @param valor período escolhido
 * @param hoje data local de hoje (AAAA-MM-DD)
 * @returns primeiro e último dia, incluídos (`null` = sem limite). "Últimos 7 dias" conta hoje.
 */
export function intervaloDoPeriodo(valor: ValorDoPeriodo, hoje: string): { de: string | null; ate: string | null } {
  switch (valor.periodo) {
    case 'tudo':
      return { de: null, ate: null };
    case 'hoje':
      return { de: hoje, ate: hoje };
    case 'personalizado':
      return { de: valor.de || null, ate: valor.ate || null };
    default:
      return { de: somarDias(hoje, 1 - Number(valor.periodo)), ate: hoje };
  }
}

/** Personalizado com a data final antes da inicial (a tela avisa em vez de mostrar uma lista vazia). */
export const periodoInvertido = ({ periodo, de, ate }: ValorDoPeriodo): boolean =>
  periodo === 'personalizado' && de !== '' && ate !== '' && ate < de;

/**
 * Título do grupo de uma data: Hoje, Ontem, Nesta semana (desde segunda), Neste mês ou "novembro de 2026".
 * @param dia dia local do item (AAAA-MM-DD)
 * @param hoje dia local de hoje
 */
export function rotuloDoGrupo(dia: string, hoje: string): string {
  if (dia >= hoje) return 'Hoje';
  if (dia === somarDias(hoje, -1)) return 'Ontem';
  const diaDaSemana = new Date(`${hoje}T00:00:00Z`).getUTCDay();
  if (dia >= somarDias(hoje, -((diaDaSemana + 6) % 7))) return 'Nesta semana';
  if (dia.slice(0, 7) === hoje.slice(0, 7)) return 'Neste mês';
  return new Date(`${dia}T00:00:00Z`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/**
 * Separa uma lista já ordenada (mais recente primeiro) em grupos por data, sem mudar a ordem.
 * @param itens lista ordenada
 * @param instante devolve o instante ISO de cada item
 * @param hoje dia local de hoje (AAAA-MM-DD)
 */
export function agruparPorData<T>(
  itens: readonly T[],
  instante: (item: T) => string,
  hoje: string,
): { rotulo: string; itens: T[] }[] {
  const grupos: { rotulo: string; itens: T[] }[] = [];
  for (const item of itens) {
    const rotulo = rotuloDoGrupo(dataLocal(instante(item)), hoje);
    const ultimo = grupos.at(-1);
    if (ultimo?.rotulo === rotulo) ultimo.itens.push(item);
    else grupos.push({ rotulo, itens: [item] });
  }
  return grupos;
}
