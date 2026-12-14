/** Exportação do Mapa de Custo em Excel: permissão de Custo, cancelamento, cabeçalho e o .xlsx gerado. */
import { unzipSync, strFromU8 } from 'fflate';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ExportarMapaCustoExcelEntrada } from '../../contratos/avs.contrato';
import { AutorizacaoAv } from '../../electron/modulos/avs/aplicacao/autorizacao';
import { CriarAv } from '../../electron/modulos/avs/aplicacao/casos-de-uso/criar-av';
import { dataEHoraBr, ExportarMapaCustoExcel } from '../../electron/modulos/avs/aplicacao/casos-de-uso/exportar-mapa-custo-excel';
import type { ConsultaDeUsuarios, GeradorDeExcelMapaCusto, PlanilhaMapaCusto, UsuarioAtualAv } from '../../electron/modulos/avs/aplicacao/portas';
import {
  GeradorDeExcelMapaCustoArquivo,
  montarLinhasDaPlanilha,
} from '../../electron/modulos/avs/infraestrutura/gerador-de-excel-mapa-custo';
import { RepositorioAvsSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-avs-sqlite';
import { RepositorioPerfisAvSqlite } from '../../electron/modulos/avs/infraestrutura/repositorio-perfis-av-sqlite';
import { Usuario } from '../../electron/modulos/usuarios/dominio/usuario';
import { RepositorioUsuariosSqlite } from '../../electron/modulos/usuarios/infraestrutura/repositorio-usuarios-sqlite';
import type { DestinoDoArquivo } from '../../electron/nucleo/aplicacao/portas/destino-do-arquivo';
import { abrirConexao, type BancoDeDados } from '../../electron/nucleo/infraestrutura/banco/conexao-sqlite';
import { executarMigracoes } from '../../electron/nucleo/infraestrutura/banco/migrador';
import { MIGRACOES } from '../dubles/migracoes-de-teste';
import { GeradorDeIdSequencial, RelogioFixo } from '../dubles/dubles';

// ----------------------------------------------------------------------------------------------------
// Dublês
// ----------------------------------------------------------------------------------------------------
class DestinoFalso implements DestinoDoArquivo {
  sugerido: string | null = null;
  gravado: Uint8Array | null = null;
  constructor(private readonly escolha: string | null) {}
  async escolher(nomeSugerido: string) {
    this.sugerido = nomeSugerido;
    return this.escolha;
  }
  async gravarEAbrir(_caminho: string, conteudo: Uint8Array) {
    this.gravado = conteudo;
  }
}

class GeradorEspiao implements GeradorDeExcelMapaCusto {
  planilha: PlanilhaMapaCusto | null = null;
  async gerar(planilha: PlanilhaMapaCusto) {
    this.planilha = planilha;
    return new Uint8Array([1]);
  }
}

const tabelas: ExportarMapaCustoExcelEntrada['tabelas'] = [
  {
    titulo: 'Matéria-prima',
    colunas: [
      { titulo: 'Descrição', tipo: 'texto' },
      { titulo: 'Qtde bruta', tipo: 'numero' },
      { titulo: 'Custo total (R$/pç)', tipo: 'moeda_peca' },
    ],
    linhas: [
      ['AL 1070', 0.125, 2.5],
      ['=HYPERLINK("x")', null, 1.25],
    ],
    subtotal: 3.75,
  },
  { titulo: 'Custos logísticos', colunas: [{ titulo: 'Descrição', tipo: 'texto' }, { titulo: 'Valor (R$)', tipo: 'moeda' }], linhas: [], subtotal: 0 },
];

describe('Exportar Mapa de Custo em Excel', () => {
  let db: BancoDeDados;
  let logado: UsuarioAtualAv;
  let avId: string;
  let numero: string;
  let consulta: ConsultaDeUsuarios;
  const admin: UsuarioAtualAv = { id: 'adm', nome: 'Admin Teste', perfil: 'administrador' };
  const leitor: UsuarioAtualAv = { id: 'lei', nome: 'Leitor', perfil: 'usuario' };
  const relogio = new RelogioFixo();

  beforeEach(async () => {
    db = abrirConexao(':memory:');
    executarMigracoes(db, MIGRACOES);
    const usuarios = new RepositorioUsuariosSqlite(db);
    for (const u of [admin, leitor]) {
      await usuarios.salvar(Usuario.criar({ id: u.id, nome: u.nome, login: u.id, senhaHash: 'h', perfil: u.perfil, agora: relogio.agora() }));
    }
    logado = admin;
    consulta = {
      usuarioAtual: () => logado,
      listarAtivos: async () => [admin, leitor].map(({ id, nome }) => ({ id, nome })),
      obterPerfilGlobal: async (id) => [admin, leitor].find((u) => u.id === id)?.perfil ?? null,
    };
    const autorizacao = new AutorizacaoAv(consulta, new RepositorioPerfisAvSqlite(db));
    const av = await new CriarAv(new RepositorioAvsSqlite(db), relogio, new GeradorDeIdSequencial('a'), consulta, autorizacao).executar({
      descricao: 'Tubo do radiador',
      cliente: 'Cliente X',
    });
    avId = av.id;
    numero = av.numero;
  });

  afterEach(() => db.close());

  const caso = (gerador: GeradorDeExcelMapaCusto, destino: DestinoDoArquivo) =>
    new ExportarMapaCustoExcel(
      new RepositorioAvsSqlite(db),
      new AutorizacaoAv(consulta, new RepositorioPerfisAvSqlite(db)),
      relogio,
      gerador,
      destino,
    );
  const entrada = (): ExportarMapaCustoExcelEntrada => ({ avId, incoterm: 'FOB', observacoes: null, tabelas, resumo: [] });

  it('monta o cabeçalho com os dados da AV, quem exportou e quando, e sugere o nome do arquivo', async () => {
    const gerador = new GeradorEspiao();
    const destino = new DestinoFalso('C:/x.xlsx');

    expect(await caso(gerador, destino).executar(entrada())).toEqual({ caminho: 'C:/x.xlsx' });

    expect(destino.sugerido).toBe(`Mapa de Custo - ${numero}.xlsx`);
    expect(gerador.planilha?.titulo).toBe(`Mapa de Custo — ${numero}`);
    expect(gerador.planilha?.cabecalho).toEqual([
      { rotulo: 'Descrição', valor: 'Tubo do radiador' },
      { rotulo: 'Cliente', valor: 'Cliente X' },
      { rotulo: 'Volume anual (pç)', valor: null },
      { rotulo: 'Incoterm', valor: 'FOB' },
      { rotulo: 'Observações', valor: null },
      { rotulo: 'Exportado por', valor: `Admin Teste em ${dataEHoraBr(relogio.agora())}` },
    ]);
    expect(destino.gravado).toEqual(new Uint8Array([1]));
  });

  it('cancelar o "Salvar como" não gera nada', async () => {
    const gerador = new GeradorEspiao();
    expect(await caso(gerador, new DestinoFalso(null)).executar(entrada())).toBeNull();
    expect(gerador.planilha).toBeNull();
  });

  it('quem não edita o Custo não exporta', async () => {
    logado = leitor;
    const destino = new DestinoFalso('C:/x.xlsx');
    await expect(caso(new GeradorEspiao(), destino).executar(entrada())).rejects.toThrow();
    expect(destino.sugerido).toBeNull();
  });

  it('recusa linha com células a menos ou texto em coluna numérica', async () => {
    const quebrada = { ...tabelas[0]!, linhas: [['só uma']] };
    await expect(caso(new GeradorEspiao(), new DestinoFalso('C:/x.xlsx')).executar({ ...entrada(), tabelas: [quebrada] })).rejects.toThrow(
      /número de células/,
    );
    const textoEmNumero = { ...tabelas[0]!, linhas: [['AL', 'abc', 1]] };
    await expect(caso(new GeradorEspiao(), new DestinoFalso('C:/x.xlsx')).executar({ ...entrada(), tabelas: [textoEmNumero] })).rejects.toThrow(
      /valor inválido na coluna "Qtde bruta"/,
    );
  });

  it('gera um .xlsx de verdade com tabelas, subtotal, "Sem itens" e texto que não vira fórmula', async () => {
    const planilha: PlanilhaMapaCusto = {
      titulo: 'Mapa de Custo — AV 26-001',
      cabecalho: [{ rotulo: 'Volume anual (pç)', valor: 500000 }],
      tabelas,
      resumo: [{ rotulo: 'Custo por peça', valor: 3.75, tipo: 'moeda_peca' }],
    };
    const bytes = await new GeradorDeExcelMapaCustoArquivo().gerar(planilha);
    const arquivos = unzipSync(bytes);
    const folha = strFromU8(arquivos['xl/worksheets/sheet1.xml']!);
    const textos = arquivos['xl/sharedStrings.xml'] ? strFromU8(arquivos['xl/sharedStrings.xml']) : folha;

    expect(textos).toContain('Matéria-prima');
    expect(textos).toContain('Subtotal');
    expect(textos).toContain('Sem itens');
    expect(textos).toContain('Custo por peça');
    expect(folha).not.toContain('<f>');
    expect(strFromU8(arquivos['xl/styles.xml']!)).toContain('&quot;R$&quot; #,##0.0000');

    // Todas as linhas com o mesmo número de colunas (a mais larga: 3).
    const { linhas, larguras } = montarLinhasDaPlanilha(planilha);
    expect(larguras).toHaveLength(3);
    expect(linhas.every((linha) => linha.length === 3)).toBe(true);
  });
});
