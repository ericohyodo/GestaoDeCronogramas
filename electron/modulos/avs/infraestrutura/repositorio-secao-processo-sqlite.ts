import type { BancoDeDados } from '../../../nucleo/infraestrutura/banco/conexao-sqlite';
import type { AreaInvestimento, ClassificacaoInvestimento, Investimento } from '../dominio/investimento';
import type { BlocoProcesso } from '../dominio/bloco-processo';
import {
  type InvestimentosDaOperacao,
  type OrigemEficiencia,
  type OrigemPecasHora,
  type Operacao,
  validarInvestimentosDaOperacao,
} from '../dominio/operacao';
import type { DadosSecaoProcesso, RepositorioSecaoProcesso } from '../dominio/repositorio-secao-processo';
import type { SecaoProcesso } from '../dominio/secao-processo';

interface LinhaSecaoProcesso {
  av_id: string;
  prazo_producao_dias: number | null;
  layout_sem_alteracoes: number;
  atualizado_em: string | null;
  atualizado_por: string | null;
}

interface LinhaInvestimento {
  id: string;
  av_id: string;
  area: AreaInvestimento;
  descricao: string;
  classificacao: ClassificacaoInvestimento | null;
  valor: number | null;
  ordem: number;
}

interface LinhaOperacao {
  id: string;
  av_id: string;
  ordem: number;
  bloco: string;
  descricao: string;
  maquina: string | null;
  setor: string | null;
  indireta: number;
  qtde_operadores: number | null;
  pecas_hora: number | null;
  pecas_hora_origem: OrigemPecasHora | null;
  pecas_hora_referencia: string | null;
  eficiencia: number | null;
  eficiencia_origem: OrigemEficiencia | null;
  eficiencia_lida_em: string | null;
  /** JSON de `InvestimentosDaOperacao`. */
  investimentos: string | null;
  croqui: string | null;
}

interface LinhaBloco {
  av_id: string;
  chave: string;
  codigo_ferkoda: string | null;
  croqui: string | null;
  base_origem: string | null;
}

const AREA = 'processo' as const;

export class RepositorioSecaoProcessoSqlite implements RepositorioSecaoProcesso {
  private readonly sql;

  constructor(private readonly db: BancoDeDados) {
    this.sql = {
      obterSecao: db.prepare<[string], LinhaSecaoProcesso>(
        'SELECT * FROM av_secao_processo WHERE av_id = ?',
      ),
      listarInvestimentos: db.prepare<[string, AreaInvestimento], LinhaInvestimento>(
        'SELECT * FROM av_investimentos WHERE av_id = ? AND area = ? ORDER BY ordem',
      ),
      listarOperacoes: db.prepare<[string], LinhaOperacao>(
        'SELECT * FROM av_operacoes WHERE av_id = ? ORDER BY ordem',
      ),
      excluirOperacoes: db.prepare<[string]>('DELETE FROM av_operacoes WHERE av_id = ?'),
      inserirOperacao: db.prepare<[LinhaOperacao]>(`
        INSERT INTO av_operacoes (id, av_id, ordem, bloco, descricao, maquina, setor, indireta, qtde_operadores, pecas_hora,
                                  pecas_hora_origem, pecas_hora_referencia, eficiencia, eficiencia_origem, eficiencia_lida_em, investimentos, croqui)
        VALUES (@id, @av_id, @ordem, @bloco, @descricao, @maquina, @setor, @indireta, @qtde_operadores, @pecas_hora,
                @pecas_hora_origem, @pecas_hora_referencia, @eficiencia, @eficiencia_origem, @eficiencia_lida_em, @investimentos, @croqui)
      `),
      listarBlocos: db.prepare<[string], LinhaBloco>('SELECT * FROM av_processo_blocos WHERE av_id = ? ORDER BY chave'),
      excluirBlocos: db.prepare<[string]>('DELETE FROM av_processo_blocos WHERE av_id = ?'),
      inserirBloco: db.prepare<[LinhaBloco]>(`
        INSERT INTO av_processo_blocos (av_id, chave, codigo_ferkoda, croqui, base_origem)
        VALUES (@av_id, @chave, @codigo_ferkoda, @croqui, @base_origem)
      `),
      salvarSecao: db.prepare<[LinhaSecaoProcesso]>(`
        INSERT INTO av_secao_processo (av_id, prazo_producao_dias, layout_sem_alteracoes, atualizado_em, atualizado_por)
        VALUES (@av_id, @prazo_producao_dias, @layout_sem_alteracoes, @atualizado_em, @atualizado_por)
        ON CONFLICT (av_id) DO UPDATE SET
          prazo_producao_dias = excluded.prazo_producao_dias,
          layout_sem_alteracoes = excluded.layout_sem_alteracoes,
          atualizado_em        = excluded.atualizado_em,
          atualizado_por       = excluded.atualizado_por
      `),
      excluirInvestimentos: db.prepare<[string, AreaInvestimento]>(
        'DELETE FROM av_investimentos WHERE av_id = ? AND area = ?',
      ),
      inserirInvestimento: db.prepare<[LinhaInvestimento]>(`
        INSERT INTO av_investimentos (id, av_id, area, descricao, classificacao, valor, ordem)
        VALUES (@id, @av_id, @area, @descricao, @classificacao, @valor, @ordem)
      `),
    };
  }

  async obter(avId: string): Promise<DadosSecaoProcesso | null> {
    const linhaSecao = this.sql.obterSecao.get(avId);
    if (!linhaSecao) return null;

    return {
      secao: paraSecaoEntidade(linhaSecao),
      blocos: this.sql.listarBlocos.all(avId).map(paraBlocoEntidade),
      operacoes: this.sql.listarOperacoes.all(avId).map(paraOperacaoEntidade),
      investimentos: this.sql.listarInvestimentos.all(avId, AREA).map(paraInvestimentoEntidade),
    };
  }

  async salvar(dados: DadosSecaoProcesso): Promise<void> {
    const avId = dados.secao.avId;
    this.db.transaction(() => {
      this.sql.salvarSecao.run(paraSecaoLinha(dados.secao));
      this.sql.excluirOperacoes.run(avId);
      for (const item of dados.operacoes) {
        this.sql.inserirOperacao.run(paraOperacaoLinha(avId, item));
      }
      this.sql.excluirBlocos.run(avId);
      for (const bloco of dados.blocos) {
        // Bloco sem nada próprio não precisa de linha (as operações já dizem a que bloco pertencem).
        if (!bloco.codigoFerkoda && !bloco.croqui && !bloco.baseOrigem) continue;
        this.sql.inserirBloco.run({
          av_id: avId,
          chave: bloco.chave,
          codigo_ferkoda: bloco.codigoFerkoda,
          croqui: bloco.croqui,
          base_origem: bloco.baseOrigem,
        });
      }
      this.sql.excluirInvestimentos.run(avId, AREA);
      for (const item of dados.investimentos) {
        this.sql.inserirInvestimento.run(paraInvestimentoLinha(avId, item));
      }
    })();
  }
}

function paraSecaoEntidade(linha: LinhaSecaoProcesso): SecaoProcesso {
  return {
    avId: linha.av_id,
    prazoProducaoDias: linha.prazo_producao_dias,
    layoutSemAlteracoes: linha.layout_sem_alteracoes === 1,
    atualizadoEm: linha.atualizado_em ? new Date(linha.atualizado_em) : null,
    atualizadoPor: linha.atualizado_por,
  };
}

function paraSecaoLinha(secao: SecaoProcesso): LinhaSecaoProcesso {
  return {
    av_id: secao.avId,
    prazo_producao_dias: secao.prazoProducaoDias,
    layout_sem_alteracoes: secao.layoutSemAlteracoes ? 1 : 0,
    atualizado_em: secao.atualizadoEm ? secao.atualizadoEm.toISOString() : null,
    atualizado_por: secao.atualizadoPor,
  };
}

function paraOperacaoEntidade(linha: LinhaOperacao): Operacao {
  return {
    id: linha.id,
    avId: linha.av_id,
    ordem: linha.ordem,
    bloco: linha.bloco,
    descricao: linha.descricao,
    maquina: linha.maquina,
    setor: linha.setor,
    indireta: linha.indireta === 1,
    qtdeOperadores: linha.qtde_operadores,
    pecasHora: linha.pecas_hora,
    pecasHoraOrigem: linha.pecas_hora_origem ?? null,
    pecasHoraReferencia: linha.pecas_hora_referencia ?? null,
    eficiencia: linha.eficiencia,
    eficienciaOrigem: linha.eficiencia_origem,
    eficienciaLidaEm: linha.eficiencia_lida_em ? new Date(linha.eficiencia_lida_em) : null,
    investimentos: lerInvestimentos(linha.investimentos),
    croqui: linha.croqui,
  };
}

function paraOperacaoLinha(avId: string, item: Operacao): LinhaOperacao {
  return {
    id: item.id,
    av_id: avId,
    ordem: item.ordem,
    bloco: item.bloco,
    descricao: item.descricao,
    maquina: item.maquina,
    setor: item.setor,
    indireta: item.indireta ? 1 : 0,
    qtde_operadores: item.qtdeOperadores,
    pecas_hora: item.pecasHora,
    pecas_hora_origem: item.pecasHoraOrigem,
    pecas_hora_referencia: item.pecasHoraReferencia,
    eficiencia: item.eficiencia,
    eficiencia_origem: item.eficienciaOrigem,
    eficiencia_lida_em: item.eficienciaLidaEm ? item.eficienciaLidaEm.toISOString() : null,
    investimentos: JSON.stringify(item.investimentos),
    croqui: item.croqui,
  };
}

/** JSON gravado → investimentos; linhas antigas (sem JSON) ou corrompidas viram "tudo existente". */
function lerInvestimentos(json: string | null): InvestimentosDaOperacao {
  if (!json) return validarInvestimentosDaOperacao(null);
  try {
    return validarInvestimentosDaOperacao(JSON.parse(json) as Parameters<typeof validarInvestimentosDaOperacao>[0]);
  } catch {
    return validarInvestimentosDaOperacao(null);
  }
}

function paraBlocoEntidade(linha: LinhaBloco): BlocoProcesso {
  return {
    chave: linha.chave,
    codigoFerkoda: linha.codigo_ferkoda,
    croqui: linha.croqui,
    baseOrigem: linha.base_origem,
  };
}

function paraInvestimentoEntidade(linha: LinhaInvestimento): Investimento {
  return {
    id: linha.id,
    avId: linha.av_id,
    area: linha.area,
    descricao: linha.descricao,
    classificacao: linha.classificacao,
    valor: linha.valor,
    ordem: linha.ordem,
  };
}

function paraInvestimentoLinha(avId: string, item: Investimento): LinhaInvestimento {
  return {
    id: item.id,
    av_id: avId,
    area: AREA,
    descricao: item.descricao,
    classificacao: item.classificacao,
    valor: item.valor,
    ordem: item.ordem,
  };
}
