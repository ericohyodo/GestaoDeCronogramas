/** Migração 0073: a operação da Eng. Processo guarda de onde veio a pç/h (e a referência, ex.: o mês do OEE). */
import { beforeEach, describe, expect, it } from 'vitest';
import { abrirConexao, type BancoDeDados } from '../../electron/nucleo/infraestrutura/banco/conexao-sqlite';
import { executarMigracoes } from '../../electron/nucleo/infraestrutura/banco/migrador';
import { MIGRACOES } from '../dubles/migracoes-de-teste';

describe('migração 0073', () => {
  let db: BancoDeDados;

  beforeEach(() => {
    db = abrirConexao(':memory:');
    executarMigracoes(db, MIGRACOES.filter((m) => m.versao <= 72));
    db.prepare("INSERT INTO usuarios (id, nome, login, senha_hash, perfil, criado_em, atualizado_em) VALUES ('u1', 'Erico', 'erico', 'h', 'administrador', '2026-12-11', '2026-12-11')").run();
    db.prepare("INSERT INTO av (id, numero, sequencial, ano, descricao, criado_por, criado_em) VALUES ('av1', 'AV 26-001', 1, 2026, 'Teste', 'u1', '2026-12-11')").run();
    db.prepare("INSERT INTO av_operacoes (id, av_id, ordem, descricao, maquina, pecas_hora, bloco) VALUES ('o1', 'av1', 0, 'Cortar', 'PR-060', 15900, 'raiz')").run();
  });

  it('mantém as operações antigas sem origem e aceita as origens novas', () => {
    executarMigracoes(db, MIGRACOES);
    expect(db.prepare('SELECT pecas_hora, pecas_hora_origem, pecas_hora_referencia FROM av_operacoes').get()).toEqual({
      pecas_hora: 15900,
      pecas_hora_origem: null,
      pecas_hora_referencia: null,
    });
    for (const origem of ['manual', 'maquina', 'folha', 'template', 'av', 'ia']) {
      db.prepare('UPDATE av_operacoes SET pecas_hora_origem = ? WHERE id = ?').run(origem, 'o1');
    }
    expect(() => db.prepare("UPDATE av_operacoes SET pecas_hora_origem = 'outra' WHERE id = 'o1'").run()).toThrow(/CHECK/);
  });
});
