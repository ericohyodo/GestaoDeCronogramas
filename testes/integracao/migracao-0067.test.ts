/** Migração 0067: a eficiência da operação aceita a origem "padrao" (65% quando o SAFER não tem valor robusto). */
import { beforeEach, describe, expect, it } from 'vitest';
import { abrirConexao, type BancoDeDados } from '../../electron/nucleo/infraestrutura/banco/conexao-sqlite';
import { executarMigracoes } from '../../electron/nucleo/infraestrutura/banco/migrador';
import { MIGRACOES } from '../dubles/migracoes-de-teste';

describe('migração 0067', () => {
  let db: BancoDeDados;

  beforeEach(() => {
    db = abrirConexao(':memory:');
    executarMigracoes(db, MIGRACOES.filter((m) => m.versao <= 66));
    db.prepare("INSERT INTO usuarios (id, nome, login, senha_hash, perfil, criado_em, atualizado_em) VALUES ('u1', 'Erico', 'erico', 'h', 'administrador', '2026-12-10', '2026-12-10')").run();
    db.prepare("INSERT INTO av (id, numero, sequencial, ano, descricao, criado_por, criado_em) VALUES ('av1', 'AV 26-001', 1, 2026, 'Teste', 'u1', '2026-12-10')").run();
    db.prepare(
      `INSERT INTO av_operacoes (id, av_id, ordem, descricao, maquina, pecas_hora, bloco, setor, qtde_operadores,
         eficiencia, eficiencia_origem, eficiencia_lida_em, investimentos, croqui)
       VALUES ('o1', 'av1', 0, 'Usinar', 'MU-002', 1020, 'raiz', 'USINAGEM', 1, 54.66, 'safer', '2026-12-10', '{}', NULL)`,
    ).run();
  });

  it('mantém as operações e passa a aceitar a origem "padrao"', () => {
    executarMigracoes(db, MIGRACOES);
    expect(db.prepare('SELECT * FROM av_operacoes').all()).toEqual([
      expect.objectContaining({ id: 'o1', maquina: 'MU-002', pecas_hora: 1020, eficiencia: 54.66, eficiencia_origem: 'safer', setor: 'USINAGEM' }),
    ]);
    db.prepare("INSERT INTO av_operacoes (id, av_id, ordem, descricao, bloco, eficiencia, eficiencia_origem) VALUES ('o2', 'av1', 1, 'Solda', 'raiz', 65, 'padrao')").run();
    expect(() =>
      db.prepare("INSERT INTO av_operacoes (id, av_id, ordem, descricao, bloco, eficiencia_origem) VALUES ('o3', 'av1', 2, 'X', 'raiz', 'outra')").run(),
    ).toThrow(/CHECK/);
  });

  it('recria o índice e a ligação com a AV (apagar a AV apaga as operações)', () => {
    executarMigracoes(db, MIGRACOES);
    expect(db.prepare("SELECT name FROM sqlite_master WHERE name = 'idx_av_operacoes'").get()).toBeTruthy();
    db.prepare("DELETE FROM av WHERE id = 'av1'").run();
    expect(db.prepare('SELECT COUNT(*) AS n FROM av_operacoes').get()).toEqual({ n: 0 });
    expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
  });
});
