import { describe, expect, it } from 'vitest';
import { type PerfilDeSimilaridade, ranquearSimilares } from '../../../electron/modulos/avs/dominio/similaridade';

/** Falha o teste quando o ranking vem vazio (e estreita o tipo do primeiro item). */
function nenhuma(): never {
  throw new Error('ranking vazio');
}

/** Perfil vazio: nenhum campo casa com outro (nulo nunca casa com nulo). */
function perfil(avId: string, extra: Partial<PerfilDeSimilaridade> = {}): PerfilDeSimilaridade {
  return {
    avId,
    numero: `AV 26-${avId}`,
    descricao: `Desc${avId}`,
    codigo: null,
    familia: null,
    linha: null,
    cliente: null,
    programa: null,
    itemPortfolioId: null,
    materialPrincipal: null,
    processoPrincipal: null,
    escopoTecnico: null,
    itensSimilares: [],
    etapaAtual: 6,
    ...extra,
  };
}

describe('ranquearSimilares', () => {
  it('soma família + material + linha = 6 com os três motivos', () => {
    const alvo = perfil('001', { familia: 'Venturi', materialPrincipal: 'Aço inox', linha: 'Gás' });
    const [r = nenhuma()] = ranquearSimilares(alvo, [perfil('002', { familia: 'venturi ', materialPrincipal: 'Aço inox', linha: 'GÁS' })]);
    expect(r.pontos).toBe(6);
    expect(r.motivos).toEqual(['mesma família', 'mesmo material', 'mesma linha']);
  });

  it('item citado em itensSimilares (por código, sem acento/maiúsculas) dá +5', () => {
    const alvo = perfil('001', { itensSimilares: ['FK-ÇA-100 suporte antigo', 'outro'] });
    const [r = nenhuma()] = ranquearSimilares(alvo, [perfil('002', { codigo: 'fk-ca-100' })]);
    expect(r.pontos).toBe(5);
    expect(r.motivos).toEqual(['item similar indicado']);
  });

  it('mesmo item de portfólio dá +5', () => {
    const alvo = perfil('001', { itemPortfolioId: 'p1' });
    const [r = nenhuma()] = ranquearSimilares(alvo, [perfil('002', { itemPortfolioId: 'p1' })]);
    expect([r.pontos, r.motivos]).toEqual([5, ['mesmo item de portfólio']]);
  });

  it('exclui a própria AV e "[Exemplo] "', () => {
    const alvo = perfil('001', { familia: 'Venturi' });
    const resultado = ranquearSimilares(alvo, [
      perfil('001', { familia: 'Venturi' }),
      perfil('002', { familia: 'Venturi', descricao: '[Exemplo] Venturi' }),
      perfil('003', { familia: 'Venturi' }),
    ]);
    expect(resultado.map((r) => r.avId)).toEqual(['003']);
  });

  it('nulo não casa com nulo', () => {
    expect(ranquearSimilares(perfil('001'), [perfil('002')])).toEqual([]);
  });

  it('ordena por pontos e desempata pelo número mais novo', () => {
    const alvo = perfil('001', { familia: 'Venturi', cliente: 'Acme' });
    const resultado = ranquearSimilares(alvo, [
      perfil('002', { familia: 'Venturi' }),
      perfil('005', { familia: 'Venturi' }),
      perfil('003', { familia: 'Venturi', cliente: 'Acme' }),
    ]);
    expect(resultado.map((r) => [r.numero, r.pontos])).toEqual([
      ['AV 26-003', 4],
      ['AV 26-005', 3],
      ['AV 26-002', 3],
    ]);
  });

  it('descrições idênticas dão +2 e o motivo "descrição parecida"', () => {
    const alvo = perfil('001', { descricao: 'Suporte do motor traseiro' });
    const [r = nenhuma()] = ranquearSimilares(alvo, [perfil('002', { descricao: 'Suporte do Motor Traseiro' })]);
    expect([r.pontos, r.motivos]).toEqual([2, ['descrição parecida']]);
  });

  it('palavras pouco parecidas somam fração sem o motivo', () => {
    // {suporte, motor, traseiro} x {suporte, painel, solar, frontal}: 1/6 → 0,3 ponto.
    const alvo = perfil('001', { descricao: 'Suporte do motor traseiro' });
    const [r = nenhuma()] = ranquearSimilares(alvo, [perfil('002', { descricao: 'Suporte de painel solar frontal' })]);
    expect([r.pontos, r.motivos]).toEqual([0.3, []]);
  });
});
