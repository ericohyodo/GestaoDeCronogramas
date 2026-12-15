/** "Trazer operações" (PCP e Mapa de Custo): casamento por operação + máquina, depois por posição. */
import { describe, expect, it } from 'vitest';
import { casarComOperacoes } from '../../../renderer/modulos/avs/casar-operacoes';

interface Linha {
  id: string;
  operacao: string;
  maquina: string | null;
}
const linha = (id: string, operacao: string, maquina: string | null = null): Linha => ({ id, operacao, maquina });
const identidade = (l: Linha) => ({ operacao: l.operacao, maquina: l.maquina });
const ids = (r: ReturnType<typeof casarComOperacoes<{ descricao: string; maquina: string | null; indireta?: boolean }, Linha>>) => ({
  pares: r.pares.map((p) => p.base?.id ?? null),
  sobras: r.sobras.map((l) => l.id),
});

describe('casarComOperacoes', () => {
  it('casa pela operação + máquina, sem diferenciar maiúsculas e espaços, mesmo fora de ordem', () => {
    const linhas = [linha('a', 'Dobrar', 'DOB-1'), linha('b', 'cortar ', 'pr-04')];
    const r = casarComOperacoes(linhas, [{ descricao: 'Cortar', maquina: 'PR-04' }, { descricao: 'Dobrar', maquina: 'DOB-1' }], identidade);
    expect(ids(r)).toEqual({ pares: ['b', 'a'], sobras: [] });
  });

  it('operação indireta no meio não desalinha as demais e a linha dela sai', () => {
    const linhas = [linha('a', 'Recebimento'), linha('b', 'Estampar', 'PR-04'), linha('c', 'Embalar', 'EMBALAGEM')];
    const r = casarComOperacoes(
      linhas,
      [
        { descricao: 'Recebimento', maquina: null, indireta: true },
        { descricao: 'Estampar', maquina: 'PR-04' },
        { descricao: 'Embalar', maquina: 'EMBALAGEM' },
      ],
      identidade,
    );
    expect(ids(r)).toEqual({ pares: ['b', 'c'], sobras: [] });
    expect(r.pares.map((p) => p.operacao.descricao)).toEqual(['Estampar', 'Embalar']);
  });

  it('operação renomeada pega a próxima linha livre; sem linha livre, ganha linha nova; linha a mais continua', () => {
    const linhas = [linha('a', 'Estampar', 'PR-04'), linha('b', 'Furar', 'FUR-2'), linha('c', 'Avulsa')];
    const r = casarComOperacoes(
      linhas,
      [{ descricao: 'Estampar', maquina: 'PR-04' }, { descricao: 'Furação', maquina: 'FUR-2' }],
      identidade,
    );
    expect(ids(r)).toEqual({ pares: ['a', 'b'], sobras: ['c'] });
    expect(ids(casarComOperacoes([], [{ descricao: 'X', maquina: null }], identidade))).toEqual({ pares: [null], sobras: [] });
  });
});
