import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AutorizacaoAv } from '../../electron/modulos/avs/aplicacao/autorizacao';
import { AvancarEtapa } from '../../electron/modulos/avs/aplicacao/casos-de-uso/avancar-etapa';
import { ObterCenariosMarkup, SalvarCenariosMarkup } from '../../electron/modulos/avs/aplicacao/casos-de-uso/cenarios-markup';
import { CriarAv } from '../../electron/modulos/avs/aplicacao/casos-de-uso/criar-av';
import { ExcluirAv, ListarExclusoesAv, RestaurarAv } from '../../electron/modulos/avs/aplicacao/casos-de-uso/excluir-av';
import { ObterDashboard } from '../../electron/modulos/avs/aplicacao/casos-de-uso/obter-dashboard';
import type { ConsultaDeUsuarios } from '../../electron/modulos/avs/aplicacao/portas';
import { HistoricoComPrazos } from '../../electron/modulos/avs/aplicacao/prazos/historico-com-prazos';
import { ConsultaDeSimilaridadeSqlite } from '../../electron/modulos/avs/infraestrutura/consulta-similaridade-sqlite';
import { RepositorioAvsSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-avs-sqlite';
import { RepositorioCenariosMarkupSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-cenarios-markup-sqlite';
import { RepositorioExclusoesAvSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-exclusoes-av-sqlite';
import { RepositorioHistoricoAvSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-historico-av-sqlite';
import { RepositorioPerfisAvSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-perfis-av-sqlite';
import {
  RepositorioConfigPrazosSqlite,
  RepositorioPrazosAreaSqlite,
} from '../../electron/modulos/avs/infraestrutura/repositorio-prazos-area-sqlite';
import { Usuario } from '../../electron/modulos/usuarios/dominio/usuario';
import { RepositorioUsuariosSqlite } from '../../electron/modulos/usuarios/infraestrutura/repositorio-usuarios-sqlite';
import { abrirConexao, type BancoDeDados } from '../../electron/nucleo/infraestrutura/banco/conexao-sqlite';
import { ControleDeVersaoSqlite } from '../../electron/nucleo/infraestrutura/banco/controle-de-versao-sqlite';
import { executarMigracoes } from '../../electron/nucleo/infraestrutura/banco/migrador';
import { GeradorDeIdSequencial, RelogioFixo } from '../dubles/dubles';
import { MIGRACOES } from '../dubles/migracoes-de-teste';

const JUSTIFICATIVA = 'Aberta em duplicidade com outra AV.';

describe('exclusão da AV e cenários de markup', () => {
  let db: BancoDeDados;
  let relogio: RelogioFixo;
  let avs: RepositorioAvsSqlite;
  let prazos: RepositorioPrazosAreaSqlite;
  let avancar: AvancarEtapa;
  let deps: ConstructorParameters<typeof ExcluirAv>[0];
  let depsCenarios: ConstructorParameters<typeof SalvarCenariosMarkup>[0];
  let logado: { id: string; nome: string; perfil: 'administrador' | 'usuario' };
  let avId: string;
  const admin = { id: 'adm', nome: 'Admin', perfil: 'administrador' as const };
  const comercial = { id: 'com', nome: 'Comercial', perfil: 'usuario' as const };
  const outro = { id: 'pro', nome: 'Produto', perfil: 'usuario' as const };

  beforeEach(async () => {
    db = abrirConexao(':memory:');
    executarMigracoes(db, MIGRACOES);
    relogio = new RelogioFixo(new Date('2026-09-25T12:00:00.000Z')); // sexta
    const ids = new GeradorDeIdSequencial('e');
    const usuarios = new RepositorioUsuariosSqlite(db);
    for (const { id, nome, perfil } of [admin, comercial, outro]) {
      await usuarios.salvar(Usuario.criar({ id, nome, login: id, senhaHash: 'h', perfil, agora: relogio.agora() }));
    }
    logado = admin;
    const consulta: ConsultaDeUsuarios = {
      usuarioAtual: () => logado,
      listarAtivos: async () => [admin, comercial, outro],
      obterPerfilGlobal: async () => 'usuario',
    };
    avs = new RepositorioAvsSqlite(db);
    prazos = new RepositorioPrazosAreaSqlite(db);
    const historico = new HistoricoComPrazos(
      new RepositorioHistoricoAvSqlite(db), prazos, new RepositorioConfigPrazosSqlite(db), ids,
    );
    const autorizacao = new AutorizacaoAv(consulta, new RepositorioPerfisAvSqlite(db));
    avancar = new AvancarEtapa(avs, historico, autorizacao, relogio, ids, consulta);
    deps = { avs, exclusoes: new RepositorioExclusoesAvSqlite(db), historico, autorizacao, relogio, geradorDeId: ids, usuarios: consulta };
    depsCenarios = {
      avs, cenarios: new RepositorioCenariosMarkupSqlite(db), autorizacao, geradorDeId: ids, versoes: new ControleDeVersaoSqlite(db),
    };
    avId = (
      await new CriarAv(avs, relogio, ids, consulta, autorizacao).executar({
        descricao: 'Suporte', cliente: 'Aurora', membros: { comercial: 'com', produto: 'pro' },
      })
    ).id;
  });

  afterEach(() => db.close());

  const moverPara = async (etapa: number) => {
    const av = (await avs.obterPorId(avId))!;
    av.moverParaEtapa(etapa);
    await avs.salvar(av);
  };

  it('exige justificativa e permissão do Comercial; guarda motivo, autor e etapa', async () => {
    const excluir = new ExcluirAv(deps);
    logado = outro;
    await expect(excluir.executar({ avId, justificativa: JUSTIFICATIVA })).rejects.toThrow();
    logado = comercial;
    await expect(excluir.executar({ avId, justificativa: '  curta  ' })).rejects.toThrow(/justificativa/);

    const excluida = await excluir.executar({ avId, justificativa: JUSTIFICATIVA });
    expect(excluida.etapaAtual).toMatchObject({ chave: 'excluida', terminal: true });
    expect(await new ListarExclusoesAv(deps).executar()).toEqual([
      expect.objectContaining({ avId, justificativa: JUSTIFICATIVA, excluidaPorNome: 'Comercial', etapaOrigem: 'Comercial — Abertura' }),
    ]);
    await expect(excluir.executar({ avId, justificativa: JUSTIFICATIVA })).rejects.toThrow(/já está excluída/);
    await expect(avancar.executar({ avId })).rejects.toThrow();
  });

  it('não exclui AV com SD, projeto ou portfólio concluído; declinada pode', async () => {
    for (const etapa of [7, 8, 11]) {
      await moverPara(etapa);
      await expect(new ExcluirAv(deps).executar({ avId, justificativa: JUSTIFICATIVA })).rejects.toThrow(/não pode ser excluída/);
    }
    await moverPara(10);
    await new ExcluirAv(deps).executar({ avId, justificativa: JUSTIFICATIVA });
    expect((await new RestaurarAv(deps).executar({ avId, justificativa: 'Excluída por engano.' })).etapaAtual.numero).toBe(10);
  });

  it('só o administrador restaura; volta à etapa de origem com o prazo da área recomeçado', async () => {
    await avancar.executar({ avId }); // 1 → 2
    expect((await prazos.obterAberto(avId, 2))?.dataLimite).toBe('2026-09-30');
    await new ExcluirAv(deps).executar({ avId, justificativa: JUSTIFICATIVA });
    expect(await prazos.obterAberto(avId, 2)).toBeNull();

    relogio.instante = new Date('2026-10-05T12:00:00.000Z'); // segunda
    logado = comercial;
    await expect(new RestaurarAv(deps).executar({ avId, justificativa: 'Cliente retomou.' })).rejects.toThrow(/administrador/);
    logado = admin;
    const restaurada = await new RestaurarAv(deps).executar({ avId, justificativa: 'Cliente retomou.' });
    expect(restaurada.etapaAtual.numero).toBe(2);
    expect((await prazos.obterAberto(avId, 2))?.dataLimite).toBe('2026-10-08');
    expect(await new ListarExclusoesAv(deps).executar()).toEqual([]);
    await expect(new RestaurarAv(deps).executar({ avId, justificativa: 'Cliente retomou.' })).rejects.toThrow(/não está excluída/);
  });

  it('excluída conta à parte no painel e não serve de referência para as similares', async () => {
    const consulta = new ConsultaDeSimilaridadeSqlite(db);
    expect(await consulta.listarPerfis()).toHaveLength(1);
    await new ExcluirAv(deps).executar({ avId, justificativa: JUSTIFICATIVA });
    expect(await consulta.listarPerfis()).toHaveLength(0);
    expect(await new ObterDashboard(avs, prazos, relogio).executar()).toMatchObject({
      total: 1, emAndamento: 0, declinadas: 0, excluidas: 1,
    });
  });

  it('markup: só o Comercial lê e grava, com gravação otimista, e não em AV encerrada', async () => {
    const obter = new ObterCenariosMarkup(depsCenarios);
    const salvar = new SalvarCenariosMarkup(depsCenarios);
    const cenarios = [
      { nome: 'Mínimo', markup: 20, escolhido: false },
      { nome: 'Alvo', markup: 35.5, escolhido: true },
    ];
    logado = outro;
    await expect(obter.executar(avId)).rejects.toThrow();
    await expect(salvar.executar({ avId, cenarios })).rejects.toThrow();

    logado = comercial;
    const { versao } = await obter.executar(avId);
    await salvar.executar({ avId, versaoEsperada: versao, cenarios });
    const lido = await obter.executar(avId);
    expect(lido.cenarios).toMatchObject(cenarios);
    await expect(salvar.executar({ avId, versaoEsperada: versao, cenarios: [] })).rejects.toThrow(/Outro usuário/);

    await moverPara(9);
    await expect(salvar.executar({ avId, versaoEsperada: lido.versao, cenarios: [] })).rejects.toThrow(/etapa final/);
    expect((await obter.executar(avId)).cenarios).toHaveLength(2);
  });
});
