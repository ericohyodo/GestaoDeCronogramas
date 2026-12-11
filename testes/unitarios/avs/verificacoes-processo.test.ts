import { TAMANHO_MAXIMO_ASSINATURA_ALERTA, TAMANHO_MAXIMO_CHAVE_ALERTA } from '@contratos/avs.contrato';
import { describe, expect, it } from 'vitest';
import { assinar } from '../../../electron/modulos/avs/aplicacao/verificacoes/tipos';
import { verificarProcesso } from '../../../electron/modulos/avs/aplicacao/verificacoes/processo';
import {
  contexto,
  maquinaNoSafer,
  no,
  operacao,
  operacaoComMaquinaNova,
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

  it('P1a: pç/h fora da faixa da mediana da mesma máquina nas similares', () => {
    const ctx = contexto({
      referencias: TRES_SIMILARES,
      processo: processo([operacao('Estampar', 'PR-004', { pecasHora: 300 }), operacao('Lavar', 'Lavadora')]),
    });
    const [alerta] = verificarProcesso(ctx).filter((a) => a.regra === 'P1a');
    expect(alerta).toMatchObject({
      chave: 'P1a:raiz|estampar|pr-004',
      secao: 'processo',
      gravidade: 'atencao',
      referencias: ['AV 26-004', 'AV 26-009', 'AV 26-011'],
    });
    expect(alerta?.mensagem).toContain('300');
    expect(alerta?.mensagem).toContain('120');
  });

  it('P1a: dentro da faixa não alerta', () => {
    const ctx = contexto({
      referencias: TRES_SIMILARES,
      processo: processo([operacao('Estampar', 'PR-004', { pecasHora: 150 }), operacao('Lavar', 'Lavadora')]),
    });
    expect(regras(verificarProcesso(ctx))).not.toContain('P1a');
  });

  it('P1a não roda com 2 referências', () => {
    const duas = referenciasEmTodas(TRES_SIMILARES.processo.slice(0, 2));
    const ctx = contexto({ referencias: duas, processo: processo([operacao('Estampar', 'PR-004', { pecasHora: 300 })]) });
    expect(regras(verificarProcesso(ctx))).not.toContain('P1a');
  });

  it('P1b: pç/h acima do padrão da máquina no SAFER', () => {
    const safer = new Map([['pr-004', maquinaNoSafer({ pecasHora: 200 })]]);
    const acima = contexto({ safer, processo: processo([operacao('Estampar', 'PR-004', { pecasHora: 250 })]) });
    const abaixo = contexto({ safer, processo: processo([operacao('Estampar', 'PR-004', { pecasHora: 150 })]) });
    expect(verificarProcesso(acima).find((a) => a.regra === 'P1b')).toMatchObject({ gravidade: 'atencao', referencias: ['SAFER'] });
    expect(regras(verificarProcesso(abaixo))).not.toContain('P1b');
  });

  it('P1b e P2 mostram o mês do OEE vigente do SAFER', () => {
    const safer = new Map([['pr-004', maquinaNoSafer({ pecasHora: 200, eficiencia: 80, referencia: '2026-07' })]]);
    const ctx = contexto({ safer, processo: processo([operacao('Estampar', 'PR-004', { pecasHora: 250, eficiencia: 60 })]) });
    const alertas = verificarProcesso(ctx);
    expect(alertas.find((a) => a.regra === 'P1b')?.mensagem).toContain('(200 a 100%, OEE vigente 07/2026)');
    expect(alertas.find((a) => a.regra === 'P2')?.mensagem).toContain('SAFER: 80% (OEE vigente 07/2026)');
  });

  it('P2: eficiência manual longe da do SAFER é atenção; perto não alerta', () => {
    const safer = new Map([['pr-004', maquinaNoSafer({ eficiencia: 80 })]]);
    const longe = contexto({ safer, processo: processo([operacao('Estampar', 'PR-004', { eficiencia: 60 })]) });
    const perto = contexto({ safer, processo: processo([operacao('Estampar', 'PR-004', { eficiencia: 75 })]) });
    expect(verificarProcesso(longe).find((a) => a.regra === 'P2')).toMatchObject({ gravidade: 'atencao' });
    expect(regras(verificarProcesso(perto))).not.toContain('P2');
  });

  it('eficiência padrao gera P2 info, nunca atenção', () => {
    const safer = new Map([['pr-004', maquinaNoSafer({ eficiencia: 90 })]]);
    const ctx = contexto({
      safer,
      processo: processo([operacao('Estampar', 'PR-004', { eficiencia: 65, eficienciaOrigem: 'padrao' })]),
    });
    expect(verificarProcesso(ctx).filter((a) => a.regra === 'P2').map((a) => a.gravidade)).toEqual(['info']);
  });

  it('P1b e P2 de atenção não rodam com safer = null (SAFER indisponível)', () => {
    const ctx = contexto({ processo: processo([operacao('Estampar', 'PR-004', { pecasHora: 9999, eficiencia: 5 })]) });
    expect(verificarProcesso(ctx).filter((a) => a.regra === 'P1b' || (a.regra === 'P2' && a.gravidade === 'atencao'))).toEqual([]);
  });

  it('P3: máquina usada na maioria das similares e ausente nesta AV', () => {
    const sem = contexto({ referencias: TRES_SIMILARES, processo: processo([operacao('Estampar', 'PR-004', { pecasHora: 120 })]) });
    const com = contexto({
      referencias: TRES_SIMILARES,
      processo: processo([operacao('Estampar', 'PR-004', { pecasHora: 120 }), operacao('Lavar', 'Lavadora')]),
    });
    expect(verificarProcesso(sem).find((a) => a.regra === 'P3')).toMatchObject({ chave: 'P3:lavadora', gravidade: 'atencao' });
    expect(regras(verificarProcesso(com))).not.toContain('P3');
  });

  it('P4: operação sem máquina ou sem pç/h, e peça da Estrutura sem operação', () => {
    const ctx = contexto({
      produto: produto([no('componente', 'Flange', { codigo: 'fl-10' }), no('componente', 'Tubo')]),
      processo: processo([
        operacao('Cortar', null),
        operacao('Dobrar', 'Dobradeira', { pecasHora: 0 }),
        operacao('Soldar', 'Solda', { bloco: 'cod:FL-10' }),
      ]),
    });
    expect(verificarProcesso(ctx).filter((a) => a.regra === 'P4').map((a) => a.chave)).toEqual([
      'P4:op:raiz|cortar|',
      'P4:op:raiz|dobrar|dobradeira',
      'P4:bloco:desc:TUBO',
    ]);
  });

  it('P5: máquina que nenhuma similar usa (info)', () => {
    const ctx = contexto({
      referencias: TRES_SIMILARES,
      processo: processo([operacao('Estampar', 'PR-004', { pecasHora: 120 }), operacao('Lavar', 'Lavadora'), operacao('Gravar', 'Laser')]),
    });
    expect(verificarProcesso(ctx).filter((a) => a.regra === 'P5')).toMatchObject([{ chave: 'P5:laser', gravidade: 'info' }]);
  });

  it('máquina em aquisição não gera P5', () => {
    const ctx = contexto({
      referencias: TRES_SIMILARES,
      processo: processo([
        operacao('Estampar', 'PR-004', { pecasHora: 120 }),
        operacao('Lavar', 'Lavadora'),
        operacaoComMaquinaNova('Gravar', 'Laser'),
      ]),
    });
    expect(regras(verificarProcesso(ctx))).not.toContain('P5');
  });

  it('mesma situação gera mesma chave e mesma assinatura; mudar o pç/h muda a assinatura e mantém a chave', () => {
    const com = (pecasHora: number) =>
      verificarProcesso(
        contexto({ referencias: TRES_SIMILARES, processo: processo([operacao('Estampar', 'PR-004', { pecasHora }), operacao('Lavar', 'Lavadora')]) }),
      ).find((a) => a.regra === 'P1a');
    const a = com(300);
    const b = com(300);
    const c = com(310);
    expect(a?.chave).toBe(b?.chave);
    expect(a?.assinatura).toBe(b?.assinatura);
    expect(c?.chave).toBe(a?.chave);
    expect(c?.assinatura).not.toBe(a?.assinatura);
  });

  it('P3: incluir outra máquina na sequência não muda a assinatura do P3', () => {
    const antes = contexto({ referencias: TRES_SIMILARES, processo: processo([operacao('Estampar', 'PR-004', { pecasHora: 120 })]) });
    const depois = contexto({
      referencias: TRES_SIMILARES,
      processo: processo([operacao('Estampar', 'PR-004', { pecasHora: 120 }), operacao('Polir', 'Politriz')]),
    });
    const p3 = (ctx: typeof antes) => verificarProcesso(ctx).find((a) => a.chave === 'P3:lavadora')?.assinatura;
    expect(p3(depois)).toBeDefined();
    expect(p3(depois)).toBe(p3(antes));
  });

  it('chave e assinatura cabem nos limites do canal de justificativa mesmo com nomes longos', () => {
    const longo = (letra: string, n: number) => letra.repeat(n);
    const ctx = contexto({
      processo: processo([operacao(longo('a', 200), null, { bloco: `desc:${longo('B', 120)}` })]),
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
