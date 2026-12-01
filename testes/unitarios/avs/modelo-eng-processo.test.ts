/** Modelo da aba Eng. Processo: blocos da estrutura, pç/h OEE, gargalo e totais (funções puras da tela). */
import { describe, expect, it } from 'vitest';
import type { NoEstruturaDTO } from '@contratos/avs.contrato';
import {
  agruparPorBloco,
  chaveDoNo,
  definirBlocos,
  gargaloDoBloco,
  matrizDeInvestimentos,
  novaLinhaOperacao,
  paraEntrada,
  paraNumero,
  pecasHoraOee,
  totalDasOperacoes,
} from '../../../renderer/modulos/avs/processo/modelo';

const no = (tipo: NoEstruturaDTO['tipo'], codigo: string | null, descricao: string): NoEstruturaDTO => ({
  id: `${tipo}-${descricao}`,
  paiId: null,
  tipo,
  codigo,
  descricao,
  quantidade: 1,
  unidade: 'pç',
  pecasPorEmbalagem: null,
  qtdEmbalagens: null,
});

const linha = (pecasHora: string, eficiencia: string, maquina = 'M') => ({
  ...novaLinhaOperacao(),
  descricao: 'Op',
  maquina,
  pecasHora,
  eficiencia,
});

describe('Blocos da Eng. Processo', () => {
  it('um bloco por componente/conjunto, montagem final por último e peça avulsa preservada', () => {
    const estrutura = [
      no('componente', 'A33127701', 'Suporte'),
      no('materia_prima', 'AÇO', 'Chapa'),
      no('componente', null, 'Tampa'),
      no('componente', 'a33127701', 'Repetido'),
    ];
    const blocos = definirBlocos(estrutura, { codigo: 'CJ-1', descricao: 'Conjunto' }, ['cod:SUMIU', 'raiz']);
    expect(blocos.map((b) => [b.chave, b.tipo, b.titulo])).toEqual([
      ['cod:A33127701', 'componente', 'Componente 1'],
      ['desc:TAMPA', 'componente', 'Componente 2'],
      ['cod:SUMIU', 'avulso', 'Fora da Estrutura de Produto'],
      ['raiz', 'raiz', 'Conjunto · montagem final'],
    ]);
    expect(definirBlocos([], { codigo: 'X', descricao: 'Peça' }, [])).toEqual([
      expect.objectContaining({ chave: 'raiz', titulo: 'Peça', codigoCliente: 'X' }),
    ]);
    expect(chaveDoNo({ codigo: ' 27651 ', descricao: 'x' })).toBe('cod:27651');
  });

  it('agrupa operações gravadas por bloco', () => {
    const mapa = agruparPorBloco(
      [{ chave: 'cod:1', codigoFerkoda: '27651', croqui: null, baseOrigem: 'SAFER' }],
      [
        {
          id: 'o1',
          bloco: 'cod:1',
          descricao: 'Cortar',
          maquina: 'PR-054',
          setor: null,
          qtdeOperadores: 1,
          pecasHora: 1200,
          eficiencia: 79.48,
          eficienciaOrigem: 'safer',
          eficienciaLidaEm: null,
          investimentos: {
            acessorios: { valor: null, descricao: null, pagoPor: null },
            ferramental: { valor: 25000, descricao: 'Ferramenta', pagoPor: 'ferkoda' },
            maquina: { valor: null, descricao: null, pagoPor: null },
            dispositivo: { valor: null, descricao: null, pagoPor: null },
          },
          croqui: null,
        },
      ],
    );
    const bloco = mapa.get('cod:1');
    expect(bloco?.codigoFerkoda).toBe('27651');
    expect(bloco?.operacoes[0]).toMatchObject({ chave: 'o1', pecasHora: '1200', eficiencia: '79.48' });
    expect(bloco?.operacoes[0]?.investimentos.ferramental).toEqual({ valor: '25000', descricao: 'Ferramenta', pagoPor: 'ferkoda' });
  });
});

describe('Cálculos da Eng. Processo', () => {
  it('pç/h OEE = pç/h 100% × eficiência (Excel AV1072: 1.860 × 72,87% = 1.355)', () => {
    expect(pecasHoraOee({ pecasHora: '1860', eficiencia: '72,87' })).toBe(1355);
    expect(pecasHoraOee({ pecasHora: '1860', eficiencia: '' })).toBeNull();
  });

  it('gargalo é a menor cadência real do bloco', () => {
    const linhas = [linha('1860', '72.87', 'PR-046'), linha('947', '70.75', 'MU-001 B'), linha('70000', '78.9', 'ML-05')];
    expect(gargaloDoBloco(linhas)).toMatchObject({ pecasHora: 670, maquina: 'MU-001 B' });
    expect(gargaloDoBloco([novaLinhaOperacao()])).toBeNull();
  });

  it('soma investimentos por categoria e pagador', () => {
    const a = novaLinhaOperacao();
    a.investimentos.ferramental.valor = '30000';
    a.investimentos.dispositivo = { valor: '6000', descricao: '', pagoPor: 'cliente' };
    const b = novaLinhaOperacao();
    b.investimentos.ferramental.valor = '16000';
    expect(totalDasOperacoes([a, b])).toBe(52000);
    const matriz = matrizDeInvestimentos([a, b]);
    expect(matriz.ferramental).toEqual({ ferkoda: 46000, cliente: 0 });
    expect(matriz.dispositivo).toEqual({ ferkoda: 0, cliente: 6000 });
  });

  it('converte a linha para salvar; template não leva investimentos', () => {
    const l = { ...linha('1200', '79,48'), qtdeOperadores: '1', eficienciaOrigem: 'safer' as const };
    l.investimentos.maquina.valor = '100';
    expect(paraEntrada(l, 'raiz')).toMatchObject({ bloco: 'raiz', pecasHora: 1200, eficiencia: 79.48, eficienciaOrigem: 'safer' });
    expect(paraEntrada(l, 'raiz').investimentos?.maquina).toEqual({ valor: 100, descricao: null, pagoPor: 'ferkoda' });
    expect(paraEntrada(l, 'raiz', false).investimentos).toBeNull();
    expect(paraNumero(' 1,5 ')).toBe(1.5);
    expect(paraNumero('abc')).toBeNull();
  });
});
