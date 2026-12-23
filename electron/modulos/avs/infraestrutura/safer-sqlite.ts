import { stat } from 'node:fs/promises';
import { ETAPA_EXCLUIDA } from '../dominio/exclusao-av';
import type { BancoDeDados } from '../../../nucleo/infraestrutura/banco/conexao-sqlite';
import type {
  BuscaDeItensSimilaresNasAvs,
  ItemSimilarNaAv,
  OperacaoDeItemSimilar,
  VerificadorDeArquivo,
} from '../aplicacao/casos-de-uso/safer';
import type { ConfigSafer, RepositorioConfigSafer } from '../dominio/safer';

// =====================================================================================================
// Persistência ligada ao SAFER: configuração dos bancos (linha única) e busca de itens similares nas AVs.
// =====================================================================================================

export class RepositorioConfigSaferSqlite implements RepositorioConfigSafer {
  private readonly sql;

  constructor(db: BancoDeDados) {
    this.sql = {
      obter: db.prepare<[], { arquivo_folha_processo: string | null; arquivo_produtos: string | null }>(
        'SELECT arquivo_folha_processo, arquivo_produtos FROM av_safer_config WHERE id = 1',
      ),
      salvar: db.prepare<[{ folha: string | null; produtos: string | null; em: string; por: string }]>(`
        INSERT INTO av_safer_config (id, arquivo_folha_processo, arquivo_produtos, atualizado_em, atualizado_por)
        VALUES (1, @folha, @produtos, @em, @por)
        ON CONFLICT (id) DO UPDATE SET
          arquivo_folha_processo = excluded.arquivo_folha_processo, arquivo_produtos = excluded.arquivo_produtos,
          atualizado_em = excluded.atualizado_em, atualizado_por = excluded.atualizado_por
      `),
    };
  }

  async obter(): Promise<ConfigSafer> {
    const linha = this.sql.obter.get();
    return { arquivoFolhaProcesso: linha?.arquivo_folha_processo ?? null, arquivoProdutos: linha?.arquivo_produtos ?? null };
  }

  async salvar(config: ConfigSafer, usuarioId: string, instante: Date): Promise<void> {
    this.sql.salvar.run({
      folha: config.arquivoFolhaProcesso,
      produtos: config.arquivoProdutos,
      em: instante.toISOString(),
      por: usuarioId,
    });
  }
}

/** Arquivo existe (e é arquivo, não pasta). */
export class VerificadorDeArquivoFs implements VerificadorDeArquivo {
  async existe(caminho: string): Promise<boolean> {
    try {
      return (await stat(caminho)).isFile();
    } catch {
      return false;
    }
  }
}

interface LinhaBlocoEncontrado {
  av_id: string;
  numero: string;
  cliente: string | null;
  descricao: string;
  codigo: string | null;
  bloco: string;
  atualizado_em: string | null;
}

interface LinhaOperacaoSimilar {
  descricao: string;
  maquina: string | null;
  setor: string | null;
  qtde_operadores: number | null;
  pecas_hora: number | null;
  indireta: number;
}

/** Rótulo do bloco para a lista: código/descrição do componente, ou o código da AV na peça principal. */
function rotuloDoBloco(bloco: string, codigoDaAv: string | null): string {
  if (bloco === 'raiz') return codigoDaAv ? `Peça principal · ${codigoDaAv}` : 'Peça principal';
  return bloco.replace(/^(cod|desc):/, '');
}

export class BuscaDeItensSimilaresNasAvsSqlite implements BuscaDeItensSimilaresNasAvs {
  private readonly sql;

  constructor(db: BancoDeDados) {
    this.sql = {
      // Peça principal casa pelo número/código/desenho da AV; componentes, pela chave do bloco (código ou descrição).
      buscar: db.prepare<[{ termo: string; ignorar: string; limite: number }], LinhaBlocoEncontrado>(`
        SELECT a.id AS av_id, a.numero, a.cliente, a.descricao, a.codigo, o.bloco, s.atualizado_em
        FROM av a
        JOIN (SELECT DISTINCT av_id, bloco FROM av_operacoes) o ON o.av_id = a.id
        LEFT JOIN av_secao_processo s ON s.av_id = a.id
        WHERE a.id <> @ignorar AND a.etapa_atual <> ${ETAPA_EXCLUIDA}
          AND (
            (o.bloco = 'raiz' AND (a.codigo LIKE @termo ESCAPE '!' OR a.desenho_cliente_ref LIKE @termo ESCAPE '!'
                                   OR a.numero LIKE @termo ESCAPE '!'))
            OR (o.bloco <> 'raiz' AND o.bloco LIKE @termo ESCAPE '!')
          )
        ORDER BY s.atualizado_em DESC
        LIMIT @limite
      `),
      recentes: db.prepare<[{ ignorar: string; limite: number }], LinhaBlocoEncontrado>(`
        SELECT a.id AS av_id, a.numero, a.cliente, a.descricao, a.codigo, o.bloco, s.atualizado_em
        FROM av a
        JOIN (SELECT DISTINCT av_id, bloco FROM av_operacoes) o ON o.av_id = a.id
        LEFT JOIN av_secao_processo s ON s.av_id = a.id
        WHERE a.id <> @ignorar AND a.etapa_atual <> ${ETAPA_EXCLUIDA}
        ORDER BY s.atualizado_em DESC
        LIMIT @limite
      `),
      operacoes: db.prepare<[string, string], LinhaOperacaoSimilar>(
        'SELECT descricao, maquina, setor, qtde_operadores, pecas_hora, indireta FROM av_operacoes WHERE av_id = ? AND bloco = ? ORDER BY ordem',
      ),
    };
  }

  async buscar(termo: string, avIdIgnorada: string | null, limite: number): Promise<ItemSimilarNaAv[]> {
    // "!" escapa os curingas digitados (% e _) e ele mesmo.
    const padrao = `%${termo.replace(/[!%_]/g, (c) => `!${c}`)}%`;
    return this.sql.buscar.all({ termo: padrao, ignorar: avIdIgnorada ?? '', limite }).map((linha) => this.paraItem(linha));
  }

  async listarRecentes(avIdIgnorada: string | null, limite: number): Promise<ItemSimilarNaAv[]> {
    return this.sql.recentes.all({ ignorar: avIdIgnorada ?? '', limite }).map((linha) => this.paraItem(linha));
  }

  /** Peça encontrada → item com a sequência de operações. */
  private paraItem(linha: LinhaBlocoEncontrado): ItemSimilarNaAv {
    return {
      avId: linha.av_id,
      numero: linha.numero,
      cliente: linha.cliente,
      descricao: linha.descricao,
      bloco: linha.bloco,
      rotuloBloco: rotuloDoBloco(linha.bloco, linha.codigo),
      atualizadoEm: linha.atualizado_em,
      // Só a sequência: investimentos e eficiências são da AV de origem e não se copiam.
      operacoes: this.sql.operacoes.all(linha.av_id, linha.bloco).map(
        (operacao): OperacaoDeItemSimilar => ({
          descricao: operacao.descricao,
          maquina: operacao.maquina,
          setor: operacao.setor,
          qtdeOperadores: operacao.qtde_operadores,
          pecasHora: operacao.pecas_hora,
          indireta: operacao.indireta === 1,
        }),
      ),
    };
  }
}
