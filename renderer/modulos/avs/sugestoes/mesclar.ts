import type { EficienciaMaquinaDTO, SecaoCustoMaterialDTO, TipoNoEstruturaDTO } from '@contratos/avs.contrato';
import type {
  OrigemSugestaoDTO,
  SugestaoDeEstruturaDTO,
  SugestaoDeMaterialDTO,
  SugestaoDeNoDTO,
  SugestaoDeOperacaoDTO,
  SugestaoDeTaxasDTO,
  SugestaoDeTextoDTO,
  SugestoesSecaoAvDTO,
} from '@contratos/ia.contrato';
import { type LinhaMaterialEditavel, novaLinhaMaterial } from '../linha-de-material';
import { alterarLinhaProcesso, type LinhaProcessoEditavel } from '../linha-de-processo';
import { aplicarEficienciaEmLote, type BlocoEditavel, blocoVazio, paraLinha } from '../processo/modelo';
import { normalizar } from '../processo/sugestoes';

// =====================================================================================================
// "Sugerir com IA" (0.17.0), funções puras: transformar a resposta em itens do painel e aplicar o que a
// pessoa aceitou no estado do formulário. Regra de ouro: nunca sobrescrever o que já foi preenchido.
// =====================================================================================================

/** Um item do painel de sugestões. */
export type ItemDeSugestao =
  | { id: string; tipo: 'texto'; sugestao: SugestaoDeTextoDTO }
  | { id: string; tipo: 'estrutura'; sugestao: SugestaoDeEstruturaDTO }
  | { id: string; tipo: 'operacao'; sugestao: SugestaoDeOperacaoDTO }
  | { id: string; tipo: 'material'; sugestao: SugestaoDeMaterialDTO }
  | { id: string; tipo: 'taxas'; sugestao: SugestaoDeTaxasDTO };

/** Linhas aceitas ainda não gravadas: chave da linha → rótulo da origem (para o selo na tabela). */
export type LinhasSugeridas = ReadonlyMap<string, string>;

/**
 * Itens do painel, na ordem da resposta, com id próprio para aceitar ou descartar um a um.
 * @param sugestoes resposta do "Sugerir com IA"
 */
export function itensDasSugestoes(sugestoes: SugestoesSecaoAvDTO): ItemDeSugestao[] {
  if (sugestoes.secao === 'produto') {
    return [
      ...sugestoes.textos.map((sugestao, i): ItemDeSugestao => ({ id: `texto-${i}`, tipo: 'texto', sugestao })),
      ...(sugestoes.estrutura ? [{ id: 'estrutura', tipo: 'estrutura', sugestao: sugestoes.estrutura } as const] : []),
    ];
  }
  if (sugestoes.secao === 'processo') {
    return sugestoes.operacoes.map((sugestao, i) => ({ id: `operacao-${i}`, tipo: 'operacao', sugestao }));
  }
  return [
    ...sugestoes.materiais.map((sugestao, i): ItemDeSugestao => ({ id: `material-${i}`, tipo: 'material', sugestao })),
    ...sugestoes.taxas.map((sugestao, i): ItemDeSugestao => ({ id: `taxas-${i}`, tipo: 'taxas', sugestao })),
  ];
}

/**
 * Selo de origem da sugestão.
 * @param origem AV parecida, catálogo ou IA
 */
export function rotuloDaOrigem(origem: OrigemSugestaoDTO): string {
  if (origem.tipo === 'av') return `Baseado na ${origem.numero}`;
  return origem.tipo === 'catalogo' ? 'Catálogo' : 'Sugestão da IA';
}

/** Número sugerido → texto do formulário (vazio quando não há). */
export const textoDoNumero = (valor: number | null): string => (valor === null ? '' : String(valor));

// --- Eng. Processo ---------------------------------------------------------------------------------

/**
 * Acrescenta as operações aceitas no fim dos blocos (cria o bloco se não existir). Operação já presente no
 * bloco (mesma descrição e máquina) não é repetida. A eficiência não vem da IA: fica para o SAFER.
 * @param blocos blocos atuais da aba
 * @param sugestoes operações aceitas
 * @returns os blocos novos e as linhas criadas (chave → origem)
 */
export function aceitarOperacoes(
  blocos: Readonly<Record<string, BlocoEditavel>>,
  sugestoes: readonly SugestaoDeOperacaoDTO[],
): { blocos: Record<string, BlocoEditavel>; sugeridas: Map<string, string> } {
  const novos: Record<string, BlocoEditavel> = { ...blocos };
  const sugeridas = new Map<string, string>();
  const chaveDaOperacao = (descricao: string, maquina: string | null | undefined) =>
    `${normalizar(descricao)}|${normalizar(maquina)}`;
  for (const sugestao of sugestoes) {
    const bloco = novos[sugestao.peca] ?? blocoVazio(sugestao.peca);
    const chave = chaveDaOperacao(sugestao.descricao, sugestao.maquina);
    if (bloco.operacoes.some((linha) => chaveDaOperacao(linha.descricao, linha.maquina) === chave)) continue;
    const linha = paraLinha(
      {
        descricao: sugestao.descricao.trim(),
        maquina: sugestao.maquina,
        setor: sugestao.setor,
        qtdeOperadores: sugestao.qtdeOperadores,
        pecasHora: sugestao.pecasHora,
      },
      undefined,
      // Pç/h tirada de outra AV fica marcada com o número dela; senão, é da IA.
      sugestao.origem.tipo === 'av'
        ? { origem: 'av', referencia: sugestao.origem.numero }
        : { origem: 'ia', referencia: rotuloDaOrigem(sugestao.origem) },
    );
    novos[sugestao.peca] = { ...bloco, operacoes: [...bloco.operacoes, linha] };
    sugeridas.set(linha.chave, rotuloDaOrigem(sugestao.origem));
  }
  return { blocos: novos, sugeridas };
}

/**
 * Eficiência das operações aceitas: a do SAFER, ou o padrão de 65% quando o SAFER não tem (mesma regra do
 * "Atualizar eficiências"). As demais linhas não mudam.
 * @param blocos blocos da aba
 * @param chaves linhas sugeridas
 * @param eficiencias resposta do SAFER para as máquinas dessas linhas
 * @param lidaEm instante da leitura (ISO)
 */
export function aplicarEficienciasNasSugeridas(
  blocos: Readonly<Record<string, BlocoEditavel>>,
  chaves: ReadonlySet<string>,
  eficiencias: readonly EficienciaMaquinaDTO[],
  lidaEm: string,
): Record<string, BlocoEditavel> {
  const porMaquina = new Map(eficiencias.map((item) => [item.maquina, item]));
  return Object.fromEntries(
    Object.entries(blocos).map(([chave, bloco]) => [
      chave,
      {
        ...bloco,
        operacoes: bloco.operacoes.map((linha) => {
          if (!chaves.has(linha.chave)) return linha;
          const achada = porMaquina.get(linha.maquina.trim());
          return achada ? aplicarEficienciaEmLote(linha, achada, lidaEm) : linha;
        }),
      },
    ]),
  );
}

// --- Eng. Produto ----------------------------------------------------------------------------------

/**
 * Texto sugerido entra só no campo vazio.
 * @param atual valor do campo na tela
 * @param sugerido texto da IA
 */
export const aceitarTexto = (atual: string, sugerido: string): string => (atual.trim() ? atual : sugerido);

/** Nó da árvore da tela (mesmo formato do `NoEditavel` da Estrutura de Produto; aqui sem depender do .tsx). */
export interface NoSugerido {
  chave: string;
  paiChave: string | null;
  tipo: TipoNoEstruturaDTO;
  codigo: string;
  descricao: string;
  quantidade: string;
  unidade: string;
  pecasPorEmbalagem: string;
  qtdEmbalagens: string;
}

/**
 * Estrutura sugerida → nós da árvore da tela (chaves locais). As embalagens ficam de fora: são do bloco
 * Embalagem, com responsável e gravação próprios. Filho de item que ficou de fora vai para a raiz.
 * @param itens itens da sugestão, com o pai pela `ref`
 * @param novaChave gera a chave local de cada nó
 */
export function estruturaDaSugestao(itens: readonly SugestaoDeNoDTO[], novaChave: () => string): NoSugerido[] {
  const chavePorRef = new Map<number, string>();
  const nos: NoSugerido[] = [];
  for (const item of itens) {
    if (item.tipo === 'embalagem') continue;
    const chave = novaChave();
    chavePorRef.set(item.ref, chave);
    nos.push({
      chave,
      paiChave: item.pai === null ? null : (chavePorRef.get(item.pai) ?? null),
      tipo: item.tipo,
      codigo: item.codigo ?? '',
      descricao: item.descricao,
      quantidade: textoDoNumero(item.quantidade),
      unidade: item.unidade ?? '',
      pecasPorEmbalagem: '',
      qtdEmbalagens: '',
    });
  }
  return nos;
}

// --- Mapa de Custo ---------------------------------------------------------------------------------

/** Preenche o campo só se estiver vazio. */
const seVazio = (atual: string, novo: string): string => (atual.trim() ? atual : novo);

/**
 * Materiais aceitos: linha que já existe na seção (mesmo código ou mesma descrição) só tem os campos vazios
 * completados; as demais entram no fim. Custo unitário nunca vem da IA.
 * @param porSecao linhas atuais de cada tabela de materiais
 * @param sugestoes materiais aceitos
 * @param novaChave gera a chave das linhas novas
 * @returns as tabelas novas e as linhas tocadas (chave → origem)
 */
export function aceitarMateriais(
  porSecao: Readonly<Record<SecaoCustoMaterialDTO, LinhaMaterialEditavel[]>>,
  sugestoes: readonly SugestaoDeMaterialDTO[],
  novaChave: () => string,
): { porSecao: Record<SecaoCustoMaterialDTO, LinhaMaterialEditavel[]>; sugeridas: Map<string, string> } {
  const resultado = { ...porSecao };
  const sugeridas = new Map<string, string>();
  for (const sugestao of sugestoes) {
    const linhas = [...resultado[sugestao.secao]];
    const indice = linhas.findIndex(
      (linha) =>
        (sugestao.codigoItem && linha.codigoItem.trim() && normalizar(linha.codigoItem) === normalizar(sugestao.codigoItem)) ||
        normalizar(linha.descricao) === normalizar(sugestao.descricao),
    );
    const base = indice >= 0 ? linhas[indice]! : { ...novaLinhaMaterial(novaChave()), descricao: sugestao.descricao };
    const linha: LinhaMaterialEditavel = {
      ...base,
      codigoItem: seVazio(base.codigoItem, sugestao.codigoItem ?? ''),
      qtdeBruta: seVazio(base.qtdeBruta, textoDoNumero(sugestao.qtdeBruta)),
      qtdeNet: seVazio(base.qtdeNet, textoDoNumero(sugestao.qtdeNet)),
      unidadeMedida: seVazio(base.unidadeMedida, sugestao.unidadeMedida ?? ''),
    };
    const mudou = indice < 0 || JSON.stringify(linha) !== JSON.stringify(base);
    if (!mudou) continue; // linha já completa: fica como está, sem selo
    if (indice >= 0) linhas[indice] = linha;
    else linhas.push(linha);
    resultado[sugestao.secao] = linhas;
    sugeridas.set(linha.chave, rotuloDaOrigem(sugestao.origem));
  }
  return { porSecao: resultado, sugeridas };
}

/**
 * Taxas aceitas: só nas linhas de mesmo processo e máquina e só nas taxas vazias. O custo da linha é
 * recalculado (a não ser que tenha sido digitado à mão).
 * @param linhas linhas de processo do custo
 * @param sugestoes taxas aceitas
 */
export function aceitarTaxas(
  linhas: readonly LinhaProcessoEditavel[],
  sugestoes: readonly SugestaoDeTaxasDTO[],
): { linhas: LinhaProcessoEditavel[]; sugeridas: Map<string, string> } {
  const chave = (processo: string | null, maquina: string | null) => `${normalizar(processo)}|${normalizar(maquina)}`;
  const sugeridas = new Map<string, string>();
  const novas = linhas.map((linha) => {
    const sugestao = sugestoes.find((item) => chave(item.processo, item.maquina) === chave(linha.processo, linha.maquina));
    if (!sugestao) return linha;
    let atualizada = linha;
    for (const campo of ['taxaMod', 'taxaMoi', 'taxaGgf'] as const) {
      if (!atualizada[campo].trim() && sugestao[campo] !== null) {
        atualizada = alterarLinhaProcesso(atualizada, campo, textoDoNumero(sugestao[campo]));
      }
    }
    if (atualizada !== linha) sugeridas.set(linha.chave, rotuloDaOrigem(sugestao.origem));
    return atualizada;
  });
  return { linhas: novas, sugeridas };
}
