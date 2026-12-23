/** Eng. Processo por blocos (peças), investimentos por operação e consulta ao SAFER (Access simulado). */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AutorizacaoAv } from '../../electron/modulos/avs/aplicacao/autorizacao';
import { ObterSecaoProcesso } from '../../electron/modulos/avs/aplicacao/casos-de-uso/obter-secao-processo';
import {
  BuscarItemSimilar,
  CarregarRoteiroSafer,
  type DependenciasSafer,
  ListarSugestoesItemSimilar,
  VALIDADE_DAS_SUGESTOES_MS,
  ObterEficienciasDasMaquinas,
  SalvarSaferConfig,
} from '../../electron/modulos/avs/aplicacao/casos-de-uso/safer';
import { SalvarSecaoProcesso } from '../../electron/modulos/avs/aplicacao/casos-de-uso/salvar-secao-processo';
import type { ConsultaAccess, ConsultaDeUsuarios, ParametroDeConsulta } from '../../electron/modulos/avs/aplicacao/portas';
import { chaveDaMaquina, codigoCurtoDoItem, validarArquivoAccess } from '../../electron/modulos/avs/dominio/safer';
import { RepositorioAvsSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-avs-sqlite';
import { RepositorioPerfisAvSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-perfis-av-sqlite';
import { RepositorioSecaoProcessoSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-secao-processo-sqlite';
import {
  BuscaDeItensSimilaresNasAvsSqlite,
  RepositorioConfigSaferSqlite,
} from '../../electron/modulos/avs/infraestrutura/safer-sqlite';
import { abrirConexao, type BancoDeDados } from '../../electron/nucleo/infraestrutura/banco/conexao-sqlite';
import { executarMigracoes } from '../../electron/nucleo/infraestrutura/banco/migrador';
import { Usuario } from '../../electron/modulos/usuarios/dominio/usuario';
import { RepositorioUsuariosSqlite } from '../../electron/modulos/usuarios/infraestrutura/repositorio-usuarios-sqlite';
import { GeradorDeIdSequencial, RelogioFixo } from '../dubles/dubles';
import { MIGRACOES } from '../dubles/migracoes-de-teste';

const CROQUI = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

let sequencial = 0;
function inserirAv(db: BancoDeDados, id: string, numero: string, codigo: string | null) {
  db.prepare(
    `INSERT INTO av (id, numero, sequencial, ano, descricao, codigo, etapa_atual, criado_em)
     VALUES (?, ?, ?, 2026, 'Suporte do queimador', ?, 3, '2026-11-01T12:00:00.000Z')`,
  ).run(id, numero, ++sequencial, codigo);
}

describe('Eng. Processo por blocos', () => {
  let db: BancoDeDados;
  let salvar: SalvarSecaoProcesso;
  let obter: ObterSecaoProcesso;

  beforeEach(async () => {
    db = abrirConexao(':memory:');
    executarMigracoes(db, MIGRACOES);
    inserirAv(db, 'av1', '26-001', 'A33127701');
    await new RepositorioUsuariosSqlite(db).salvar(
      Usuario.criar({ id: 'u1', nome: 'Erico', login: 'erico', senhaHash: 'h', perfil: 'administrador', agora: new Date() }),
    );
    const consulta: ConsultaDeUsuarios = {
      usuarioAtual: () => ({ id: 'u1', nome: 'Erico', perfil: 'administrador' }),
      listarAtivos: async () => [{ id: 'u1', nome: 'Erico' }],
      obterPerfilGlobal: async () => 'administrador',
    };
    const repositorio = new RepositorioSecaoProcessoSqlite(db);
    salvar = new SalvarSecaoProcesso(
      new RepositorioAvsSqlite(db),
      repositorio,
      new AutorizacaoAv(consulta, new RepositorioPerfisAvSqlite(db)),
      new RelogioFixo(),
      new GeradorDeIdSequencial('p'),
    );
    obter = new ObterSecaoProcesso(repositorio);
  });

  afterEach(() => db.close());

  it('salvar sem o prazo de produção (fora da tela desde a 0.24.0) mantém o guardado', async () => {
    const base = { avId: 'av1', operacoes: [], investimentos: [] };
    await salvar.executar({ ...base, prazoProducaoDias: 60 });
    expect((await salvar.executar(base)).prazoProducaoDias).toBe(60);
    expect((await salvar.executar({ ...base, prazoProducaoDias: null })).prazoProducaoDias).toBeNull();
  });

  it('grava blocos, operações com eficiência e investimentos, e soma por categoria e pagador', async () => {
    await salvar.executar({
      avId: 'av1',
      prazoProducaoDias: 60,
      blocos: [
        { chave: 'cod:A33127701', codigoFerkoda: '27651', croqui: CROQUI, baseOrigem: 'Item SUPORTE D27651 (SAFER)' },
        { chave: 'raiz', codigoFerkoda: null, croqui: null, baseOrigem: null },
      ],
      operacoes: [
        {
          bloco: 'cod:A33127701',
          descricao: 'Extrusão',
          maquina: 'PR-046',
          setor: 'Forjamento',
          qtdeOperadores: 1,
          pecasHora: 1860,
          eficiencia: 72.87,
          eficienciaOrigem: 'safer',
          eficienciaLidaEm: '2026-11-18T12:00:00.000Z',
          investimentos: { ferramental: { valor: 16000, descricao: 'Ferramenta de formar' } },
        },
        {
          bloco: 'cod:A33127701',
          descricao: 'Dobrar e furar',
          maquina: 'PR-054',
          pecasHora: 1100,
          eficiencia: 79.48,
          investimentos: {
            ferramental: { valor: 30000, pagoPor: 'ferkoda' },
            dispositivo: { valor: 6000, descricao: 'Entre centros', pagoPor: 'cliente' },
          },
        },
        { descricao: 'Montar', maquina: 'PG-005', pecasHora: 800 },
      ],
      investimentos: [{ descricao: 'Meios de Produção', classificacao: 'capex', valor: 1000 }],
    });

    const secao = await obter.executar('av1');
    expect(secao.prazoProducaoDias).toBe(60);

    // Bloco sem nada próprio (raiz) não vira linha.
    expect(secao.blocos).toEqual([
      { chave: 'cod:A33127701', codigoFerkoda: '27651', croqui: CROQUI, baseOrigem: 'Item SUPORTE D27651 (SAFER)' },
    ]);
    expect(secao.operacoes.map((o) => [o.bloco, o.descricao, o.eficiencia, o.eficienciaOrigem])).toEqual([
      ['cod:A33127701', 'Extrusão', 72.87, 'safer'],
      ['cod:A33127701', 'Dobrar e furar', 79.48, 'manual'],
      ['raiz', 'Montar', null, null],
    ]);
    // Valor sem "pago por" assume Ferkoda; vazio fica existente.
    expect(secao.operacoes[0]!.investimentos.ferramental).toEqual({ valor: 16000, descricao: 'Ferramenta de formar', pagoPor: 'ferkoda' });
    expect(secao.operacoes[0]!.investimentos.maquina).toEqual({ valor: null, descricao: null, pagoPor: null });
    expect(secao.investimentosPorOperacao.map((i) => [i.classificacao, i.valor])).toEqual([
      ['capex', 46000],
      ['cliente', 6000],
    ]);
    // Formato anterior continua até ser descartado.
    expect(secao.investimentos.map((i) => i.valor)).toEqual([1000]);
  });

  it('grava a declaração "sem alterações" do layout (ausente = não declarada)', async () => {
    await salvar.executar({ avId: 'av1', operacoes: [], investimentos: [], layoutSemAlteracoes: true });
    expect((await obter.executar('av1')).layoutSemAlteracoes).toBe(true);
    await salvar.executar({ avId: 'av1', operacoes: [], investimentos: [] });
    expect((await obter.executar('av1')).layoutSemAlteracoes).toBe(false);
  });

  it('grava a eficiência padrão de 65% marcada como "padrao"', async () => {
    await salvar.executar({
      avId: 'av1',
      operacoes: [{ bloco: 'raiz', descricao: 'Usinar', maquina: 'XYZ-1', eficiencia: 65, eficienciaOrigem: 'padrao' }],
      investimentos: [],
    });
    expect((await obter.executar('av1')).operacoes[0]).toMatchObject({ eficiencia: 65, eficienciaOrigem: 'padrao' });
  });

  it('grava de onde veio a pç/h; pç/h digitada sem origem é manual e sem pç/h não há origem', async () => {
    await salvar.executar({
      avId: 'av1',
      operacoes: [
        { bloco: 'raiz', descricao: 'Cortar', maquina: 'PR-060', pecasHora: 13223, pecasHoraOrigem: 'maquina', pecasHoraReferencia: 'OEE vigente 07/2026' },
        { bloco: 'raiz', descricao: 'Dobrar', pecasHora: 500 },
        { bloco: 'raiz', descricao: 'Lavar', pecasHoraOrigem: 'maquina', pecasHoraReferencia: 'OEE vigente 07/2026' },
      ],
      investimentos: [],
    });
    expect((await obter.executar('av1')).operacoes.map((o) => [o.descricao, o.pecasHoraOrigem, o.pecasHoraReferencia])).toEqual([
      ['Cortar', 'maquina', 'OEE vigente 07/2026'],
      ['Dobrar', 'manual', null],
      ['Lavar', null, null],
    ]);
  });

  it('grava a operação indireta (rateio) só com a descrição; as demais continuam diretas', async () => {
    await salvar.executar({
      avId: 'av1',
      operacoes: [
        { bloco: 'raiz', descricao: 'Recebimento', setor: 'Qualidade', indireta: true },
        { bloco: 'raiz', descricao: 'Embalar', pecasHora: 6000 },
      ],
      investimentos: [],
    });
    expect((await obter.executar('av1')).operacoes.map((o) => [o.descricao, o.indireta, o.maquina, o.pecasHora])).toEqual([
      ['Recebimento', true, null, null],
      ['Embalar', false, null, 6000],
    ]);
  });

  it('recusa croqui que não é imagem e eficiência fora do limite', async () => {
    const base = { avId: 'av1', operacoes: [], investimentos: [] };
    await expect(
      salvar.executar({ ...base, blocos: [{ chave: 'raiz', codigoFerkoda: null, croqui: 'data:text/html;base64,PHNjcmlwdD4=', baseOrigem: null }] }),
    ).rejects.toThrow(/imagem PNG, JPEG ou WEBP/);
    await expect(
      salvar.executar({ ...base, operacoes: [{ descricao: 'Lavar', eficiencia: 400 }] }),
    ).rejects.toThrow(/eficiência/i);
    await expect(
      salvar.executar({ ...base, operacoes: [{ descricao: 'Lavar', investimentos: { ferramental: { valor: -1 } } }] }),
    ).rejects.toThrow(/negativo/);
  });
});

/** Access simulado: devolve linhas conforme a tabela consultada e registra as consultas. */
class AccessFalso implements ConsultaAccess {
  readonly consultas: { arquivo: string; sql: string; parametros: readonly ParametroDeConsulta[] }[] = [];
  falhar = false;

  async consultar(arquivo: string, sql: string, parametros: readonly ParametroDeConsulta[] = []) {
    this.consultas.push({ arquivo, sql, parametros });
    if (this.falhar) throw Object.assign(new Error('Banco do SAFER não encontrado ou inacessível: X'), { name: 'ErroDeDominio' });
    if (sql.includes('tblHistoricoOEE_Vigente')) {
      return [
        { idMaquina: 45, txtMaquina: 'PR-046', ANO_BASE: 2026, MES_BASE: 7, IND_EFIC_CUSTO: 0.7287, intProducaoHoraPadrao: 1800 },
        { idMaquina: 52, txtMaquina: 'PR-054', ANO_BASE: 2026, MES_BASE: 7, IND_EFIC_CUSTO: 0.7948, intProducaoHoraPadrao: 1500 },
        { idMaquina: 188, txtMaquina: 'MU-001 (B)', ANO_BASE: 2026, MES_BASE: 7, IND_EFIC_CUSTO: 0.7075, intProducaoHoraPadrao: 1000 },
        { idMaquina: 259, txtMaquina: 'MU-004', ANO_BASE: 2026, MES_BASE: 7, IND_EFIC_CUSTO: 0, intProducaoHoraPadrao: 972 },
        // Linha de um mês mais antigo da mesma máquina, vindo depois: não pode valer.
        { idMaquina: 45, txtMaquina: 'PR-046', ANO_BASE: 2026, MES_BASE: 3, IND_EFIC_CUSTO: 0.5, intProducaoHoraPadrao: 900 },
      ];
    }
    if (sql.includes('GROUP BY f.CLIENTE')) {
      return [
        { CLIENTE: 'FERKODA', CODIGO: 'VENTURI D23295', QTD: 10 },
        { CLIENTE: 'FERKODA', CODIGO: 'SUPORTE D27651', QTD: 6 },
        { CLIENTE: 'ELECTROLUX', CODIGO: 'A33127702', QTD: 6 },
      ];
    }
    if (sql.trim() === 'SELECT CLIENTE, CODIGO, CODPROD_CLIENTE, DESCRICAO FROM tblPRODUTO') {
      return [
        { CLIENTE: 'FERKODA', CODIGO: 'VENTURI D23295', CODPROD_CLIENTE: null, DESCRICAO: 'VENTURI XYZ' },
        { CLIENTE: 'ELECTROLUX', CODIGO: 'A33127702', CODPROD_CLIENTE: 'A33127702', DESCRICAO: 'SUPORTE' },
      ];
    }
    if (sql.includes('FROM tblPRODUTO')) {
      return [{ CLIENTE: 'FERKODA', CODIGO: 'SUPORTE D27651', CODPROD_CLIENTE: null, DESCRICAO: 'SUPORTE DO QUEIMADOR' }];
    }
    if (sql.includes('INNER JOIN tblItemFolhaProcesso')) {
      return [
        { itFolhaProcesso: 1, Operacao: 'Forjamento', txtMaquina: 'PR-046', CELULA_ITEM: 'FORJAMENTO', ProducaoHora: 1800, NumFunc: 1 },
        { itFolhaProcesso: 2, Operacao: 'Usinar', txtMaquina: 'MU-001 (B)', CELULA_ITEM: null, CELULA_MAQUINA: 'USINAGEM', ProducaoHora: 947, NumFunc: 1 },
        { itFolhaProcesso: 3, Operacao: 'Embalar', txtMaquina: 'EMBALAGEM', ProducaoHora: 2000, NumFunc: 2 },
      ];
    }
    if (sql.includes('FROM tblFolhaProcesso')) {
      return [{ idFolhaProcesso: 4761, CLIENTE: 'FERKODA', CODIGO: 'SUPORTE D27651', DT_ALTER: '2026-11-13T10:23:20', QTD: 3 }];
    }
    return [];
  }
}

describe('SAFER na Eng. Processo', () => {
  let db: BancoDeDados;
  let access: AccessFalso;
  let deps: DependenciasSafer;
  let perfil: 'administrador' | 'gestor';

  beforeEach(() => {
    db = abrirConexao(':memory:');
    executarMigracoes(db, MIGRACOES);
    access = new AccessFalso();
    perfil = 'administrador';
    deps = {
      config: new RepositorioConfigSaferSqlite(db),
      access,
      avs: new BuscaDeItensSimilaresNasAvsSqlite(db),
      arquivos: { existe: async (caminho) => !caminho.includes('inexistente') },
      usuarios: {
        usuarioAtual: () => ({ id: 'u1', nome: 'Erico', perfil }),
        listarAtivos: async () => [],
        obterPerfilGlobal: async () => perfil,
      },
      relogio: new RelogioFixo(),
    };
  });

  afterEach(() => db.close());

  it('vem configurado com os bancos da rede e só o administrador altera', async () => {
    expect(await deps.config.obter()).toEqual({
      arquivoFolhaProcesso: '\\\\servferkoda3\\E\\GESTAO\\ENGENHARIA\\bdFolhaProcesso.mdb',
      arquivoProdutos: '\\\\servferkoda3\\E\\GESTAO\\VENDAS\\bdProduto.mdb',
    });
    const salvarConfig = new SalvarSaferConfig(deps);
    await expect(salvarConfig.executar({ arquivoFolhaProcesso: 'E:\\inexistente.mdb', arquivoProdutos: null })).rejects.toThrow(/não existe/);
    await expect(salvarConfig.executar({ arquivoFolhaProcesso: 'E:\\banco.xlsx', arquivoProdutos: null })).rejects.toThrow(/Access/);
    perfil = 'gestor';
    await expect(salvarConfig.executar({ arquivoFolhaProcesso: null, arquivoProdutos: null })).rejects.toThrow(/administradores/);
  });

  it('busca no SAFER com parâmetro (sem concatenar o termo) e também nas AVs anteriores', async () => {
    inserirAv(db, 'av1', '26-001', 'A33127701');
    inserirAv(db, 'av2', '26-002', 'X');
    db.prepare("INSERT INTO av_operacoes (id, av_id, ordem, descricao, maquina, pecas_hora, bloco) VALUES ('o1', 'av1', 0, 'Cortar', 'PR-054', 1200, 'cod:27651-B')").run();
    db.prepare("INSERT INTO av_operacoes (id, av_id, ordem, descricao, maquina, pecas_hora) VALUES ('o2', 'av2', 0, 'Lavar', 'ML-05', 9000)").run();

    const resultado = await new BuscarItemSimilar(deps).executar({ termo: '27651', avId: 'av2' });
    expect(resultado.erroSafer).toBeNull();
    expect(resultado.safer).toEqual([
      expect.objectContaining({ cliente: 'FERKODA', codigo: 'SUPORTE D27651', descricao: 'SUPORTE DO QUEIMADOR', quantidadeOperacoes: 3 }),
    ]);
    expect(resultado.avs).toEqual([
      expect.objectContaining({ numero: '26-001', bloco: 'cod:27651-B', rotuloBloco: '27651-B', operacoes: [expect.objectContaining({ descricao: 'Cortar' })] }),
    ]);
    const busca = access.consultas.find((c) => c.sql.includes('WHERE f.CODIGO LIKE ?'));
    expect(busca?.parametros).toEqual(['%27651%']);
    expect(busca?.sql).not.toContain('27651');
    expect(access.consultas.some((c) => /tblUsuario/i.test(c.sql))).toBe(false);
  });

  it('a cópia de item de outra AV leva a marca de operação indireta (rateio)', async () => {
    inserirAv(db, 'av1', '26-001', 'A1');
    inserirAv(db, 'av2', '26-002', 'X');
    db.prepare("INSERT INTO av_operacoes (id, av_id, ordem, descricao, indireta) VALUES ('o1', 'av1', 0, 'Recebimento', 1)").run();
    db.prepare("INSERT INTO av_operacoes (id, av_id, ordem, descricao, maquina, pecas_hora) VALUES ('o2', 'av1', 1, 'Estampar', 'PR-04', 900)").run();
    const itens = await deps.avs.listarRecentes('av2', 5);
    expect(itens[0]?.operacoes.map((o) => [o.descricao, o.indireta])).toEqual([
      ['Recebimento', true],
      ['Estampar', false],
    ]);
  });

  it('falha do SAFER não derruba a busca nas AVs', async () => {
    access.falhar = true;
    const resultado = await new BuscarItemSimilar(deps).executar({ termo: '27651' });
    expect(resultado.safer).toEqual([]);
    expect(resultado.erroSafer).toMatch(/SAFER/);
    await expect(new BuscarItemSimilar(deps).executar({ termo: 'ab' })).rejects.toThrow(/3 caracteres/);
  });

  it('carrega o roteiro com setor, operadores e eficiência de custo da máquina', async () => {
    const roteiro = await new CarregarRoteiroSafer(deps).executar({ cliente: 'FERKODA', codigo: 'SUPORTE D27651' });
    expect(roteiro.item.descricao).toBe('SUPORTE DO QUEIMADOR');
    expect(roteiro.operacoes).toEqual([
      expect.objectContaining({ descricao: 'Forjamento', maquina: 'PR-046', setor: 'FORJAMENTO', eficiencia: 72.87, eficienciaOrigem: 'safer' }),
      expect.objectContaining({ descricao: 'Usinar', setor: 'USINAGEM', eficiencia: 70.75 }),
      // Máquina fora da tabela de OEE do SAFER: padrão de 65%.
      expect.objectContaining({ descricao: 'Embalar', eficiencia: 65, eficienciaOrigem: 'padrao' }),
    ]);
  });

  it('sugestões: código curto + descrição, SAFER em cache por 10 minutos e AVs mesmo com o SAFER fora', async () => {
    inserirAv(db, 'av1', '26-001', 'A33127701');
    db.prepare("INSERT INTO av_operacoes (id, av_id, ordem, descricao, bloco) VALUES ('o1', 'av1', 0, 'Cortar', 'raiz')").run();
    const relogio = new RelogioFixo();
    const listar = new ListarSugestoesItemSimilar({ ...deps, relogio });

    const primeira = await listar.executar({});
    expect(primeira.erroSafer).toBeNull();
    expect(primeira.safer.map((s) => [s.codigo, s.descricao, s.codigoSafer])).toEqual([
      ['A33127702', 'SUPORTE', 'A33127702'],
      ['D23295', 'VENTURI XYZ', 'VENTURI D23295'],
      ['D27651', 'SUPORTE', 'SUPORTE D27651'],
    ]);
    expect(primeira.avs).toEqual([expect.objectContaining({ origem: 'av', codigo: 'A33127701', quantidadeOperacoes: 1 })]);

    const consultasAntes = access.consultas.length;
    await listar.executar({});
    expect(access.consultas.length).toBe(consultasAntes);

    // Ainda no cache, o SAFER fora do ar não atrapalha; vencido, lê de novo e cai no aviso.
    access.falhar = true;
    expect((await listar.executar({})).safer).toHaveLength(3);
    relogio.instante = new Date(relogio.instante.getTime() + VALIDADE_DAS_SUGESTOES_MS + 1);
    const semSafer = await listar.executar({});
    expect(semSafer.safer).toEqual([]);
    expect(semSafer.erroSafer).toMatch(/SAFER/);
    expect(semSafer.avs).toHaveLength(1);
  });

  it('acha a máquina escrita de outro jeito, com pçs/h padrão e eficiência de custo; sem valor robusto, 65%', async () => {
    const dados = await new ObterEficienciasDasMaquinas(deps).executar(['PR46', 'MU-001 B', 'MU-04', 'XYZ-1']);
    expect(dados).toEqual([
      { maquina: 'PR46', maquinaSafer: 'PR-046', pecasHora: 1800, eficiencia: 72.87, eficienciaOrigem: 'safer', referencia: '2026-07' },
      { maquina: 'MU-001 B', maquinaSafer: 'MU-001 (B)', pecasHora: 1000, eficiencia: 70.75, eficienciaOrigem: 'safer', referencia: '2026-07' },
      // Eficiência de custo 0 no SAFER: as pçs/h padrão valem, a eficiência vira o padrão.
      { maquina: 'MU-04', maquinaSafer: 'MU-004', pecasHora: 972, eficiencia: 65, eficienciaOrigem: 'padrao', referencia: '2026-07' },
      // Máquina que o SAFER não conhece.
      { maquina: 'XYZ-1', maquinaSafer: null, pecasHora: null, eficiencia: 65, eficienciaOrigem: 'padrao', referencia: null },
    ]);
  });
});

describe('Regras do SAFER', () => {
  it('normaliza o nome da máquina', () => {
    expect(chaveDaMaquina('PR-046')).toBe(chaveDaMaquina('pr 46'));
    expect(chaveDaMaquina('MU-001 (B)')).toBe('MU1B');
    expect(chaveDaMaquina('ML05')).toBe(chaveDaMaquina('ML-05'));
  });

  it('tira o código curto do código do SAFER', () => {
    expect(codigoCurtoDoItem('FERKODA', 'VENTURI D23295')).toEqual({ codigo: 'D23295', resto: 'VENTURI' });
    expect(codigoCurtoDoItem('FERKODA', 'BASE 740 D27715')).toEqual({ codigo: 'D27715', resto: 'BASE 740' });
    expect(codigoCurtoDoItem('FERKODA', 'VENTURI D26181-B2').codigo).toBe('D26181-B2');
    expect(codigoCurtoDoItem('ELECTROLUX', 'A33127702')).toEqual({ codigo: 'A33127702', resto: '' });
    expect(codigoCurtoDoItem('FERKODA', '30000002739')).toEqual({ codigo: '30000002739', resto: '' });
  });

  it('aceita só banco Access com caminho completo', () => {
    expect(validarArquivoAccess(' \\\\srv\\E\\bd.mdb ', 'X')).toBe('\\\\srv\\E\\bd.mdb');
    expect(validarArquivoAccess('', 'X')).toBeNull();
    expect(() => validarArquivoAccess('bd.mdb', 'X')).toThrow(/caminho completo/);
    expect(() => validarArquivoAccess('C:\\a;b.mdb', 'X')).toThrow(/ponto e vírgula/);
  });
});
