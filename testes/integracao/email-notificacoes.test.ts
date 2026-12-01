/** Fase D (0.13.0): avisos por e-mail agrupados em 30 min, resumo diário das 7h00 e modelos ligáveis. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EnfileirarEmail, SalvarConfiguracaoEmail } from '../../electron/modulos/email/aplicacao/casos-de-uso';
import { emailDeAvisos, emailResumoDiario, type PendenciasDoUsuario } from '../../electron/modulos/email/aplicacao/modelos';
import {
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
  let eventos: FilaDeEventosSqlite;
  let modelos: ModelosAtivosSqlite;
  let configuracao: ConfiguracaoEmailSqlite;
  let enfileirar: EnfileirarEmail;
  const ids = new GeradorDeIdSequencial('e');
  const contatos: ContatosDosUsuarios = {
    contato: async (id) =>
      ({
        u1: { nome: 'Leandro Cruz', email: 'leandro@ferkoda.com', ativo: true },
        u2: { nome: 'Sem Email', email: null, ativo: true },
      })[id] ?? null,
  };
  const saida = () =>
    db.prepare('SELECT tipo, para, assunto, corpo_html AS html FROM email_saida ORDER BY criado_em').all() as {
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
    eventos = new FilaDeEventosSqlite(db);
    modelos = new ModelosAtivosSqlite(db);
    configuracao = new ConfiguracaoEmailSqlite(db);
    const fila = new FilaEmailSqlite(db);
    await new SalvarConfiguracaoEmail(configuracao, fila).executar({
      ativo: true, servidor: 'smtp.exemplo.com', porta: 587, seguranca: 'starttls', remetente: 'app@exemplo.com',
      nomeRemetente: 'Gestão', usuario: '', senha: '',
    });
    enfileirar = new EnfileirarEmail(fila, relogio, ids);
  });

  afterEach(() => db.close());

  const registrar = () => new RegistrarEventoDeEmail(eventos, modelos, relogio, ids);
  const processar = () => new ProcessarAvisosPorEmail(configuracao, eventos, contatos, enfileirar, relogio, ids);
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
    expect(email).toMatchObject({ tipo: 'avisos', para: 'leandro@ferkoda.com', assunto: '2 avisos — Gestão de Novos Desenvolvimentos' });
    expect(email?.html).toContain('Prazo em atraso');
    expect(email?.html).toContain('Novas atribuições');
    // Já reservado: não sai de novo.
    avancar(60);
    expect(await processar().executar()).toBe(0);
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
    const resumo = (instancia: string) => new EnviarResumoDiario(configuracao, modelos, eventos, fonte, contatos, enfileirar, relogio, instancia);

    relogio.instante = new Date(2026, 11, 7, 6, 59);
    expect(await resumo('pc1').executar()).toBe(0);
    relogio.instante = new Date(2026, 11, 7, 7, 0);
    expect(await resumo('pc1').executar()).toBe(1); // u2 não tem e-mail
    expect(await resumo('pc2').executar()).toBe(0); // outro PC no mesmo dia
    relogio.instante = new Date(2026, 11, 12, 8, 0); // sábado
    expect(await resumo('pc1').executar()).toBe(0);
    expect(saida()[0]).toMatchObject({ tipo: 'resumo_diario', assunto: 'Suas pendências de 07/12/2026 — 1 atrasada' });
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
