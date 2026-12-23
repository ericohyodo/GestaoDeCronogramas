import type { ResultadoChecagemDTO } from '@contratos/portfolio.contrato';
import type {
  AreaEquipeAvDTO,
  EtapaDeDeclinioDTO,
} from '@contratos/avs.contrato';
import type { Tom } from '@/compartilhado/ui/Etiqueta';

export const ROTULO_AREA: Record<AreaEquipeAvDTO, string> = {
  comercial: 'Comercial',
  produto: 'Eng. Produto',
  processo: 'Eng. Processo',
  pcp: 'PCP',
  custo: 'Mapa de Custo',
  embalagem: 'Embalagem',
};

// Rótulos sem dependência de componentes (usados também fora da tela, ex.: exportação em Excel).
export { ROTULO_CLASSIFICACAO_INVESTIMENTO, ROTULO_SECAO_CUSTO_MATERIAL } from './rotulos-de-valores';

/** Itens do checklist "Dados de Entrada Técnica" — cada um vira um par de campos `<chave>Existente`/`<chave>Disponivel`. */
export const ITENS_CHECKLIST_PRODUTO = [
  {
    chave: 'desenho3d',
    rotulo: 'Desenho de Produto 3D',
    ajuda: 'Modelo tridimensional (CAD) do produto, usado para projetar ferramental e simular a fabricação.',
  },
  {
    chave: 'normasTecnicas',
    rotulo: 'Normas Técnicas',
    ajuda: 'Normas e especificações que o produto precisa atender (ABNT, ISO, normas do cliente).',
  },
  {
    chave: 'requisitosCliente',
    rotulo: 'Requisitos Específicos do Cliente',
    ajuda: 'Exigências particulares do cliente: testes, certificações, acabamento, rastreabilidade, embalagem especial.',
  },
] as const;

/** Tom da etiqueta por chave de etapa — declínios em perigo, conclusão em sucesso, resto neutro/info. */
export function tomDaEtapa(chave: string): Tom {
  if (chave === 'declinada_cliente' || chave === 'declinada_empresa') return 'perigo';
  if (chave === 'excluida') return 'neutro';
  if (chave === 'projeto_criado' || chave === 'portfolio_concluida') return 'sucesso';
  if (chave === 'sd_aberta' || chave === 'proposta_enviada') return 'destaque';
  return 'info';
}

export const ROTULO_ETAPA_DECLINIO: Record<EtapaDeDeclinioDTO, string> = {
  declinada_cliente: 'Declinada pelo cliente',
  declinada_empresa: 'Declinada internamente',
};

/** Rótulo e cor da conclusão de cada área na AV de Item de Portfólio. */
export const RESULTADO_VISUAL: Record<ResultadoChecagemDTO, { rotulo: string; tom: Tom }> = {
  confere: { rotulo: 'Confere', tom: 'sucesso' },
  ressalvas: { rotulo: 'Com ressalvas', tom: 'alerta' },
  diverge: { rotulo: 'Não confere', tom: 'perigo' },
};
