import { TAMANHO_MAXIMO_ASSINATURA_ALERTA, TAMANHO_MAXIMO_CHAVE_ALERTA } from '@contratos/avs.contrato';
import { describe, expect, it } from 'vitest';
import { assinar } from '../../../electron/modulos/avs/aplicacao/verificacoes/tipos';
import { verificarProcesso } from '../../../electron/modulos/avs/aplicacao/verificacoes/processo';
import {
  contexto,
  maquinaNoSafer,
  no,
  operacao,
  processo,
  produto,
  referencia,
  referenciasEmTodas,
} from '../../dubles/verificacoes';

/** Três AVs similares em que a "Estampar" na "PR-004" faz 120 pç/h e a sequência termina na "Lavadora". */
const TRES_SIMILARES = referenciasEmTodas(
  ['AV 26-004', 'AV 26-009', 'AV 26-011'].map((numero, i) =>
    referencia(numero, {
      processo: processo([operacao('Estampar', 'PR-004', { pecasHora: 110 + i * 10 }), operacao('Lavar', 'Lavadora')]),
    }),
  ),
);

const regras = (alertas: { regra: string }[]) => alertas.map((a) => a.regra);

describe('verificarProcesso', () => {
  it('sem Eng. Processo gravada, não há alerta', () => {
    expect(verificarProcesso(contexto())).toEqual([]);
  });

  it('pç/h longe da mediana das similares não alerta mais (P1a saiu: o tamanho da peça muda a pç/h)', () => {
    const ctx = contexto({
      referencias: TRES_SIMILARES,
      processo: processo([operacao('Estampar', 'PR-004', { pecasHora: 300 }), operacao('Lavar', 'Lavadora')]),
    });
    expect(regras(verificarProcesso(ctx))).not.toContain('P1a');
  });

  it('P1b: pç/h acima do padrão da máquina no SAFER', () => {
    const safer = new Map([['pr-004', maquinaNoSafer({ pecasHora: 200 })]]);
    const acima = contexto({ safer, processo: processo([operacao('Estampar', 'PR-004', { pecasHora: 250 })]) });
    const abaixo = contexto({ safer, processo: processo([operacao('Estampar', 'PR-004', { pecasHora: 150 })]) });
    expect(verificarProcesso(acima).find((a) => a.regra === 'P1b')).toMatchObject({ gravidade: 'info', referencias: ['SAFER'] });
    expect(regras(verificarProcesso(abaixo))).not.toContain('P1b');
  });

  it('produtividade: um aviso só por operação, com pç/h, eficiência e o mês do OEE vigente', () => {
    const safer = new Map([['pr-004', maquinaNoSafer({ pecasHora: 200, eficiencia: 80, referencia: '2026-07' })]]);
    const ctx = contexto({ safer, processo: processo([operacao('Estampar', 'PR-004', { pecasHora: 250, eficiencia: 85 })]) });
    expect(verificarProcesso(ctx)).toMatchObject([
      {
        regra: 'P1b',
        gravidade: 'info',
        mensagem: '"Estampar · PR-004" acima do SAFER: pç/h 250 (SAFER: 200 a 100%) e eficiência 85% (SAFER: 80%), OEE vigente 07/2026.',
      },
    ]);
  });

  it('eficiência abaixo da do SAFER, trazida dele ou sem referência robusta não avisa', () => {
    const safer = new Map([
      ['pr-004', maquinaNoSafer({ eficiencia: 80 })],
      ['pr-005', maquinaNoSafer({ eficiencia: 65, eficienciaOrigem: 'padrao' })],
    ]);
    const ctx = contexto({
      safer,
      processo: processo([
        operacao('Estampar', 'PR-004', { eficiencia: 30 }),
        operacao('Dobrar', 'PR-004', { eficiencia: 90, eficienciaOrigem: 'safer' }),
        operacao('Furar', 'PR-005', { eficiencia: 90 }),
        operacao('Lavar', 'PR-005', { eficiencia: 65, eficienciaOrigem: 'padrao' }),
      ]),
    });
    expect(verificarProcesso(ctx)).toEqual([]);
  });

  it('P1b não roda com safer = null (SAFER indisponível)', () => {
    const ctx = contexto({ processo: processo([operacao('Estampar', 'PR-004', { pecasHora: 9999, eficiencia: 5 })]) });
    expect(verificarProcesso(ctx).filter((a) => a.regra === 'P1b')).toEqual([]);
  });

  it('P3: operação da maioria das similares e ausente nesta AV', () => {
    const sem = contexto({ referencias: TRES_SIMILARES, processo: processo([operacao('Estampar', 'PR-004', { pecasHora: 120 })]) });
    const com = contexto({
      referencias: TRES_SIMILARES,
      processo: processo([operacao('Estampar', 'PR-004', { pecasHora: 120 }), operacao('Lavar', 'Lavadora')]),
    });
    expect(verificarProcesso(sem).find((a) => a.regra === 'P3')).toMatchObject({ chave: 'P3:lav', gravidade: 'atencao' });
    expect(regras(verificarProcesso(com))).not.toContain('P3');
  });

  it('P4: operação sem pç/h (com ou sem máquina) e peça da Estrutura sem operação; sem máquina não alerta', () => {
    const ctx = contexto({
      produto: produto([no('componente', 'Flange', { codigo: 'fl-10' }), no('componente', 'Tubo')]),
      processo: processo([
        operacao('Embalar', null),
        operacao('Cortar', null, { pecasHora: null }),
        operacao('Dobrar', 'Dobradeira', { pecasHora: 0 }),
        operacao('Soldar', 'Solda', { bloco: 'cod:FL-10' }),
      ]),
    });
    const p4 = verificarProcesso(ctx).filter((a) => a.regra === 'P4');
    expect(p4.map((a) => a.chave)).toEqual(['P4:op:raiz|cortar|', 'P4:op:raiz|dobrar|dobradeira', 'P4:bloco:desc:TUBO']);
    expect(p4[0]?.mensagem).toBe('Operação "Cortar" sem pç/h.');
  });

  it('operação indireta (rateio) não gera nenhum alerta de processo, mesmo sem máquina nem pç/h', () => {
    const safer = new Map([['pr-004', maquinaNoSafer({ pecasHora: 10, eficiencia: 90 })]]);
    const ctx = contexto({
      safer,
      processo: processo([
        operacao('Recebimento', null, { pecasHora: null, eficiencia: null, indireta: true }),
        operacao('Conferir', 'PR-004', { pecasHora: 500, eficiencia: 20, indireta: true }),
      ]),
    });
    expect(verificarProcesso(ctx)).toEqual([]);
  });

  it('a mesma operação em outra máquina, ou com outro nome, não é ausência', () => {
    const ctx = contexto({
      referencias: TRES_SIMILARES,
      processo: processo([operacao('Estampar blank', 'PR-099'), operacao('Lavagem', 'ML-05'), operacao('Gravar', 'Laser')]),
    });
    expect(verificarProcesso(ctx)).toEqual([]);
  });

  it('caso da AV 26-042: das similares, só faltam as operações que a AV não faz', () => {
    const similares = referenciasEmTodas(
      ['AV 26-001', 'AV 26-002', 'AV 26-003'].map((numero) =>
        referencia(numero, {
          processo: processo(
            ['Serrar', 'Extrusão', 'Cortar', 'Conformação da Cabeça', 'Lavar', 'Seleção 100% / embalagem'].map((nome) => operacao(nome, 'X')),
          ),
        }),
      ),
    );
    const daAv = ['Cortar Disco', 'Forjamento', 'Cortar e Furar', 'Lavar', 'Jatear', 'Usinar', 'Embalar'];
    const ctx = contexto({ referencias: similares, processo: processo(daAv.map((nome) => operacao(nome, 'Y'))) });
    expect(verificarProcesso(ctx).map((a) => a.alvo)).toEqual(['Serrar', 'Extrusão', 'Conformação da Cabeça']);
  });

  it('operação marcada como indireta (rateio) existe na sequência: não é ausência', () => {
    const ctx = contexto({
      referencias: TRES_SIMILARES,
      processo: processo([operacao('Estampar', 'PR-004'), operacao('Lavar', 'Lavadora', { indireta: true })]),
    });
    expect(verificarProcesso(ctx)).toEqual([]);
  });

  it('mesma situação gera mesma chave e mesma assinatura; mudar o pç/h muda a assinatura e mantém a chave', () => {
    const safer = new Map([['pr-004', maquinaNoSafer({ pecasHora: 200 })]]);
    const com = (pecasHora: number) =>
      verificarProcesso(contexto({ safer, processo: processo([operacao('Estampar', 'PR-004', { pecasHora })]) })).find(
        (a) => a.regra === 'P1b',
      );
    const a = com(300);
    const b = com(300);
    const c = com(310);
    expect(a).toBeDefined();
    expect(a?.chave).toBe(b?.chave);
    expect(a?.assinatura).toBe(b?.assinatura);
    expect(c?.chave).toBe(a?.chave);
    expect(c?.assinatura).not.toBe(a?.assinatura);
  });

  it('P3: incluir outra operação na sequência não muda a assinatura do P3', () => {
    const antes = contexto({ referencias: TRES_SIMILARES, processo: processo([operacao('Estampar', 'PR-004', { pecasHora: 120 })]) });
    const depois = contexto({
      referencias: TRES_SIMILARES,
      processo: processo([operacao('Estampar', 'PR-004', { pecasHora: 120 }), operacao('Polir', 'Politriz')]),
    });
    const p3 = (ctx: typeof antes) => verificarProcesso(ctx).find((a) => a.chave === 'P3:lav')?.assinatura;
    expect(p3(depois)).toBeDefined();
    expect(p3(depois)).toBe(p3(antes));
  });

  it('chave e assinatura cabem nos limites do canal de justificativa mesmo com nomes longos', () => {
    const longo = (letra: string, n: number) => letra.repeat(n);
    const ctx = contexto({
      processo: processo([operacao(longo('a', 200), null, { pecasHora: null, bloco: `desc:${longo('B', 120)}` })]),
    });
    const alertas = verificarProcesso(ctx);
    expect(alertas.length).toBeGreaterThan(0);
    for (const alerta of alertas) {
      expect(alerta.chave.length).toBeLessThanOrEqual(TAMANHO_MAXIMO_CHAVE_ALERTA);
      expect(alerta.assinatura.length).toBeLessThanOrEqual(TAMANHO_MAXIMO_ASSINATURA_ALERTA);
    }
    expect(assinar({ texto: longo('x', 5000) }).length).toBeLessThanOrEqual(TAMANHO_MAXIMO_ASSINATURA_ALERTA);
    expect(assinar({ texto: longo('x', 5000) })).not.toBe(assinar({ texto: longo('y', 5000) }));
  });
});
