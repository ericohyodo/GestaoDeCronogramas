/** Notificações internas (sino): entrega, caixa do usuário logado e marcação de lidas. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ListarNotificacoes,
  MarcarNotificacaoLida,
  MarcarTodasNotificacoesLidas,
  NotificadorInterno,
  ObterCaixaDeNotificacoes,
} from '../../electron/modulos/notificacoes/aplicacao/casos-de-uso';
import { RepositorioNotificacoesSqlite } from '../../electron/modulos/notificacoes/infraestrutura/repositorio-notificacoes-sqlite';
import { Usuario } from '../../electron/modulos/usuarios/dominio/usuario';
import { RepositorioUsuariosSqlite } from '../../electron/modulos/usuarios/infraestrutura/repositorio-usuarios-sqlite';
import { abrirConexao, type BancoDeDados } from '../../electron/nucleo/infraestrutura/banco/conexao-sqlite';
import { executarMigracoes } from '../../electron/nucleo/infraestrutura/banco/migrador';
import { MIGRACOES } from '../dubles/migracoes-de-teste';
import { GeradorDeIdSequencial, RelogioFixo } from '../dubles/dubles';

describe('notificações', () => {
  let db: BancoDeDados;
  let logado: string | null;
  let notificador: NotificadorInterno;
  let repositorio: RepositorioNotificacoesSqlite;
  const relogio = new RelogioFixo();

  beforeEach(async () => {
    db = abrirConexao(':memory:');
    executarMigracoes(db, MIGRACOES);
    for (const id of ['a', 'b', 'c']) {
      await new RepositorioUsuariosSqlite(db).salvar(
        Usuario.criar({ id, nome: id, login: `login-${id}`, senhaHash: 'h', perfil: 'usuario', agora: relogio.agora() }),
      );
    }
    repositorio = new RepositorioNotificacoesSqlite(db);
    notificador = new NotificadorInterno(repositorio, relogio, new GeradorDeIdSequencial('n'));
    logado = 'b';
  });

  afterEach(() => db.close());

  it('entrega sem repetir, sem o autor e ignorando usuário inexistente', async () => {
    await notificador.notificar({
      usuarioIds: ['a', 'b', 'b', null, 'nao-existe'],
      excetoUsuarioId: 'a',
      tipo: 'sd.aberta',
      titulo: 'SD 26-001 aguarda o aceite',
      mensagem: 'x'.repeat(900),
      link: '/sds/detalhe/?id=1',
    });
    const linhas = db.prepare('SELECT usuario_id, mensagem FROM notificacoes').all() as {
      usuario_id: string;
      mensagem: string;
    }[];
    expect(linhas.map((l) => l.usuario_id)).toEqual(['b']);
    expect(linhas[0]!.mensagem.length).toBeLessThanOrEqual(500);
  });

  it('cada usuário vê e marca só as próprias notificações', async () => {
    await notificador.notificar({ usuarioIds: ['b', 'c'], tipo: 't', titulo: 'Um', mensagem: 'm' });
    await notificador.notificar({ usuarioIds: ['b'], tipo: 't', titulo: 'Dois', mensagem: 'm' });
    const quem = { usuarioAtualId: () => logado };

    const caixa = await new ObterCaixaDeNotificacoes(repositorio, quem, relogio).executar();
    expect(caixa.naoLidas).toBe(2);

    const deC = db.prepare("SELECT id FROM notificacoes WHERE usuario_id = 'c'").pluck().get() as string;
    expect((await new MarcarNotificacaoLida(repositorio, quem, relogio).executar(deC)).naoLidas).toBe(2);

    expect((await new MarcarTodasNotificacoesLidas(repositorio, quem, relogio).executar()).naoLidas).toBe(0);
    logado = 'c';
    expect((await new ObterCaixaDeNotificacoes(repositorio, quem, relogio).executar()).naoLidas).toBe(1);
    logado = null;
    await expect(new ObterCaixaDeNotificacoes(repositorio, quem, relogio).executar()).rejects.toThrow(/login/);
  });

  it('filtra o histórico por dia local, assunto, situação e texto, só nas do usuário', async () => {
    const inserir = db.prepare(
      "INSERT INTO notificacoes (id, usuario_id, tipo, titulo, mensagem, link, criada_em, lida_em) VALUES (?, ?, ?, ?, ?, NULL, ?, ?)",
    );
    const as = (dia: number, hora: number) => new Date(2026, 11, dia, hora, 30).toISOString();
    inserir.run('n1', 'b', 'av.designado', 'AV 26-041', 'Electrolux', as(20, 23), as(21, 8));
    inserir.run('n2', 'b', 'av.area_vencendo', 'AV 26-042', '100% da área', as(21, 0), null);
    inserir.run('n3', 'b', 'reporte.novo', 'Reporte 7', 'erro', as(22, 9), null);
    inserir.run('n4', 'c', 'av.designado', 'AV 26-041', 'de outra pessoa', as(21, 9), null);
    const listar = async (filtro: Parameters<ListarNotificacoes['executar']>[0]) => {
      const { itens, total } = await new ListarNotificacoes(repositorio, { usuarioAtualId: () => logado }, relogio).executar(filtro);
      return [itens.map((item) => item.id).join(), total];
    };
    expect(await listar({})).toEqual(['n3,n2,n1', 3]);
    expect(await listar({ limite: 1 })).toEqual(['n3', 3]);
    expect(await listar({ de: '2026-12-21', ate: '2026-12-21' })).toEqual(['n2', 1]);
    expect(await listar({ ate: '2026-12-20' })).toEqual(['n1', 1]);
    expect(await listar({ categoria: 'prazo' })).toEqual(['n2', 1]);
    expect(await listar({ categoria: 'outros' })).toEqual(['n3', 1]);
    expect(await listar({ situacao: 'lidas' })).toEqual(['n1', 1]);
    expect(await listar({ texto: 'electrolux' })).toEqual(['n1', 1]);
    expect(await listar({ texto: '%' })).toEqual(['n2', 1]); // caractere digitado, não curinga
  });
});
