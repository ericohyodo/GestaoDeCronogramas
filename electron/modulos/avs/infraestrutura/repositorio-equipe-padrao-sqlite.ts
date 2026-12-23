import type { BancoDeDados } from '../../../nucleo/infraestrutura/banco/conexao-sqlite';
import type { PadraoDaArea } from '../aplicacao/equipe-padrao';
import type { RepositorioEquipePadrao } from '../aplicacao/portas';

/** Padrões de responsável por área (tabela av_equipe_padrao, migração 0061). */
export class RepositorioEquipePadraoSqlite implements RepositorioEquipePadrao {
  constructor(private readonly db: BancoDeDados) {}

  async listar(): Promise<PadraoDaArea[]> {
    return (
      this.db.prepare('SELECT area, linha, usuario_id FROM av_equipe_padrao ORDER BY area, linha').all() as {
        area: PadraoDaArea['area'];
        linha: string;
        usuario_id: string;
      }[]
    ).map((linha) => ({ area: linha.area, linha: linha.linha, usuarioId: linha.usuario_id }));
  }

  async substituir(padroes: PadraoDaArea[]): Promise<void> {
    const inserir = this.db.prepare('INSERT INTO av_equipe_padrao (area, linha, usuario_id) VALUES (?, ?, ?)');
    this.db.transaction(() => {
      this.db.prepare('DELETE FROM av_equipe_padrao').run();
      for (const padrao of padroes) inserir.run(padrao.area, padrao.linha, padrao.usuarioId);
    })();
  }
}
