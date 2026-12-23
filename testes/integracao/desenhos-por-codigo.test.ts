/** Desenhos por código (0.24.0): anexo, aceite, proposta Ferkoda e item similar de cada item ou componente. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AutorizacaoAv } from '../../electron/modulos/avs/aplicacao/autorizacao';
import { CriarAv } from '../../electron/modulos/avs/aplicacao/casos-de-uso/criar-av';
import { DefinirDesenhoDoAnexo } from '../../electron/modulos/avs/aplicacao/casos-de-uso/definir-desenho-do-anexo';
import {
  DecidirPropostaDesign,
  type DependenciasPropostaDesign,
  EnviarPropostaDesign,
  ListarDesenhosDaAv,
  SalvarPropostaDesign,
} from '../../electron/modulos/avs/aplicacao/casos-de-uso/proposta-design';
import { SalvarSecaoProduto } from '../../electron/modulos/avs/aplicacao/casos-de-uso/salvar-secao-produto';
import { ConsultaDeDesenhos } from '../../electron/modulos/avs/aplicacao/desenhos-da-av';
import type { ConsultaDeUsuarios } from '../../electron/modulos/avs/aplicacao/portas';
import { RepositorioAnexosSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-anexos-sqlite';
import { RepositorioAvsSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-avs-sqlite';
import { RepositorioPerfisAvSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-perfis-av-sqlite';
import { RepositorioPropostaDesignSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-proposta-design-sqlite';
import { RepositorioSecaoProdutoSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-secao-produto-sqlite';
import { Usuario } from '../../electron/modulos/usuarios/dominio/usuario';
import { RepositorioUsuariosSqlite } from '../../electron/modulos/usuarios/infraestrutura/repositorio-usuarios-sqlite';
import { abrirConexao, type BancoDeDados } from '../../electron/nucleo/infraestrutura/banco/conexao-sqlite';
import { executarMigracoes } from '../../electron/nucleo/infraestrutura/banco/migrador';
import { GeradorDeIdSequencial, RelogioFixo } from '../dubles/dubles';
import { MIGRACOES } from '../dubles/migracoes-de-teste';

describe('desenhos por código', () => {
  let db: BancoDeDados;
  let criar: CriarAv;
  let deps: DependenciasPropostaDesign;
  let anexos: RepositorioAnexosSqlite;
  let consulta: ConsultaDeDesenhos;
  let salvarProduto: SalvarSecaoProduto;
  let definir: DefinirDesenhoDoAnexo;
  let avs: RepositorioAvsSqlite;
  const ids = new GeradorDeIdSequencial('d');

  beforeEach(async () => {
    db = abrirConexao(':memory:');
    executarMigracoes(db, MIGRACOES);
    const relogio = new RelogioFixo();
    await new RepositorioUsuariosSqlite(db).salvar(
      Usuario.criar({ id: 'u1', nome: 'Ana Teste', login: 'ana', senhaHash: 'h', perfil: 'administrador', agora: relogio.agora() }),
    );
    const usuarios: ConsultaDeUsuarios = {
      usuarioAtual: () => ({ id: 'u1', nome: 'Ana Teste', perfil: 'administrador' }),
      listarAtivos: async () => [{ id: 'u1', nome: 'Ana Teste' }],
      obterPerfilGlobal: async () => 'administrador',
    };
    avs = new RepositorioAvsSqlite(db);
    const produto = new RepositorioSecaoProdutoSqlite(db);
    const propostas = new RepositorioPropostaDesignSqlite(db);
    anexos = new RepositorioAnexosSqlite(db);
    consulta = new ConsultaDeDesenhos(produto, propostas);
    const autorizacao = new AutorizacaoAv(usuarios, new RepositorioPerfisAvSqlite(db));
    criar = new CriarAv(avs, relogio, ids, usuarios, autorizacao, undefined, undefined, null, null, null, null, produto);
    salvarProduto = new SalvarSecaoProduto(avs, produto, autorizacao, relogio, ids);
    deps = { avs, propostas, anexos, desenhos: consulta, autorizacao, usuarios, relogio };
    definir = new DefinirDesenhoDoAnexo(avs, anexos, autorizacao, consulta);
  });

  afterEach(() => db.close());

  const abrirMultiplo = () =>
    criar.executar({
      descricao: 'Suportes', composicao: 'multiplo',
      itens: [{ codigo: 'A10', descricao: 'Menor' }, { codigo: 'A12', descricao: 'Maior' }],
    });
  const abrirConjunto = () =>
    criar.executar({
      descricao: 'Montado', codigo: 'C500', composicao: 'conjunto',
      componentes: [{ codigo: 'B10', descricao: 'Base' }, { codigo: 'B20', descricao: 'Haste' }],
    });
  const anexar = (id: string, avId: string, secao: 'comercial' | 'produto', desenho: string) =>
    anexos.inserir({
      id, avId, secao, desenho, nomeArquivo: `${id}.pdf`, nomeArmazenado: `${id}.pdf`,
      tipoMime: 'application/pdf', tamanhoBytes: 1, usuarioId: 'u1', criadoEm: new Date('2026-12-23T12:00:00Z'),
    });
  const listar = (avId: string) => new ListarDesenhosDaAv(deps).executar(avId);

  it('um desenho por item; no conjunto, o do conjunto e o de cada componente; no item único, um só', async () => {
    expect((await listar((await abrirMultiplo()).id)).map((d) => [d.papel, d.codigo])).toEqual([['item', 'A10'], ['item', 'A12']]);
    expect((await listar((await abrirConjunto()).id)).map((d) => [d.papel, d.chave])).toEqual([
      ['conjunto', ''], ['componente', 'cod:B10'], ['componente', 'cod:B20'],
    ]);
    const unico = await criar.executar({ descricao: 'Peça', codigo: 'P1' });
    expect((await listar(unico.id)).map((d) => [d.papel, d.chave])).toEqual([['unico', '']]);
  });

  it('aceite e proposta de um código não mexem nos outros, e o aceite exige o desenho daquele código', async () => {
    const av = await abrirMultiplo();
    const [a, b] = av.itens.map((item) => item.id) as [string, string];
    await anexar('cli-a', av.id, 'comercial', a);
    const salvar = new SalvarPropostaDesign(deps);

    await salvar.executar({ avId: av.id, desenho: a, haProposta: false, desenhoAceito: true });
    await expect(salvar.executar({ avId: av.id, desenho: b, haProposta: false, desenhoAceito: true })).rejects.toThrow(/ainda não anexou/);

    await salvar.executar({ avId: av.id, desenho: b, haProposta: true, justificativa: 'Raio maior' });
    // O desenho Ferkoda também é o do código: o do outro item não serve.
    await anexar('fk-a', av.id, 'produto', a);
    await expect(new EnviarPropostaDesign(deps).executar({ avId: av.id, desenho: b })).rejects.toThrow(/desenho Ferkoda/);
    await anexar('fk-b', av.id, 'produto', b);
    await new EnviarPropostaDesign(deps).executar({ avId: av.id, desenho: b });

    const entidade = (await avs.obterPorId(av.id))!;
    expect((await consulta.comProposta(entidade)).map((d) => d.codigo)).toEqual(['A12']);
    expect((await listar(av.id)).map((d) => [d.proposta.desenhoAceito, d.proposta.status])).toEqual([[true, 'rascunho'], [false, 'pendente']]);

    await new DecidirPropostaDesign(deps).executar({ avId: av.id, desenho: b, aprovar: true });
    expect(await consulta.comProposta(entidade)).toEqual([]);
  });

  it('recusa código que não é da AV e ignora a proposta de um componente que saiu da estrutura', async () => {
    const av = await abrirConjunto();
    await expect(new SalvarPropostaDesign(deps).executar({ avId: av.id, desenho: 'cod:X', haProposta: true })).rejects.toThrow(/não está mais/);
    await new SalvarPropostaDesign(deps).executar({ avId: av.id, desenho: 'cod:B20', haProposta: true, justificativa: 'x' });
    const entidade = (await avs.obterPorId(av.id))!;
    expect(await consulta.comProposta(entidade)).toHaveLength(1);
    await salvarProduto.executar({ avId: av.id, investimentos: [], estrutura: [] });
    expect(await consulta.comProposta(entidade)).toEqual([]);
  });

  it('indica o código de um desenho já anexado', async () => {
    const av = await abrirMultiplo();
    await anexar('velho', av.id, 'comercial', '');
    await expect(definir.executar({ anexoId: 'velho', desenho: '' })).rejects.toThrow(/não está mais/);
    await definir.executar({ anexoId: 'velho', desenho: av.itens[1]!.id });
    expect((await anexos.obterPorId('velho'))?.desenho).toBe(av.itens[1]!.id);
  });

  it('item similar guarda o código a que se refere; código de fora da AV vira "todos"', async () => {
    const av = await abrirConjunto();
    const estrutura = [{ chave: 'n1', paiChave: null, tipo: 'componente' as const, codigo: 'B10', descricao: 'Base', quantidade: 1 }];
    const secao = await salvarProduto.executar({
      avId: av.id, investimentos: [], estrutura, itemSimilar: true,
      itensSimilares: [
        { texto: 'venturi', desenho: 'cod:B10' },
        { texto: 'venturi', desenho: 'cod:B10' },
        { texto: 'mufla', desenho: 'cod:B99' },
        { texto: 'capa', desenho: '' },
        { texto: '  ', desenho: null },
      ],
    } as never);
    expect(secao.itensSimilares).toEqual([
      { texto: 'venturi', desenho: 'cod:B10' }, { texto: 'mufla', desenho: null }, { texto: 'capa', desenho: '' },
    ]);
    expect((await new RepositorioSecaoProdutoSqlite(db).obter(av.id))?.secao.itensSimilares).toEqual(secao.itensSimilares);
  });

  it('salvar a aba sem os campos retirados da tela mantém o que já estava guardado', async () => {
    const av = await criar.executar({ descricao: 'Peça' });
    const base = { avId: av.id, investimentos: [], estrutura: [] };
    await salvarProduto.executar({
      ...base, recursosProjeto: 'Laboratório', prazoPrototipoDias: 20, complexidade: 'Alta',
      descritivoTecnicoExistente: true, desenho3dLink: 'pasta',
    });
    const depois = await salvarProduto.executar({ ...base, riscosProjeto: 'Prazo', desenho3dExistente: true });
    expect(depois).toMatchObject({
      riscosProjeto: 'Prazo', recursosProjeto: 'Laboratório', prazoPrototipoDias: 20, complexidade: 'Alta',
      descritivoTecnicoExistente: true, desenho3dExistente: true, desenho3dLink: 'pasta',
    });
  });

  it('migração 0079 mantém aceites, propostas e anexos existentes, com a chave vazia', () => {
    const antigo = abrirConexao(':memory:');
    executarMigracoes(antigo, MIGRACOES.filter((migracao) => migracao.versao < 79));
    antigo.pragma('foreign_keys = OFF');
    antigo.exec(`
      INSERT INTO av_proposta_design (av_id, ha_proposta, justificativa, status, atualizado_em) VALUES ('v1', 1, 'Raio', 'pendente', '2026-12-01');
      INSERT INTO av_anexos (id, av_id, secao, nome_arquivo, nome_armazenado, tamanho_bytes, criado_em) VALUES ('a1', 'v1', 'comercial', 'a.pdf', 'a.pdf', 1, '2026-12-01');
    `);
    executarMigracoes(antigo, MIGRACOES);
    expect(antigo.prepare('SELECT av_id, desenho, justificativa, status FROM av_proposta_design').all()).toEqual([
      { av_id: 'v1', desenho: '', justificativa: 'Raio', status: 'pendente' },
    ]);
    expect(antigo.prepare('SELECT id, desenho FROM av_anexos').all()).toEqual([{ id: 'a1', desenho: '' }]);
    antigo.close();
  });
});
