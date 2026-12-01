/** "Esqueci minha senha" por código (migração 0060), fechamento automático por versão publicada e trava do banco. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ObterEstadoDaAtualizacao } from '../../electron/modulos/atualizacao/aplicacao/casos-de-uso';
import { QuadroDaAtualizacaoEmArquivo } from '../../electron/modulos/atualizacao/infraestrutura/quadro-da-atualizacao-em-arquivo';
import {
  mascararEmail,
  RedefinirPorCodigo,
  SolicitarCodigoDeRedefinicao,
} from '../../electron/modulos/usuarios/aplicacao/casos-de-uso/redefinir-por-codigo';
import { Entrar } from '../../electron/modulos/usuarios/aplicacao/casos-de-uso/entrar';
import { Sessao } from '../../electron/modulos/usuarios/aplicacao/sessao';
import { HashDeSenhaScrypt } from '../../electron/modulos/usuarios/infraestrutura/hash-de-senha-scrypt';
import { gerarCodigoDeSeisDigitos } from '../../electron/modulos/usuarios/infraestrutura/gerador-de-codigo';
import { RepositorioCodigosSqlite } from '../../electron/modulos/usuarios/infraestrutura/repositorio-codigos-sqlite';
import { RepositorioUsuariosSqlite } from '../../electron/modulos/usuarios/infraestrutura/repositorio-usuarios-sqlite';
import { abrirConexao, type BancoDeDados } from '../../electron/nucleo/infraestrutura/banco/conexao-sqlite';
import { bancoMaisNovoQueOApp, executarMigracoes } from '../../electron/nucleo/infraestrutura/banco/migrador';
import { MIGRACOES } from '../../electron/nucleo/infraestrutura/banco/migracoes';
import { GeradorDeIdSequencial, RelogioFixo } from '../dubles/dubles';

describe('esqueci minha senha', () => {
  let db: BancoDeDados;
  let relogio: RelogioFixo;
  let enviados: { para: string; codigo: string }[];
  const hash = new HashDeSenhaScrypt();

  beforeEach(() => {
    db = abrirConexao(':memory:');
    executarMigracoes(db, MIGRACOES);
    relogio = new RelogioFixo(new Date('2026-12-01T12:00:00Z'));
    enviados = [];
    db.prepare("UPDATE usuarios SET email = 'leandro.cruz@ferkoda.com', precisa_definir_senha = 0 WHERE login = 'leandro.cruz'").run();
  });
  afterEach(() => db.close());

  const casos = () => {
    const usuarios = new RepositorioUsuariosSqlite(db);
    const codigos = new RepositorioCodigosSqlite(db);
    const sessao = new Sessao();
    const enviador = {
      enviar: async (para: string, _nome: string, codigo: string) => {
        enviados.push({ para, codigo });
        return true;
      },
    };
    return {
      sessao,
      solicitar: new SolicitarCodigoDeRedefinicao(usuarios, codigos, hash, relogio, () => enviador, gerarCodigoDeSeisDigitos),
      redefinir: new RedefinirPorCodigo(usuarios, codigos, hash, sessao, relogio),
      entrar: new Entrar(usuarios, hash, sessao, relogio),
    };
  };

  it('envia o código ao e-mail cadastrado, cria o PIN novo e entra', async () => {
    const { solicitar, redefinir, sessao, entrar } = casos();
    expect(await solicitar.executar({ login: 'Leandro.Cruz' })).toEqual({ emailMascarado: 'l***@ferkoda.com' });
    expect(enviados).toHaveLength(1);
    const codigo = enviados[0]?.codigo ?? '';
    expect(codigo).toMatch(/^\d{6}$/);
    // Só o hash fica no banco.
    expect(db.prepare('SELECT codigo_hash FROM codigos_redefinicao').pluck().get()).not.toBe(codigo);

    await redefinir.executar({ login: 'leandro.cruz', codigo, senha: '4321' });
    expect(sessao.usuarioAtual?.login).toBe('leandro.cruz');
    // Uso único; o PIN novo vale no login.
    expect(db.prepare('SELECT COUNT(*) FROM codigos_redefinicao').pluck().get()).toBe(0);
    await expect(entrar.executar({ login: 'leandro.cruz', senha: '4321' })).resolves.toBeTruthy();
  });

  it('recusa código errado, depois de 5 tentativas e vencido', async () => {
    const { solicitar, redefinir } = casos();
    await solicitar.executar({ login: 'leandro.cruz' });
    const certo = enviados[0]?.codigo ?? '';
    const errado = certo === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) {
      await expect(redefinir.executar({ login: 'leandro.cruz', codigo: errado, senha: '4321' })).rejects.toThrow(/Código incorreto/);
    }
    await expect(redefinir.executar({ login: 'leandro.cruz', codigo: certo, senha: '4321' })).rejects.toThrow(/Código incorreto/);

    relogio.instante = new Date('2026-12-01T12:02:00Z');
    await solicitar.executar({ login: 'leandro.cruz' });
    relogio.instante = new Date('2026-12-01T12:20:00Z');
    await expect(
      redefinir.executar({ login: 'leandro.cruz', codigo: enviados[1]?.codigo ?? '', senha: '4321' }),
    ).rejects.toThrow(/vencido/);
  });

  it('sem e-mail orienta procurar o administrador; pedidos seguidos esperam 1 minuto', async () => {
    const { solicitar } = casos();
    db.prepare("UPDATE usuarios SET email = NULL WHERE login = 'leandro.cruz'").run();
    await expect(solicitar.executar({ login: 'leandro.cruz' })).rejects.toThrow(/não tem e-mail/);
    db.prepare("UPDATE usuarios SET email = 'leandro.cruz@ferkoda.com' WHERE login = 'leandro.cruz'").run();
    await solicitar.executar({ login: 'leandro.cruz' });
    await expect(solicitar.executar({ login: 'leandro.cruz' })).rejects.toThrow(/Aguarde 1 minuto/);
  });

  it('mascara o e-mail', () => {
    expect(mascararEmail('erico@ferkoda.com')).toBe('e***@ferkoda.com');
  });
});

describe('versão publicada e trava do banco', () => {
  let pasta: string;
  const relogio = new RelogioFixo(new Date('2026-12-01T12:00:00Z'));
  beforeEach(() => {
    pasta = mkdtempSync(path.join(tmpdir(), 'versao-publicada-'));
  });
  afterEach(() => rmSync(pasta, { recursive: true, force: true }));

  const estado = (versao: string, bancoMaisNovo = false) =>
    new ObterEstadoDaAtualizacao({
      quadro: new QuadroDaAtualizacaoEmArquivo(pasta),
      esteApp: { instanciaId: 'a1', computador: 'PC', usuarioDoWindows: 'x', versao, modo: 'normal', desde: relogio.agora() },
      logado: { nomeDoUsuarioAtual: () => 'Leandro', ehAdministrador: () => false },
      relogio,
      geradorDeId: new GeradorDeIdSequencial('id'),
      bancoMaisNovo: () => bancoMaisNovo,
    }).executar();

  const publicar = (versao: string, quando: string) => {
    mkdirSync(path.join(pasta, 'controle-de-atualizacao'), { recursive: true });
    writeFileSync(path.join(pasta, 'controle-de-atualizacao', 'versao-publicada.json'), JSON.stringify({ versao, publicadaEm: quando }));
  };

  it('versão mais nova publicada vira contagem regressiva de 5 min nos apps antigos', async () => {
    publicar('0.13.0', '2026-12-01T11:58:00.000Z');
    expect(await estado('0.12.0')).toMatchObject({ fase: 'aviso', fecharEm: '2026-12-01T12:03:00.000Z' });
    expect((await estado('0.13.0')).fase).toBe('normal');
    publicar('0.13.0', '2026-12-01T11:50:00.000Z');
    expect((await estado('0.12.0')).fase).toBe('bloqueado');
  });

  it('banco atualizado por versão mais nova bloqueia na hora', async () => {
    expect((await estado('0.13.0', true)).fase).toBe('bloqueado');
  });

  it('detecta banco com migração desconhecida', () => {
    const db = abrirConexao(':memory:');
    executarMigracoes(db, MIGRACOES);
    expect(bancoMaisNovoQueOApp(db, MIGRACOES)).toBe(false);
    expect(bancoMaisNovoQueOApp(db, MIGRACOES.slice(0, -1))).toBe(true);
    db.close();
  });
});
