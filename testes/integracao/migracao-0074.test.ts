/** Migração 0074: operação indireta (rateio) na Eng. Processo e OEE vigente gravado na carga do PCP. */
import { beforeEach, describe, expect, it } from 'vitest';
import { abrirConexao, type BancoDeDados } from '../../electron/nucleo/infraestrutura/banco/conexao-sqlite';
import { executarMigracoes } from '../../electron/nucleo/infraestrutura/banco/migrador';
import { MIGRACOES } from '../dubles/migracoes-de-teste';

describe('migração 0074', () => {
  let db: BancoDeDados;

  beforeEach(() => {
    db = abrirConexao(':memory:');
    executarMigracoes(db, MIGRACOES.filter((m) => m.versao <= 73));
    db.prepare("INSERT INTO usuarios (id, nome, login, senha_hash, perfil, criado_em, atualizado_em) VALUES ('u1', 'Erico', 'erico', 'h', 'administrador', '2026-12-15', '2026-12-15')").run();
    db.prepare("INSERT INTO av (id, numero, sequencial, ano, descricao, criado_por, criado_em) VALUES ('av1', 'AV 26-001', 1, 2026, 'Teste', 'u1', '2026-12-15')").run();
    db.prepare("INSERT INTO av_operacoes (id, av_id, ordem, descricao, maquina, pecas_hora, bloco) VALUES ('o1', 'av1', 0, 'Recebimento', NULL, NULL, 'raiz')").run();
    db.prepare("INSERT INTO av_pcp_cargas (id, av_id, ordem, operacao, maquina, pecas_hora, conversao, carga_atual_pecas, eficiencia) VALUES ('c1', 'av1', 0, 'Estampar', 'PR-004', 100, 1, 0, NULL)").run();
  });

  it('operações antigas ficam diretas; a marca só aceita 0 ou 1', () => {
    executarMigracoes(db, MIGRACOES);
    expect(db.prepare('SELECT indireta FROM av_operacoes').get()).toEqual({ indireta: 0 });
    db.prepare("UPDATE av_operacoes SET indireta = 1 WHERE id = 'o1'").run();
    expect(() => db.prepare("UPDATE av_operacoes SET indireta = 2 WHERE id = 'o1'").run()).toThrow(/CHECK/);
  });

  it('cargas antigas ficam sem OEE vigente', () => {
    executarMigracoes(db, MIGRACOES);
    expect(db.prepare('SELECT oee_vigente, oee_vigente_referencia FROM av_pcp_cargas').get()).toEqual({
      oee_vigente: null,
      oee_vigente_referencia: null,
    });
  });
});
