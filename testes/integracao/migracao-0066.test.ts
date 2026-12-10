/** Migração 0066: layout do PCP vai para a Eng. Processo, colunas novas do PCP e categoria "alerta" no e-mail. */
import { beforeEach, describe, expect, it } from 'vitest';
import { CriarAv } from '../../electron/modulos/avs/aplicacao/casos-de-uso/criar-av';
import { AutorizacaoAv } from '../../electron/modulos/avs/aplicacao/autorizacao';
import type { ConsultaDeUsuarios } from '../../electron/modulos/avs/aplicacao/portas';
import { RepositorioAvsSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-avs-sqlite';
import { RepositorioPerfisAvSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-perfis-av-sqlite';
import { Usuario } from '../../electron/modulos/usuarios/dominio/usuario';
import { RepositorioUsuariosSqlite } from '../../electron/modulos/usuarios/infraestrutura/repositorio-usuarios-sqlite';
import { abrirConexao, type BancoDeDados } from '../../electron/nucleo/infraestrutura/banco/conexao-sqlite';
import { executarMigracoes } from '../../electron/nucleo/infraestrutura/banco/migrador';
import { MIGRACOES } from '../dubles/migracoes-de-teste';
import { GeradorDeIdSequencial, RelogioFixo } from '../dubles/dubles';

describe('migração 0066', () => {
  let db: BancoDeDados;
  let avSemProcesso: string;
  let avComProcesso: string;

  beforeEach(async () => {
    db = abrirConexao(':memory:');
    executarMigracoes(db, MIGRACOES.filter((m) => m.versao <= 65));
    const relogio = new RelogioFixo();
    await new RepositorioUsuariosSqlite(db).salvar(
      Usuario.criar({ id: 'u1', nome: 'Erico', login: 'erico', senhaHash: 'h', perfil: 'administrador', agora: relogio.agora() }),
    );
    const consulta: ConsultaDeUsuarios = {
      usuarioAtual: () => ({ id: 'u1', nome: 'Erico', perfil: 'administrador' }),
      listarAtivos: async () => [{ id: 'u1', nome: 'Erico' }],
      obterPerfilGlobal: async () => 'administrador',
    };
    const avs = new RepositorioAvsSqlite(db);
    const autorizacao = new AutorizacaoAv(consulta, new RepositorioPerfisAvSqlite(db));
    const criar = new CriarAv(avs, relogio, new GeradorDeIdSequencial('m'), consulta, autorizacao);
    avSemProcesso = (await criar.executar({ descricao: 'Sem processo' })).id;
    avComProcesso = (await criar.executar({ descricao: 'Com processo' })).id;

    db.prepare('INSERT INTO av_secao_pcp (av_id, layout_sem_alteracoes) VALUES (?, 1)').run(avSemProcesso);
    db.prepare('INSERT INTO av_secao_pcp (av_id, layout_sem_alteracoes) VALUES (?, 1)').run(avComProcesso);
    db.prepare('INSERT INTO av_secao_processo (av_id, prazo_producao_dias) VALUES (?, 30)').run(avComProcesso);
    db.prepare(
      `INSERT INTO av_anexos (id, av_id, secao, nome_arquivo, nome_armazenado, tipo_mime, tamanho_bytes, usuario_id, criado_em)
       VALUES ('anx1', ?, 'pcp', 'layout.pdf', 'x.pdf', 'application/pdf', 10, 'u1', '2026-12-01T00:00:00.000Z')`,
    ).run(avSemProcesso);
    db.prepare(
      `INSERT INTO email_eventos_av (id, usuario_id, categoria, tipo, titulo, mensagem, chave, criado_em)
       VALUES ('ev1', 'u1', 'prazo', 'av.prazo_proximo', 'T', 'M', 'k1', '2026-12-01T00:00:00.000Z')`,
    ).run();

    executarMigracoes(db, MIGRACOES);
  });

  it('anexos de layout do PCP passam para a Eng. Processo', () => {
    expect(db.prepare("SELECT secao FROM av_anexos WHERE id = 'anx1'").get()).toEqual({ secao: 'processo' });
  });

  it('declaração "sem alterações" do layout vai para a seção de processo, criando a linha quando falta', () => {
    expect(db.prepare('SELECT layout_sem_alteracoes FROM av_secao_processo WHERE av_id = ?').get(avSemProcesso)).toEqual({
      layout_sem_alteracoes: 1,
    });
    expect(
      db.prepare('SELECT prazo_producao_dias, layout_sem_alteracoes FROM av_secao_processo WHERE av_id = ?').get(avComProcesso),
    ).toEqual({ prazo_producao_dias: 30, layout_sem_alteracoes: 1 });
  });

  it('colunas novas do PCP existem', () => {
    const cargas = db.prepare('PRAGMA table_info(av_pcp_cargas)').all() as { name: string }[];
    const secao = db.prepare('PRAGMA table_info(av_secao_pcp)').all() as { name: string }[];
    expect(cargas.map((c) => c.name)).toContain('eficiencia');
    expect(secao.map((c) => c.name)).toContain('estouros_avisados');
  });

  it('eventos de e-mail de AV aceitam "alerta" e mantêm dados e índice único', () => {
    expect(db.prepare("SELECT categoria FROM email_eventos_av WHERE id = 'ev1'").get()).toEqual({ categoria: 'prazo' });
    const inserir = db.prepare(
      `INSERT INTO email_eventos_av (id, usuario_id, categoria, tipo, titulo, mensagem, chave, criado_em)
       VALUES (?, 'u1', 'alerta', 'av.capacidade_estourada', 'T', 'M', ?, '2026-12-02T00:00:00.000Z')`,
    );
    inserir.run('ev2', 'k2');
    expect(() => inserir.run('ev3', 'k2')).toThrow(/UNIQUE/);
    const indices = db.prepare('PRAGMA index_list(email_eventos_av)').all() as { name: string }[];
    expect(indices.map((i) => i.name)).toEqual(
      expect.arrayContaining(['ux_email_eventos_av_chave', 'idx_email_eventos_av_lote']),
    );
  });
});
