/** Migração 0072 e registro de uso da IA no SQLite (0.17.0). */
import { beforeEach, describe, expect, it } from 'vitest';
import { RepositorioDeUsoIaSqlite } from '../../electron/modulos/ia/infraestrutura/repositorio-de-uso-ia-sqlite';
import { abrirConexao, type BancoDeDados } from '../../electron/nucleo/infraestrutura/banco/conexao-sqlite';
import { executarMigracoes } from '../../electron/nucleo/infraestrutura/banco/migrador';
import { MIGRACOES } from '../dubles/migracoes-de-teste';

describe('registro de uso da IA (migração 0072)', () => {
  let db: BancoDeDados;
  let repositorio: RepositorioDeUsoIaSqlite;
  const uso = { entrada: 20_000, saida: 2_000, cacheLeitura: 500, cacheEscrita: 100 };

  beforeEach(() => {
    db = abrirConexao(':memory:');
    executarMigracoes(db, MIGRACOES);
    db.prepare("INSERT INTO usuarios (id, nome, login, senha_hash, perfil, criado_em, atualizado_em) VALUES ('u1', 'Erico', 'erico', 'h', 'administrador', '2026-12-10', '2026-12-10')").run();
    repositorio = new RepositorioDeUsoIaSqlite(db);
  });

  it('guarda só metadados: não há coluna para o conteúdo', () => {
    const colunas = (db.prepare('PRAGMA table_info(ia_uso)').all() as { name: string }[]).map((c) => c.name);
    expect(colunas).toEqual([
      'id',
      'data',
      'usuario_id',
      'funcao',
      'modelo',
      'tokens_entrada',
      'tokens_cache_leitura',
      'tokens_cache_escrita',
      'tokens_saida',
      'custo_estimado_usd',
    ]);
  });

  it('soma o gasto do período por função', async () => {
    await repositorio.registrar({ id: 'a', data: new Date('2026-12-02T10:00:00'), usuarioId: 'u1', funcao: 'sugerir_processo', modelo: 'claude-opus-5-5', uso, custoEstimadoUsd: 0.12 });
    await repositorio.registrar({ id: 'b', data: new Date('2026-12-09T10:00:00'), usuarioId: null, funcao: 'sugerir_processo', modelo: 'claude-opus-5-5', uso, custoEstimadoUsd: 0.1 });
    await repositorio.registrar({ id: 'c', data: new Date('2026-12-09T11:00:00'), usuarioId: 'u1', funcao: 'chat_avs', modelo: 'claude-modelo-futuro', uso, custoEstimadoUsd: null });
    // Fora do período: não entra.
    await repositorio.registrar({ id: 'd', data: new Date('2026-11-30T10:00:00'), usuarioId: 'u1', funcao: 'sugerir_processo', modelo: 'claude-opus-5-5', uso, custoEstimadoUsd: 5 });

    const gasto = await repositorio.gastoPorFuncao(new Date('2026-12-01T00:00:00'), new Date('2027-01-01T00:00:00'));

    expect(gasto).toEqual([
      { funcao: 'sugerir_processo', chamadas: 2, tokensEntrada: 40_000, tokensSaida: 4_000, custoEstimadoUsd: expect.closeTo(0.22, 5) },
      { funcao: 'chat_avs', chamadas: 1, tokensEntrada: 20_000, tokensSaida: 2_000, custoEstimadoUsd: 0 },
    ]);
  });

  it('o registro sobrevive à exclusão do usuário', async () => {
    await repositorio.registrar({ id: 'a', data: new Date('2026-12-02T10:00:00'), usuarioId: 'u1', funcao: 'chat_avs', modelo: 'claude-opus-5-5', uso, custoEstimadoUsd: 0.1 });
    db.prepare("DELETE FROM usuarios WHERE id = 'u1'").run();
    expect(db.prepare('SELECT usuario_id FROM ia_uso').get()).toEqual({ usuario_id: null });
  });
});
