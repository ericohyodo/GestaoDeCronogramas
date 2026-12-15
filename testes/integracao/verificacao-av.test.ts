/** VerificarAv com SQLite real: similares, SAFER falso, justificativas válidas só com a mesma assinatura. */
import type { EficienciaMaquinaDTO } from '@contratos/avs.contrato';
import { beforeEach, describe, expect, it } from 'vitest';
import { BuscarAvsSimilares } from '../../electron/modulos/avs/aplicacao/casos-de-uso/avs-similares';
import { VerificarAv } from '../../electron/modulos/avs/aplicacao/casos-de-uso/verificar-av';
import type { ConsultaDeUsuarios } from '../../electron/modulos/avs/aplicacao/portas';
import type { Operacao } from '../../electron/modulos/avs/dominio/operacao';
import { ConsultaDeSimilaridadeSqlite } from '../../electron/modulos/avs/infraestrutura/consulta-similaridade-sqlite';
import { RepositorioAvsSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-avs-sqlite';
import { RepositorioSecaoCustoSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-secao-custo-sqlite';
import {
  RepositorioConfigCapacidadeSqlite,
  RepositorioSecaoPcpSqlite,
} from '../../electron/modulos/avs/infraestrutura/repositorio-secao-pcp-sqlite';
import { RepositorioSecaoProcessoSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-secao-processo-sqlite';
import { RepositorioSecaoProdutoSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-secao-produto-sqlite';
import { RepositorioVerificacoesSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-verificacoes-sqlite';
import { abrirConexao, type BancoDeDados } from '../../electron/nucleo/infraestrutura/banco/conexao-sqlite';
import { executarMigracoes } from '../../electron/nucleo/infraestrutura/banco/migrador';
import { MIGRACOES } from '../dubles/migracoes-de-teste';
import { operacao, processo } from '../dubles/verificacoes';

/** SAFER falso: responde sempre o mesmo cadastro, ou cai. */
class SaferFalso {
  fora = false;
  constructor(private readonly pecasHora: number | null) {}
  async executar(maquinas: string[]): Promise<EficienciaMaquinaDTO[]> {
    if (this.fora) throw new Error('\\\\servidor\\safer indisponível');
    return maquinas.map((maquina) => ({
      maquina,
      maquinaSafer: maquina,
      pecasHora: this.pecasHora,
      eficiencia: 70,
      eficienciaOrigem: 'safer',
      referencia: '2026-11',
    }));
  }
}

describe('VerificarAv', () => {
  let db: BancoDeDados;
  let processos: RepositorioSecaoProcessoSqlite;
  let justificativas: RepositorioVerificacoesSqlite;
  let safer: SaferFalso;
  let verificar: VerificarAv;

  function criarAv(id: string, sequencial: number, etapa: number, familia: string): void {
    db.prepare(
      `INSERT INTO av (id, numero, sequencial, ano, descricao, familia, etapa_atual, criado_por, criado_em)
       VALUES (?, ?, ?, 2026, ?, ?, ?, 'u1', '2026-12-10')`,
    ).run(id, `AV 26-00${sequencial}`, sequencial, `Desc${id}`, familia, etapa);
  }

  async function gravarProcesso(avId: string, ops: Operacao[]): Promise<void> {
    const dados = processo(ops.map((op, ordem) => ({ ...op, avId, ordem })));
    await processos.salvar({ ...dados, secao: { ...dados.secao, avId } });
  }

  beforeEach(async () => {
    db = abrirConexao(':memory:');
    executarMigracoes(db, MIGRACOES);
    db.prepare("INSERT INTO usuarios (id, nome, login, senha_hash, perfil, criado_em, atualizado_em) VALUES ('u1', 'Erico', 'erico', 'h', 'administrador', '2026-12-10', '2026-12-10')").run();
    processos = new RepositorioSecaoProcessoSqlite(db);
    justificativas = new RepositorioVerificacoesSqlite(db);
    safer = new SaferFalso(null);
    const usuarios: ConsultaDeUsuarios = {
      usuarioAtual: () => ({ id: 'u1', nome: 'Erico', perfil: 'administrador' }),
      listarAtivos: async () => [{ id: 'u1', nome: 'Erico' }],
      obterPerfilGlobal: async () => 'administrador',
    };

    criarAv('alvo', 1, 3, 'Venturi');
    criarAv('sozinha', 9, 3, 'Única');
    for (const [i, pecasHora] of [110, 120, 130].entries()) {
      const id = `ref${i}`;
      criarAv(id, i + 2, 6, 'Venturi');
      await gravarProcesso(id, [operacao('Estampar', 'PR-004', { pecasHora })]);
    }

    verificar = new VerificarAv({
      avs: new RepositorioAvsSqlite(db),
      similares: new BuscarAvsSimilares(new ConsultaDeSimilaridadeSqlite(db)),
      produto: new RepositorioSecaoProdutoSqlite(db),
      processo: processos,
      pcp: new RepositorioSecaoPcpSqlite(db),
      custo: new RepositorioSecaoCustoSqlite(db),
      capacidade: new RepositorioConfigCapacidadeSqlite(db),
      verificacoes: justificativas,
      safer,
      usuarios,
    });
  });

  it('máquina das 3 similares ausente gera P3 com as 3 AVs nas referências; pç/h longe da mediana não alerta', async () => {
    await gravarProcesso('alvo', [operacao('Estampar', 'PR-009', { pecasHora: 360 })]);
    const resultado = await verificar.executar({ avId: 'alvo', secao: 'processo' });
    const p3 = resultado.alertas.find((a) => a.regra === 'P3');
    expect(p3).toMatchObject({ gravidade: 'atencao', referencias: ['AV 26-004', 'AV 26-003', 'AV 26-002'], justificativa: null });
    expect(resultado.alertas.map((a) => a.regra)).not.toContain('P1a');
    expect(resultado.referenciasPorSecao.processo).toBe(3);
    expect(resultado.similares.map((s) => s.numero)).toEqual(['AV 26-004', 'AV 26-003', 'AV 26-002']);
    expect(resultado.saferDisponivel).toBe(true);
  });

  it('similar sem a seção não ocupa vaga de referência', async () => {
    // 5 AVs mais parecidas (mesma família e descrição) que nunca tiveram Eng. Processo (ex.: AVPs).
    for (let i = 0; i < 5; i++) {
      criarAv(`vazia${i}`, 20 + i, 11, 'Venturi');
      db.prepare('UPDATE av SET descricao = ? WHERE id = ?').run('Descalvo', `vazia${i}`);
    }
    await gravarProcesso('alvo', [operacao('Estampar', 'PR-009', { pecasHora: 360 })]);
    const resultado = await verificar.executar({ avId: 'alvo', secao: 'processo' });
    expect(resultado.referenciasPorSecao.processo).toBe(3);
    expect(resultado.alertas.map((a) => a.regra)).toContain('P3');
  });

  it('AV sem similares: nenhum alerta estatístico e referenciasPorSecao.processo = 0', async () => {
    await gravarProcesso('sozinha', [operacao('Estampar', 'PR-004', { pecasHora: 9999 })]);
    const resultado = await verificar.executar({ avId: 'sozinha' });
    expect(resultado.referenciasPorSecao.processo).toBe(0);
    expect(resultado.alertas.filter((a) => ['P3', 'P5'].includes(a.regra))).toEqual([]);
  });

  it('SAFER lança erro → saferDisponivel false e sem P1b/P2', async () => {
    safer = Object.assign(safer, { fora: true });
    await gravarProcesso('alvo', [operacao('Estampar', 'PR-004', { pecasHora: 500, eficiencia: 10 })]);
    const resultado = await verificar.executar({ avId: 'alvo', secao: 'processo' });
    expect(resultado.saferDisponivel).toBe(false);
    expect(resultado.alertas.filter((a) => a.regra === 'P1b' || a.regra === 'P2')).toEqual([]);
  });

  it('SAFER no ar: pç/h acima do padrão gera P1b', async () => {
    safer = Object.assign(safer, { pecasHora: 200 });
    await gravarProcesso('alvo', [operacao('Estampar', 'PR-004', { pecasHora: 250 })]);
    const resultado = await verificar.executar({ avId: 'alvo', secao: 'processo' });
    expect(resultado.alertas.find((a) => a.regra === 'P1b')).toMatchObject({ referencias: ['SAFER'] });
  });

  it('alerta justificado vem com justificativa; com assinatura diferente vem sem', async () => {
    await gravarProcesso('alvo', [operacao('Estampar', 'PR-004', { pecasHora: null })]);
    const antes = await verificar.executar({ avId: 'alvo', secao: 'processo' });
    const p4 = antes.alertas.find((a) => a.regra === 'P4');
    if (!p4) throw new Error('P4 esperado');
    const em = new Date('2026-12-10T12:00:00Z');
    await justificativas.salvarJustificativas('alvo', [
      { chave: p4.chave, assinatura: p4.assinatura, motivo: 'Pç/h vem do try-out', usuarioId: 'u1', justificadoEm: em },
    ]);

    const depois = await verificar.executar({ avId: 'alvo', secao: 'processo' });
    expect(depois.alertas.find((a) => a.chave === p4.chave)?.justificativa).toEqual({
      motivo: 'Pç/h vem do try-out',
      por: 'Erico',
      em: em.toISOString(),
    });
    expect(await verificar.abertosQueBloqueiam('alvo', 'processo')).toEqual([]);

    await gravarProcesso('alvo', [operacao('Estampar', 'PR-004', { pecasHora: null, eficiencia: 75 })]);
    const mudou = await verificar.executar({ avId: 'alvo', secao: 'processo' });
    expect(mudou.alertas.find((a) => a.chave === p4.chave)?.justificativa).toBeNull();
    expect((await verificar.abertosQueBloqueiam('alvo', 'processo')).map((a) => a.regra)).toEqual(['P4']);
  });

  it('secao filtra os alertas; sem secao vêm todas', async () => {
    await gravarProcesso('alvo', [operacao('Estampar', 'PR-004', { pecasHora: null })]);
    const soPcp = await verificar.executar({ avId: 'alvo', secao: 'pcp' });
    expect(new Set(soPcp.alertas.map((a) => a.secao))).toEqual(new Set(['pcp']));
    const todas = await verificar.executar({ avId: 'alvo' });
    expect(new Set(todas.alertas.map((a) => a.secao))).toEqual(new Set(['processo', 'pcp']));
  });
});
