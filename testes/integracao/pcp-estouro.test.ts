/** PCP: eficiência na carga, máquina nova e aviso de estouro de 3 turnos (só estouro novo), com SQLite real. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { CargaMaquinaEntrada, OperacaoEntrada } from '@contratos/avs.contrato';
import { AtualizarComercial } from '../../electron/modulos/avs/aplicacao/casos-de-uso/atualizar-comercial';
import { CriarAv } from '../../electron/modulos/avs/aplicacao/casos-de-uso/criar-av';
import { ObterSecaoPcp, SalvarSecaoPcp } from '../../electron/modulos/avs/aplicacao/casos-de-uso/secao-pcp';
import { SalvarSecaoProcesso } from '../../electron/modulos/avs/aplicacao/casos-de-uso/salvar-secao-processo';
import { AutorizacaoAv } from '../../electron/modulos/avs/aplicacao/autorizacao';
import type { ConsultaDeUsuarios } from '../../electron/modulos/avs/aplicacao/portas';
import { RepositorioAvsSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-avs-sqlite';
import { RepositorioPerfisAvSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-perfis-av-sqlite';
import {
  RepositorioConfigCapacidadeSqlite,
  RepositorioSecaoPcpSqlite,
} from '../../electron/modulos/avs/infraestrutura/repositorio-secao-pcp-sqlite';
import { RepositorioSecaoProcessoSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-secao-processo-sqlite';
import { Usuario } from '../../electron/modulos/usuarios/dominio/usuario';
import { RepositorioUsuariosSqlite } from '../../electron/modulos/usuarios/infraestrutura/repositorio-usuarios-sqlite';
import type { NovaNotificacao, Notificador } from '../../electron/nucleo/aplicacao/portas/notificador';
import { abrirConexao, type BancoDeDados } from '../../electron/nucleo/infraestrutura/banco/conexao-sqlite';
import { executarMigracoes } from '../../electron/nucleo/infraestrutura/banco/migrador';
import { MIGRACOES } from '../dubles/migracoes-de-teste';
import { GeradorDeIdSequencial, RelogioFixo } from '../dubles/dubles';

/** Guarda as notificações em vez de entregar. */
class NotificadorFalso implements Notificador {
  readonly enviadas: NovaNotificacao[] = [];
  async notificar(notificacao: NovaNotificacao): Promise<void> {
    this.enviadas.push(notificacao);
  }
}

// 100 pç/h × 8 h × 22 dias = 17.600 por turno no mês; volume 480.000/ano = 40.000/mês.
const ESTOURADA: CargaMaquinaEntrada = { operacao: 'Estampar', maquina: 'Prensa', pecasHora: 100, cargaAtualPecas: 30_000, eficiencia: 100 };
const FOLGADA: CargaMaquinaEntrada = { ...ESTOURADA, cargaAtualPecas: 0 };

describe('PCP: eficiência, máquina nova e aviso de estouro', () => {
  let db: BancoDeDados;
  let avId: string;
  let salvarPcp: SalvarSecaoPcp;
  let obterPcp: ObterSecaoPcp;
  let salvarProcesso: SalvarSecaoProcesso;
  let notificador: NotificadorFalso;
  let relogio: RelogioFixo;

  const processo = (operacoes: OperacaoEntrada[]) => salvarProcesso.executar({ avId, operacoes, investimentos: [] });
  const pcp = (cargas: CargaMaquinaEntrada[]) => salvarPcp.executar({ avId, cargas, custos: [] });

  beforeEach(async () => {
    db = abrirConexao(':memory:');
    executarMigracoes(db, MIGRACOES);
    relogio = new RelogioFixo();
    const usuarios = new RepositorioUsuariosSqlite(db);
    await usuarios.salvar(
      Usuario.criar({ id: 'u1', nome: 'Erico', login: 'erico', senhaHash: 'h', perfil: 'administrador', agora: relogio.agora() }),
    );
    await usuarios.salvar(
      Usuario.criar({ id: 'u2', nome: 'Ana', login: 'ana', senhaHash: 'h', perfil: 'gestor', agora: relogio.agora() }),
    );
    const consulta: ConsultaDeUsuarios = {
      usuarioAtual: () => ({ id: 'u1', nome: 'Erico', perfil: 'administrador' }),
      listarAtivos: async () => [
        { id: 'u1', nome: 'Erico' },
        { id: 'u2', nome: 'Ana' },
      ],
      obterPerfilGlobal: async () => 'administrador',
    };
    const ids = new GeradorDeIdSequencial('e');
    const avs = new RepositorioAvsSqlite(db);
    const autorizacao = new AutorizacaoAv(consulta, new RepositorioPerfisAvSqlite(db));
    avId = (
      await new CriarAv(avs, relogio, ids, consulta, autorizacao).executar({
        descricao: 'Suporte',
        membros: { pcp: 'u1', processo: 'u2' },
      })
    ).id;
    await new AtualizarComercial(avs, autorizacao, consulta).executar({ avId, volumeAnual: 480_000 });

    const repositorioProcesso = new RepositorioSecaoProcessoSqlite(db);
    const repositorioPcp = new RepositorioSecaoPcpSqlite(db);
    notificador = new NotificadorFalso();
    salvarProcesso = new SalvarSecaoProcesso(avs, repositorioProcesso, autorizacao, relogio, ids);
    salvarPcp = new SalvarSecaoPcp(avs, repositorioPcp, autorizacao, relogio, ids, undefined, {
      processo: repositorioProcesso,
      capacidade: new RepositorioConfigCapacidadeSqlite(db),
      notificador,
    });
    obterPcp = new ObterSecaoPcp(repositorioPcp);
  });

  afterEach(() => db.close());

  it('grava a eficiência própria da carga e recusa zero ou acima de 150%', async () => {
    await pcp([{ ...FOLGADA, eficiencia: 72.5 }]);
    expect((await obterPcp.executar(avId)).cargas[0]!.eficiencia).toBe(72.5);
    await expect(pcp([{ ...FOLGADA, eficiencia: 0 }])).rejects.toThrow(/eficiência/i);
    await expect(pcp([{ ...FOLGADA, eficiencia: 151 }])).rejects.toThrow(/eficiência/i);
  });

  it('estouro avisa a equipe (menos quem salvou) e devolve as máquinas avisadas', async () => {
    const salva = await pcp([ESTOURADA]);
    expect(salva.estourosAvisadosAgora).toEqual(['Prensa']);
    expect(notificador.enviadas).toHaveLength(1);
    const [aviso] = notificador.enviadas;
    expect(aviso).toMatchObject({ tipo: 'av.capacidade_estourada', excetoUsuarioId: 'u1' });
    expect(aviso!.usuarioIds).toEqual(expect.arrayContaining(['u1', 'u2']));
    expect(aviso!.titulo).toMatch(/capacidade estourada no PCP/);
    expect(aviso!.mensagem).toContain('Prensa — 3,98 turnos');
    expect(aviso!.mensagem).toContain('avaliação conjunta');
    expect(aviso!.link).toContain(avId);
    expect((await obterPcp.executar(avId)).estourosAvisadosAgora).toEqual([]);
  });

  it('o mesmo estouro não avisa de novo; resolvido e repetido, avisa outra vez com chave nova', async () => {
    await pcp([ESTOURADA]);
    await pcp([ESTOURADA]);
    expect(notificador.enviadas).toHaveLength(1);
    await pcp([FOLGADA]);
    relogio.instante = new Date(relogio.instante.getTime() + 60_000);
    await pcp([ESTOURADA]);
    expect(notificador.enviadas).toHaveLength(2);
    expect(notificador.enviadas[0]!.chave).not.toBe(notificador.enviadas[1]!.chave);
  });

  it('se o aviso falhar, a gravação vale e o estouro volta a ser avisado no próximo salvamento', async () => {
    let falhar = true;
    const original = notificador.notificar.bind(notificador);
    notificador.notificar = async (notificacao) => {
      if (falhar) throw new Error('banco ocupado');
      return original(notificacao);
    };
    const salva = await pcp([ESTOURADA]);
    expect(salva.estourosAvisadosAgora).toEqual([]);
    expect((await obterPcp.executar(avId)).cargas).toHaveLength(1);
    falhar = false;
    await salvarPcp.executar({ avId, versaoEsperada: salva.versao, cargas: [ESTOURADA], custos: [] });
    expect(notificador.enviadas).toHaveLength(1);
  });

  it('máquina em aquisição na Eng. Processo fica fora do estouro, em qualquer operação', async () => {
    await processo([{ descricao: 'Furar', maquina: 'prensa', investimentos: { maquina: { valor: 250_000 } } }]);
    const salva = await pcp([ESTOURADA]);
    expect(salva.estourosAvisadosAgora).toEqual([]);
    expect(notificador.enviadas).toHaveLength(0);
  });

  it('a eficiência da Eng. Processo entra na conta', async () => {
    const linha = { ...ESTOURADA, cargaAtualPecas: 10_000, eficiencia: null };
    await processo([{ descricao: 'Estampar', maquina: 'Prensa', eficiencia: 100 }]);
    await pcp([linha]);
    expect(notificador.enviadas).toHaveLength(0);
    await processo([{ descricao: 'Estampar', maquina: 'Prensa', eficiencia: 50 }]);
    await pcp([linha]);
    expect(notificador.enviadas).toHaveLength(1);
  });

  it('sem eficiência no PCP nem na Eng. Processo, a conta usa o padrão de 65%', async () => {
    // (10.000 + 40.000) ÷ (100 × 65% × 8 × 22) = 4,37 turnos; a 100% seriam 2,84.
    await pcp([{ ...ESTOURADA, cargaAtualPecas: 10_000, eficiencia: null }]);
    expect(notificador.enviadas).toHaveLength(1);
    expect(notificador.enviadas[0]!.mensagem).toContain('Prensa — 4,37 turnos');
  });

  it('eficiência própria do PCP prevalece sobre a da Eng. Processo', async () => {
    await processo([{ descricao: 'Estampar', maquina: 'Prensa', eficiencia: 50 }]);
    await pcp([{ ...ESTOURADA, cargaAtualPecas: 10_000, eficiencia: 100 }]);
    expect(notificador.enviadas).toHaveLength(0);
  });

  it('sem volume anual não há estouro nem erro', async () => {
    const avs = new RepositorioAvsSqlite(db);
    const consulta: ConsultaDeUsuarios = {
      usuarioAtual: () => ({ id: 'u1', nome: 'Erico', perfil: 'administrador' }),
      listarAtivos: async () => [{ id: 'u1', nome: 'Erico' }],
      obterPerfilGlobal: async () => 'administrador',
    };
    const autorizacao = new AutorizacaoAv(consulta, new RepositorioPerfisAvSqlite(db));
    await new AtualizarComercial(avs, autorizacao, consulta).executar({ avId, volumeAnual: null });
    const salva = await pcp([{ ...ESTOURADA, cargaAtualPecas: 1_000_000 }]);
    expect(salva.estourosAvisadosAgora).toEqual([]);
    expect(notificador.enviadas).toHaveLength(0);
  });
});
