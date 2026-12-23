import type { NoEstrutura } from '../dominio/estrutura-produto';
import type { BancoDeDados } from '../../../nucleo/infraestrutura/banco/conexao-sqlite';
import type { AreaInvestimento, ClassificacaoInvestimento, Investimento } from '../dominio/investimento';
import type { DadosSecaoProduto, RepositorioSecaoProduto } from '../dominio/repositorio-secao-produto';
import type { ItemSimilar, SecaoProduto } from '../dominio/secao-produto';

interface LinhaSecaoProduto {
  av_id: string;
  descritivo_tecnico_existente: number | null;
  descritivo_tecnico_disponivel: number | null;
  descritivo_tecnico_nao_aplica: number | null;
  desenho_2d_existente: number | null;
  desenho_2d_disponivel: number | null;
  desenho_2d_nao_aplica: number | null;
  desenho_3d_existente: number | null;
  desenho_3d_disponivel: number | null;
  desenho_3d_nao_aplica: number | null;
  desenho_interfaces_existente: number | null;
  desenho_interfaces_disponivel: number | null;
  desenho_interfaces_nao_aplica: number | null;
  normas_tecnicas_existente: number | null;
  normas_tecnicas_disponivel: number | null;
  normas_tecnicas_nao_aplica: number | null;
  requisitos_cliente_existente: number | null;
  requisitos_cliente_disponivel: number | null;
  requisitos_cliente_nao_aplica: number | null;
  requisitos_garantia_existente: number | null;
  requisitos_garantia_disponivel: number | null;
  requisitos_garantia_nao_aplica: number | null;
  descritivo_tecnico_link: string | null;
  desenho_2d_link: string | null;
  desenho_3d_link: string | null;
  desenho_interfaces_link: string | null;
  normas_tecnicas_link: string | null;
  requisitos_cliente_link: string | null;
  requisitos_garantia_link: string | null;
  escopo_tecnico: string | null;
  riscos_projeto: string | null;
  premissas_projeto: string | null;
  recursos_projeto: string | null;
  restricoes_projeto: string | null;
  info_complementar: string | null;
  prazo_prototipo_dias: number | null;
  item_similar: number | null;
  itens_similares: string | null;
  complexidade: string | null;
  material_principal: string | null;
  processo_principal: string | null;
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

interface LinhaNoEstrutura {
  id: string;
  av_id: string;
  pai_id: string | null;
  ordem: number;
  tipo: NoEstrutura['tipo'];
  codigo: string | null;
  descricao: string;
  quantidade: number | null;
  unidade: string | null;
  pecas_por_embalagem: number | null;
  qtd_embalagens: number | null;
  item_id: string | null;
}

const AREA = 'produto' as const;

export class RepositorioSecaoProdutoSqlite implements RepositorioSecaoProduto {
  private readonly sql;

  constructor(private readonly db: BancoDeDados) {
    this.sql = {
      obterSecao: db.prepare<[string], LinhaSecaoProduto>(
        'SELECT * FROM av_secao_produto WHERE av_id = ?',
      ),
      listarInvestimentos: db.prepare<[string, AreaInvestimento], LinhaInvestimento>(
        'SELECT * FROM av_investimentos WHERE av_id = ? AND area = ? ORDER BY ordem',
      ),
      listarEstrutura: db.prepare<[string], LinhaNoEstrutura>(
        'SELECT * FROM av_estrutura_produto WHERE av_id = ? ORDER BY ordem',
      ),
      excluirEstrutura: db.prepare<[string]>('DELETE FROM av_estrutura_produto WHERE av_id = ?'),
      inserirNoEstrutura: db.prepare<[LinhaNoEstrutura]>(`
        INSERT INTO av_estrutura_produto (id, av_id, pai_id, ordem, tipo, codigo, descricao, quantidade, unidade, pecas_por_embalagem, qtd_embalagens, item_id)
        VALUES (@id, @av_id, @pai_id, @ordem, @tipo, @codigo, @descricao, @quantidade, @unidade, @pecas_por_embalagem, @qtd_embalagens, @item_id)
      `),
      salvarSecao: db.prepare<[LinhaSecaoProduto]>(`
        INSERT INTO av_secao_produto (
          av_id, descritivo_tecnico_existente, descritivo_tecnico_disponivel, desenho_2d_existente,
          desenho_2d_disponivel, desenho_3d_existente, desenho_3d_disponivel,
          desenho_interfaces_existente, desenho_interfaces_disponivel, normas_tecnicas_existente,
          normas_tecnicas_disponivel, requisitos_cliente_existente, requisitos_cliente_disponivel,
          requisitos_garantia_existente, requisitos_garantia_disponivel,
          descritivo_tecnico_nao_aplica, desenho_2d_nao_aplica, desenho_3d_nao_aplica, desenho_interfaces_nao_aplica, normas_tecnicas_nao_aplica, requisitos_cliente_nao_aplica, requisitos_garantia_nao_aplica,
          descritivo_tecnico_link, desenho_2d_link, desenho_3d_link, desenho_interfaces_link,
          normas_tecnicas_link, requisitos_cliente_link, requisitos_garantia_link, escopo_tecnico,
          riscos_projeto, premissas_projeto, recursos_projeto, restricoes_projeto,
          info_complementar, prazo_prototipo_dias, item_similar, itens_similares, complexidade, material_principal, processo_principal, atualizado_em, atualizado_por
        ) VALUES (
          @av_id, @descritivo_tecnico_existente, @descritivo_tecnico_disponivel, @desenho_2d_existente,
          @desenho_2d_disponivel, @desenho_3d_existente, @desenho_3d_disponivel,
          @desenho_interfaces_existente, @desenho_interfaces_disponivel, @normas_tecnicas_existente,
          @normas_tecnicas_disponivel, @requisitos_cliente_existente, @requisitos_cliente_disponivel,
          @requisitos_garantia_existente, @requisitos_garantia_disponivel,
          @descritivo_tecnico_nao_aplica, @desenho_2d_nao_aplica, @desenho_3d_nao_aplica, @desenho_interfaces_nao_aplica, @normas_tecnicas_nao_aplica, @requisitos_cliente_nao_aplica, @requisitos_garantia_nao_aplica,
          @descritivo_tecnico_link, @desenho_2d_link, @desenho_3d_link, @desenho_interfaces_link,
          @normas_tecnicas_link, @requisitos_cliente_link, @requisitos_garantia_link, @escopo_tecnico,
          @riscos_projeto, @premissas_projeto, @recursos_projeto, @restricoes_projeto,
          @info_complementar, @prazo_prototipo_dias, @item_similar, @itens_similares, @complexidade, @material_principal, @processo_principal, @atualizado_em, @atualizado_por
        )
        ON CONFLICT (av_id) DO UPDATE SET
          descritivo_tecnico_existente  = excluded.descritivo_tecnico_existente,
          descritivo_tecnico_disponivel = excluded.descritivo_tecnico_disponivel,
          desenho_2d_existente          = excluded.desenho_2d_existente,
          desenho_2d_disponivel         = excluded.desenho_2d_disponivel,
          desenho_3d_existente          = excluded.desenho_3d_existente,
          desenho_3d_disponivel         = excluded.desenho_3d_disponivel,
          desenho_interfaces_existente  = excluded.desenho_interfaces_existente,
          desenho_interfaces_disponivel = excluded.desenho_interfaces_disponivel,
          normas_tecnicas_existente     = excluded.normas_tecnicas_existente,
          normas_tecnicas_disponivel    = excluded.normas_tecnicas_disponivel,
          requisitos_cliente_existente  = excluded.requisitos_cliente_existente,
          requisitos_cliente_disponivel = excluded.requisitos_cliente_disponivel,
          requisitos_garantia_existente = excluded.requisitos_garantia_existente,
          requisitos_garantia_disponivel = excluded.requisitos_garantia_disponivel,
          descritivo_tecnico_nao_aplica = excluded.descritivo_tecnico_nao_aplica,
          desenho_2d_nao_aplica = excluded.desenho_2d_nao_aplica,
          desenho_3d_nao_aplica = excluded.desenho_3d_nao_aplica,
          desenho_interfaces_nao_aplica = excluded.desenho_interfaces_nao_aplica,
          normas_tecnicas_nao_aplica = excluded.normas_tecnicas_nao_aplica,
          requisitos_cliente_nao_aplica = excluded.requisitos_cliente_nao_aplica,
          requisitos_garantia_nao_aplica = excluded.requisitos_garantia_nao_aplica,
          descritivo_tecnico_link  = excluded.descritivo_tecnico_link,
          desenho_2d_link          = excluded.desenho_2d_link,
          desenho_3d_link          = excluded.desenho_3d_link,
          desenho_interfaces_link  = excluded.desenho_interfaces_link,
          normas_tecnicas_link     = excluded.normas_tecnicas_link,
          requisitos_cliente_link  = excluded.requisitos_cliente_link,
          requisitos_garantia_link = excluded.requisitos_garantia_link,
          escopo_tecnico       = excluded.escopo_tecnico,
          riscos_projeto       = excluded.riscos_projeto,
          premissas_projeto    = excluded.premissas_projeto,
          recursos_projeto     = excluded.recursos_projeto,
          restricoes_projeto   = excluded.restricoes_projeto,
          info_complementar    = excluded.info_complementar,
          prazo_prototipo_dias = excluded.prazo_prototipo_dias,
          item_similar         = excluded.item_similar,
          itens_similares      = excluded.itens_similares,
          complexidade         = excluded.complexidade,
          material_principal   = excluded.material_principal,
          processo_principal   = excluded.processo_principal,
          atualizado_em       = excluded.atualizado_em,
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

  async obter(avId: string): Promise<DadosSecaoProduto | null> {
    const linhaSecao = this.sql.obterSecao.get(avId);
    if (!linhaSecao) return null;

    return {
      secao: paraSecaoEntidade(linhaSecao),
      estrutura: this.sql.listarEstrutura.all(avId).map(paraNoEntidade),
      investimentos: this.sql.listarInvestimentos.all(avId, AREA).map(paraInvestimentoEntidade),
    };
  }

  async salvarEstrutura(avId: string, estrutura: NoEstrutura[]): Promise<void> {
    this.db.transaction(() => {
      // Embalagem gravada antes da primeira gravação da aba: cria a seção vazia, senão a leitura não a vê.
      this.db.prepare('INSERT OR IGNORE INTO av_secao_produto (av_id) VALUES (?)').run(avId);
      this.gravarEstrutura(avId, estrutura);
    })();
  }

  /** Troca a estrutura da AV (dentro de uma transação aberta por quem chama). */
  private gravarEstrutura(avId: string, estrutura: NoEstrutura[]): void {
    this.sql.excluirEstrutura.run(avId);
    // A lista vem com o pai antes dos filhos, então a chave estrangeira do pai já existe ao inserir.
    for (const no of estrutura) {
      this.sql.inserirNoEstrutura.run({
        id: no.id,
        av_id: avId,
        pai_id: no.paiId,
        ordem: no.ordem,
        tipo: no.tipo,
        codigo: no.codigo,
        descricao: no.descricao,
        quantidade: no.quantidade,
        unidade: no.unidade,
        pecas_por_embalagem: no.pecasPorEmbalagem,
        qtd_embalagens: no.qtdEmbalagens ?? null,
        item_id: no.itemId ?? null,
      });
    }
  }

  async salvar(dados: DadosSecaoProduto): Promise<void> {
    const avId = dados.secao.avId;
    this.db.transaction(() => {
      this.sql.salvarSecao.run(paraSecaoLinha(dados.secao));
      this.gravarEstrutura(avId, dados.estrutura);
      this.sql.excluirInvestimentos.run(avId, AREA);
      for (const item of dados.investimentos) {
        this.sql.inserirInvestimento.run(paraInvestimentoLinha(avId, item));
      }
    })();
  }
}

function paraNoEntidade(linha: LinhaNoEstrutura): NoEstrutura {
  return {
    id: linha.id,
    avId: linha.av_id,
    paiId: linha.pai_id,
    ordem: linha.ordem,
    tipo: linha.tipo,
    codigo: linha.codigo,
    descricao: linha.descricao,
    quantidade: linha.quantidade,
    unidade: linha.unidade,
    pecasPorEmbalagem: linha.pecas_por_embalagem,
    qtdEmbalagens: linha.qtd_embalagens ?? null,
    itemId: linha.item_id ?? null,
  };
}

function paraBool(valor: number | null): boolean | null {
  return valor == null ? null : valor === 1;
}

function paraBoolLinha(valor: boolean | null | undefined): number | null {
  return valor == null ? null : valor ? 1 : 0;
}

/**
 * Lê a lista JSON de itens similares: textos (sem código indicado) ou pares texto/desenho. Conteúdo inválido vira
 * lista vazia (não derruba a tela).
 */
export function lerItensSimilares(valor: string | null): ItemSimilar[] {
  if (!valor) return [];
  try {
    const lista: unknown = JSON.parse(valor);
    if (!Array.isArray(lista)) return [];
    return lista.flatMap((item: unknown): ItemSimilar[] => {
      if (typeof item === 'string') return [{ texto: item, desenho: null }];
      if (typeof item !== 'object' || item === null) return [];
      const { texto, desenho } = item as Record<string, unknown>;
      return typeof texto === 'string' ? [{ texto, desenho: typeof desenho === 'string' ? desenho : null }] : [];
    });
  } catch {
    return [];
  }
}

function paraSecaoEntidade(linha: LinhaSecaoProduto): SecaoProduto {
  return {
    avId: linha.av_id,
    descritivoTecnicoExistente: paraBool(linha.descritivo_tecnico_existente),
    descritivoTecnicoDisponivel: paraBool(linha.descritivo_tecnico_disponivel),
    descritivoTecnicoNaoAplica: paraBool(linha.descritivo_tecnico_nao_aplica),
    desenho2dExistente: paraBool(linha.desenho_2d_existente),
    desenho2dDisponivel: paraBool(linha.desenho_2d_disponivel),
    desenho2dNaoAplica: paraBool(linha.desenho_2d_nao_aplica),
    desenho3dExistente: paraBool(linha.desenho_3d_existente),
    desenho3dDisponivel: paraBool(linha.desenho_3d_disponivel),
    desenho3dNaoAplica: paraBool(linha.desenho_3d_nao_aplica),
    desenhoInterfacesExistente: paraBool(linha.desenho_interfaces_existente),
    desenhoInterfacesDisponivel: paraBool(linha.desenho_interfaces_disponivel),
    desenhoInterfacesNaoAplica: paraBool(linha.desenho_interfaces_nao_aplica),
    normasTecnicasExistente: paraBool(linha.normas_tecnicas_existente),
    normasTecnicasDisponivel: paraBool(linha.normas_tecnicas_disponivel),
    normasTecnicasNaoAplica: paraBool(linha.normas_tecnicas_nao_aplica),
    requisitosClienteExistente: paraBool(linha.requisitos_cliente_existente),
    requisitosClienteDisponivel: paraBool(linha.requisitos_cliente_disponivel),
    requisitosClienteNaoAplica: paraBool(linha.requisitos_cliente_nao_aplica),
    requisitosGarantiaExistente: paraBool(linha.requisitos_garantia_existente),
    requisitosGarantiaDisponivel: paraBool(linha.requisitos_garantia_disponivel),
    requisitosGarantiaNaoAplica: paraBool(linha.requisitos_garantia_nao_aplica),
    descritivoTecnicoLink: linha.descritivo_tecnico_link,
    desenho2dLink: linha.desenho_2d_link,
    desenho3dLink: linha.desenho_3d_link,
    desenhoInterfacesLink: linha.desenho_interfaces_link,
    normasTecnicasLink: linha.normas_tecnicas_link,
    requisitosClienteLink: linha.requisitos_cliente_link,
    requisitosGarantiaLink: linha.requisitos_garantia_link,
    escopoTecnico: linha.escopo_tecnico,
    riscosProjeto: linha.riscos_projeto,
    premissasProjeto: linha.premissas_projeto,
    recursosProjeto: linha.recursos_projeto,
    restricoesProjeto: linha.restricoes_projeto,
    infoComplementar: linha.info_complementar,
    prazoPrototipoDias: linha.prazo_prototipo_dias,
    itemSimilar: paraBool(linha.item_similar),
    itensSimilares: lerItensSimilares(linha.itens_similares),
    complexidade: linha.complexidade,
    materialPrincipal: linha.material_principal,
    processoPrincipal: linha.processo_principal,
    atualizadoEm: linha.atualizado_em ? new Date(linha.atualizado_em) : null,
    atualizadoPor: linha.atualizado_por,
  };
}

function paraSecaoLinha(secao: SecaoProduto): LinhaSecaoProduto {
  return {
    av_id: secao.avId,
    descritivo_tecnico_existente: paraBoolLinha(secao.descritivoTecnicoExistente),
    descritivo_tecnico_disponivel: paraBoolLinha(secao.descritivoTecnicoDisponivel),
    descritivo_tecnico_nao_aplica: paraBoolLinha(secao.descritivoTecnicoNaoAplica),
    desenho_2d_existente: paraBoolLinha(secao.desenho2dExistente),
    desenho_2d_disponivel: paraBoolLinha(secao.desenho2dDisponivel),
    desenho_2d_nao_aplica: paraBoolLinha(secao.desenho2dNaoAplica),
    desenho_3d_existente: paraBoolLinha(secao.desenho3dExistente),
    desenho_3d_disponivel: paraBoolLinha(secao.desenho3dDisponivel),
    desenho_3d_nao_aplica: paraBoolLinha(secao.desenho3dNaoAplica),
    desenho_interfaces_existente: paraBoolLinha(secao.desenhoInterfacesExistente),
    desenho_interfaces_disponivel: paraBoolLinha(secao.desenhoInterfacesDisponivel),
    desenho_interfaces_nao_aplica: paraBoolLinha(secao.desenhoInterfacesNaoAplica),
    normas_tecnicas_existente: paraBoolLinha(secao.normasTecnicasExistente),
    normas_tecnicas_disponivel: paraBoolLinha(secao.normasTecnicasDisponivel),
    normas_tecnicas_nao_aplica: paraBoolLinha(secao.normasTecnicasNaoAplica),
    requisitos_cliente_existente: paraBoolLinha(secao.requisitosClienteExistente),
    requisitos_cliente_disponivel: paraBoolLinha(secao.requisitosClienteDisponivel),
    requisitos_cliente_nao_aplica: paraBoolLinha(secao.requisitosClienteNaoAplica),
    requisitos_garantia_existente: paraBoolLinha(secao.requisitosGarantiaExistente),
    requisitos_garantia_disponivel: paraBoolLinha(secao.requisitosGarantiaDisponivel),
    requisitos_garantia_nao_aplica: paraBoolLinha(secao.requisitosGarantiaNaoAplica),
    descritivo_tecnico_link: secao.descritivoTecnicoLink,
    desenho_2d_link: secao.desenho2dLink,
    desenho_3d_link: secao.desenho3dLink,
    desenho_interfaces_link: secao.desenhoInterfacesLink,
    normas_tecnicas_link: secao.normasTecnicasLink,
    requisitos_cliente_link: secao.requisitosClienteLink,
    requisitos_garantia_link: secao.requisitosGarantiaLink,
    escopo_tecnico: secao.escopoTecnico,
    riscos_projeto: secao.riscosProjeto,
    premissas_projeto: secao.premissasProjeto,
    recursos_projeto: secao.recursosProjeto,
    restricoes_projeto: secao.restricoesProjeto,
    info_complementar: secao.infoComplementar,
    prazo_prototipo_dias: secao.prazoPrototipoDias,
    item_similar: paraBoolLinha(secao.itemSimilar),
    itens_similares: secao.itensSimilares.length
      ? JSON.stringify(secao.itensSimilares.map((item) => (item.desenho === null ? item.texto : item)))
      : null,
    complexidade: secao.complexidade,
    material_principal: secao.materialPrincipal,
    processo_principal: secao.processoPrincipal,
    atualizado_em: secao.atualizadoEm ? secao.atualizadoEm.toISOString() : null,
    atualizado_por: secao.atualizadoPor,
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
