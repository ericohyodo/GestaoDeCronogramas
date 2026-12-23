/** Modelo da aba Eng. Processo: blocos da estrutura, pç/h OEE, gargalo e totais (funções puras da tela). */
import { describe, expect, it } from 'vitest';
import type { EficienciaMaquinaDTO, NoEstruturaDTO } from '@contratos/avs.contrato';
import {
  agruparPorBloco,
  aplicarDadosDaMaquina,
  aplicarEficienciaEmLote,
  chaveDoNo,
  definirBlocos,
  gargaloDoBloco,
  matrizDeInvestimentos,
  novaLinhaOperacao,
  operacaoCompleta,
  paraEntrada,
  paraLinha,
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
          indireta: false,
          qtdeOperadores: 1,
          pecasHora: 1200,
          pecasHoraOrigem: null,
          pecasHoraReferencia: null,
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

describe('dados da máquina do SAFER na operação', () => {
  const LIDA = '2026-12-10T14:00:00.000Z';
  const safer: EficienciaMaquinaDTO = {
    maquina: 'MU-002', maquinaSafer: 'MU-002', pecasHora: 1020, eficiencia: 54.66, eficienciaOrigem: 'safer', referencia: '2026-07',
  };
  const padrao: EficienciaMaquinaDTO = {
    maquina: 'XYZ-1', maquinaSafer: null, pecasHora: null, eficiencia: 65, eficienciaOrigem: 'padrao', referencia: null,
  };
  const digitada = { ...novaLinhaOperacao('k'), maquina: 'MU-002', pecasHora: '500', eficiencia: '80', eficienciaOrigem: 'manual' as const };

  it('botão da linha: traz pçs/h padrão e eficiência, mesmo sobre valor digitado', () => {
    expect(aplicarDadosDaMaquina(digitada, safer, LIDA)).toMatchObject({
      pecasHora: '1020', eficiencia: '54.66', eficienciaOrigem: 'safer', eficienciaLidaEm: LIDA,
    });
  });

  it('botão da linha: máquina sem dados no SAFER mantém as pçs/h e usa o padrão de 65%', () => {
    expect(aplicarDadosDaMaquina(digitada, padrao, LIDA)).toMatchObject({
      pecasHora: '500', eficiencia: '65', eficienciaOrigem: 'padrao', eficienciaLidaEm: LIDA,
    });
  });

  it('botão da linha: a pç/h passa a ter origem "maquina" com o mês do OEE; sem pç/h no SAFER, a origem fica', () => {
    expect(aplicarDadosDaMaquina(digitada, safer, LIDA)).toMatchObject({ pecasHoraOrigem: 'maquina', pecasHoraReferencia: 'OEE vigente 07/2026' });
    const manual = { ...digitada, pecasHoraOrigem: 'manual' as const };
    expect(aplicarDadosDaMaquina(manual, padrao, LIDA)).toMatchObject({ pecasHoraOrigem: 'manual', pecasHoraReferencia: null });
  });

  it('em lote: SAFER atualiza a eficiência; o padrão de 65% não passa por cima de valor digitado', () => {
    expect(aplicarEficienciaEmLote(digitada, safer, LIDA)).toMatchObject({ pecasHora: '500', eficiencia: '54.66', eficienciaOrigem: 'safer' });
    expect(aplicarEficienciaEmLote(digitada, padrao, LIDA)).toBe(digitada);
    const vazia = { ...novaLinhaOperacao('v'), maquina: 'XYZ-1' };
    expect(aplicarEficienciaEmLote(vazia, padrao, LIDA)).toMatchObject({ eficiencia: '65', eficienciaOrigem: 'padrao' });
  });
});

describe('origem da pç/h da operação', () => {
  const base = { descricao: 'Cortar', maquina: 'PR-060', pecasHora: 15900 };

  it('linha nova não tem origem; operação gravada mantém a origem; sem origem gravada, é manual', () => {
    expect(novaLinhaOperacao('n')).toMatchObject({ pecasHoraOrigem: null, pecasHoraReferencia: null });
    expect(paraLinha({ ...base, pecasHoraOrigem: 'av', pecasHoraReferencia: 'AV 26-012' }, 'a')).toMatchObject({
      pecasHoraOrigem: 'av', pecasHoraReferencia: 'AV 26-012',
    });
    expect(paraLinha(base, 'b')).toMatchObject({ pecasHoraOrigem: 'manual', pecasHoraReferencia: null });
    expect(paraLinha({ descricao: 'Lavar' }, 'c')).toMatchObject({ pecasHoraOrigem: null });
  });

  it('carregar de template, de outra AV ou do SAFER marca a origem informada', () => {
    expect(paraLinha({ ...base, pecasHoraOrigem: 'manual' }, 'd', { origem: 'template', referencia: 'Venturi padrão' })).toMatchObject({
      pecasHoraOrigem: 'template', pecasHoraReferencia: 'Venturi padrão',
    });
    expect(paraLinha({ descricao: 'Lavar' }, 'e', { origem: 'template', referencia: 'X' })).toMatchObject({ pecasHoraOrigem: null });
  });

  it('salvar leva a origem; sem pç/h não leva origem', () => {
    const linha = { ...novaLinhaOperacao('f'), descricao: 'Cortar', pecasHora: '13223', pecasHoraOrigem: 'maquina' as const, pecasHoraReferencia: 'OEE vigente 07/2026' };
    expect(paraEntrada(linha, 'raiz')).toMatchObject({ pecasHoraOrigem: 'maquina', pecasHoraReferencia: 'OEE vigente 07/2026' });
    expect(paraEntrada({ ...linha, pecasHora: '' }, 'raiz')).toMatchObject({ pecasHoraOrigem: null, pecasHoraReferencia: null });
  });

  it('operação completa: descrição e pç/h (máquina opcional); a indireta só precisa da descrição', () => {
    const base = { ...novaLinhaOperacao('c'), descricao: 'Embalar' };
    expect(operacaoCompleta({ ...base, pecasHora: '6000' })).toBe(true);
    expect(operacaoCompleta(base)).toBe(false);
    expect(operacaoCompleta({ ...base, descricao: 'Recebimento', indireta: true })).toBe(true);
    expect(operacaoCompleta({ ...base, descricao: ' ', indireta: true })).toBe(false);
  });

  it('a marca de indireta vai e volta entre a tela e o salvamento; a indireta não é gargalo', () => {
    const recebimento = { ...novaLinhaOperacao('r'), descricao: 'Recebimento', pecasHora: '10', indireta: true };
    const estampar = { ...novaLinhaOperacao('e'), descricao: 'Estampar', pecasHora: '500' };
    expect(paraEntrada(recebimento, 'raiz')).toMatchObject({ indireta: true });
    expect(paraLinha(paraEntrada(recebimento, 'raiz'), 'x').indireta).toBe(true);
    expect(novaLinhaOperacao('n').indireta).toBe(false);
    expect(gargaloDoBloco([recebimento, estampar])?.chave).toBe('e');
  });
});
