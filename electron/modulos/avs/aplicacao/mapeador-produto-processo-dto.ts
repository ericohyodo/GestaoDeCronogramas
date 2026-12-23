import type { InvestimentoDTO, OperacaoDTO, SecaoProdutoDTO, SecaoProcessoDTO } from '@contratos/avs.contrato';
import type { Investimento } from '../dominio/investimento';
import { CATEGORIAS_INVESTIMENTO_OPERACAO, type CategoriaInvestimentoOperacao, type Operacao } from '../dominio/operacao';
import type { DadosSecaoProcesso } from '../dominio/repositorio-secao-processo';
import type { DadosSecaoProduto } from '../dominio/repositorio-secao-produto';

function paraInvestimentoDTO(item: Investimento): InvestimentoDTO {
  return { id: item.id, descricao: item.descricao, classificacao: item.classificacao, valor: item.valor };
}

export function paraOperacaoDTO(item: Operacao): OperacaoDTO {
  return {
    id: item.id,
    bloco: item.bloco,
    descricao: item.descricao,
    maquina: item.maquina,
    setor: item.setor,
    indireta: item.indireta,
    qtdeOperadores: item.qtdeOperadores,
    pecasHora: item.pecasHora,
    pecasHoraOrigem: item.pecasHoraOrigem,
    pecasHoraReferencia: item.pecasHoraReferencia,
    eficiencia: item.eficiencia,
    eficienciaOrigem: item.eficienciaOrigem,
    eficienciaLidaEm: item.eficienciaLidaEm ? item.eficienciaLidaEm.toISOString() : null,
    croqui: item.croqui,
    investimentos: {
      acessorios: { ...item.investimentos.acessorios },
      ferramental: { ...item.investimentos.ferramental },
      maquina: { ...item.investimentos.maquina },
      dispositivo: { ...item.investimentos.dispositivo },
    },
  };
}

const ROTULOS_CATEGORIA: Record<CategoriaInvestimentoOperacao, string> = {
  acessorios: 'Acessórios / layout',
  ferramental: 'Ferramental',
  maquina: 'Máquinas e equipamentos',
  dispositivo: 'Dispositivos de controle',
};

/**
 * Investimentos das operações somados por categoria e por quem paga, no formato dos investimentos por categoria
 * (Ferkoda → capex, Cliente → cliente) para o Resumo e os relatórios.
 * @param operacoes operações da AV
 * @returns uma linha por categoria × pagador com valor > 0
 */
export function investimentosPorOperacao(operacoes: readonly Operacao[]): InvestimentoDTO[] {
  const linhas: InvestimentoDTO[] = [];
  for (const categoria of CATEGORIAS_INVESTIMENTO_OPERACAO) {
    for (const pagador of ['ferkoda', 'cliente'] as const) {
      const valor = operacoes.reduce((soma, operacao) => {
        const item = operacao.investimentos[categoria];
        return (item.pagoPor ?? 'ferkoda') === pagador ? soma + (item.valor ?? 0) : soma;
      }, 0);
      if (valor > 0) {
        linhas.push({
          id: `operacoes-${categoria}-${pagador}`,
          descricao: `${ROTULOS_CATEGORIA[categoria]} (operações${pagador === 'cliente' ? ', pago pelo cliente' : ''})`,
          classificacao: pagador === 'cliente' ? 'cliente' : 'capex',
          valor,
        });
      }
    }
  }
  return linhas;
}

export function paraSecaoProdutoDTO(dados: DadosSecaoProduto | null, versao: number): SecaoProdutoDTO {
  if (!dados) {
    return {
      descritivoTecnicoExistente: null,
      descritivoTecnicoDisponivel: null,
      descritivoTecnicoNaoAplica: null,
      desenho2dExistente: null,
      desenho2dDisponivel: null,
      desenho2dNaoAplica: null,
      desenho3dExistente: null,
      desenho3dDisponivel: null,
      desenho3dNaoAplica: null,
      desenhoInterfacesExistente: null,
      desenhoInterfacesDisponivel: null,
      desenhoInterfacesNaoAplica: null,
      normasTecnicasExistente: null,
      normasTecnicasDisponivel: null,
      normasTecnicasNaoAplica: null,
      requisitosClienteExistente: null,
      requisitosClienteDisponivel: null,
      requisitosClienteNaoAplica: null,
      requisitosGarantiaExistente: null,
      requisitosGarantiaDisponivel: null,
      requisitosGarantiaNaoAplica: null,
      descritivoTecnicoLink: null,
      desenho2dLink: null,
      desenho3dLink: null,
      desenhoInterfacesLink: null,
      normasTecnicasLink: null,
      requisitosClienteLink: null,
      requisitosGarantiaLink: null,
      escopoTecnico: null,
      riscosProjeto: null,
      premissasProjeto: null,
      recursosProjeto: null,
      restricoesProjeto: null,
      infoComplementar: null,
      prazoPrototipoDias: null,
      itemSimilar: null,
      itensSimilares: [],
      complexidade: null,
      materialPrincipal: null,
      processoPrincipal: null,
      estrutura: [],
      investimentos: [],
      atualizadoEm: null,
      versao,
    };
  }

  const { secao } = dados;
  return {
    descritivoTecnicoExistente: secao.descritivoTecnicoExistente,
    descritivoTecnicoDisponivel: secao.descritivoTecnicoDisponivel,
    descritivoTecnicoNaoAplica: secao.descritivoTecnicoNaoAplica,
    desenho2dExistente: secao.desenho2dExistente,
    desenho2dDisponivel: secao.desenho2dDisponivel,
    desenho2dNaoAplica: secao.desenho2dNaoAplica,
    desenho3dExistente: secao.desenho3dExistente,
    desenho3dDisponivel: secao.desenho3dDisponivel,
    desenho3dNaoAplica: secao.desenho3dNaoAplica,
    desenhoInterfacesExistente: secao.desenhoInterfacesExistente,
    desenhoInterfacesDisponivel: secao.desenhoInterfacesDisponivel,
    desenhoInterfacesNaoAplica: secao.desenhoInterfacesNaoAplica,
    normasTecnicasExistente: secao.normasTecnicasExistente,
    normasTecnicasDisponivel: secao.normasTecnicasDisponivel,
    normasTecnicasNaoAplica: secao.normasTecnicasNaoAplica,
    requisitosClienteExistente: secao.requisitosClienteExistente,
    requisitosClienteDisponivel: secao.requisitosClienteDisponivel,
    requisitosClienteNaoAplica: secao.requisitosClienteNaoAplica,
    requisitosGarantiaExistente: secao.requisitosGarantiaExistente,
    requisitosGarantiaDisponivel: secao.requisitosGarantiaDisponivel,
    requisitosGarantiaNaoAplica: secao.requisitosGarantiaNaoAplica,
    descritivoTecnicoLink: secao.descritivoTecnicoLink,
    desenho2dLink: secao.desenho2dLink,
    desenho3dLink: secao.desenho3dLink,
    desenhoInterfacesLink: secao.desenhoInterfacesLink,
    normasTecnicasLink: secao.normasTecnicasLink,
    requisitosClienteLink: secao.requisitosClienteLink,
    requisitosGarantiaLink: secao.requisitosGarantiaLink,
    escopoTecnico: secao.escopoTecnico,
    riscosProjeto: secao.riscosProjeto,
    premissasProjeto: secao.premissasProjeto,
    recursosProjeto: secao.recursosProjeto,
    restricoesProjeto: secao.restricoesProjeto,
    infoComplementar: secao.infoComplementar,
    prazoPrototipoDias: secao.prazoPrototipoDias,
    itemSimilar: secao.itemSimilar,
    itensSimilares: secao.itensSimilares,
    complexidade: secao.complexidade,
    materialPrincipal: secao.materialPrincipal,
    processoPrincipal: secao.processoPrincipal,
    estrutura: dados.estrutura.map((no) => ({
      id: no.id,
      paiId: no.paiId,
      tipo: no.tipo,
      codigo: no.codigo,
      descricao: no.descricao,
      quantidade: no.quantidade,
      unidade: no.unidade,
      pecasPorEmbalagem: no.pecasPorEmbalagem,
      qtdEmbalagens: no.qtdEmbalagens ?? null,
      itemId: no.itemId ?? null,
    })),
    investimentos: dados.investimentos.map(paraInvestimentoDTO),
    atualizadoEm: secao.atualizadoEm ? secao.atualizadoEm.toISOString() : null,
    versao,
  };
}

export function paraSecaoProcessoDTO(dados: DadosSecaoProcesso | null, versao: number): SecaoProcessoDTO {
  if (!dados) {
    return {
      prazoProducaoDias: null,
      layoutSemAlteracoes: false,
      blocos: [],
      operacoes: [],
      investimentos: [],
      investimentosPorOperacao: [],
      atualizadoEm: null,
      versao,
    };
  }
  return {
    prazoProducaoDias: dados.secao.prazoProducaoDias,
    layoutSemAlteracoes: dados.secao.layoutSemAlteracoes,
    blocos: dados.blocos.map((bloco) => ({ ...bloco })),
    operacoes: dados.operacoes.map(paraOperacaoDTO),
    investimentos: dados.investimentos.map(paraInvestimentoDTO),
    investimentosPorOperacao: investimentosPorOperacao(dados.operacoes),
    atualizadoEm: dados.secao.atualizadoEm ? dados.secao.atualizadoEm.toISOString() : null,
    versao,
  };
}
