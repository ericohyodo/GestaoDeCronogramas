import { describe, expect, it } from 'vitest';
import { verificarCusto } from '../../../electron/modulos/avs/aplicacao/verificacoes/custo';
import { custoPorPeca } from '../../../electron/modulos/avs/dominio/secao-custo';
import {
  contexto,
  custo,
  linhaDeProcesso,
  material,
  no,
  operacao,
  processo,
  produto,
  referencia,
  referenciasEmTodas,
} from '../../dubles/verificacoes';

const regras = (alertas: { regra: string }[]) => alertas.map((a) => a.regra);

/** Três similares com chapa inox a ~R$ 20/kg, prensa com MOD 50 e custo total perto de R$ 12 por peça. */
const SIMILARES = referenciasEmTodas(
  [19, 20, 21].map((preco, i) =>
    referencia(`AV 26-00${i + 4}`, {
      custo: custo(
        [material('Chapa inox', { codigoItem: 'CH-304', custoUnitario: preco, custoTotal: 10 })],
        [linhaDeProcesso('Estampar', 'PR-004', { taxaMod: 50, custoTotal: 2 })],
      ),
    }),
  ),
);

describe('custoPorPeca', () => {
  it('soma materiais e processo; sem valor nenhum é nulo', () => {
    expect(custoPorPeca(custo([material('A', { custoTotal: 3.5 })], [linhaDeProcesso('B', null, { custoTotal: 1.5 })]))).toBe(5);
    expect(custoPorPeca(custo([], []))).toBeNull();
    expect(custoPorPeca(null)).toBeNull();
  });
});

describe('verificarCusto', () => {
  it('sem Mapa de Custo gravado, não há alerta', () => {
    expect(verificarCusto(contexto())).toEqual([]);
  });

  it('C1: matéria-prima da Estrutura sem linha no custo', () => {
    const ctx = contexto({
      produto: produto([no('materia_prima', 'Chapa inox', { codigo: 'CH-304' }), no('materia_prima', 'Tubo 1"')]),
      custo: custo([material('Chapa INOX 304', { codigoItem: 'ch-304' })]),
    });
    expect(verificarCusto(ctx).filter((a) => a.regra === 'C1')).toMatchObject([
      { chave: 'C1:desc:TUBO 1"', gravidade: 'atencao', secao: 'custo' },
    ]);
  });

  it('C2: pç/h ou colaboradores do custo diferentes da Eng. Processo', () => {
    const ctx = contexto({
      processo: processo([operacao('Estampar', 'PR-004', { pecasHora: 100, qtdeOperadores: 1 })]),
      custo: custo([], [linhaDeProcesso('Estampar', 'PR-004', { pecasHora: 100, qtdeColaboradores: 2 })]),
    });
    const igual = contexto({
      processo: processo([operacao('Estampar', 'PR-004', { pecasHora: 100, qtdeOperadores: 1 })]),
      custo: custo([], [linhaDeProcesso('Estampar', 'PR-004', { pecasHora: 100, qtdeColaboradores: 1 })]),
    });
    expect(verificarCusto(ctx).find((a) => a.regra === 'C2')).toMatchObject({ chave: 'C2:estampar|pr-004', gravidade: 'atencao' });
    expect(regras(verificarCusto(igual))).not.toContain('C2');
  });

  it('C3: custo unitário do material fora da faixa das similares', () => {
    const caro = contexto({ referencias: SIMILARES, custo: custo([material('Chapa inox', { codigoItem: 'CH-304', custoUnitario: 40 })]) });
    const ok = contexto({ referencias: SIMILARES, custo: custo([material('Chapa inox', { codigoItem: 'CH-304', custoUnitario: 22 })]) });
    expect(verificarCusto(caro).find((a) => a.regra === 'C3')).toMatchObject({ chave: 'C3:materia_prima|ch-304', gravidade: 'atencao' });
    expect(regras(verificarCusto(ok))).not.toContain('C3');
  });

  it('C4: taxa da máquina diferente das similares só informa', () => {
    const ctx = contexto({ referencias: SIMILARES, custo: custo([], [linhaDeProcesso('Estampar', 'PR-004', { taxaMod: 90 })]) });
    expect(verificarCusto(ctx).filter((a) => a.regra === 'C4')).toMatchObject([{ chave: 'C4:pr-004|mod', gravidade: 'info' }]);
  });

  it('C5: custo total por peça fora da faixa das similares', () => {
    const caro = contexto({ referencias: SIMILARES, custo: custo([material('Chapa inox', { codigoItem: 'CH-304', custoUnitario: 20, custoTotal: 30 })]) });
    const ok = contexto({ referencias: SIMILARES, custo: custo([material('Chapa inox', { codigoItem: 'CH-304', custoUnitario: 20, custoTotal: 13 })]) });
    expect(verificarCusto(caro).find((a) => a.regra === 'C5')).toMatchObject({ chave: 'C5:total', gravidade: 'atencao' });
    expect(regras(verificarCusto(ok))).not.toContain('C5');
  });

  it('com menos de 3 similares, C3, C4 e C5 não rodam', () => {
    const ctx = contexto({
      referencias: referenciasEmTodas(SIMILARES.custo.slice(0, 2)),
      custo: custo([material('Chapa inox', { codigoItem: 'CH-304', custoUnitario: 99, custoTotal: 99 })], [linhaDeProcesso('Estampar', 'PR-004', { taxaMod: 900 })]),
    });
    expect(regras(verificarCusto(ctx)).filter((r) => ['C3', 'C4', 'C5'].includes(r))).toEqual([]);
  });

  it('C1: incluir outra matéria-prima no custo não muda a assinatura do C1 que falta', () => {
    const estrutura = produto([no('materia_prima', 'Chapa inox'), no('materia_prima', 'Tubo 1"')]);
    const antes = verificarCusto(contexto({ produto: estrutura, custo: custo([]) })).find((a) => a.regra === 'C1' && a.alvo === 'Tubo 1"');
    const depois = verificarCusto(contexto({ produto: estrutura, custo: custo([material('Chapa inox')]) })).find(
      (a) => a.regra === 'C1' && a.alvo === 'Tubo 1"',
    );
    expect(depois?.assinatura).toBe(antes?.assinatura);
  });
});
