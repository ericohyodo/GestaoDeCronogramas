/** Migração 0070: configuração das verificações e justificativas dos alertas das AVs. */
import { beforeEach, describe, expect, it } from 'vitest';
import { abrirConexao, type BancoDeDados } from '../../electron/nucleo/infraestrutura/banco/conexao-sqlite';
import { executarMigracoes } from '../../electron/nucleo/infraestrutura/banco/migrador';
import { MIGRACOES } from '../dubles/migracoes-de-teste';

describe('migração 0070', () => {
  let db: BancoDeDados;

  beforeEach(() => {
    db = abrirConexao(':memory:');
    executarMigracoes(db, MIGRACOES);
    db.prepare("INSERT INTO usuarios (id, nome, login, senha_hash, perfil, criado_em, atualizado_em) VALUES ('u1', 'Erico', 'erico', 'h', 'administrador', '2026-12-10', '2026-12-10')").run();
    db.prepare("INSERT INTO av (id, numero, sequencial, ano, descricao, criado_por, criado_em) VALUES ('av1', 'AV 26-001', 1, 2026, 'Teste', 'u1', '2026-12-10')").run();
  });

  it('cria a configuração vazia (o código usa os padrões)', () => {
    expect(db.prepare('SELECT COUNT(*) AS n FROM av_verificacao_config').get()).toEqual({ n: 0 });
  });

  it('guarda uma justificativa por alerta e a apaga junto com a AV', () => {
    const inserir = db.prepare(
      `INSERT INTO av_alertas_justificados (av_id, chave, assinatura, motivo, usuario_id, justificado_em)
       VALUES ('av1', 'P1a:estampar|pr-004', '{"v":1}', 'Peça menor', 'u1', '2026-12-10')`,
    );
    inserir.run();
    expect(() => inserir.run()).toThrow(/UNIQUE|PRIMARY/);
    db.prepare("DELETE FROM av WHERE id = 'av1'").run();
    expect(db.prepare('SELECT COUNT(*) AS n FROM av_alertas_justificados').get()).toEqual({ n: 0 });
  });
});
