import type { BancoDeDados } from '../../../nucleo/infraestrutura/banco/conexao-sqlite';
import type { ConsultaDeSimilaridade } from '../aplicacao/portas';
import { ETAPA_EXCLUIDA } from '../dominio/exclusao-av';
import type { PerfilDeSimilaridade } from '../dominio/similaridade';
import { lerItensSimilares } from './repositorio-secao-produto-sqlite';

interface LinhaPerfil {
  id: string;
  numero: string;
  descricao: string;
  codigo: string | null;
  familia: string | null;
  linha: string | null;
  cliente: string | null;
  programa: string | null;
  item_portfolio_id: string | null;
  material_principal: string | null;
  processo_principal: string | null;
  escopo_tecnico: string | null;
  itens_similares: string | null;
  etapa_atual: number;
}

/** Lê os perfis de similaridade das AVs (menos as excluídas) num único SELECT (AV + seção da Eng. Produto). */
export class ConsultaDeSimilaridadeSqlite implements ConsultaDeSimilaridade {
  private readonly sql;

  constructor(db: BancoDeDados) {
    this.sql = db.prepare<[], LinhaPerfil>(`
      SELECT av.id, av.numero, av.descricao, av.codigo, av.familia, av.linha, av.cliente, av.programa,
             av.item_portfolio_id, av.etapa_atual,
             p.material_principal, p.processo_principal, p.escopo_tecnico, p.itens_similares
      FROM av LEFT JOIN av_secao_produto p ON p.av_id = av.id
      WHERE av.etapa_atual <> ${ETAPA_EXCLUIDA}
    `);
  }

  async listarPerfis(): Promise<PerfilDeSimilaridade[]> {
    return this.sql.all().map((l) => ({
      avId: l.id,
      numero: l.numero,
      descricao: l.descricao,
      codigo: l.codigo,
      familia: l.familia,
      linha: l.linha,
      cliente: l.cliente,
      programa: l.programa,
      itemPortfolioId: l.item_portfolio_id,
      materialPrincipal: l.material_principal,
      processoPrincipal: l.processo_principal,
      escopoTecnico: l.escopo_tecnico,
      itensSimilares: lerItensSimilares(l.itens_similares).map((item) => item.texto),
      etapaAtual: l.etapa_atual,
    }));
  }
}
