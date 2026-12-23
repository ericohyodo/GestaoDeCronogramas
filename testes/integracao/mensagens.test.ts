/** Chat entre usuários: privacidade, AV citada, prints na pasta Chat, leitura e aviso por e-mail. */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { EnviarMensagemEntrada } from '../../contratos/mensagens.contrato';
import { ObterPastaDoChat } from '../../electron/modulos/avs/aplicacao/casos-de-uso/pasta-da-av';
import { GerenciadorDePastasFs, RepositorioConfigPastaDasAvsSqlite } from '../../electron/modulos/avs/infraestrutura/pastas-fs';
import { RepositorioAvsSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-avs-sqlite';
import {
  type DependenciasMensagens,
  EnviarMensagem,
  MarcarConversaLida,
  ObterCaixaDeMensagens,
  ObterConversa,
  ObterImagemDaMensagem,
  ReservarNaoLidasParaEmail,
} from '../../electron/modulos/mensagens/aplicacao/casos-de-uso';
import { ArmazenamentoDePrintsFs } from '../../electron/modulos/mensagens/infraestrutura/prints-fs';
import { RepositorioMensagensSqlite } from '../../electron/modulos/mensagens/infraestrutura/repositorio-mensagens-sqlite';
import { abrirConexao, type BancoDeDados } from '../../electron/nucleo/infraestrutura/banco/conexao-sqlite';
import { executarMigracoes } from '../../electron/nucleo/infraestrutura/banco/migrador';
import { codificadorBase64Node } from '../../electron/nucleo/infraestrutura/codificador-base64-node';
import { GeradorDeIdSequencial, RelogioFixo } from '../dubles/dubles';
import { MIGRACOES } from '../dubles/migracoes-de-teste';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]).toString('base64');

describe('mensagens entre usuários', () => {
  let db: BancoDeDados;
  let raiz: string;
  let relogio: RelogioFixo;
  let logado: string | null;
  let deps: DependenciasMensagens;
  const PESSOAS: Record<string, { nome: string; ativo: boolean }> = {
    ana: { nome: 'Ana', ativo: true },
    bia: { nome: 'Bia', ativo: true },
    caio: { nome: 'Caio', ativo: true },
    davi: { nome: 'Davi', ativo: false },
  };

  beforeEach(async () => {
    db = abrirConexao(':memory:');
    executarMigracoes(db, MIGRACOES);
    for (const [id, { nome, ativo }] of Object.entries(PESSOAS)) {
      db.prepare(
        "INSERT INTO usuarios (id, nome, login, senha_hash, perfil, ativo, criado_em, atualizado_em) VALUES (?, ?, ?, 'h', 'usuario', ?, 'x', 'x')",
      ).run(id, nome, id, ativo ? 1 : 0);
    }
    raiz = mkdtempSync(path.join(tmpdir(), 'chat-'));
    mkdirSync(path.join(raiz, 'AV 26-041'));
    db.prepare(
      "INSERT INTO av (id, numero, sequencial, ano, descricao, criado_em, pasta) VALUES ('av1', 'AV 26-041', 41, 2026, 'Suporte', '2026-12-01T10:00:00.000Z', ?)",
    ).run(path.join(raiz, 'AV 26-041'));

    relogio = new RelogioFixo(new Date(2026, 11, 23, 8, 10));
    logado = 'ana';
    const avs = new RepositorioAvsSqlite(db);
    const config = new RepositorioConfigPastaDasAvsSqlite(db);
    const pastaDoChat = new ObterPastaDoChat({ avs, config, pastas: new GerenciadorDePastasFs() });
    deps = {
      repositorio: new RepositorioMensagensSqlite(db),
      pessoas: {
        usuarioAtual: () => (logado ? { id: logado, nome: PESSOAS[logado]!.nome } : null),
        listarAtivos: async () =>
          Object.entries(PESSOAS).flatMap(([id, { nome, ativo }]) => (ativo ? [{ id, nome }] : [])),
        contato: async (id) => PESSOAS[id] ?? null,
      },
      avs: {
        numeroDaAv: async (id) => (await avs.obterPorId(id))?.numero ?? null,
        pastaDoChat: (id) => pastaDoChat.executar(id),
      },
      prints: new ArmazenamentoDePrintsFs(),
      base64: codificadorBase64Node,
      relogio,
      geradorDeId: new GeradorDeIdSequencial('m'),
    };
  });

  afterEach(() => {
    db.close();
    rmSync(raiz, { recursive: true, force: true });
  });

  const enviar = (de: string, para: string, extra: Partial<EnviarMensagemEntrada> = {}) => {
    logado = de;
    return new EnviarMensagem(deps).executar({ destinatarioId: para, texto: 'oi', imagens: [], ...extra });
  };
  const conversa = (de: string, com: string, limite?: number) => {
    logado = de;
    return new ObterConversa(deps).executar({ contatoId: com, limite });
  };
  const caixa = (de: string) => {
    logado = de;
    return new ObterCaixaDeMensagens(deps).executar();
  };
  const avancar = (minutos: number) => {
    relogio.instante = new Date(relogio.instante.getTime() + minutos * 60_000);
  };

  it('só os dois participantes veem a conversa e os prints', async () => {
    const enviada = await enviar('ana', 'bia', { texto: ' segue o print ', avId: 'av1', imagens: [{ nomeArquivo: 'tela.png', base64: PNG }] });
    expect(enviada).toMatchObject({ minha: true, texto: 'segue o print', av: { id: 'av1', numero: 'AV 26-041' }, lidaEm: null });

    expect((await conversa('bia', 'ana')).mensagens).toMatchObject([{ minha: false, texto: 'segue o print' }]);
    expect((await conversa('caio', 'ana')).mensagens).toEqual([]);
    expect((await caixa('caio')).contatos.every((contato) => contato.ultima === null)).toBe(true);

    const imagemId = enviada.imagens[0]!.id;
    logado = 'bia';
    expect((await new ObterImagemDaMensagem(deps).executar(imagemId)).base64).toBe(PNG);
    logado = 'caio';
    await expect(new ObterImagemDaMensagem(deps).executar(imagemId)).rejects.toThrow(/não encontrad/i);
    logado = null;
    await expect(new ObterCaixaDeMensagens(deps).executar()).rejects.toThrow(/login/);
  });

  it('grava os prints em Chat: na pasta da AV citada ou na raiz das AVs, sem sobrescrever', async () => {
    const imagens = [1, 2].map(() => ({ nomeArquivo: 'tela.png', base64: PNG }));
    await enviar('ana', 'bia', { avId: 'av1', imagens });
    expect(readdirSync(path.join(raiz, 'AV 26-041', 'Chat')).sort()).toEqual([
      '2026-12-23 08h10 - Ana - tela (2).png',
      '2026-12-23 08h10 - Ana - tela.png',
    ]);
    // Sem AV e sem raiz configurada: recusa clara, mas o texto sozinho passa.
    await expect(enviar('ana', 'bia', { imagens })).rejects.toThrow(/administrador precisa definir/);
    await enviar('ana', 'bia');
    await new RepositorioConfigPastaDasAvsSqlite(db).salvar({ pastaRaiz: raiz }, 'ana', relogio.agora());
    await enviar('ana', 'bia', { imagens });
    expect(readdirSync(path.join(raiz, 'Chat'))).toHaveLength(2);
  });

  it('pasta da AV fora de alcance: recusa sem trocar a pasta registrada', async () => {
    await new RepositorioConfigPastaDasAvsSqlite(db).salvar({ pastaRaiz: raiz }, 'ana', relogio.agora());
    rmSync(path.join(raiz, 'AV 26-041'), { recursive: true });
    await expect(enviar('ana', 'bia', { avId: 'av1', imagens: [{ nomeArquivo: 'a.png', base64: PNG }] })).rejects.toThrow(/não está acessível/);
    expect(db.prepare("SELECT pasta FROM av WHERE id = 'av1'").pluck().get()).toBe(path.join(raiz, 'AV 26-041'));
  });

  it('se a mensagem não for gravada, o print não fica solto na pasta', async () => {
    deps.repositorio.inserir = async () => {
      throw new Error('banco ocupado');
    };
    await expect(enviar('ana', 'bia', { avId: 'av1', imagens: [{ nomeArquivo: 'a.png', base64: PNG }] })).rejects.toThrow('banco ocupado');
    expect(readdirSync(path.join(raiz, 'AV 26-041', 'Chat'))).toEqual([]);
  });

  it('recusa mensagem vazia, para si, para conta inativa, AV inexistente e arquivo que não é imagem', async () => {
    await expect(enviar('ana', 'bia', { texto: '  ' })).rejects.toThrow(/Escreva/);
    await expect(enviar('ana', 'bia', { texto: 'x'.repeat(2001) })).rejects.toThrow(/2000/);
    await expect(enviar('ana', 'ana')).rejects.toThrow(/outra pessoa/);
    await expect(enviar('ana', 'davi')).rejects.toThrow(/não está ativa/);
    await expect(enviar('ana', 'bia', { avId: 'nao-existe' })).rejects.toThrow(/AV/);
    const exe = [{ nomeArquivo: 'foto.png', base64: Buffer.from('MZ programa').toString('base64') }];
    await expect(enviar('ana', 'bia', { avId: 'av1', imagens: exe })).rejects.toThrow(/não é uma imagem/);
    expect(existsSync(path.join(raiz, 'AV 26-041', 'Chat'))).toBe(false);
    expect(db.prepare('SELECT COUNT(*) FROM mensagens').pluck().get()).toBe(0);
  });

  it('conta não lidas, marca até o instante mostrado e pagina a conversa', async () => {
    const primeira = await enviar('ana', 'bia', { texto: '1' });
    avancar(1);
    await enviar('ana', 'bia', { texto: '2' });
    await enviar('caio', 'bia', { texto: '3' });

    const daBia = await caixa('bia');
    expect(daBia.naoLidas).toBe(3);
    expect(daBia.contatos.map(({ nome, naoLidas }) => [nome, naoLidas])).toEqual([['Caio', 1], ['Ana', 2]]);
    expect((await caixa('ana')).naoLidas).toBe(0);

    logado = 'bia';
    await new MarcarConversaLida(deps).executar({ contatoId: 'ana', ate: primeira.criadaEm });
    expect((await caixa('bia')).naoLidas).toBe(2);
    expect((await conversa('ana', 'bia')).mensagens.map((m) => m.lidaEm !== null)).toEqual([true, false]);

    const ultima = await conversa('ana', 'bia', 1);
    expect(ultima).toMatchObject({ temAnteriores: true, mensagens: [{ texto: '2' }] });
  });

  it('e-mail: só o que passou de 30 min sem leitura, uma vez, e nada com mais de 7 dias', async () => {
    const reservar = () => new ReservarNaoLidasParaEmail(deps).executar();
    await enviar('ana', 'bia');
    await enviar('ana', 'bia');
    await enviar('caio', 'bia');
    const lida = await enviar('bia', 'ana');
    logado = 'ana';
    await new MarcarConversaLida(deps).executar({ contatoId: 'bia', ate: lida.criadaEm });

    avancar(29);
    expect(await reservar()).toEqual([]);
    avancar(2);
    expect(await reservar()).toEqual([
      { destinatarioId: 'bia', remetentes: [{ remetenteId: 'ana', quantas: 2 }, { remetenteId: 'caio', quantas: 1 }] },
    ]);
    expect(await reservar()).toEqual([]);

    await enviar('ana', 'caio');
    avancar(8 * 24 * 60);
    expect(await reservar()).toEqual([]);
  });

  it('AV apagada: a mensagem continua dizendo de qual AV falava', async () => {
    await enviar('ana', 'bia', { avId: 'av1' });
    db.prepare("DELETE FROM av WHERE id = 'av1'").run();
    expect((await conversa('bia', 'ana')).mensagens[0]!.av).toEqual({ id: null, numero: 'AV 26-041' });
  });
});
