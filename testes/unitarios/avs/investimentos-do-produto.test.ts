import { describe, expect, it } from 'vitest';
import {
  CATALOGO_DE_INVESTIMENTOS,
  investimentosAoAbrir,
  investimentosAposSalvar,
  mudarInvestimento,
  type LinhaInvestimentoEditavel,
} from '../../../renderer/modulos/avs/investimentos-do-produto';

const linha = (descricao: string, valor: string): LinhaInvestimentoEditavel => ({ chave: descricao, descricao, classificacao: 'capex', valor });
const gravado = (descricao: string, valor: number | null) => ({ id: descricao, descricao, classificacao: 'capex' as const, valor });

describe('investimentos da Eng. Produto', () => {
  it('ao salvar, saem as linhas sem valor; zero digitado fica', () => {
    const linhas = [linha('A', ''), linha('B', '5000'), linha('C', ' '), linha('D', '0')];
    expect(investimentosAposSalvar(linhas).map((item) => item.chave)).toEqual(['B', 'D']);
  });

  it('sem nenhum valor ainda, a lista continua na tela', () => {
    const linhas = [linha('A', ''), linha('B', '')];
    expect(investimentosAposSalvar(linhas)).toBe(linhas);
  });

  it('ao abrir, mostra só os valorizados; sem nenhum, a lista padrão até a Eng. Produto', () => {
    expect(investimentosAoAbrir([gravado('A', null), gravado('B', 10)], 2, () => 'x').map((item) => item.descricao)).toEqual(['B']);
    expect(investimentosAoAbrir([gravado('A', null)], 2, () => 'x')).toHaveLength(CATALOGO_DE_INVESTIMENTOS.length);
    expect(investimentosAoAbrir([gravado('A', null)], 3, () => 'x')).toEqual([]);
  });

  it('item da lista padrão traz a classificação, sem trocar a já escolhida', () => {
    const nova = { ...linha('', ''), classificacao: '' as const };
    expect(mudarInvestimento(nova, 'descricao', 'Meios de Validação').classificacao).toBe('capex');
    expect(mudarInvestimento(linha('', ''), 'descricao', 'Viagens').classificacao).toBe('capex');
    expect(mudarInvestimento(nova, 'descricao', 'Outro').classificacao).toBe('');
  });
});
