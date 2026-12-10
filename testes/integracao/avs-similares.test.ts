/** Busca de AVs similares com SQLite real: ranking geral e elegíveis por seção (só quem já passou da etapa). */
import { beforeEach, describe, expect, it } from 'vitest';
import { BuscarAvsSimilares } from '../../electron/modulos/avs/aplicacao/casos-de-uso/avs-similares';
import { ConsultaDeSimilaridadeSqlite } from '../../electron/modulos/avs/infraestrutura/consulta-similaridade-sqlite';
import { abrirConexao, type BancoDeDados } from '../../electron/nucleo/infraestrutura/banco/conexao-sqlite';
import { executarMigracoes } from '../../electron/nucleo/infraestrutura/banco/migrador';
import { MIGRACOES } from '../dubles/migracoes-de-teste';

describe('BuscarAvsSimilares', () => {
  let db: BancoDeDados;
  let buscar: BuscarAvsSimilares;

  /** Cria uma AV da família "Venturi" na etapa informada. */
  function av(id: string, sequencial: number, etapa: number, extra: { descricao?: string; material?: string } = {}): void {
    db.prepare(
      `INSERT INTO av (id, numero, sequencial, ano, descricao, familia, etapa_atual, criado_por, criado_em)
       VALUES (?, ?, ?, 2026, ?, 'Venturi', ?, 'u1', '2026-12-10')`,
    ).run(id, `AV 26-00${sequencial}`, sequencial, extra.descricao ?? `Desc${id}`, etapa);
    if (extra.material) {
      db.prepare('INSERT INTO av_secao_produto (av_id, material_principal) VALUES (?, ?)').run(id, extra.material);
    }
  }

  beforeEach(() => {
    db = abrirConexao(':memory:');
    executarMigracoes(db, MIGRACOES);
    db.prepare("INSERT INTO usuarios (id, nome, login, senha_hash, perfil, criado_em, atualizado_em) VALUES ('u1', 'Erico', 'erico', 'h', 'administrador', '2026-12-10', '2026-12-10')").run();
    av('alvo', 1, 3, { material: 'Aço inox' });
    av('e6', 2, 6, { material: 'Aço inox' });
    av('e3', 3, 3);
    av('e2', 4, 2);
    av('dec', 5, 10);
    av('exemplo', 6, 6, { descricao: '[Exemplo] Venturi' });
    buscar = new BuscarAvsSimilares(new ConsultaDeSimilaridadeSqlite(db));
  });

  it('ranking traz todas as parecidas, menos a própria e as de exemplo', async () => {
    const { ranking } = await buscar.executar('alvo');
    expect(ranking.map((s) => s.avId)).toEqual(['e6', 'dec', 'e2', 'e3']);
    expect(ranking[0]?.motivos).toEqual(['mesma família', 'mesmo material']);
  });

  it('por seção, só as que já passaram da etapa (e as declinadas)', async () => {
    const { porSecao } = await buscar.executar('alvo');
    expect(porSecao.processo.map((s) => s.avId)).toEqual(['e6', 'dec']);
    expect(porSecao.produto.map((s) => s.avId)).toEqual(['e6', 'dec', 'e3']);
    expect(porSecao.pcp.map((s) => s.avId)).toEqual(['e6', 'dec']);
    expect(porSecao.custo.map((s) => s.avId)).toEqual(['e6', 'dec']);
  });

  it('respeita o limite por seção', async () => {
    const { porSecao } = await buscar.executar('alvo', 1);
    expect(porSecao.produto.map((s) => s.avId)).toEqual(['e6']);
  });

  it('AV inexistente: nada a comparar', async () => {
    const { ranking, porSecao } = await buscar.executar('nao-existe');
    expect(ranking).toEqual([]);
    expect(porSecao.processo).toEqual([]);
  });
});
