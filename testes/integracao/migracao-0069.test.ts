/** Migração 0069: material principal e processo principal da peça na seção Eng. Produto (similaridade das AVs). */
import { beforeEach, describe, expect, it } from 'vitest';
import { abrirConexao, type BancoDeDados } from '../../electron/nucleo/infraestrutura/banco/conexao-sqlite';
import { executarMigracoes } from '../../electron/nucleo/infraestrutura/banco/migrador';
import { MIGRACOES } from '../dubles/migracoes-de-teste';

describe('migração 0069', () => {
  let db: BancoDeDados;

  beforeEach(() => {
    db = abrirConexao(':memory:');
    executarMigracoes(db, MIGRACOES.filter((m) => m.versao <= 68));
    db.prepare("INSERT INTO usuarios (id, nome, login, senha_hash, perfil, criado_em, atualizado_em) VALUES ('u1', 'Erico', 'erico', 'h', 'administrador', '2026-12-10', '2026-12-10')").run();
    db.prepare("INSERT INTO av (id, numero, sequencial, ano, descricao, criado_por, criado_em) VALUES ('av1', 'AV 26-001', 1, 2026, 'Teste', 'u1', '2026-12-10')").run();
    db.prepare("INSERT INTO av_secao_produto (av_id, escopo_tecnico) VALUES ('av1', 'Venturi estampado')").run();
  });

  it('mantém a seção e cria as duas colunas vazias', () => {
    executarMigracoes(db, MIGRACOES);
    expect(db.prepare('SELECT escopo_tecnico, material_principal, processo_principal FROM av_secao_produto').get()).toEqual({
      escopo_tecnico: 'Venturi estampado',
      material_principal: null,
      processo_principal: null,
    });
  });

  it('aceita gravar material e processo principal', () => {
    executarMigracoes(db, MIGRACOES);
    db.prepare("UPDATE av_secao_produto SET material_principal = 'Aço inox', processo_principal = 'Estampagem' WHERE av_id = 'av1'").run();
    expect(db.prepare('SELECT material_principal, processo_principal FROM av_secao_produto').get()).toEqual({
      material_principal: 'Aço inox',
      processo_principal: 'Estampagem',
    });
  });
});
