import { describe, expect, it } from 'vitest';
import { verificarPcp } from '../../../electron/modulos/avs/aplicacao/verificacoes/pcp';
import { carga, contexto, operacao, operacaoComMaquinaNova, pcp, processo } from '../../dubles/verificacoes';

const regras = (alertas: { regra: string }[]) => alertas.map((a) => a.regra);

describe('verificarPcp', () => {
  it('sem Eng. Processo, não há alerta', () => {
    expect(verificarPcp(contexto({ pcp: pcp([carga('Estampar', 'PR-004')]) }))).toEqual([]);
  });

  it('K1: operação do Processo sem carga no PCP', () => {
    const ctx = contexto({
      processo: processo([operacao('Estampar', 'PR-004'), operacao('Lavar', 'Lavadora')]),
      pcp: pcp([carga(' estampar', 'pr-004 ')]),
    });
    expect(verificarPcp(ctx).filter((a) => a.regra === 'K1')).toMatchObject([
      { chave: 'K1:lavar|lavadora', gravidade: 'atencao', secao: 'pcp' },
    ]);
  });

  it('K1 não cobra carga de operação indireta (rateio)', () => {
    const ctx = contexto({
      processo: processo([operacao('Recebimento', null, { pecasHora: null, indireta: true }), operacao('Estampar', 'PR-004')]),
      pcp: pcp([carga('Estampar', 'PR-004')]),
    });
    expect(regras(verificarPcp(ctx))).not.toContain('K1');
  });

  it('K4 usa o OEE vigente gravado na linha no lugar da eficiência da Eng. Processo', () => {
    // 15.000/mês ÷ (100 pç/h × 8 h × 22 d) = 0,85 turno a 100%: estoura com 25% e não com 90%.
    const comOee = (oeeVigente: number | null) =>
      contexto({
        volumeAnual: 180_000,
        processo: processo([operacao('Estampar', 'PR-004', { pecasHora: 100, eficiencia: 90 })]),
        pcp: pcp([carga('Estampar', 'PR-004', { pecasHora: 100, oeeVigente, oeeVigenteReferencia: '2026-11' })]),
      });
    expect(regras(verificarPcp(comOee(25)))).toContain('K4');
    expect(regras(verificarPcp(comOee(null)))).not.toContain('K4');
  });

  it('K1 também vale com o PCP ainda não gravado', () => {
    const ctx = contexto({ processo: processo([operacao('Estampar', 'PR-004')]) });
    expect(regras(verificarPcp(ctx))).toEqual(['K1']);
  });

  it('K2: pç/h do PCP diferente da operação', () => {
    const ctx = contexto({
      processo: processo([operacao('Estampar', 'PR-004', { pecasHora: 100 })]),
      pcp: pcp([carga('Estampar', 'PR-004', { pecasHora: 90 })]),
    });
    const igual = contexto({
      processo: processo([operacao('Estampar', 'PR-004', { pecasHora: 100 })]),
      pcp: pcp([carga('Estampar', 'PR-004', { pecasHora: 100 })]),
    });
    expect(verificarPcp(ctx).find((a) => a.regra === 'K2')).toMatchObject({ chave: 'K2:estampar|pr-004', gravidade: 'atencao' });
    expect(regras(verificarPcp(igual))).not.toContain('K2');
  });

  it('K3: eficiência própria do PCP diferente da do Processo só informa', () => {
    const ctx = contexto({
      processo: processo([operacao('Estampar', 'PR-004', { eficiencia: 70 })]),
      pcp: pcp([carga('Estampar', 'PR-004', { eficiencia: 60 })]),
    });
    const sem = contexto({
      processo: processo([operacao('Estampar', 'PR-004', { eficiencia: 70 })]),
      pcp: pcp([carga('Estampar', 'PR-004')]),
    });
    expect(verificarPcp(ctx).find((a) => a.regra === 'K3')).toMatchObject({ gravidade: 'info' });
    expect(regras(verificarPcp(sem))).not.toContain('K3');
  });

  it('K4: estouro de 3 turnos exige atenção; abaixo do limite não alerta', () => {
    // 100 pç/h a 70% × 8 h × 22 dias = 12.320 pç por turno no mês.
    const estoura = contexto({
      volumeAnual: 600_000,
      processo: processo([operacao('Estampar', 'PR-004')]),
      pcp: pcp([carga('Estampar', 'PR-004', { cargaAtualPecas: 0 })]),
    });
    const cabe = contexto({ ...estoura, volumeAnual: 120_000 });
    expect(verificarPcp(estoura).find((a) => a.regra === 'K4')).toMatchObject({ chave: 'K4:pr-004', gravidade: 'atencao' });
    expect(regras(verificarPcp(cabe))).not.toContain('K4');
  });

  it('K5: eficiência 0 lançada na Eng. Processo', () => {
    const ctx = contexto({
      processo: processo([operacao('Estampar', 'PR-004', { eficiencia: 0 })]),
      pcp: pcp([carga('Estampar', 'PR-004')]),
    });
    const resolvida = contexto({
      processo: processo([operacao('Estampar', 'PR-004', { eficiencia: 0 })]),
      pcp: pcp([carga('Estampar', 'PR-004', { eficiencia: 75 })]),
    });
    expect(verificarPcp(ctx).find((a) => a.regra === 'K5')).toMatchObject({ gravidade: 'atencao' });
    expect(regras(verificarPcp(resolvida))).not.toContain('K5');
  });

  it('máquina em aquisição não gera K1 nem K4', () => {
    const ctx = contexto({
      volumeAnual: 600_000,
      processo: processo([operacaoComMaquinaNova('Estampar', 'PR-NOVA'), operacao('Lavar', 'Lavadora')]),
      pcp: pcp([carga('Estampar', 'PR-NOVA'), carga('Lavar', 'Lavadora', { pecasHora: 100_000 })]),
    });
    const semCarga = contexto({ processo: processo([operacaoComMaquinaNova('Estampar', 'PR-NOVA')]) });
    expect(regras(verificarPcp(ctx))).not.toContain('K4');
    expect(regras(verificarPcp(semCarga))).not.toContain('K1');
  });

  it('K1: lançar a carga de outra operação não muda a assinatura do K1 que falta', () => {
    const ops = processo([operacao('Estampar', 'PR-004'), operacao('Lavar', 'Lavadora')]);
    const antes = verificarPcp(contexto({ processo: ops, pcp: pcp([]) })).find((a) => a.chave === 'K1:lavar|lavadora');
    const depois = verificarPcp(contexto({ processo: ops, pcp: pcp([carga('Estampar', 'PR-004')]) })).find(
      (a) => a.chave === 'K1:lavar|lavadora',
    );
    expect(depois?.assinatura).toBe(antes?.assinatura);
  });
});
