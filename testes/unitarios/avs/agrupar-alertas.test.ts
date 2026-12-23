import type { AlertaDTO } from '@contratos/avs.contrato';
import { describe, expect, it } from 'vitest';
import { agruparAlertas } from '../../../renderer/modulos/avs/verificacao/agrupar';

const alerta = (chave: string, gravidade: AlertaDTO['gravidade'], justificado = false): AlertaDTO => ({
  chave,
  secao: 'processo',
  regra: chave.split(':')[0] ?? '',
  gravidade,
  mensagem: chave,
  alvo: null,
  referencias: [],
  assinatura: 'a',
  justificativa: justificado ? { motivo: 'Motivo', por: 'Erico', em: '2026-12-10T12:00:00.000Z' } : null,
});

describe('agruparAlertas', () => {
  it('separa atenção aberta, justificada e info, cada lista ordenada por regra', () => {
    const grupos = agruparAlertas([
      alerta('P5:laser', 'info'),
      alerta('P3:lavadora', 'atencao'),
      alerta('P1a:raiz|x|y', 'atencao', true),
      alerta('P1b:raiz|x|y', 'atencao'),
      alerta('P2:raiz|x|y', 'info'),
    ]);
    expect(grupos.abertos.map((a) => a.chave)).toEqual(['P1b:raiz|x|y', 'P3:lavadora']);
    expect(grupos.justificados.map((a) => a.chave)).toEqual(['P1a:raiz|x|y']);
    expect(grupos.info.map((a) => a.chave)).toEqual(['P2:raiz|x|y', 'P5:laser']);
  });

  it('info justificado continua em info', () => {
    expect(agruparAlertas([alerta('E3:riscos', 'info', true)]).info).toHaveLength(1);
  });

  it('ordena regras com números de forma natural (K2 antes de K10)', () => {
    const grupos = agruparAlertas([alerta('K10:a', 'atencao'), alerta('K2:a', 'atencao')]);
    expect(grupos.abertos.map((a) => a.regra)).toEqual(['K2', 'K10']);
  });
});
