import { describe, expect, it } from 'vitest';
import {
  acharUsuarioPorNome,
  completarComPadrao,
  equipePadrao,
  produtoPadraoDaLinha,
} from '../../../electron/modulos/avs/aplicacao/equipe-padrao';

const ativos = [
  { id: 'u-erico', nome: 'Érico Silva' },
  { id: 'u-gleidson', nome: 'Gleidson Souza' },
  { id: 'u-thiago', nome: 'Thiago Lima' },
  { id: 'u-andre', nome: 'André Navarro' },
  { id: 'u-andre2', nome: 'André Costa' },
  { id: 'u-vend', nome: 'Vendedora Comercial' },
];

describe('equipe padrão da AV', () => {
  it('acha pelo nome sem acento e recusa ambiguidade', () => {
    expect(acharUsuarioPorNome(ativos, 'andre navarro')).toBe('u-andre');
    expect(acharUsuarioPorNome(ativos, 'andre')).toBeNull();
    expect(acharUsuarioPorNome(ativos, 'ninguem')).toBeNull();
  });

  it('Eng. Produto: Fogões → Gleidson, demais → Érico, sem linha → ninguém', () => {
    expect(produtoPadraoDaLinha('Fogões', ativos)).toBe('u-gleidson');
    expect(produtoPadraoDaLinha('Automotivo', ativos)).toBe('u-erico');
    expect(produtoPadraoDaLinha(null, ativos)).toBeNull();
  });

  it('monta a equipe e respeita as escolhas da tela', () => {
    const padrao = equipePadrao('u-vend', null, ativos);
    expect(padrao).toEqual({ comercial: 'u-vend', pcp: 'u-thiago', custo: 'u-andre' });
    expect(completarComPadrao({ pcp: 'u-erico', custo: null }, padrao)).toEqual({
      comercial: 'u-vend',
      pcp: 'u-erico',
      custo: 'u-andre',
    });
  });
});
