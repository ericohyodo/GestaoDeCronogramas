// ─── Avisos que viram e-mail e controle do resumo diário, por segmento (migração 0065) ────────

import type { SegmentoEmailDTO } from '../aplicacao/portas';
import type { BancoDeDados } from '../../../nucleo/infraestrutura/banco/conexao-sqlite';
import {
  type EventoDeEmail,
  type FilaDeEventosDeEmail,
  MODELOS_DE_EMAIL,
  type ModeloDeEmail,
  type ModelosAtivos,
} from '../aplicacao/notificacoes-por-email';

interface LinhaEvento {
  id: string;
  usuario_id: string;
  categoria: EventoDeEmail['categoria'];
  tipo: string;
  titulo: string;
  mensagem: string;
  situacao: EventoDeEmail['situacao'];
  chave: string | null;
  criado_em: string;
}

const paraEvento = (linha: LinhaEvento): EventoDeEmail => ({
  id: linha.id,
  usuarioId: linha.usuario_id,
  categoria: linha.categoria,
  tipo: linha.tipo,
  titulo: linha.titulo,
  mensagem: linha.mensagem,
  situacao: linha.situacao,
  chave: linha.chave,
  criadoEm: new Date(linha.criado_em),
});

/** Tabelas de cada segmento: nomes fixos no código (nunca vêm da tela). */
const TABELAS_DO_SEGMENTO: Record<SegmentoEmailDTO, { eventos: string; resumo: string }> = {
  av: { eventos: 'email_eventos_av', resumo: 'email_resumo_diario_av' },
  projetos: { eventos: 'email_eventos_projetos', resumo: 'email_resumo_diario_projetos' },
};

export class FilaDeEventosSqlite implements FilaDeEventosDeEmail {
  private readonly eventos: string;
  private readonly resumo: string;

  /** @param segmento AV ou Projetos: cada um tem as suas tabelas */
  constructor(
    private readonly db: BancoDeDados,
    segmento: SegmentoEmailDTO,
  ) {
    ({ eventos: this.eventos, resumo: this.resumo } = TABELAS_DO_SEGMENTO[segmento]);
  }

  async registrar(evento: EventoDeEmail): Promise<void> {
    // OR IGNORE: o índice único (usuário, tipo, chave) descarta o aviso de rotina repetido.
    this.db
      .prepare(
        `INSERT OR IGNORE INTO ${this.eventos} (id, usuario_id, categoria, tipo, titulo, mensagem, situacao, chave, criado_em)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(evento.id, evento.usuarioId, evento.categoria, evento.tipo, evento.titulo, evento.mensagem, evento.situacao, evento.chave, evento.criadoEm.toISOString());
  }

  async reservarLotes(limite: Date, gerarLote: () => string): Promise<{ usuarioId: string; eventos: EventoDeEmail[] }[]> {
    // Uma transação: no SQLite só um PC escreve por vez, então o lote marcado aqui é só desta instância.
    return this.db.transaction(() => {
      const usuarios = this.db
        .prepare(
          `SELECT usuario_id FROM ${this.eventos} WHERE lote IS NULL
           GROUP BY usuario_id HAVING MIN(criado_em) <= ?`,
        )
        .pluck()
        .all(limite.toISOString()) as string[];
      return usuarios.map((usuarioId) => {
        const lote = gerarLote();
        this.db.prepare(`UPDATE ${this.eventos} SET lote = ? WHERE usuario_id = ? AND lote IS NULL`).run(lote, usuarioId);
        const eventos = (this.db.prepare(`SELECT * FROM ${this.eventos} WHERE lote = ? ORDER BY criado_em`).all(lote) as LinhaEvento[]).map(paraEvento);
        return { usuarioId, eventos };
      });
    })();
  }

  async reservarResumoDoDia(dia: string, instancia: string, agora: Date): Promise<boolean> {
    const resultado = this.db
      .prepare(`INSERT OR IGNORE INTO ${this.resumo} (dia, iniciado_em, instancia) VALUES (?, ?, ?)`)
      .run(dia, agora.toISOString(), instancia);
    return resultado.changes === 1;
  }
}

/** Liga/desliga de cada modelo, na tabela chave/valor da configuração de e-mail (ligado por padrão). */
export class ModelosAtivosSqlite implements ModelosAtivos {
  constructor(private readonly db: BancoDeDados) {}

  async obter(): Promise<Record<ModeloDeEmail, boolean>> {
    const ler = this.db.prepare('SELECT valor FROM email_configuracao WHERE chave = ?').pluck();
    return Object.fromEntries(MODELOS_DE_EMAIL.map((modelo) => [modelo, ler.get(`modelo_${modelo}`) !== '0'])) as Record<ModeloDeEmail, boolean>;
  }

  async salvar(modelos: Record<ModeloDeEmail, boolean>): Promise<void> {
    const gravar = this.db.prepare(
      'INSERT INTO email_configuracao (chave, valor) VALUES (?, ?) ON CONFLICT (chave) DO UPDATE SET valor = excluded.valor',
    );
    this.db.transaction(() => {
      for (const modelo of MODELOS_DE_EMAIL) gravar.run(`modelo_${modelo}`, modelos[modelo] ? '1' : '0');
    })();
  }
}
