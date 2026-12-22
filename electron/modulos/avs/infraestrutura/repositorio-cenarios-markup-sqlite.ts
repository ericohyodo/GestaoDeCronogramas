import type { BancoDeDados } from '../../../nucleo/infraestrutura/banco/conexao-sqlite';
import type { CenarioMarkup, RepositorioCenariosMarkup } from '../dominio/cenario-markup';

interface LinhaCenario {
  id: string;
  av_id: string;
  ordem: number;
  nome: string;
  markup: number;
  escolhido: number;
}

/** Cenários de markup da AV (tabela `av_cenarios_markup`). */
export class RepositorioCenariosMarkupSqlite implements RepositorioCenariosMarkup {
  private readonly sql;

  constructor(private readonly db: BancoDeDados) {
    this.sql = {
      listar: db.prepare<[string], LinhaCenario>('SELECT * FROM av_cenarios_markup WHERE av_id = ? ORDER BY ordem'),
      excluir: db.prepare<[string]>('DELETE FROM av_cenarios_markup WHERE av_id = ?'),
      inserir: db.prepare<[LinhaCenario]>(`
        INSERT INTO av_cenarios_markup (id, av_id, ordem, nome, markup, escolhido)
        VALUES (@id, @av_id, @ordem, @nome, @markup, @escolhido)
      `),
    };
  }

  async listar(avId: string): Promise<CenarioMarkup[]> {
    return this.sql.listar.all(avId).map((linha) => ({
      id: linha.id,
      avId: linha.av_id,
      ordem: linha.ordem,
      nome: linha.nome,
      markup: linha.markup,
      escolhido: linha.escolhido === 1,
    }));
  }

  async substituir(avId: string, cenarios: CenarioMarkup[]): Promise<void> {
    this.db.transaction(() => {
      this.sql.excluir.run(avId);
      for (const cenario of cenarios) {
        this.sql.inserir.run({
          id: cenario.id,
          av_id: avId,
          ordem: cenario.ordem,
          nome: cenario.nome,
          markup: cenario.markup,
          escolhido: cenario.escolhido ? 1 : 0,
        });
      }
    })();
  }
}
