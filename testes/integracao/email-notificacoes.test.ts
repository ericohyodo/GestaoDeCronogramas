/** Fase D (0.13.0): avisos por e-mail agrupados em 30 min, resumo diário das 7h00 e modelos ligáveis.
 *  0.13.4: AV e Projetos em filas, e-mails e logs separados. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EnfileirarEmail, ListarLogDeEmails, ObterEmailDoLog, SalvarConfiguracaoEmail } from '../../electron/modulos/email/aplicacao/casos-de-uso';
import { emailDeAvisos, emailResumoDiario, type PendenciasDoUsuario } from '../../electron/modulos/email/aplicacao/modelos';
import {
  AvisarMensagensNaoLidas,
  type ContatosDosUsuarios,
  EnviarResumoDiario,
  ProcessarAvisosPorEmail,
  RegistrarEventoDeEmail,
} from '../../electron/modulos/email/aplicacao/notificacoes-por-email';
import { situacaoNoDia } from '../../electron/modulos/avs/aplicacao/pendencias-do-dia';
import { ConfiguracaoEmailSqlite } from '../../electron/modulos/email/infraestrutura/configuracao-email-sqlite';
import { FilaDeEventosSqlite, ModelosAtivosSqlite } from '../../electron/modulos/email/infraestrutura/fila-eventos-sqlite';
import { FilaEmailSqlite } from '../../electron/modulos/email/infraestrutura/fila-email-sqlite';
import { abrirConexao, type BancoDeDados } from '../../electron/nucleo/infraestrutura/banco/conexao-sqlite';
import { executarMigracoes } from '../../electron/nucleo/infraestrutura/banco/migrador';
import { GeradorDeIdSequencial, RelogioFixo } from '../dubles/dubles';
import { MIGRACOES } from '../dubles/migracoes-de-teste';

describe('notificações por e-mail', () => {
  let db: BancoDeDados;
  let relogio: RelogioFixo;
  let eventos: Record<'av' | 'projetos', FilaDeEventosSqlite>;
  let filas: Record<'av' | 'projetos', FilaEmailSqlite>;
  let modelos: ModelosAtivosSqlite;
  let configuracao: ConfiguracaoEmailSqlite;
  let enfileirar: Record<'av' | 'projetos', EnfileirarEmail>;
  const ids = new GeradorDeIdSequencial('e');
  const contatos: ContatosDosUsuarios = {
    contato: async (id) =>
      ({
        u1: { nome: 'Leandro Cruz', email: 'leandro@ferkoda.com', ativo: true },
        u2: { nome: 'Sem Email', email: null, ativo: true },
      })[id] ?? null,
  };
  const saida = (tabela = 'email_saida_av') =>
    db.prepare(`SELECT tipo, para, assunto, corpo_html AS html FROM ${tabela} ORDER BY criado_em`).all() as {
      tipo: string;
      para: string;
      assunto: string;
      html: string;
    }[];

  beforeEach(async () => {
    db = abrirConexao(':memory:');
    executarMigracoes(db, MIGRACOES);
    for (const id of ['u1', 'u2']) {
      db.prepare(
        "INSERT INTO usuarios (id, nome, login, senha_hash, perfil, ativo, criado_em, atualizado_em) VALUES (?, ?, ?, 'h', 'usuario', 1, 'x', 'x')",
      ).run(id, id, id);
    }
    // Segunda-feira, 07/12/2026, 10h00 (hora local).
    relogio = new RelogioFixo(new Date(2026, 11, 7, 10, 0));
    eventos = { av: new FilaDeEventosSqlite(db, 'av'), projetos: new FilaDeEventosSqlite(db, 'projetos') };
    modelos = new ModelosAtivosSqlite(db);
    configuracao = new ConfiguracaoEmailSqlite(db);
    filas = { av: new FilaEmailSqlite(db, 'av'), projetos: new FilaEmailSqlite(db, 'projetos') };
    await new SalvarConfiguracaoEmail(configuracao, filas.av).executar({
      ativo: true, servidor: 'smtp.exemplo.com', porta: 587, seguranca: 'starttls', remetente: 'app@exemplo.com',
      nomeRemetente: 'Gestão', usuario: '', senha: '',
    });
    enfileirar = { av: new EnfileirarEmail(filas.av, relogio, ids), projetos: new EnfileirarEmail(filas.projetos, relogio, ids) };
  });

  afterEach(() => db.close());

  const registrar = () => new RegistrarEventoDeEmail(eventos, modelos, relogio, ids);
  const processar = (segmento: 'av' | 'projetos' = 'av') =>
    new ProcessarAvisosPorEmail(segmento, configuracao, eventos[segmento], contatos, enfileirar[segmento], relogio, ids);
  const avancar = (minutos: number) => {
    relogio.instante = new Date(relogio.instante.getTime() + minutos * 60_000);
  };

  it('junta os avisos de 30 min num e-mail, ignora tipos sem e-mail, repetidos e quem não tem e-mail', async () => {
    await registrar().executar({ tipo: 'av.designado', titulo: 'Você é responsável por Eng. Processo na AV 26-041', mensagem: 'ACME' }, ['u1', 'u2']);
    avancar(10);
    await registrar().executar({ tipo: 'av.area_atrasada', titulo: 'AV 26-036 atrasada', mensagem: 'Eng. Processo', chave: 'k1' }, ['u1']);
    await registrar().executar({ tipo: 'av.area_atrasada', titulo: 'AV 26-036 atrasada', mensagem: 'repetido', chave: 'k1' }, ['u1']);
    await registrar().executar({ tipo: 'sd.aberta', titulo: 'não vira e-mail', mensagem: '' }, ['u1']);

    avancar(15);
    expect(await processar().executar()).toBe(0); // 25 min: a janela ainda não fechou
    avancar(6);
    expect(await processar().executar()).toBe(1);
    const [email] = saida();
    expect(email).toMatchObject({ tipo: 'avisos', para: 'leandro@ferkoda.com', assunto: '[AVs] 2 avisos — Gestão de Novos Desenvolvimentos' });
    expect(email?.html).toContain('Prazo em atraso');
    expect(email?.html).toContain('Novas atribuições');
    // Já reservado: não sai de novo.
    avancar(60);
    expect(await processar().executar()).toBe(0);
  });

  it('mensagens não lidas do chat: um e-mail com quem escreveu e quantas, sem link nem texto', async () => {
    const avisar = new AvisarMensagensNaoLidas(configuracao, contatos, enfileirar.av, relogio);
    expect(await avisar.ativo()).toBe(true);
    expect(await avisar.executar('u2', [{ remetenteId: 'u1', quantas: 1 }])).toBe(false); // sem e-mail
    expect(await avisar.executar('u1', [{ remetenteId: 'u2', quantas: 2 }, { remetenteId: 'x', quantas: 1 }])).toBe(true);
    const [email] = saida();
    expect(email).toMatchObject({
      tipo: 'mensagens',
      para: 'leandro@ferkoda.com',
      assunto: '[Mensagens] 3 mensagens não lidas de 2 pessoas',
    });
    expect(email?.html).toContain('Sem Email');
    expect(email?.html).toContain('2 mensagens não lidas');
  });

  it('estouro de capacidade vira e-mail na seção "Alertas", antes das atribuições', async () => {
    await registrar().executar({ tipo: 'av.designado', titulo: 'Você é responsável pelo PCP', mensagem: 'ACME' }, ['u1']);
    await registrar().executar(
      { tipo: 'av.capacidade_estourada', titulo: '26-050: capacidade estourada no PCP', mensagem: 'Prensa — 3,98 turnos', chave: 'av1:t1' },
      ['u1'],
    );
    const evento = db.prepare("SELECT categoria FROM email_eventos_av WHERE tipo = 'av.capacidade_estourada'").get();
    expect(evento).toEqual({ categoria: 'alerta' });
    avancar(31);
    expect(await processar().executar()).toBe(1);
    const html = saida()[0]!.html;
    expect(html).toContain('Alertas');
    expect(html.indexOf('Alertas')).toBeLessThan(html.indexOf('Novas atribuições'));
    expect(html).toContain('Prensa — 3,98 turnos');
  });

  it('alerta de capacidade desliga junto com o modelo de atribuição', async () => {
    await modelos.salvar({ atribuicao: false, prazos: true, resumo_diario: true });
    await registrar().executar({ tipo: 'av.capacidade_estourada', titulo: 'x', mensagem: 'y', chave: 'k' }, ['u1']);
    expect(db.prepare('SELECT COUNT(*) AS n FROM email_eventos_av').get()).toEqual({ n: 0 });
  });

  it('modelo desligado não gera e-mail', async () => {
    await modelos.salvar({ atribuicao: false, prazos: true, resumo_diario: true });
    await registrar().executar({ tipo: 'av.designado', titulo: 'x', mensagem: 'y' }, ['u1']);
    avancar(31);
    expect(await processar().executar()).toBe(0);
  });

  it('resumo diário: dias úteis a partir das 7h00, uma vez por dia, só para quem tem pendência', async () => {
    const pendencias: PendenciasDoUsuario = {
      avs: [{ numero: 'AV 26-036', cliente: 'ACME', etapa: 'Engenharia de Processo', prazo: '2026-12-03', situacao: 'atrasada', dias: 4 }],
      tarefas: [],
      aprovacoes: [],
    };
    const fonte = { doDia: async () => new Map([['u1', pendencias], ['u2', pendencias]]) };
    const resumo = (instancia: string) =>
      new EnviarResumoDiario('av', configuracao, modelos, eventos.av, fonte, contatos, enfileirar.av, relogio, instancia);

    relogio.instante = new Date(2026, 11, 7, 6, 59);
    expect(await resumo('pc1').executar()).toBe(0);
    relogio.instante = new Date(2026, 11, 7, 7, 0);
    expect(await resumo('pc1').executar()).toBe(1); // u2 não tem e-mail
    expect(await resumo('pc2').executar()).toBe(0); // outro PC no mesmo dia
    relogio.instante = new Date(2026, 11, 12, 8, 0); // sábado
    expect(await resumo('pc1').executar()).toBe(0);
    expect(saida()[0]).toMatchObject({ tipo: 'resumo_diario', assunto: '[AVs] Suas pendências de 07/12/2026 — 1 atrasada' });
  });

  it('AV e Projetos saem em e-mails e tabelas separados', async () => {
    await registrar().executar({ tipo: 'av.designado', titulo: 'AV 26-041', mensagem: 'ACME' }, ['u1']);
    await registrar().executar({ tipo: 'tarefa.atribuida', titulo: 'Tarefa Ferramental', mensagem: 'Projeto X' }, ['u1']);
    avancar(31);
    expect(await processar('av').executar()).toBe(1);
    expect(await processar('projetos').executar()).toBe(1);
    expect(saida('email_saida_av').map((e) => e.assunto)).toEqual(['[AVs] AV 26-041']);
    expect(saida('email_saida_projetos').map((e) => e.assunto)).toEqual(['[Projetos] Tarefa Ferramental']);
  });

  it('resumo diário de cada segmento só mostra as pendências dele', async () => {
    const pendencias: PendenciasDoUsuario = {
      avs: [],
      tarefas: [{ projeto: 'Projeto X', titulo: 'Ferramental', fim: '2026-12-03', percentual: 40, situacao: 'atrasada', dias: 4 }],
      aprovacoes: [],
    };
    const fonte = { doDia: async () => new Map([['u1', pendencias]]) };
    relogio.instante = new Date(2026, 11, 7, 7, 0);
    const resumo = (segmento: 'av' | 'projetos') =>
      new EnviarResumoDiario(segmento, configuracao, modelos, eventos[segmento], fonte, contatos, enfileirar[segmento], relogio, 'pc1');
    expect(await resumo('av').executar()).toBe(0); // sem pendência de AV: não envia
    expect(await resumo('projetos').executar()).toBe(1);
    expect(saida('email_saida_projetos')[0]?.assunto).toMatch(/^\[Projetos\] Suas pendências/);
  });

  it('log: administrador vê todos; os demais só os próprios, e só do segmento pedido', async () => {
    await enfileirar.av.executar({ tipo: 'avisos', mensagem: { para: ['a@x.com'], copia: [], assunto: 'p/ u1', html: '<p>1</p>', texto: '1' }, usuarioId: 'u1' });
    await enfileirar.av.executar({ tipo: 'avisos', mensagem: { para: ['b@x.com'], copia: [], assunto: 'p/ u2', html: '<p>2</p>', texto: '2' }, usuarioId: 'u2' });
    await enfileirar.projetos.executar({ tipo: 'avisos', mensagem: { para: ['a@x.com'], copia: [], assunto: 'projeto', html: '<p>3</p>', texto: '3' }, usuarioId: 'u1' });
    let logado = { id: 'u1', administrador: false };
    const usuarios = { usuarioAtual: () => logado };
    const listar = new ListarLogDeEmails(filas, usuarios);
    expect((await listar.executar({ segmento: 'av' })).itens.map((e) => e.assunto)).toEqual(['p/ u1']);
    expect((await listar.executar({ segmento: 'projetos' })).itens.map((e) => e.assunto)).toEqual(['projeto']);
    const deU2 = (await filas.av.listar({ usuarioId: 'u2', limite: 10 })).itens[0]!;
    await expect(new ObterEmailDoLog(filas, usuarios).executar({ segmento: 'av', id: deU2.id })).rejects.toThrow(/não encontrado/);
    logado = { id: 'adm', administrador: true };
    expect((await listar.executar({ segmento: 'av' })).itens).toHaveLength(2);
    // Filtros: destinatário (endereço completo), assunto, tipo, situação e período.
    const filtrar = async (filtro: object) => (await listar.executar({ segmento: 'av', ...filtro })).itens.map((e) => e.assunto);
    expect((await listar.executar({ segmento: 'av' })).destinatarios).toEqual(['a@x.com', 'b@x.com']);
    expect(await filtrar({ para: 'b@x.com' })).toEqual(['p/ u2']);
    expect(await filtrar({ para: 'x.com' })).toEqual([]);
    expect(await filtrar({ texto: 'U1' })).toEqual(['p/ u1']);
    expect(await filtrar({ tipo: 'resumo_diario' })).toEqual([]);
    expect(await filtrar({ status: 'pendente' })).toHaveLength(2);
    const p = (n: number) => String(n).padStart(2, '0');
    const dia = `${relogio.instante.getFullYear()}-${p(relogio.instante.getMonth() + 1)}-${p(relogio.instante.getDate())}`;
    expect(await filtrar({ de: dia, ate: dia })).toHaveLength(2);
    expect(await filtrar({ ate: '2020-01-01' })).toEqual([]);
    expect((await listar.executar({ segmento: 'av', limite: 1 })).total).toBe(2);
    expect((await new ObterEmailDoLog(filas, usuarios).executar({ segmento: 'av', id: deU2.id })).html).toBe('<p>2</p>');
  });

  it('modelos escapam o texto vindo do banco', () => {
    const { html } = emailDeAvisos('Ana', [{ categoria: 'atribuicao', titulo: '<script>x</script>', mensagem: 'a & b' }], new Date());
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    const resumo = emailResumoDiario('Ana', { avs: [], tarefas: [], aprovacoes: [{ numero: '26-1', texto: '<b>' }] }, new Date());
    expect(resumo.html).toContain('&lt;b&gt;');
  });

  it('situação do prazo no dia', () => {
    expect(situacaoNoDia('2026-12-03', '2026-12-07')).toEqual({ situacao: 'atrasada', dias: 4 });
    expect(situacaoNoDia('2026-12-09', '2026-12-07')).toEqual({ situacao: 'vencendo', dias: 2 });
    expect(situacaoNoDia('2026-12-20', '2026-12-07').situacao).toBe('no_prazo');
    expect(situacaoNoDia(null, '2026-12-07').situacao).toBe('no_prazo');
  });
});
