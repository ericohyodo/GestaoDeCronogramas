import { describe, expect, it } from 'vitest';
import {
  completarComPadrao,
  equipePadrao,
  type PadraoDaArea,
  padraoDaArea,
  produtoPadraoDaLinha,
} from '../../../electron/modulos/avs/aplicacao/equipe-padrao';

const ativos = [
  { id: 'u-erico', nome: 'Érico Silva' },
  { id: 'u-gleidson', nome: 'Gleidson Souza' },
  { id: 'u-leandro', nome: 'Leandro Cruz' },
  { id: 'u-thiago', nome: 'Thiago Lima' },
  { id: 'u-andre', nome: 'André Navarro' },
  { id: 'u-anderson', nome: 'Anderson' },
  { id: 'u-vend', nome: 'Vendedora Comercial' },
];

const padroes: PadraoDaArea[] = [
  { area: 'produto', linha: 'Fogões', usuarioId: 'u-gleidson' },
  { area: 'produto', linha: '', usuarioId: 'u-erico' },
  { area: 'processo', linha: '', usuarioId: 'u-leandro' },
  { area: 'pcp', linha: '', usuarioId: 'u-thiago' },
  { area: 'custo', linha: '', usuarioId: 'u-andre' },
  { area: 'embalagem', linha: '', usuarioId: 'u-anderson' },
];

describe('equipe padrão da AV', () => {
  it('Eng. Produto: linha específica vence a geral (sem acento), sem linha → ninguém', () => {
    expect(produtoPadraoDaLinha('Fogoes', ativos, padroes)).toBe('u-gleidson');
    expect(produtoPadraoDaLinha('Automotivo', ativos, padroes)).toBe('u-erico');
    expect(produtoPadraoDaLinha(null, ativos, padroes)).toBeNull();
  });

  it('ignora padrão de usuário inativo', () => {
    expect(padraoDaArea(padroes, 'pcp', null, ativos.filter((u) => u.id !== 'u-thiago'))).toBeNull();
  });

  it('monta a equipe com todas as áreas configuradas e respeita as escolhas da tela', () => {
    const padrao = equipePadrao('u-vend', null, ativos, padroes);
    expect(padrao).toEqual({ comercial: 'u-vend', processo: 'u-leandro', pcp: 'u-thiago', custo: 'u-andre', embalagem: 'u-anderson' });
    expect(completarComPadrao({ pcp: 'u-erico', custo: null }, padrao)).toMatchObject({ pcp: 'u-erico', custo: 'u-andre' });
  });
});
