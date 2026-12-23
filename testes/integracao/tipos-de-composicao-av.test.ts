import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AutorizacaoAv } from '../../electron/modulos/avs/aplicacao/autorizacao';
import { AtualizarComercial } from '../../electron/modulos/avs/aplicacao/casos-de-uso/atualizar-comercial';
import { CriarAv } from '../../electron/modulos/avs/aplicacao/casos-de-uso/criar-av';
import { SalvarSecaoCusto } from '../../electron/modulos/avs/aplicacao/casos-de-uso/salvar-secao-custo';
import { SalvarSecaoProduto } from '../../electron/modulos/avs/aplicacao/casos-de-uso/salvar-secao-produto';
import type { ConsultaDeUsuarios } from '../../electron/modulos/avs/aplicacao/portas';
import { RepositorioAvsSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-avs-sqlite';
import { RepositorioPerfisAvSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-perfis-av-sqlite';
import { RepositorioSecaoCustoSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-secao-custo-sqlite';
import { RepositorioSecaoProdutoSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-secao-produto-sqlite';
import { Usuario } from '../../electron/modulos/usuarios/dominio/usuario';
import { RepositorioUsuariosSqlite } from '../../electron/modulos/usuarios/infraestrutura/repositorio-usuarios-sqlite';
import { abrirConexao, type BancoDeDados } from '../../electron/nucleo/infraestrutura/banco/conexao-sqlite';
import { ControleDeVersaoSqlite } from '../../electron/nucleo/infraestrutura/banco/controle-de-versao-sqlite';
import { executarMigracoes } from '../../electron/nucleo/infraestrutura/banco/migrador';
import type { NoEstruturaEntrada } from '../../contratos/avs.contrato';
import { GeradorDeIdSequencial, RelogioFixo } from '../dubles/dubles';
import { MIGRACOES } from '../dubles/migracoes-de-teste';

const material = (chave: string, itemId?: string): NoEstruturaEntrada => ({
  chave, paiChave: null, tipo: 'materia_prima', codigo: chave, descricao: `Chapa ${chave}`, quantidade: 1, unidade: 'kg', itemId,
});
const custoDeMaterial = (itemId?: string | null, bloco?: string) => ({
  secao: 'materia_prima' as const, descricao: 'Chapa', custoTotal: 2, itemId, bloco,
});

describe('AV de múltiplos itens e de conjunto', () => {
  let db: BancoDeDados;
  let criar: CriarAv;
  let atualizar: AtualizarComercial;
  let salvarProduto: SalvarSecaoProduto;
  let salvarCusto: SalvarSecaoCusto;

  beforeEach(async () => {
    db = abrirConexao(':memory:');
    executarMigracoes(db, MIGRACOES);
    const relogio = new RelogioFixo();
    const ids = new GeradorDeIdSequencial('t');
    await new RepositorioUsuariosSqlite(db).salvar(
      Usuario.criar({ id: 'u1', nome: 'Ana Teste', login: 'ana', senhaHash: 'h', perfil: 'administrador', agora: relogio.agora() }),
    );
    const consulta: ConsultaDeUsuarios = {
      usuarioAtual: () => ({ id: 'u1', nome: 'Ana Teste', perfil: 'administrador' }),
      listarAtivos: async () => [{ id: 'u1', nome: 'Ana Teste' }],
      obterPerfilGlobal: async () => 'administrador',
    };
    const avs = new RepositorioAvsSqlite(db);
    const produto = new RepositorioSecaoProdutoSqlite(db);
    const versoes = new ControleDeVersaoSqlite(db);
    const autorizacao = new AutorizacaoAv(consulta, new RepositorioPerfisAvSqlite(db));
    criar = new CriarAv(avs, relogio, ids, consulta, autorizacao, versoes, undefined, null, null, null, null, produto);
    atualizar = new AtualizarComercial(avs, autorizacao, consulta, versoes, null, ids);
    salvarProduto = new SalvarSecaoProduto(avs, produto, autorizacao, relogio, ids, versoes);
    salvarCusto = new SalvarSecaoCusto(avs, new RepositorioSecaoCustoSqlite(db), autorizacao, relogio, ids, versoes);
  });

  afterEach(() => db.close());

  const itens = [
    { codigo: 'A10', descricao: 'Menor', volumeAnual: 1000 },
    { codigo: 'A12', descricao: 'Maior', volumeAnual: 500 },
  ];
  const abrirMultiplo = () => criar.executar({ descricao: 'Suportes', composicao: 'multiplo', itens });

  it('múltiplos itens: grava os itens, com códigos e volume somado na AV', async () => {
    const av = await abrirMultiplo();
    expect(av).toMatchObject({ composicao: 'multiplo', codigo: 'A10 / A12', volumeAnual: 1500 });
    expect(av.itens.map((item) => item.codigo)).toEqual(['A10', 'A12']);
    await expect(criar.executar({ descricao: 'x', composicao: 'multiplo', itens: itens.slice(0, 1) })).rejects.toThrow();
  });

  it('conjunto: os componentes entram na árvore; sem componente ou com código repetido, nada é gravado', async () => {
    const av = await criar.executar({
      descricao: 'Suporte montado', codigo: 'C500', composicao: 'conjunto', volumeAnual: 800,
      componentes: [{ codigo: 'B10', descricao: 'Base' }, { codigo: 'B20', descricao: 'Haste' }],
    });
    expect(av).toMatchObject({ composicao: 'conjunto', codigo: 'C500', volumeAnual: 800, itens: [] });
    expect(db.prepare('SELECT tipo, codigo, quantidade FROM av_estrutura_produto WHERE av_id = ? ORDER BY codigo').all(av.id)).toEqual([
      { tipo: 'componente', codigo: 'B10', quantidade: 1 },
      { tipo: 'componente', codigo: 'B20', quantidade: 1 },
    ]);
    const repetidos = [{ codigo: 'B10', descricao: 'a' }, { codigo: 'b10', descricao: 'b' }];
    await expect(criar.executar({ descricao: 'x', composicao: 'conjunto', componentes: [] })).rejects.toThrow();
    await expect(criar.executar({ descricao: 'x', composicao: 'conjunto', componentes: repetidos })).rejects.toThrow();
    expect(db.prepare('SELECT COUNT(*) AS total FROM av').get()).toEqual({ total: 1 });
  });

  it('remover um item apaga só a estrutura e os materiais dele', async () => {
    const av = await abrirMultiplo();
    const [a, b] = av.itens;
    await salvarProduto.executar({ avId: av.id, investimentos: [], estrutura: [material('MA', a!.id), material('MB', b!.id)] } as never);
    await salvarCusto.executar({ avId: av.id, materiais: [custoDeMaterial(a!.id), custoDeMaterial(b!.id)], processo: [{ processo: 'Corte', custoTotal: 1 }] });

    const novos = [a!, { codigo: 'A14', descricao: 'Novo', volumeAnual: null }];
    const depois = await atualizar.executar({ avId: av.id, descricao: av.descricao, itens: novos } as never);

    expect(depois.itens.map((item) => item.codigo)).toEqual(['A10', 'A14']);
    expect(depois.itens[0]?.id).toBe(a!.id);
    expect(db.prepare('SELECT codigo FROM av_estrutura_produto WHERE av_id = ?').all(av.id)).toEqual([{ codigo: 'MA' }]);
    expect(db.prepare('SELECT item_id FROM av_custo_materiais WHERE av_id = ?').all(av.id)).toEqual([{ item_id: a!.id }]);
    expect(db.prepare('SELECT COUNT(*) AS total FROM av_custo_processo WHERE av_id = ?').get(av.id)).toEqual({ total: 1 });
  });

  it('separar em itens: a estrutura e os materiais já lançados ficam no primeiro item', async () => {
    const av = await criar.executar({ descricao: 'Suportes', codigo: 'A10 / A12' });
    expect(av.composicao).toBe('unico');
    await salvarProduto.executar({ avId: av.id, investimentos: [], estrutura: [material('MA')] } as never);
    await salvarCusto.executar({ avId: av.id, materiais: [custoDeMaterial()], processo: [] });

    const depois = await atualizar.executar({ avId: av.id, descricao: av.descricao, itens } as never);

    const primeiro = depois.itens[0]!.id;
    expect(depois.composicao).toBe('multiplo');
    expect(db.prepare('SELECT item_id FROM av_estrutura_produto WHERE av_id = ?').all(av.id)).toEqual([{ item_id: primeiro }]);
    expect(db.prepare('SELECT item_id FROM av_custo_materiais WHERE av_id = ?').all(av.id)).toEqual([{ item_id: primeiro }]);
  });

  it('múltiplos itens recusam material ou estrutura sem item, ou com item de outra AV', async () => {
    const av = await abrirMultiplo();
    const outra = await abrirMultiplo();
    for (const itemId of [undefined, outra.itens[0]!.id]) {
      await expect(salvarCusto.executar({ avId: av.id, materiais: [custoDeMaterial(itemId)], processo: [] })).rejects.toThrow();
      await expect(salvarProduto.executar({ avId: av.id, investimentos: [], estrutura: [material('M', itemId)] } as never)).rejects.toThrow();
    }
  });

  it('conjunto guarda a peça e a quantidade; item único as ignora', async () => {
    const processo = [{ processo: 'Corte', custoTotal: 1, bloco: 'cod:B10', quantidade: 2 }];
    const conjunto = await criar.executar({ descricao: 'C', composicao: 'conjunto', componentes: [{ codigo: 'B10', descricao: 'Base' }] });
    const salvo = await salvarCusto.executar({ avId: conjunto.id, materiais: [custoDeMaterial(null, 'cod:B10')], processo });
    expect(salvo.materiais[0]?.bloco).toBe('cod:B10');
    expect(salvo.processo[0]).toMatchObject({ bloco: 'cod:B10', quantidade: 2 });

    const unico = await criar.executar({ descricao: 'U' });
    const doUnico = await salvarCusto.executar({ avId: unico.id, materiais: [custoDeMaterial(null, 'cod:B10')], processo });
    expect(doUnico.processo[0]).toMatchObject({ bloco: null, quantidade: 1 });
  });

  it('migração 0078: AVs anteriores ficam como item único', () => {
    const antigo = abrirConexao(':memory:');
    executarMigracoes(antigo, MIGRACOES.filter((m) => m.versao <= 77));
    antigo.exec(`INSERT INTO usuarios (id, nome, login, senha_hash, perfil, criado_em, atualizado_em) VALUES ('u1', 'Ana', 'ana', 'h', 'administrador', '2026-01-01', '2026-01-01');
      INSERT INTO av (id, numero, sequencial, ano, descricao, criado_por, criado_em) VALUES ('v', '26-001', 1, 2026, 'Antiga', 'u1', '2026-01-01')`);
    executarMigracoes(antigo, MIGRACOES);
    expect(antigo.prepare('SELECT composicao FROM av').get()).toEqual({ composicao: 'unico' });
    expect(antigo.pragma('foreign_key_check')).toEqual([]);
    antigo.close();
  });
});
