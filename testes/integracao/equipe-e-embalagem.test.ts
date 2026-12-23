/** Fase B (0.13.0): equipe padrão configurável, competência por área e bloco Embalagem com gravação própria. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { NoEstruturaEntrada } from '@contratos/avs.contrato';
import { AutorizacaoAv } from '../../electron/modulos/avs/aplicacao/autorizacao';
import { CriarAv } from '../../electron/modulos/avs/aplicacao/casos-de-uso/criar-av';
import { SalvarEquipePadrao } from '../../electron/modulos/avs/aplicacao/casos-de-uso/equipe-padrao-config';
import { SalvarEmbalagens } from '../../electron/modulos/avs/aplicacao/casos-de-uso/salvar-embalagens';
import { SalvarSecaoProduto } from '../../electron/modulos/avs/aplicacao/casos-de-uso/salvar-secao-produto';
import type { ConsultaDeUsuarios, UsuarioAtualAv } from '../../electron/modulos/avs/aplicacao/portas';
import { RepositorioAvsSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-avs-sqlite';
import { RepositorioEquipePadraoSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-equipe-padrao-sqlite';
import { RepositorioPerfisAvSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-perfis-av-sqlite';
import { RepositorioSecaoProdutoSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-secao-produto-sqlite';
import { Usuario } from '../../electron/modulos/usuarios/dominio/usuario';
import { RepositorioUsuariosSqlite } from '../../electron/modulos/usuarios/infraestrutura/repositorio-usuarios-sqlite';
import { abrirConexao, type BancoDeDados } from '../../electron/nucleo/infraestrutura/banco/conexao-sqlite';
import { executarMigracoes } from '../../electron/nucleo/infraestrutura/banco/migrador';
import { MIGRACOES as TODAS } from '../../electron/nucleo/infraestrutura/banco/migracoes';
import { MIGRACOES } from '../dubles/migracoes-de-teste';
import { GeradorDeIdSequencial, RelogioFixo } from '../dubles/dubles';

describe('migração 0061', () => {
  it('semeia a equipe padrão pelo login e dá a competência Produto', () => {
    const db = abrirConexao(':memory:');
    executarMigracoes(db, TODAS);
    const padroes = db
      .prepare('SELECT p.area, p.linha, u.login FROM av_equipe_padrao p JOIN usuarios u ON u.id = p.usuario_id ORDER BY p.area, p.linha')
      .all();
    expect(padroes).toEqual([
      { area: 'custo', linha: '', login: 'andre.navarro' },
      { area: 'embalagem', linha: '', login: 'anderson' },
      { area: 'pcp', linha: '', login: 'thiago' },
      { area: 'processo', linha: '', login: 'leandro.cruz' },
      { area: 'produto', linha: '', login: 'erico' },
      { area: 'produto', linha: 'Fogões', login: 'gleidson' },
    ]);
    const comProduto = db
      .prepare("SELECT u.login FROM av_competencias_usuario c JOIN usuarios u ON u.id = c.usuario_id WHERE c.area = 'produto' ORDER BY u.login")
      .pluck()
      .all();
    expect(comProduto).toEqual(['anderson', 'erico', 'gleidson']);
    db.close();
  });
});

describe('equipe padrão e embalagem', () => {
  let db: BancoDeDados;
  let logado: UsuarioAtualAv;
  const admin: UsuarioAtualAv = { id: 'adm', nome: 'Admin', perfil: 'administrador' };
  const vendedor: UsuarioAtualAv = { id: 'com', nome: 'Vendedor', perfil: 'usuario' };
  const engProduto: UsuarioAtualAv = { id: 'prd', nome: 'Eng Produto', perfil: 'usuario' };
  const embalador: UsuarioAtualAv = { id: 'emb', nome: 'Anderson', perfil: 'usuario' };
  const pcp: UsuarioAtualAv = { id: 'pcp', nome: 'Thiago', perfil: 'usuario' };
  const todos = [admin, vendedor, engProduto, embalador, pcp];
  let casos: {
    criar: CriarAv;
    salvarPadrao: SalvarEquipePadrao;
    salvarProduto: SalvarSecaoProduto;
    salvarEmbalagens: SalvarEmbalagens;
    secoes: RepositorioSecaoProdutoSqlite;
  };

  beforeEach(async () => {
    db = abrirConexao(':memory:');
    executarMigracoes(db, MIGRACOES);
    const relogio = new RelogioFixo();
    const ids = new GeradorDeIdSequencial('x');
    for (const u of todos) {
      await new RepositorioUsuariosSqlite(db).salvar(
        Usuario.criar({ id: u.id, nome: u.nome, login: u.id, senhaHash: 'h', perfil: u.perfil, agora: relogio.agora() }),
      );
    }
    const consulta: ConsultaDeUsuarios = {
      usuarioAtual: () => logado,
      listarAtivos: async () => todos.map(({ id, nome }) => ({ id, nome })),
      obterPerfilGlobal: async (id) => todos.find((u) => u.id === id)?.perfil ?? null,
    };
    const perfis = new RepositorioPerfisAvSqlite(db);
    const perfil = (usuarioId: string, competencias: ('comercial' | 'produto' | 'pcp')[]) =>
      perfis.salvarPerfil({ usuarioId, papelAv: 'padrao', competencias, papeisEspeciais: [] });
    await perfil('com', ['comercial']);
    await perfil('prd', ['produto']);
    await perfil('emb', ['produto']);
    await perfil('pcp', ['pcp']);
    const autorizacao = new AutorizacaoAv(consulta, perfis);
    const avs = new RepositorioAvsSqlite(db);
    const padroes = new RepositorioEquipePadraoSqlite(db);
    const secoes = new RepositorioSecaoProdutoSqlite(db);
    casos = {
      criar: new CriarAv(avs, relogio, ids, consulta, autorizacao, undefined, undefined, null, null, padroes, perfis),
      salvarPadrao: new SalvarEquipePadrao(padroes, autorizacao, consulta, perfis),
      salvarProduto: new SalvarSecaoProduto(avs, secoes, autorizacao, relogio, ids),
      salvarEmbalagens: new SalvarEmbalagens(avs, secoes, autorizacao, ids),
      secoes,
    };
    logado = admin;
    await casos.salvarPadrao.executar([
      { area: 'produto', linha: '', usuarioId: 'prd' },
      { area: 'embalagem', linha: '', usuarioId: 'emb' },
      { area: 'pcp', linha: '', usuarioId: 'pcp' },
    ]);
  });

  afterEach(() => db.close());

  const secaoProduto = (estrutura: NoEstruturaEntrada[]) => ({
    avId: '',
    investimentos: [],
    estrutura,
  });

  it('padrão exige a competência da área', async () => {
    await expect(casos.salvarPadrao.executar([{ area: 'pcp', linha: '', usuarioId: 'emb' }])).rejects.toThrow(/não tem a atribuição/);
  });

  it('Nova AV: Comercial é quem abre, padrões entram e a escolha exige competência', async () => {
    logado = vendedor;
    const av = await casos.criar.executar({ descricao: 'Suporte' });
    expect(Object.fromEntries(Object.entries(av.membros).map(([area, m]) => [area, m?.id]))).toEqual({
      comercial: 'com',
      pcp: 'pcp',
      embalagem: 'emb',
    });
    await expect(casos.criar.executar({ descricao: 'Outra', membros: { pcp: 'emb' } })).rejects.toThrow(/não tem a atribuição de PCP/);
  });

  it('cada bloco grava só o seu: materiais e embalagens não se sobrescrevem', async () => {
    logado = vendedor;
    const av = await casos.criar.executar({ descricao: 'Suporte', membros: { produto: 'prd' } });

    logado = engProduto;
    await casos.salvarProduto.executar({
      ...secaoProduto([
        { chave: 'a', paiChave: null, tipo: 'conjunto', descricao: 'Base' },
        { chave: 'b', paiChave: 'a', tipo: 'componente', descricao: 'Chapa' },
      ]),
      avId: av.id,
    });
    const base = (await casos.secoes.obter(av.id))!.estrutura.find((no) => no.descricao === 'Base')!;

    // Quem não tem a atribuição de Produto não grava embalagem; o responsável pela Embalagem sim, apontando para a Base.
    logado = pcp;
    await expect(casos.salvarEmbalagens.executar({ avId: av.id, embalagens: [] })).rejects.toThrow();
    logado = embalador;
    await casos.salvarEmbalagens.executar({
      avId: av.id,
      embalagens: [{ chave: 'e1', paiChave: base.id, tipo: 'embalagem', descricao: 'Caixa', unidade: 'cx', pecasPorEmbalagem: 50, qtdEmbalagens: 2 }],
    });

    // O Eng. Produto salva a aba de novo (mesmos ids, sem embalagem na tela): a caixa continua na Base.
    logado = engProduto;
    const gravada = (await casos.secoes.obter(av.id))!.estrutura;
    await casos.salvarProduto.executar({
      ...secaoProduto(
        gravada
          .filter((no) => no.tipo !== 'embalagem')
          .map((no) => ({ chave: no.id, paiChave: no.paiId, tipo: no.tipo, descricao: no.descricao })),
      ),
      avId: av.id,
    });
    const final = (await casos.secoes.obter(av.id))!.estrutura;
    const caixa = final.find((no) => no.tipo === 'embalagem')!;
    expect(caixa).toMatchObject({ descricao: 'Caixa', quantidade: 0.04, paiId: base.id });
    expect(final.map((no) => no.descricao)).toEqual(['Base', 'Chapa', 'Caixa']);
  });
});
