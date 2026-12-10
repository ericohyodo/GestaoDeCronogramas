/** Justificativa obrigatória: alertas de atenção abertos travam o avanço da etapa (SQLite real). */
import type { AlertaDTO, EficienciaMaquinaDTO } from '@contratos/avs.contrato';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AutorizacaoAv } from '../../electron/modulos/avs/aplicacao/autorizacao';
import { AvancarEtapa } from '../../electron/modulos/avs/aplicacao/casos-de-uso/avancar-etapa';
import { BuscarAvsSimilares } from '../../electron/modulos/avs/aplicacao/casos-de-uso/avs-similares';
import { CriarAv } from '../../electron/modulos/avs/aplicacao/casos-de-uso/criar-av';
import { JustificarAlertas } from '../../electron/modulos/avs/aplicacao/casos-de-uso/justificar-alertas';
import { ListarAlertasJustificados } from '../../electron/modulos/avs/aplicacao/casos-de-uso/listar-alertas-justificados';
import { type DependenciasVerificarAv, VerificarAv } from '../../electron/modulos/avs/aplicacao/casos-de-uso/verificar-av';
import type { ConsultaDeUsuarios, UsuarioAtualAv } from '../../electron/modulos/avs/aplicacao/portas';
import { ErroSemPermissaoNaArea } from '../../electron/modulos/avs/dominio/erros-av';
import type { Operacao } from '../../electron/modulos/avs/dominio/operacao';
import { ConsultaDeSimilaridadeSqlite } from '../../electron/modulos/avs/infraestrutura/consulta-similaridade-sqlite';
import { RepositorioAvsSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-avs-sqlite';
import { RepositorioHistoricoAvSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-historico-av-sqlite';
import { RepositorioPerfisAvSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-perfis-av-sqlite';
import { RepositorioSecaoCustoSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-secao-custo-sqlite';
import {
  RepositorioConfigCapacidadeSqlite,
  RepositorioSecaoPcpSqlite,
} from '../../electron/modulos/avs/infraestrutura/repositorio-secao-pcp-sqlite';
import { RepositorioSecaoProcessoSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-secao-processo-sqlite';
import { RepositorioSecaoProdutoSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-secao-produto-sqlite';
import { RepositorioVerificacoesSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-verificacoes-sqlite';
import { Usuario } from '../../electron/modulos/usuarios/dominio/usuario';
import { RepositorioUsuariosSqlite } from '../../electron/modulos/usuarios/infraestrutura/repositorio-usuarios-sqlite';
import { abrirConexao, type BancoDeDados } from '../../electron/nucleo/infraestrutura/banco/conexao-sqlite';
import { executarMigracoes } from '../../electron/nucleo/infraestrutura/banco/migrador';
import { GeradorDeIdSequencial, RelogioFixo } from '../dubles/dubles';
import { MIGRACOES } from '../dubles/migracoes-de-teste';
import { carga, operacao, pcp, processo } from '../dubles/verificacoes';

class SaferFalso {
  fora = false;
  async executar(maquinas: string[]): Promise<EficienciaMaquinaDTO[]> {
    if (this.fora) throw new Error('SAFER fora do ar');
    return maquinas.map((maquina) => ({
      maquina,
      maquinaSafer: maquina,
      pecasHora: null,
      eficiencia: 80,
      eficienciaOrigem: 'safer',
      referencia: '2026-11',
    }));
  }
}

describe('avanço com alertas', () => {
  let db: BancoDeDados;
  let atual: UsuarioAtualAv;
  let avId: string;
  let processos: RepositorioSecaoProcessoSqlite;
  let pcps: RepositorioSecaoPcpSqlite;
  let safer: SaferFalso;
  let verificar: VerificarAv;
  let justificar: JustificarAlertas;
  let listar: ListarAlertasJustificados;
  let avancar: AvancarEtapa;
  let montarAvanco: (verificador: Pick<VerificarAv, 'abertosQueBloqueiam'> | null) => AvancarEtapa;

  const etapa = () => (db.prepare('SELECT etapa_atual AS e FROM av WHERE id = ?').get(avId) as { e: number }).e;

  async function gravarProcesso(id: string, ops: Operacao[]): Promise<void> {
    const dados = processo(ops.map((op, ordem) => ({ ...op, avId: id, ordem })));
    await processos.salvar({ ...dados, secao: { ...dados.secao, avId: id } });
  }

  /** Leva a AV até a etapa pedida (3 = Eng. Processo, 4 = PCP) sem passar pela trava. */
  async function levarAte(destino: number): Promise<void> {
    const semTrava = montarAvanco(null);
    while (etapa() < destino) await semTrava.executar({ avId });
  }

  async function alertaAberto(regra: string): Promise<AlertaDTO> {
    const alerta = (await verificar.executar({ avId })).alertas.find((a) => a.regra === regra && a.justificativa === null);
    if (!alerta) throw new Error(`${regra} esperado`);
    return alerta;
  }

  beforeEach(async () => {
    db = abrirConexao(':memory:');
    executarMigracoes(db, MIGRACOES);
    const relogio = new RelogioFixo(new Date('2026-12-10T12:00:00.000Z'));
    const ids = new GeradorDeIdSequencial('p');
    const usuarios = new RepositorioUsuariosSqlite(db);
    await usuarios.salvar(Usuario.criar({ id: 'adm', nome: 'Admin', login: 'adm', senhaHash: 'h', perfil: 'administrador', agora: relogio.agora() }));
    await usuarios.salvar(Usuario.criar({ id: 'pro', nome: 'Produto', login: 'pro', senhaHash: 'h', perfil: 'gestor', agora: relogio.agora() }));
    atual = { id: 'adm', nome: 'Admin', perfil: 'administrador' };
    const consulta: ConsultaDeUsuarios = {
      usuarioAtual: () => atual,
      listarAtivos: async () => [{ id: 'adm', nome: 'Admin' }, { id: 'pro', nome: 'Produto' }],
      obterPerfilGlobal: async () => atual.perfil,
    };
    const avs = new RepositorioAvsSqlite(db);
    const autorizacao = new AutorizacaoAv(consulta, new RepositorioPerfisAvSqlite(db));
    const historico = new RepositorioHistoricoAvSqlite(db);
    processos = new RepositorioSecaoProcessoSqlite(db);
    pcps = new RepositorioSecaoPcpSqlite(db);
    const verificacoes = new RepositorioVerificacoesSqlite(db);
    safer = new SaferFalso();

    avId = (
      await new CriarAv(avs, relogio, ids, consulta, autorizacao).executar({
        descricao: 'Venturi novo',
        membros: { comercial: 'adm', produto: 'pro', processo: 'adm', pcp: 'adm', custo: 'adm' },
      })
    ).id;
    db.prepare("UPDATE av SET familia = 'Venturi' WHERE id = ?").run(avId);
    for (const [i, pecasHora] of [110, 120, 130].entries()) {
      const id = `ref${i}`;
      db.prepare(
        `INSERT INTO av (id, numero, sequencial, ano, descricao, familia, etapa_atual, criado_por, criado_em)
         VALUES (?, ?, ?, 2025, ?, 'Venturi', 6, 'adm', '2025-12-10')`,
      ).run(id, `AV 25-00${i + 1}`, i + 1, `Ref${i}`);
      await gravarProcesso(id, [operacao('Estampar', 'PR-004', { pecasHora })]);
    }

    const deps: DependenciasVerificarAv = {
      avs,
      similares: new BuscarAvsSimilares(new ConsultaDeSimilaridadeSqlite(db)),
      produto: new RepositorioSecaoProdutoSqlite(db),
      processo: processos,
      pcp: pcps,
      custo: new RepositorioSecaoCustoSqlite(db),
      capacidade: new RepositorioConfigCapacidadeSqlite(db),
      verificacoes,
      safer,
      usuarios: consulta,
    };
    verificar = new VerificarAv(deps);
    // A trava roda dentro da transação do avanço: sem SAFER (como na composição).
    const trava = new VerificarAv({ ...deps, safer: null });
    justificar = new JustificarAlertas(avs, verificar, verificacoes, autorizacao, relogio);
    listar = new ListarAlertasJustificados(avs, verificacoes, consulta);
    montarAvanco = (verificador) =>
      new AvancarEtapa(avs, historico, autorizacao, relogio, ids, consulta, undefined, undefined, undefined, null, verificador);
    avancar = montarAvanco(trava);
  });

  afterEach(() => db.close());

  it('não avança com alerta de atenção aberto (código ALERTAS_SEM_JUSTIFICATIVA)', async () => {
    await levarAte(3);
    await gravarProcesso(avId, [operacao('Estampar', 'PR-004', { pecasHora: 360 })]);
    await expect(avancar.executar({ avId })).rejects.toMatchObject({ codigo: 'ALERTAS_SEM_JUSTIFICATIVA' });
    expect(etapa()).toBe(3);
  });

  it('avança depois de justificar', async () => {
    await levarAte(3);
    await gravarProcesso(avId, [operacao('Estampar', 'PR-004', { pecasHora: 360 })]);
    const p1a = await alertaAberto('P1a');
    const depois = await justificar.executar({
      avId,
      itens: [{ chave: p1a.chave, assinatura: p1a.assinatura, motivo: '  Peça menor, prensa dedicada  ' }],
    });
    expect(depois.alertas.find((a) => a.chave === p1a.chave)?.justificativa).toMatchObject({
      motivo: 'Peça menor, prensa dedicada',
      por: 'Admin',
    });
    await avancar.executar({ avId });
    expect(etapa()).toBe(4);
  });

  it('volta a travar quando o valor muda (assinatura nova)', async () => {
    await levarAte(3);
    await gravarProcesso(avId, [operacao('Estampar', 'PR-004', { pecasHora: 360 })]);
    const p1a = await alertaAberto('P1a');
    await justificar.executar({ avId, itens: [{ chave: p1a.chave, assinatura: p1a.assinatura, motivo: 'Peça menor' }] });
    await gravarProcesso(avId, [operacao('Estampar', 'PR-004', { pecasHora: 400 })]);
    await expect(avancar.executar({ avId })).rejects.toMatchObject({ codigo: 'ALERTAS_SEM_JUSTIFICATIVA' });
  });

  it('o registro guarda seção, mensagem, motivo, quem e quando, mesmo depois de o alerta sumir', async () => {
    await levarAte(3);
    await gravarProcesso(avId, [operacao('Estampar', 'PR-004', { pecasHora: 360 })]);
    const p1a = await alertaAberto('P1a');
    await justificar.executar({ avId, itens: [{ chave: p1a.chave, assinatura: p1a.assinatura, motivo: 'Peça menor' }] });
    await gravarProcesso(avId, [operacao('Estampar', 'PR-004', { pecasHora: 120 })]);
    expect(await listar.executar(avId)).toEqual([
      { chave: p1a.chave, secao: 'processo', mensagem: p1a.mensagem, motivo: 'Peça menor', por: 'Admin', em: '2026-12-10T12:00:00.000Z' },
    ]);
  });

  it('alerta info não trava', async () => {
    await levarAte(3);
    await gravarProcesso(avId, [operacao('Estampar', 'PR-004', { pecasHora: 120, eficiencia: 65, eficienciaOrigem: 'padrao' })]);
    expect((await verificar.executar({ avId, secao: 'processo' })).alertas.map((a) => [a.regra, a.gravidade])).toEqual([['P2', 'info']]);
    await avancar.executar({ avId });
    expect(etapa()).toBe(4);
  });

  it('estouro de 3 turnos trava a saída do PCP até justificar', async () => {
    db.prepare('UPDATE av SET volume_anual = 600000 WHERE id = ?').run(avId);
    await gravarProcesso(avId, [operacao('Estampar', 'PR-004', { pecasHora: 120 })]);
    await levarAte(4);
    const dados = pcp([carga('Estampar', 'PR-004', { avId, pecasHora: 120 })]);
    await pcps.salvar({ ...dados, secao: { ...dados.secao, avId } });

    await expect(avancar.executar({ avId })).rejects.toMatchObject({ codigo: 'ALERTAS_SEM_JUSTIFICATIVA' });
    const k4 = await alertaAberto('K4');
    await justificar.executar({ avId, itens: [{ chave: k4.chave, assinatura: k4.assinatura, motivo: 'Terceiro turno aprovado na avaliação conjunta' }] });
    await avancar.executar({ avId });
    expect(etapa()).toBe(5);
  });

  it('SAFER fora do ar não trava', async () => {
    safer.fora = true;
    await levarAte(3);
    // Com o SAFER no ar, 10% contra 80% seria P2 de atenção.
    await gravarProcesso(avId, [operacao('Estampar', 'PR-004', { pecasHora: 120, eficiencia: 10 })]);
    const resultado = await verificar.executar({ avId, secao: 'processo' });
    expect(resultado.saferDisponivel).toBe(false);
    await avancar.executar({ avId });
    expect(etapa()).toBe(4);
  });

  it('quem não edita a área não justifica (ErroSemPermissaoNaArea)', async () => {
    await levarAte(3);
    await gravarProcesso(avId, [operacao('Estampar', 'PR-004', { pecasHora: 360 })]);
    const p1a = await alertaAberto('P1a');
    atual = { id: 'pro', nome: 'Produto', perfil: 'gestor' };
    await expect(
      justificar.executar({ avId, itens: [{ chave: p1a.chave, assinatura: p1a.assinatura, motivo: 'Tentativa de outra área' }] }),
    ).rejects.toBeInstanceOf(ErroSemPermissaoNaArea);
  });

  it('motivo com 4 caracteres é recusado', async () => {
    await levarAte(3);
    await gravarProcesso(avId, [operacao('Estampar', 'PR-004', { pecasHora: 360 })]);
    const p1a = await alertaAberto('P1a');
    await expect(justificar.executar({ avId, itens: [{ chave: p1a.chave, assinatura: p1a.assinatura, motivo: ' ok! ' }] })).rejects.toThrow(
      /motivo/i,
    );
  });

  it('alerta que mudou (chave ou assinatura) é recusado', async () => {
    await levarAte(3);
    await gravarProcesso(avId, [operacao('Estampar', 'PR-004', { pecasHora: 360 })]);
    const p1a = await alertaAberto('P1a');
    await expect(justificar.executar({ avId, itens: [{ chave: 'P1a:nada', assinatura: 'x', motivo: 'Qualquer motivo' }] })).rejects.toThrow(
      'O alerta mudou; verifique de novo.',
    );
    await expect(justificar.executar({ avId, itens: [{ chave: p1a.chave, assinatura: 'velha', motivo: 'Qualquer motivo' }] })).rejects.toThrow(
      'O alerta mudou; verifique de novo.',
    );
  });

  it('etapa Comercial não é verificada', async () => {
    let chamadas = 0;
    const espiao = montarAvanco({
      abertosQueBloqueiam: async () => {
        chamadas += 1;
        return [];
      },
    });
    await espiao.executar({ avId });
    expect(etapa()).toBe(2);
    expect(chamadas).toBe(0);
  });
});
