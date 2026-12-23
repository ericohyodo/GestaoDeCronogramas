/** Contexto do "Sugerir com IA" (0.17.0) com SQLite real: permissão da área e dados que saem para a IA. */
import { beforeEach, describe, expect, it } from 'vitest';
import { AutorizacaoAv } from '../../electron/modulos/avs/aplicacao/autorizacao';
import { AtualizarComercial } from '../../electron/modulos/avs/aplicacao/casos-de-uso/atualizar-comercial';
import { BuscarAvsSimilares } from '../../electron/modulos/avs/aplicacao/casos-de-uso/avs-similares';
import { MontarContextoDeSugestao } from '../../electron/modulos/avs/aplicacao/casos-de-uso/contexto-de-sugestao';
import { CriarAv } from '../../electron/modulos/avs/aplicacao/casos-de-uso/criar-av';
import { ObterAv } from '../../electron/modulos/avs/aplicacao/casos-de-uso/obter-av';
import { ObterCatalogoCusto } from '../../electron/modulos/avs/aplicacao/casos-de-uso/obter-catalogo-custo';
import { ObterSecaoCusto } from '../../electron/modulos/avs/aplicacao/casos-de-uso/obter-secao-custo';
import { ObterSecaoProcesso } from '../../electron/modulos/avs/aplicacao/casos-de-uso/obter-secao-processo';
import { ObterSecaoProduto } from '../../electron/modulos/avs/aplicacao/casos-de-uso/obter-secao-produto';
import type { ConsultaDeUsuarios, UsuarioAtualAv } from '../../electron/modulos/avs/aplicacao/portas';
import { ErroSemPermissaoNaArea } from '../../electron/modulos/avs/dominio/erros-av';
import { ConsultaDeSimilaridadeSqlite } from '../../electron/modulos/avs/infraestrutura/consulta-similaridade-sqlite';
import { RepositorioAvsSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-avs-sqlite';
import { RepositorioCatalogoCustoSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-catalogo-custo-sqlite';
import { RepositorioPerfisAvSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-perfis-av-sqlite';
import { RepositorioSecaoCustoSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-secao-custo-sqlite';
import { RepositorioSecaoProcessoSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-secao-processo-sqlite';
import { RepositorioSecaoProdutoSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-secao-produto-sqlite';
import { abrirConexao, type BancoDeDados } from '../../electron/nucleo/infraestrutura/banco/conexao-sqlite';
import { executarMigracoes } from '../../electron/nucleo/infraestrutura/banco/migrador';
import { MIGRACOES } from '../dubles/migracoes-de-teste';
import { GeradorDeIdSequencial, RelogioFixo } from '../dubles/dubles';

describe('contexto do Sugerir com IA (SQLite)', () => {
  let db: BancoDeDados;
  let caso: MontarContextoDeSugestao;
  let avId: string;
  let atual: UsuarioAtualAv;

  beforeEach(async () => {
    db = abrirConexao(':memory:');
    executarMigracoes(db, MIGRACOES);
    for (const [id, nome, perfil] of [['u1', 'Erico', 'administrador'], ['u2', 'Visitante', 'usuario']] as const) {
      db.prepare("INSERT INTO usuarios (id, nome, login, senha_hash, perfil, criado_em, atualizado_em) VALUES (?, ?, ?, 'h', ?, '2026-12-10', '2026-12-10')").run(id, nome, nome.toLowerCase(), perfil);
    }
    atual = { id: 'u1', nome: 'Erico', perfil: 'administrador' };
    const consulta: ConsultaDeUsuarios = {
      usuarioAtual: () => atual,
      listarAtivos: async () => [{ id: 'u1', nome: 'Erico' }, { id: 'u2', nome: 'Visitante' }],
      obterPerfilGlobal: async (id) => (id === 'u1' ? 'administrador' : 'usuario'),
    };
    const relogio = new RelogioFixo();
    const avs = new RepositorioAvsSqlite(db);
    const autorizacao = new AutorizacaoAv(consulta, new RepositorioPerfisAvSqlite(db));
    const criada = await new CriarAv(avs, relogio, new GeradorDeIdSequencial('i'), consulta, autorizacao).executar({
      descricao: 'Suporte do escapamento',
      cliente: 'Cliente Sigiloso',
      membros: { comercial: 'u1' },
    });
    avId = criada.id;
    await new AtualizarComercial(avs, autorizacao, consulta).executar({
      avId,
      familia: 'Suportes',
      contatoComercial: 'Pessoa de Contato',
      emailComercial: 'contato@cliente.com',
    });

    caso = new MontarContextoDeSugestao({
      avs,
      autorizacao,
      obterAv: new ObterAv(avs, consulta),
      produto: new ObterSecaoProduto(new RepositorioSecaoProdutoSqlite(db)),
      processo: new ObterSecaoProcesso(new RepositorioSecaoProcessoSqlite(db)),
      custo: new ObterSecaoCusto(new RepositorioSecaoCustoSqlite(db)),
      similares: new BuscarAvsSimilares(new ConsultaDeSimilaridadeSqlite(db)),
      catalogo: new ObterCatalogoCusto(new RepositorioCatalogoCustoSqlite(db)),
    });
  });

  it('quem não edita a área não recebe o contexto', async () => {
    atual = { id: 'u2', nome: 'Visitante', perfil: 'usuario' };
    await expect(caso.executar({ avId, secao: 'processo' })).rejects.toBeInstanceOf(ErroSemPermissaoNaArea);
  });

  it('sai sem cliente, contatos e nomes de pessoas', async () => {
    const contexto = await caso.executar({ avId, secao: 'custo' });
    const enviado = JSON.stringify(contexto);
    for (const proibido of ['Cliente Sigiloso', 'Pessoa de Contato', 'contato@cliente.com', 'Erico']) {
      expect(enviado).not.toContain(proibido);
    }
    expect(contexto.av).toMatchObject({ descricao: 'Suporte do escapamento', familia: 'Suportes' });
    expect(contexto.pecas).toEqual([{ chave: 'raiz', tipo: 'raiz', codigo: null, descricao: 'Suporte do escapamento' }]);
    expect(contexto.custo).toEqual({ materiais: [], processo: [] });
  });
});
