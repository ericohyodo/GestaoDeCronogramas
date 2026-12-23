/** Registro de uso da IA (0.17.0): custo estimado por chamada e gravação sem conteúdo. */
import { beforeEach, describe, expect, it } from 'vitest';
import type { ModeloIaDTO, ProvedorIaDTO } from '@contratos/ia.contrato';
import { AnalisarCronograma, type DependenciasDaAnalise, ObterGastoIaDoMes } from '../../../electron/modulos/ia/aplicacao/casos-de-uso';
import type {
  ModeloDeAnalise,
  RegistroDeUsoIa,
  RegistroDeUsoIaEntrada,
} from '../../../electron/modulos/ia/aplicacao/portas';
import { custoEstimadoUsd } from '../../../electron/modulos/ia/aplicacao/precos-ia';
import { ArquivoDeAnalisesEmMemoria, GeradorDeIdSequencial, RelogioFixo } from '../../dubles/dubles';

describe('custo estimado da IA', () => {
  it('usa entrada, saída, leitura e escrita de cache do Opus 5.5', () => {
    expect(custoEstimadoUsd('claude-opus-5-5', { entrada: 1_000_000, saida: 0, cacheLeitura: 0, cacheEscrita: 0 })).toBeCloseTo(4);
    expect(custoEstimadoUsd('claude-opus-5-5', { entrada: 0, saida: 1_000_000, cacheLeitura: 0, cacheEscrita: 0 })).toBeCloseTo(20);
    expect(custoEstimadoUsd('claude-opus-5-5', { entrada: 0, saida: 0, cacheLeitura: 1_000_000, cacheEscrita: 0 })).toBeCloseTo(0.2);
    expect(custoEstimadoUsd('claude-opus-5-5', { entrada: 0, saida: 0, cacheLeitura: 0, cacheEscrita: 1_000_000 })).toBeCloseTo(5);
  });

  it('soma as partes de uma chamada típica', () => {
    // 20 mil de entrada + 2 mil de saída no Opus 5.5 = 0,08 + 0,04.
    expect(custoEstimadoUsd('claude-opus-5-5', { entrada: 20_000, saida: 2_000, cacheLeitura: 0, cacheEscrita: 0 })).toBeCloseTo(0.12);
  });

  it('ID com data (snapshot) usa o preço do modelo-base', () => {
    expect(custoEstimadoUsd('claude-opus-5-5-20261101', { entrada: 1_000_000, saida: 0, cacheLeitura: 0, cacheEscrita: 0 })).toBeCloseTo(4);
    expect(custoEstimadoUsd('claude-opus-5-20260601', { entrada: 1_000_000, saida: 0, cacheLeitura: 0, cacheEscrita: 0 })).toBeCloseTo(5);
  });

  it('modelo desconhecido (ex.: fallback novo) fica sem estimativa', () => {
    expect(custoEstimadoUsd('claude-modelo-futuro', { entrada: 10, saida: 10, cacheLeitura: 0, cacheEscrita: 0 })).toBeNull();
  });
});

class RegistroEmMemoria implements RegistroDeUsoIa {
  registros: RegistroDeUsoIaEntrada[] = [];
  falhar = false;
  async registrar(registro: RegistroDeUsoIaEntrada) {
    if (this.falhar) throw new Error('disco cheio');
    this.registros.push(registro);
  }
  async gastoPorFuncao() {
    return [];
  }
}

describe('registro de uso nas análises', () => {
  let registro: RegistroEmMemoria;
  let deps: DependenciasDaAnalise;
  const chaves: Record<ProvedorIaDTO, string | null> = { anthropic: 'sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123' };

  beforeEach(() => {
    registro = new RegistroEmMemoria();
    const modelo = {
      analisar: async (pedido: { modelo: ModeloIaDTO }) => ({
        modelo: pedido.modelo,
        saude: 'atencao',
        resumo: 'ok',
        riscos: [],
        gargalos: [],
        sugestoes: [],
        uso: { entrada: 20_000, saida: 2_000, cacheLeitura: 0, cacheEscrita: 0 },
      }),
    } as unknown as ModeloDeAnalise;
    deps = {
      cofre: { obter: async (p: ProvedorIaDTO) => chaves[p], salvar: async () => {}, remover: async () => {} },
      configuracao: { obterModelo: async () => null, salvarModelo: async () => {} },
      modelo,
      consultaDeAvs: { relatorio: async () => [] },
      consultaDeCronograma: {
        obterResumo: async () => ({ nome: 'S Riko', situacao: 'em_andamento', dataInicio: '2026-08-01', dataFim: '2026-11-28', descricao: null }),
        listarIdsAtivos: async () => ['c1'],
      },
      consultaDeEstrutura: {
        obterEstrutura: async () => ({
          cronogramaId: 'c1',
          inicio: '2026-10-01',
          fim: '2026-10-10',
          linhas: [{ id: 't1', numero: '1', tipo: 'tarefa', nivel: 0, faseId: null, titulo: 'T', descricao: null, dataInicio: '2026-10-01', dataFim: '2026-10-02', duracaoEmDias: 2, percentualConcluido: 0, situacao: null, responsavelId: null, responsavelNome: null, evidencia: null, dataEfetiva: null, dependencias: [], dependenciasNumeros: [], critico: false, folgaEmDias: null, conflitoDeDependencia: false }],
        }),
      },
      instrucoes: { obterInstrucoes: async () => null, salvarInstrucoes: async () => {} },
      arquivo: new ArquivoDeAnalisesEmMemoria(),
      quemEstaUsando: {
        nomeDoUsuarioAtual: () => 'Érico',
        perfilDoUsuarioAtual: async () => ({ id: 'u1', nome: 'Érico', perfil: 'administrador', papeis: [], recursos: [] }),
      },
      geradorDeId: new GeradorDeIdSequencial('id'),
      relogio: new RelogioFixo(new Date('2026-12-10T15:00:00')),
      usoIa: registro,
    } as unknown as DependenciasDaAnalise;
  });

  it('grava função, usuário, modelo, tokens e custo, sem o conteúdo', async () => {
    const analise = await new AnalisarCronograma(deps).executar('c1');

    expect(registro.registros).toHaveLength(1);
    expect(registro.registros[0]).toMatchObject({
      funcao: 'analisar_cronograma',
      usuarioId: 'u1',
      modelo: 'claude-opus-5-5',
      uso: { entrada: 20_000, saida: 2_000, cacheLeitura: 0, cacheEscrita: 0 },
    });
    expect(registro.registros[0]!.custoEstimadoUsd).toBeCloseTo(0.12);
    expect(JSON.stringify(registro.registros[0])).not.toContain('ok');
    // O uso não vaza para a análise arquivada.
    expect(analise).not.toHaveProperty('uso');
  });

  it('falha ao gravar o uso não derruba a análise', async () => {
    registro.falhar = true;
    await expect(new AnalisarCronograma(deps).executar('c1')).resolves.toMatchObject({ resumo: 'ok' });
  });
});

describe('ObterGastoIaDoMes', () => {
  it('soma o mês corrente (horário local) por função', async () => {
    const periodos: [Date, Date][] = [];
    const caso = new ObterGastoIaDoMes(
      {
        registrar: async () => {},
        gastoPorFuncao: async (inicio: Date, fim: Date) => {
          periodos.push([inicio, fim]);
          return [
            { funcao: 'sugerir_processo', chamadas: 3, tokensEntrada: 30_000, tokensSaida: 3_000, custoEstimadoUsd: 0.18 },
            { funcao: 'chat_avs', chamadas: 1, tokensEntrada: 5_000, tokensSaida: 500, custoEstimadoUsd: 0.03 },
          ];
        },
      },
      new RelogioFixo(new Date(2026, 11, 10, 15, 0, 0)),
    );

    const gasto = await caso.executar();

    expect(periodos[0]).toEqual([new Date(2026, 11, 1), new Date(2027, 0, 1)]);
    expect(gasto.mes).toBe('2026-12');
    expect(gasto.totalUsd).toBeCloseTo(0.21);
    expect(gasto.porFuncao).toHaveLength(2);
  });
});
