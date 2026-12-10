/** Configuração das verificações (tolerâncias) e justificativas dos alertas, com SQLite real. */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  CONFIG_VERIFICACAO_PADRAO,
  validarConfigVerificacao,
} from '../../electron/modulos/avs/aplicacao/verificacoes/config';
import {
  ObterConfigVerificacao,
  SalvarConfigVerificacao,
} from '../../electron/modulos/avs/aplicacao/casos-de-uso/configurar-verificacao';
import type { ConsultaDeUsuarios } from '../../electron/modulos/avs/aplicacao/portas';
import { RepositorioVerificacoesSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-verificacoes-sqlite';
import { abrirConexao, type BancoDeDados } from '../../electron/nucleo/infraestrutura/banco/conexao-sqlite';
import { executarMigracoes } from '../../electron/nucleo/infraestrutura/banco/migrador';
import { MIGRACOES } from '../dubles/migracoes-de-teste';
import { RelogioFixo } from '../dubles/dubles';

describe('repositório das verificações', () => {
  let db: BancoDeDados;
  let repositorio: RepositorioVerificacoesSqlite;

  beforeEach(() => {
    db = abrirConexao(':memory:');
    executarMigracoes(db, MIGRACOES);
    db.prepare("INSERT INTO usuarios (id, nome, login, senha_hash, perfil, criado_em, atualizado_em) VALUES ('u1', 'Erico', 'erico', 'h', 'administrador', '2026-12-10', '2026-12-10')").run();
    db.prepare("INSERT INTO av (id, numero, sequencial, ano, descricao, criado_por, criado_em) VALUES ('av1', 'AV 26-001', 1, 2026, 'Teste', 'u1', '2026-12-10')").run();
    repositorio = new RepositorioVerificacoesSqlite(db);
  });

  it('sem nada gravado, devolve os padrões do design', async () => {
    expect(await repositorio.obterConfig()).toEqual({
      toleranciaPecasHoraPct: 40,
      diferencaEficienciaPp: 10,
      toleranciaMaterialPct: 25,
      toleranciaCustoTotalPct: 50,
      minimoReferencias: 3,
      presencaMinimaPct: 60,
    });
  });

  it('grava e lê a configuração', async () => {
    const config = { ...CONFIG_VERIFICACAO_PADRAO, toleranciaPecasHoraPct: 30, minimoReferencias: 2 };
    await repositorio.salvarConfig(config);
    expect(await repositorio.obterConfig()).toEqual(config);
  });

  it('justificar de novo a mesma chave substitui assinatura e motivo', async () => {
    const em = new Date('2026-12-10T12:00:00Z');
    await repositorio.salvarJustificativas('av1', [{ chave: 'K4:pr-004', assinatura: 'a1', motivo: 'Turno extra aprovado', usuarioId: 'u1', justificadoEm: em }]);
    await repositorio.salvarJustificativas('av1', [
      { chave: 'K4:pr-004', assinatura: 'a2', motivo: 'Compra de prensa aprovada', secao: 'pcp', mensagem: 'Estouro', usuarioId: 'u1', justificadoEm: em },
    ]);
    expect(await repositorio.listarJustificativas('av1')).toEqual([
      { chave: 'K4:pr-004', assinatura: 'a2', motivo: 'Compra de prensa aprovada', secao: 'pcp', mensagem: 'Estouro', usuarioId: 'u1', justificadoEm: em },
    ]);
  });

  it('recusa tolerâncias fora da faixa', () => {
    expect(() => validarConfigVerificacao({ ...CONFIG_VERIFICACAO_PADRAO, toleranciaPecasHoraPct: 0 })).toThrow(/pç\/h/);
    expect(() => validarConfigVerificacao({ ...CONFIG_VERIFICACAO_PADRAO, diferencaEficienciaPp: 101 })).toThrow(/eficiência/);
    expect(() => validarConfigVerificacao({ ...CONFIG_VERIFICACAO_PADRAO, minimoReferencias: 6 })).toThrow(/referências/);
    expect(validarConfigVerificacao(CONFIG_VERIFICACAO_PADRAO)).toEqual(CONFIG_VERIFICACAO_PADRAO);
  });

  it('só administrador salva; valores fora da faixa são recusados', async () => {
    let perfil: 'administrador' | 'gestor' = 'gestor';
    const usuarios: ConsultaDeUsuarios = {
      usuarioAtual: () => ({ id: 'u1', nome: 'Erico', perfil }),
      listarAtivos: async () => [],
      obterPerfilGlobal: async () => perfil,
    };
    const salvar = new SalvarConfigVerificacao(repositorio, usuarios, new RelogioFixo());
    const obter = new ObterConfigVerificacao(repositorio);
    const nova = { ...CONFIG_VERIFICACAO_PADRAO, toleranciaPecasHoraPct: 30 };

    await expect(salvar.executar(nova)).rejects.toMatchObject({ codigo: 'SEM_PERMISSAO' });
    perfil = 'administrador';
    await expect(salvar.executar({ ...nova, minimoReferencias: 9 })).rejects.toThrow(/referências/);
    expect(await obter.executar()).toEqual(CONFIG_VERIFICACAO_PADRAO);
    expect(await salvar.executar(nova)).toEqual(nova);
    expect(await obter.executar()).toEqual(nova);
  });
});
