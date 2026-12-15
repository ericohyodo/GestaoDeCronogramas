import type { BancoDeDados } from '../../../nucleo/infraestrutura/banco/conexao-sqlite';
import type { FuncaoIaDTO, GastoIaPorFuncaoDTO, RegistroDeUsoIa, RegistroDeUsoIaEntrada } from '../aplicacao/portas';

interface LinhaGasto {
  funcao: FuncaoIaDTO;
  chamadas: number;
  tokens_entrada: number;
  tokens_saida: number;
  custo: number;
}

/** Registro de uso da IA (`ia_uso`): só metadados de cada chamada, nunca o conteúdo. */
export class RepositorioDeUsoIaSqlite implements RegistroDeUsoIa {
  private readonly sql;

  constructor(db: BancoDeDados) {
    this.sql = {
      inserir: db.prepare<[string, string, string | null, string, string, number, number, number, number, number | null]>(`
        INSERT INTO ia_uso (id, data, usuario_id, funcao, modelo, tokens_entrada, tokens_cache_leitura,
                            tokens_cache_escrita, tokens_saida, custo_estimado_usd)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `),
      gasto: db.prepare<[string, string], LinhaGasto>(`
        SELECT funcao, COUNT(*) AS chamadas, SUM(tokens_entrada) AS tokens_entrada, SUM(tokens_saida) AS tokens_saida,
               COALESCE(SUM(custo_estimado_usd), 0) AS custo
          FROM ia_uso
         WHERE data >= ? AND data < ?
         GROUP BY funcao
         ORDER BY custo DESC, funcao
      `),
    };
  }

  /**
   * Grava uma chamada.
   * @param registro metadados da chamada (data em UTC, ISO)
   */
  async registrar(registro: RegistroDeUsoIaEntrada): Promise<void> {
    this.sql.inserir.run(
      registro.id,
      registro.data.toISOString(),
      registro.usuarioId,
      registro.funcao,
      registro.modelo,
      registro.uso.entrada,
      registro.uso.cacheLeitura,
      registro.uso.cacheEscrita,
      registro.uso.saida,
      registro.custoEstimadoUsd,
    );
  }

  /**
   * Totais por função no período, da mais cara para a mais barata.
   * @param inicio início do período (incluso)
   * @param fim fim do período (excluso)
   */
  async gastoPorFuncao(inicio: Date, fim: Date): Promise<GastoIaPorFuncaoDTO[]> {
    return this.sql.gasto.all(inicio.toISOString(), fim.toISOString()).map((linha) => ({
      funcao: linha.funcao,
      chamadas: linha.chamadas,
      tokensEntrada: linha.tokens_entrada,
      tokensSaida: linha.tokens_saida,
      custoEstimadoUsd: linha.custo,
    }));
  }
}
