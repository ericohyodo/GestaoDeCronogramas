/** OEE vigente do SAFER na Carga Máquina: faixa aceita e aplicação na linha. */
import { describe, expect, it } from 'vitest';
import { comOeeVigente, oeeValido } from '../../../renderer/modulos/avs/oee-vigente-regras';

describe('OEE vigente', () => {
  it('só vale eficiência robusta do SAFER entre 0 e 150%', () => {
    expect(oeeValido(72, 'safer')).toBe(true);
    expect(oeeValido(150, 'safer')).toBe(true);
    expect(oeeValido(162, 'safer')).toBe(false);
    expect(oeeValido(0, 'safer')).toBe(false);
    expect(oeeValido(65, 'padrao')).toBe(false);
  });

  it('aplica pela máquina normalizada e devolve a mesma linha quando nada muda', () => {
    const oee = new Map([['pr-04', { eficiencia: 72, referencia: '2026-11' }]]);
    const linha = { maquina: ' PR-04 ', oeeVigente: null, oeeVigenteReferencia: null };
    const comOee = comOeeVigente(linha, oee);
    expect(comOee).toMatchObject({ oeeVigente: 72, oeeVigenteReferencia: '2026-11' });
    expect(comOeeVigente(comOee, oee)).toBe(comOee);
    expect(comOeeVigente({ ...comOee, maquina: 'Outra' }, oee)).toMatchObject({ oeeVigente: null, oeeVigenteReferencia: null });
  });
});
