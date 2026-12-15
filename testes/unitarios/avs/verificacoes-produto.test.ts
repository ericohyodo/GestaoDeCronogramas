import { describe, expect, it } from 'vitest';
import { verificarProduto } from '../../../electron/modulos/avs/aplicacao/verificacoes/produto';
import { contexto, no, produto, referencia, referenciasEmTodas } from '../../dubles/verificacoes';

const regras = (alertas: { regra: string }[]) => alertas.map((a) => a.regra);

/** Três similares: duas com "Anel de vedação" (67%) e todas com o "Parafuso M8". */
const SIMILARES = referenciasEmTodas([
  referencia('AV 26-004', { produto: produto([no('componente', 'Anel de vedação'), no('insumo', 'Parafuso M8')]) }),
  referencia('AV 26-009', { produto: produto([no('componente', 'Anel de Vedacao '), no('insumo', 'Parafuso M8')]) }),
  referencia('AV 26-011', { produto: produto([no('insumo', 'Parafuso M8')]) }),
]);

describe('verificarProduto', () => {
  it('sem Eng. Produto gravada, não há alerta', () => {
    expect(verificarProduto(contexto())).toEqual([]);
  });

  it('E2: componente/insumo presente na maioria das similares e ausente aqui (info)', () => {
    const ctx = contexto({ referencias: SIMILARES, produto: produto([no('insumo', 'Parafuso M8')]) });
    expect(verificarProduto(ctx).filter((a) => a.regra === 'E2')).toMatchObject([
      { chave: 'E2:componente|anel de vedacao', gravidade: 'info', referencias: ['AV 26-004', 'AV 26-009'] },
    ]);
  });

  it('E2: presente aqui não alerta; com menos de 3 similares não roda', () => {
    const completa = contexto({
      referencias: SIMILARES,
      produto: produto([no('componente', 'Anel de vedação'), no('insumo', 'Parafuso M8')]),
    });
    const poucas = contexto({ referencias: referenciasEmTodas(SIMILARES.produto.slice(0, 2)), produto: produto([]) });
    expect(regras(verificarProduto(completa))).not.toContain('E2');
    expect(regras(verificarProduto(poucas))).not.toContain('E2');
  });

  it('E3: riscos ou premissas vazios (info)', () => {
    const ctx = contexto({ produto: produto([], { riscosProjeto: '  ', premissasProjeto: null }) });
    expect(verificarProduto(ctx).filter((a) => a.regra === 'E3')).toMatchObject([
      { chave: 'E3:riscos', gravidade: 'info' },
      { chave: 'E3:premissas', gravidade: 'info' },
    ]);
    expect(regras(verificarProduto(contexto({ produto: produto([]) })))).not.toContain('E3');
  });

  it('E4: item com quantidade zero ou vazia; embalagem fica de fora', () => {
    const ctx = contexto({
      produto: produto([
        no('componente', 'Flange', { codigo: 'FL-10', quantidade: 0 }),
        no('materia_prima', 'Chapa inox', { quantidade: null }),
        no('insumo', 'Parafuso', { quantidade: 2 }),
        no('embalagem', 'Caixa', { quantidade: null }),
      ]),
    });
    expect(verificarProduto(ctx).filter((a) => a.regra === 'E4')).toMatchObject([
      { chave: 'E4:cod:FL-10', gravidade: 'atencao' },
      { chave: 'E4:desc:CHAPA INOX', gravidade: 'atencao' },
    ]);
  });
});
