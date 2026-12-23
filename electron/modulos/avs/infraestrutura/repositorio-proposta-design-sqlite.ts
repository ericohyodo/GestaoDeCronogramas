import type { BancoDeDados } from '../../../nucleo/infraestrutura/banco/conexao-sqlite';
import type { PropostaDesign, RepositorioPropostaDesign, StatusPropostaDesign } from '../dominio/proposta-design';

interface Linha {
  av_id: string;
  desenho: string;
  ha_proposta: number;
  justificativa: string | null;
  status: StatusPropostaDesign;
  enviada_em: string | null;
  enviada_por: string | null;
  decidida_em: string | null;
  decidida_por: string | null;
  motivo_reprovacao: string | null;
  desenho_aceito_em: string | null;
  desenho_aceito_por: string | null;
  atualizado_em: string;
}

const data = (texto: string | null) => (texto ? new Date(texto) : null);

/** Proposta Ferkoda de design por desenho da AV (tabela av_proposta_design, migrações 0062 e 0079). */
export class RepositorioPropostaDesignSqlite implements RepositorioPropostaDesign {
  constructor(private readonly db: BancoDeDados) {}

  async listar(avId: string): Promise<PropostaDesign[]> {
    const linhas = this.db.prepare('SELECT * FROM av_proposta_design WHERE av_id = ?').all(avId) as Linha[];
    return linhas.map((linha) => ({
      avId: linha.av_id,
      desenho: linha.desenho,
      haProposta: linha.ha_proposta === 1,
      justificativa: linha.justificativa,
      status: linha.status,
      enviadaEm: data(linha.enviada_em),
      enviadaPor: linha.enviada_por,
      decididaEm: data(linha.decidida_em),
      decididaPor: linha.decidida_por,
      motivoReprovacao: linha.motivo_reprovacao,
      desenhoAceitoEm: data(linha.desenho_aceito_em),
      desenhoAceitoPor: linha.desenho_aceito_por,
      atualizadoEm: new Date(linha.atualizado_em),
    }));
  }

  async salvar(p: PropostaDesign): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO av_proposta_design (av_id, desenho, ha_proposta, justificativa, status, enviada_em, enviada_por, decidida_em,
           decidida_por, motivo_reprovacao, desenho_aceito_em, desenho_aceito_por, atualizado_em)
         VALUES (@av_id, @desenho, @ha_proposta, @justificativa, @status, @enviada_em, @enviada_por, @decidida_em, @decidida_por,
           @motivo_reprovacao, @desenho_aceito_em, @desenho_aceito_por, @atualizado_em)
         ON CONFLICT (av_id, desenho) DO UPDATE SET
           ha_proposta = excluded.ha_proposta, justificativa = excluded.justificativa, status = excluded.status,
           enviada_em = excluded.enviada_em, enviada_por = excluded.enviada_por, decidida_em = excluded.decidida_em,
           decidida_por = excluded.decidida_por, motivo_reprovacao = excluded.motivo_reprovacao,
           desenho_aceito_em = excluded.desenho_aceito_em, desenho_aceito_por = excluded.desenho_aceito_por,
           atualizado_em = excluded.atualizado_em`,
      )
      .run({
        av_id: p.avId,
        desenho: p.desenho,
        ha_proposta: p.haProposta ? 1 : 0,
        justificativa: p.justificativa,
        status: p.status,
        enviada_em: p.enviadaEm?.toISOString() ?? null,
        enviada_por: p.enviadaPor,
        decidida_em: p.decididaEm?.toISOString() ?? null,
        decidida_por: p.decididaPor,
        motivo_reprovacao: p.motivoReprovacao,
        desenho_aceito_em: p.desenhoAceitoEm?.toISOString() ?? null,
        desenho_aceito_por: p.desenhoAceitoPor,
        atualizado_em: p.atualizadoEm.toISOString(),
      });
  }
}
