// Rótulos de valores das AVs sem dependência de componentes de tela: podem ser usados em funções puras
// (ex.: exportação do Mapa de Custo em Excel) e testados fora do Next.
import type { ClassificacaoInvestimentoDTO, SecaoCustoMaterialDTO } from '@contratos/avs.contrato';

export const ROTULO_SECAO_CUSTO_MATERIAL: Record<SecaoCustoMaterialDTO, string> = {
  materia_prima: 'Matéria-prima',
  outros_insumos: 'Outros insumos',
  embalagem: 'Embalagem',
};

export const ROTULO_CLASSIFICACAO_INVESTIMENTO: Record<ClassificacaoInvestimentoDTO, string> = {
  capex: 'Capex',
  suporte_desenvolvimento: 'Suporte Desenvolvimento',
  sup_des_ou_cliente: 'Sup. Des. ou Cliente',
  cliente: 'Cliente',
};
