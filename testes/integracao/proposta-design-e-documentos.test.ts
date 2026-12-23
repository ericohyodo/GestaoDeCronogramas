/** Fase C (0.13.0): proposta Ferkoda de design com aprovação do Comercial e documentos do cliente na pasta da AV. */
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AutorizacaoAv } from '../../electron/modulos/avs/aplicacao/autorizacao';
import { AvancarEtapa } from '../../electron/modulos/avs/aplicacao/casos-de-uso/avancar-etapa';
import { CriarAv } from '../../electron/modulos/avs/aplicacao/casos-de-uso/criar-av';
import {
  AnexarDocumentosDoCliente,
  type DependenciasPastaDaAv,
  ListarDocumentosDoCliente,
} from '../../electron/modulos/avs/aplicacao/casos-de-uso/pasta-da-av';
import {
  DecidirPropostaDesign,
  type DependenciasPropostaDesign,
  EnviarPropostaDesign,
  SalvarPropostaDesign,
} from '../../electron/modulos/avs/aplicacao/casos-de-uso/proposta-design';
import { ConsultaDeDesenhos } from '../../electron/modulos/avs/aplicacao/desenhos-da-av';
import { RepositorioSecaoProdutoSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-secao-produto-sqlite';
import type { ConsultaDeUsuarios, UsuarioAtualAv } from '../../electron/modulos/avs/aplicacao/portas';
import { validarNomeDeDocumento } from '../../electron/modulos/avs/dominio/pasta-da-av';
import { RepositorioAnexosSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-anexos-sqlite';
import { RepositorioAvsSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-avs-sqlite';
import { RepositorioHistoricoAvSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-historico-av-sqlite';
import { RepositorioPerfisAvSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-perfis-av-sqlite';
import { RepositorioPropostaDesignSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-proposta-design-sqlite';
import { GerenciadorDePastasFs, RepositorioConfigPastaDasAvsSqlite } from '../../electron/modulos/avs/infraestrutura/pastas-fs';
import { Usuario } from '../../electron/modulos/usuarios/dominio/usuario';
import { RepositorioUsuariosSqlite } from '../../electron/modulos/usuarios/infraestrutura/repositorio-usuarios-sqlite';
import { abrirConexao, type BancoDeDados } from '../../electron/nucleo/infraestrutura/banco/conexao-sqlite';
import { executarMigracoes } from '../../electron/nucleo/infraestrutura/banco/migrador';
import { MIGRACOES } from '../dubles/migracoes-de-teste';
import { GeradorDeIdSequencial, RelogioFixo } from '../dubles/dubles';

describe('proposta Ferkoda e documentos do cliente', () => {
  let db: BancoDeDados;
  let pastaRaiz: string;
  let logado: UsuarioAtualAv;
  let avId: string;
  let deps: DependenciasPropostaDesign;
  let depsPasta: DependenciasPastaDaAv;
  let avancar: AvancarEtapa;
  const vendedor: UsuarioAtualAv = { id: 'com', nome: 'Vendedor', perfil: 'usuario' };
  const engProduto: UsuarioAtualAv = { id: 'prd', nome: 'Eng Produto', perfil: 'usuario' };
  const todos = [vendedor, engProduto];
  const ids = new GeradorDeIdSequencial('f');

  beforeEach(async () => {
    db = abrirConexao(':memory:');
    executarMigracoes(db, MIGRACOES);
    pastaRaiz = mkdtempSync(path.join(tmpdir(), 'pasta-avs-'));
    const relogio = new RelogioFixo();
    for (const u of todos) {
      await new RepositorioUsuariosSqlite(db).salvar(
        Usuario.criar({ id: u.id, nome: u.nome, login: u.id, senhaHash: 'h', perfil: u.perfil, agora: relogio.agora() }),
      );
    }
    const consulta: ConsultaDeUsuarios = {
      usuarioAtual: () => logado,
      listarAtivos: async () => todos.map(({ id, nome }) => ({ id, nome })),
      obterPerfilGlobal: async (id) => todos.find((u) => u.id === id)?.perfil ?? null,
    };
    const perfis = new RepositorioPerfisAvSqlite(db);
    await perfis.salvarPerfil({ usuarioId: 'com', papelAv: 'padrao', competencias: ['comercial'], papeisEspeciais: [] });
    await perfis.salvarPerfil({ usuarioId: 'prd', papelAv: 'padrao', competencias: ['produto'], papeisEspeciais: [] });
    const autorizacao = new AutorizacaoAv(consulta, perfis);
    const avs = new RepositorioAvsSqlite(db);
    const config = new RepositorioConfigPastaDasAvsSqlite(db);
    await config.salvar({ pastaRaiz }, 'com', relogio.agora());
    depsPasta = { avs, config, pastas: new GerenciadorDePastasFs(), autorizacao, usuarios: consulta, relogio };
    logado = vendedor;
    avId = (await new CriarAv(avs, relogio, ids, consulta, autorizacao).executar({ descricao: 'Suporte', cliente: 'ACME', membros: { produto: 'prd' } })).id;

    const propostas = new RepositorioPropostaDesignSqlite(db);
    const anexos = new RepositorioAnexosSqlite(db);
    const desenhos = new ConsultaDeDesenhos(new RepositorioSecaoProdutoSqlite(db), propostas);
    deps = { avs, propostas, anexos, desenhos, autorizacao, usuarios: consulta, relogio };
    avancar = new AvancarEtapa(avs, new RepositorioHistoricoAvSqlite(db), autorizacao, relogio, ids, consulta, undefined, undefined, undefined, desenhos);
    await avancar.executar({ avId }); // Comercial → Eng. Produto
    // Desenho Ferkoda anexado pelo Eng. Produto.
    await anexos.inserir({
      id: 'anx1', avId, secao: 'produto', desenho: '', nomeArquivo: 'ferkoda.pdf', nomeArmazenado: 'ferkoda.pdf',
      tipoMime: 'application/pdf', tamanhoBytes: 10, usuarioId: 'prd', criadoEm: relogio.agora(),
    });
  });

  afterEach(() => {
    db.close();
    rmSync(pastaRaiz, { recursive: true, force: true });
  });

  it('sem aprovação a AV não sai do Eng. Produto; reprovar exige motivo; aprovada, segue', async () => {
    logado = engProduto;
    await new SalvarPropostaDesign(deps).executar({ avId, haProposta: true, justificativa: '' });
    await expect(avancar.executar({ avId })).rejects.toThrow(/proposta Ferkoda/);
    await expect(new EnviarPropostaDesign(deps).executar({ avId })).rejects.toThrow(/justificativa/);

    await new SalvarPropostaDesign(deps).executar({ avId, haProposta: true, justificativa: 'Raio de dobra mínimo 2 mm' });
    expect((await new EnviarPropostaDesign(deps).executar({ avId })).status).toBe('pendente');
    // Enviada, não dá para editar nem decidir pelo Eng. Produto.
    await expect(new SalvarPropostaDesign(deps).executar({ avId, haProposta: true, justificativa: 'outra' })).rejects.toThrow(/aprovação/);
    await expect(new DecidirPropostaDesign(deps).executar({ avId, aprovar: true })).rejects.toThrow();

    logado = vendedor;
    await expect(new DecidirPropostaDesign(deps).executar({ avId, aprovar: false })).rejects.toThrow(/motivo/);
    expect((await new DecidirPropostaDesign(deps).executar({ avId, aprovar: false, motivo: 'Cliente não aceita' })).status).toBe('reprovada');

    logado = engProduto;
    await expect(avancar.executar({ avId })).rejects.toThrow(/proposta Ferkoda/);
    await new SalvarPropostaDesign(deps).executar({ avId, haProposta: true, justificativa: 'Raio 1,5 mm' });
    await new EnviarPropostaDesign(deps).executar({ avId });
    logado = vendedor;
    expect((await new DecidirPropostaDesign(deps).executar({ avId, aprovar: true })).decididaPorNome).toBe('Vendedor');
    logado = engProduto;
    expect((await avancar.executar({ avId })).etapaAtual.chave).toBe('eng_processo');
  });

  describe('aceite do desenho do cliente', () => {
    const desenhoDoCliente = () =>
      new RepositorioAnexosSqlite(db).inserir({
        id: 'cli1', avId, secao: 'comercial', desenho: '', nomeArquivo: 'cliente.pdf', nomeArmazenado: 'cliente.pdf',
        tipoMime: 'application/pdf', tamanhoBytes: 10, usuarioId: 'com', criadoEm: new Date('2026-12-10T12:00:00Z'),
      });

    it('registra quem aceitou e quando; salvar de novo mantém o primeiro registro; desmarcar limpa', async () => {
      await desenhoDoCliente();
      logado = engProduto;
      const aceito = await new SalvarPropostaDesign(deps).executar({ avId, haProposta: false, desenhoAceito: true });
      expect(aceito).toMatchObject({ desenhoAceito: true, desenhoAceitoPorNome: 'Eng Produto' });
      expect(aceito.desenhoAceitoEm).toBeTruthy();
      const quando = aceito.desenhoAceitoEm;
      deps.relogio = new RelogioFixo(new Date('2027-01-01T00:00:00Z'));
      expect((await new SalvarPropostaDesign(deps).executar({ avId, haProposta: false, desenhoAceito: true })).desenhoAceitoEm).toBe(quando);
      // Ausente = não mexe no aceite (cliente antigo).
      expect((await new SalvarPropostaDesign(deps).executar({ avId, haProposta: false })).desenhoAceito).toBe(true);
      const desmarcado = await new SalvarPropostaDesign(deps).executar({ avId, haProposta: false, desenhoAceito: false });
      expect(desmarcado).toMatchObject({ desenhoAceito: false, desenhoAceitoPorNome: null, desenhoAceitoEm: null });
    });

    it('não aceita sem o desenho do cliente anexado pelo Comercial', async () => {
      logado = engProduto;
      await expect(new SalvarPropostaDesign(deps).executar({ avId, haProposta: false, desenhoAceito: true })).rejects.toThrow(
        /Comercial ainda não anexou o desenho do cliente/,
      );
    });

    it('aceite e proposta de design não andam juntos', async () => {
      await desenhoDoCliente();
      logado = engProduto;
      await expect(
        new SalvarPropostaDesign(deps).executar({ avId, haProposta: true, justificativa: 'Raio maior', desenhoAceito: true }),
      ).rejects.toThrow(/proposta/i);
      await new SalvarPropostaDesign(deps).executar({ avId, haProposta: false, desenhoAceito: true });
      // Marcar a proposta sem mandar o aceite derruba o aceite (são exclusivos).
      const comProposta = await new SalvarPropostaDesign(deps).executar({ avId, haProposta: true, justificativa: 'Raio maior' });
      expect(comProposta).toMatchObject({ haProposta: true, desenhoAceito: false });
    });

    it('só a Eng. Produto aceita', async () => {
      await desenhoDoCliente();
      logado = vendedor;
      await expect(new SalvarPropostaDesign(deps).executar({ avId, haProposta: false, desenhoAceito: true })).rejects.toThrow();
    });
  });

  it('sem proposta marcada o fluxo segue normal', async () => {
    logado = engProduto;
    expect((await avancar.executar({ avId })).etapaAtual.chave).toBe('eng_processo');
  });

  it('documentos vão para a subpasta Comercial, sem sobrescrever, e a lista lê a pasta', async () => {
    const anexar = new AnexarDocumentosDoCliente(depsPasta);
    const base64 = Buffer.from('cotação').toString('base64');
    await anexar.executar({ avId, arquivos: [{ nome: 'Cotação.msg', base64 }] });
    const lista = await anexar.executar({ avId, arquivos: [{ nome: 'Cotação.msg', base64 }] });
    expect(lista.map((d) => d.nome).sort()).toEqual(['Cotação (2).msg', 'Cotação.msg']);

    const pastaComercial = path.join(pastaRaiz, readdirSync(pastaRaiz)[0]!, 'Comercial');
    expect(readFileSync(path.join(pastaComercial, 'Cotação.msg'), 'utf-8')).toBe('cotação');
    // Salvo à mão na pasta: aparece na lista.
    writeFileSync(path.join(pastaComercial, 'manual.pdf'), 'x');
    expect((await new ListarDocumentosDoCliente(depsPasta).executar(avId)).map((d) => d.nome)).toContain('manual.pdf');

    await expect(anexar.executar({ avId, arquivos: [{ nome: 'virus.exe', base64 }] })).rejects.toThrow(/não aceito/);
    logado = engProduto;
    await expect(anexar.executar({ avId, arquivos: [{ nome: 'a.pdf', base64 }] })).rejects.toThrow();
  });

  it('limpa o nome do arquivo', () => {
    expect(validarNomeDeDocumento('..\\..\\a:b?.PDF')).toBe('a_b_.PDF');
  });
});
