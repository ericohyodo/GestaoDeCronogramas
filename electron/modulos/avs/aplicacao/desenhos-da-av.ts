import type { ComposicaoAv, ItemDaAv } from '../dominio/composicao-av';
import type { NoEstrutura } from '../dominio/estrutura-produto';
import type { Anexo } from '../dominio/anexo';
import type { Area } from '../dominio/area';
import { propostaBloqueiaAvanco, type PropostaDesign, type RepositorioPropostaDesign } from '../dominio/proposta-design';
import type { RepositorioSecaoProduto } from '../dominio/repositorio-secao-produto';
import { chaveDoNo } from './verificacoes/tipos';

// =====================================================================================================
// Desenhos da AV por código: quais códigos precisam de desenho, aceite e proposta Ferkoda próprios.
// Item único: um só. Múltiplos itens: um por item. Conjunto: o do conjunto e um por componente da estrutura.
// =====================================================================================================

/** Chave do desenho da AV de item único e do próprio conjunto. */
export const DESENHO_DA_AV = '';

export interface DesenhoDaAv {
  /** Vazio (AV ou conjunto), id do item ou chave do componente (`cod:…`/`desc:…`). */
  chave: string;
  papel: 'unico' | 'item' | 'conjunto' | 'componente';
  codigo: string | null;
  descricao: string;
}

/** O que da AV define os desenhos. */
export interface AvComDesenhos {
  id: string;
  composicao: ComposicaoAv;
  itens: readonly ItemDaAv[];
  codigo: string | null;
  descricao: string;
}

/**
 * Desenhos de uma AV, na ordem da tela.
 * @param av AV com o tipo e os itens
 * @param estrutura árvore do produto (só usada na AV de conjunto)
 * @returns um desenho por código, sem repetir componente usado em mais de um ponto da árvore
 */
export function desenhosDaAv(av: AvComDesenhos, estrutura: readonly NoEstrutura[]): DesenhoDaAv[] {
  if (av.composicao === 'multiplo') {
    return av.itens.map(({ id, codigo, descricao }) => ({ chave: id, papel: 'item', codigo, descricao }));
  }
  const daAv: DesenhoDaAv = {
    chave: DESENHO_DA_AV,
    papel: av.composicao === 'conjunto' ? 'conjunto' : 'unico',
    codigo: av.codigo,
    descricao: av.descricao,
  };
  if (av.composicao !== 'conjunto') return [daAv];
  const componentes = new Map<string, DesenhoDaAv>();
  const chaveDoConjunto = chaveDoNo({ codigo: av.codigo, descricao: av.descricao });
  for (const no of estrutura) {
    if (no.tipo !== 'componente' && no.tipo !== 'conjunto') continue;
    const chave = chaveDoNo(no);
    if (chave === chaveDoConjunto || componentes.has(chave)) continue;
    componentes.set(chave, { chave, papel: 'componente', codigo: no.codigo, descricao: no.descricao });
  }
  return [daAv, ...componentes.values()];
}

/** Nome do desenho para mensagens: o código ou, sem ele, a descrição. */
export const nomeDoDesenho = (desenho: DesenhoDaAv): string => desenho.codigo?.trim() || desenho.descricao;

/**
 * Quantos anexos de uma área pertencem ao desenho. Na AV de item único, todos os da área.
 * @param anexos anexos da AV
 * @param secao área dona dos anexos (`comercial` = desenho do cliente; `produto` = desenho Ferkoda)
 */
export function contarAnexosDoDesenho(anexos: readonly Anexo[], secao: Area, desenho: DesenhoDaAv): number {
  return anexos.filter((anexo) => anexo.secao === secao && (desenho.papel === 'unico' || anexo.desenho === desenho.chave)).length;
}

/** Leitura dos desenhos da AV e das propostas que ainda valem (as de códigos que saíram da AV são ignoradas). */
export class ConsultaDeDesenhos {
  constructor(
    private readonly produto: Pick<RepositorioSecaoProduto, 'obter'>,
    private readonly propostas: Pick<RepositorioPropostaDesign, 'listar'>,
  ) {}

  /** Desenhos da AV; a estrutura só é lida na AV de conjunto. */
  async listar(av: AvComDesenhos): Promise<DesenhoDaAv[]> {
    const estrutura = av.composicao === 'conjunto' ? ((await this.produto.obter(av.id))?.estrutura ?? []) : [];
    return desenhosDaAv(av, estrutura);
  }

  /**
   * Desenhos cuja proposta Ferkoda atende a uma condição.
   * @param av AV a consultar
   * @param filtro condição sobre a proposta (padrão: impede a AV de sair do Eng. Produto)
   */
  async comProposta(
    av: AvComDesenhos,
    filtro: (proposta: PropostaDesign) => boolean = propostaBloqueiaAvanco,
  ): Promise<DesenhoDaAv[]> {
    const chaves = new Set((await this.propostas.listar(av.id)).filter(filtro).map((proposta) => proposta.desenho));
    if (chaves.size === 0) return [];
    return (await this.listar(av)).filter((desenho) => chaves.has(desenho.chave));
  }
}
