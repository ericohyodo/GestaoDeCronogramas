/** Edição por colegas da área (0.25.0): quem tem a atribuição edita a AV de outro responsável e fica assinalado. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AtualizarSecaoProcessoEntrada } from '@contratos/avs.contrato';
import { AutorizacaoAv } from '../../electron/modulos/avs/aplicacao/autorizacao';
import {
  assinaturaDoConteudo,
  ListarAlteracoesDeOutros,
  MarcadorDeAlteracoes,
} from '../../electron/modulos/avs/aplicacao/casos-de-uso/alteracoes-de-outros';
import { AvancarEtapa } from '../../electron/modulos/avs/aplicacao/casos-de-uso/avancar-etapa';
import { ObterSecaoProcesso } from '../../electron/modulos/avs/aplicacao/casos-de-uso/obter-secao-processo';
import { SalvarSecaoProcesso } from '../../electron/modulos/avs/aplicacao/casos-de-uso/salvar-secao-processo';
import type { ConsultaDeUsuarios, UsuarioAtualAv } from '../../electron/modulos/avs/aplicacao/portas';
import { RepositorioAlteracoesDeOutrosSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-alteracoes-de-outros-sqlite';
import { RepositorioAvsSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-avs-sqlite';
import { RepositorioHistoricoAvSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-historico-av-sqlite';
import { RepositorioPerfisAvSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-perfis-av-sqlite';
import { RepositorioSecaoProcessoSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-secao-processo-sqlite';
import { Usuario } from '../../electron/modulos/usuarios/dominio/usuario';
import { RepositorioUsuariosSqlite } from '../../electron/modulos/usuarios/infraestrutura/repositorio-usuarios-sqlite';
import { transacional } from '../../electron/nucleo/aplicacao/caso-de-uso';
import { abrirConexao, type BancoDeDados } from '../../electron/nucleo/infraestrutura/banco/conexao-sqlite';
import { executarMigracoes } from '../../electron/nucleo/infraestrutura/banco/migrador';
import { UnidadeDeTrabalhoSqlite } from '../../electron/nucleo/infraestrutura/banco/unidade-de-trabalho-sqlite';
import { GeradorDeIdSequencial, RelogioFixo } from '../dubles/dubles';
import { MIGRACOES } from '../dubles/migracoes-de-teste';

const admin: UsuarioAtualAv = { id: 'adm', nome: 'Érico', perfil: 'administrador' };
const responsavel: UsuarioAtualAv = { id: 'lea', nome: 'Leandro', perfil: 'usuario' };
const colega: UsuarioAtualAv = { id: 'all', nome: 'Allan', perfil: 'usuario' };
const deFora: UsuarioAtualAv = { id: 'pcp', nome: 'Thiago', perfil: 'usuario' };
const visualizador: UsuarioAtualAv = { id: 'vis', nome: 'Visitante', perfil: 'usuario' };
const todos = [admin, responsavel, colega, deFora, visualizador];

describe('alterações de quem não é o responsável', () => {
  let db: BancoDeDados;
  let logado: UsuarioAtualAv;
  let relogio: RelogioFixo;
  let salvar: { executar(entrada: AtualizarSecaoProcessoEntrada): Promise<unknown> };
  let listar: ListarAlteracoesDeOutros;
  let avancar: AvancarEtapa;

  const roteiro = (descricao: string): AtualizarSecaoProcessoEntrada => ({
    avId: 'av1',
    operacoes: [{ descricao, maquina: 'PR-046' }],
    investimentos: [],
  });

  beforeEach(async () => {
    db = abrirConexao(':memory:');
    executarMigracoes(db, MIGRACOES);
    relogio = new RelogioFixo();
    for (const u of todos) {
      await new RepositorioUsuariosSqlite(db).salvar(
        Usuario.criar({ id: u.id, nome: u.nome, login: u.id, senhaHash: 'h', perfil: u.perfil, agora: relogio.agora() }),
      );
    }
    db.prepare(
      `INSERT INTO av (id, numero, sequencial, ano, descricao, etapa_atual, criado_em)
       VALUES ('av1', '26-001', 1, 2026, 'Suporte', 3, '2026-11-01T12:00:00.000Z')`,
    ).run();
    const avs = new RepositorioAvsSqlite(db);
    const av = (await avs.obterPorId('av1'))!;
    av.atualizarEquipe({ processo: 'lea' });
    await avs.salvar(av);

    const perfis = new RepositorioPerfisAvSqlite(db);
    // O responsável não tem a atribuição: a designação basta.
    await perfis.salvarPerfil({ usuarioId: 'all', papelAv: 'padrao', competencias: ['processo'], papeisEspeciais: [] });
    await perfis.salvarPerfil({ usuarioId: 'pcp', papelAv: 'padrao', competencias: ['pcp'], papeisEspeciais: [] });
    await perfis.salvarPerfil({ usuarioId: 'vis', papelAv: 'visualizador', competencias: ['processo'], papeisEspeciais: [] });
    const consulta: ConsultaDeUsuarios = {
      usuarioAtual: () => logado,
      listarAtivos: async () => todos.map(({ id, nome }) => ({ id, nome })),
      obterPerfilGlobal: async (id) => todos.find((u) => u.id === id)?.perfil ?? null,
    };
    const autorizacao = new AutorizacaoAv(consulta, perfis);
    const secoes = new RepositorioSecaoProcessoSqlite(db);
    const alteracoes = new RepositorioAlteracoesDeOutrosSqlite(db);
    const ids = new GeradorDeIdSequencial('p');
    const obter = new ObterSecaoProcesso(secoes);
    salvar = transacional(
      new MarcadorDeAlteracoes(avs, alteracoes, consulta, relogio).marcar(
        new SalvarSecaoProcesso(avs, secoes, autorizacao, relogio, ids),
        { alvo: ({ avId }) => ({ avId, area: 'processo' }), conteudo: (avId) => obter.executar(avId) },
      ),
      new UnidadeDeTrabalhoSqlite(db),
    );
    listar = new ListarAlteracoesDeOutros(alteracoes);
    avancar = new AvancarEtapa(avs, new RepositorioHistoricoAvSqlite(db), autorizacao, relogio, ids, consulta);
  });

  afterEach(() => db.close());

  it('colega com a atribuição edita e fica assinalado; o responsável não é assinalado nem apaga a marca', async () => {
    logado = responsavel;
    await salvar.executar(roteiro('Dobrar'));
    expect(await listar.executar('av1')).toEqual([]);

    logado = colega;
    relogio.instante = new Date('2026-12-12T16:40:00.000Z');
    await salvar.executar(roteiro('Dobrar e furar'));
    const marca = { area: 'processo', usuarioNome: 'Allan', alteradoEm: '2026-12-12T16:40:00.000Z' };
    expect(await listar.executar('av1')).toEqual([marca]);

    logado = responsavel;
    relogio.instante = new Date('2026-12-13T12:00:00.000Z');
    await salvar.executar(roteiro('Furar'));
    expect(await listar.executar('av1')).toEqual([marca]);
  });

  it('salvar sem mudar nada não assinala, e cada pessoa aparece uma vez, com a última alteração', async () => {
    logado = responsavel;
    await salvar.executar(roteiro('Dobrar'));
    logado = colega;
    await salvar.executar(roteiro('Dobrar'));
    expect(await listar.executar('av1')).toEqual([]);

    await salvar.executar(roteiro('Furar'));
    relogio.instante = new Date('2026-12-12T10:00:00.000Z');
    await salvar.executar(roteiro('Soldar'));
    logado = admin;
    relogio.instante = new Date('2026-12-12T11:00:00.000Z');
    await salvar.executar(roteiro('Pintar'));
    expect((await listar.executar('av1')).map((a) => [a.usuarioNome, a.alteradoEm])).toEqual([
      ['Érico', '2026-12-12T11:00:00.000Z'],
      ['Allan', '2026-12-12T10:00:00.000Z'],
    ]);
  });

  it('quem não tem a atribuição e o visualizador continuam sem editar', async () => {
    for (const usuario of [deFora, visualizador]) {
      logado = usuario;
      await expect(salvar.executar(roteiro('Dobrar'))).rejects.toThrow();
    }
    expect(await listar.executar('av1')).toEqual([]);
  });

  it('o colega com a atribuição libera a etapa e fica no histórico; quem não edita a área não libera', async () => {
    for (const usuario of [deFora, visualizador]) {
      logado = usuario;
      await expect(avancar.executar({ avId: 'av1' })).rejects.toThrow();
    }
    logado = colega;
    expect((await avancar.executar({ avId: 'av1' })).etapaAtual.numero).toBe(4);
    expect((await new RepositorioHistoricoAvSqlite(db).listarPorAv('av1')).at(-1)?.usuarioId).toBe('all');
  });

  it('a comparação ignora ids novos, mas percebe a troca de pai na estrutura', () => {
    const arvore = (a: string, b: string, c: string, paiDeC: string) => ({
      versao: a,
      estrutura: [{ id: a, paiId: null }, { id: b, paiId: a }, { id: c, paiId: paiDeC }],
    });
    expect(assinaturaDoConteudo(arvore('1', '2', '3', '1'))).toBe(assinaturaDoConteudo(arvore('x', 'y', 'z', 'x')));
    expect(assinaturaDoConteudo(arvore('1', '2', '3', '1'))).not.toBe(assinaturaDoConteudo(arvore('1', '2', '3', '2')));
  });
});
