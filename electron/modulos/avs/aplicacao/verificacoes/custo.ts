/** Regras do Mapa de Custo (C1–C5): matéria-prima esquecida, divergência com o Processo, valores destoantes. */
import { normalizarNome } from '@contratos/capacidade-pcp';
import { custoPorPeca, type ItemCustoMaterial, type ItemCustoProcesso } from '../../dominio/secao-custo';
import { foraDaFaixa, mediana } from './estatistica';
import {
  type Alerta,
  chaveDoNo,
  chaveOperacaoMaquina,
  ColecaoDeAlertas,
  type ContextoDeVerificacao,
  formatar,
  normalizarTexto,
  positivo,
  type Referencia,
} from './tipos';


const TAXAS = [
  { campo: 'taxaMod', sigla: 'mod', rotulo: 'MOD' },
  { campo: 'taxaMoi', sigla: 'moi', rotulo: 'MOI' },
  { campo: 'taxaGgf', sigla: 'ggf', rotulo: 'GGF' },
] as const satisfies readonly { campo: keyof ItemCustoProcesso; sigla: string; rotulo: string }[];

/** Identidade de um material: o código, se houver; senão a descrição. */
const identidade = (m: Pick<ItemCustoMaterial, 'codigoItem' | 'descricao'>): string =>
  normalizarTexto(m.codigoItem) || normalizarTexto(m.descricao);

const moeda = (valor: number): string => `R$ ${formatar(valor)}`;

type ReferenciaComCusto = Referencia & { custo: NonNullable<Referencia['custo']> };

/**
 * Um valor por similar e a mediana, se houver similares suficientes.
 * @param referencias similares com Mapa de Custo
 * @param extrair valor da similar (ou `null` quando ela não tem)
 * @param minimo mínimo de similares com valor
 */
function comparar(
  referencias: readonly ReferenciaComCusto[],
  extrair: (r: ReferenciaComCusto) => number | null,
  minimo: number,
): { meio: number; numeros: string[] } | null {
  const valores = referencias
    .map((r) => ({ numero: r.numero, valor: extrair(r) }))
    .filter((v): v is { numero: string; valor: number } => positivo(v.valor));
  if (valores.length < minimo) return null;
  const meio = mediana(valores.map((v) => v.valor));
  return meio === null ? null : { meio, numeros: valores.map((v) => v.numero) };
}

/**
 * Verifica o Mapa de Custo da AV.
 * @param ctx retrato da AV, similares e tolerâncias
 * @returns alertas da seção (vazio se a seção não foi gravada)
 */
export function verificarCusto(ctx: ContextoDeVerificacao): Alerta[] {
  const dados = ctx.custo;
  if (!dados) return [];
  const { config } = ctx;
  const alertas = new ColecaoDeAlertas('custo');
  const referencias = ctx.referencias.custo.filter((r): r is ReferenciaComCusto => r.custo !== null);

  // C1: matéria-prima da Estrutura sem linha de matéria-prima no custo.
  const materiasPrimas = dados.materiais.filter((m) => m.secao === 'materia_prima');
  const codigoDoItem = new Map((ctx.itens ?? []).map((item) => [item.id, item.codigo]));
  for (const no of ctx.produto?.estrutura ?? []) {
    if (no.tipo !== 'materia_prima') continue;
    const codigo = normalizarTexto(no.codigo);
    const descricao = normalizarTexto(no.descricao);
    const achou = materiasPrimas.some(
      (m) =>
        (m.itemId ?? null) === (no.itemId ?? null) &&
        ((codigo !== '' && normalizarTexto(m.codigoItem) === codigo) || normalizarTexto(m.descricao) === descricao),
    );
    if (!achou) {
      // Em múltiplos itens, o mesmo material pode faltar em mais de um: a chave e o texto dizem em qual.
      const produto = codigoDoItem.get(no.itemId ?? '');
      const chave = produto ? `${normalizarTexto(produto)}|${chaveDoNo(no)}` : chaveDoNo(no);
      alertas.adicionar('C1', 'atencao', chave, `A matéria-prima "${no.descricao}" da Estrutura${produto ? ` do item ${produto}` : ''} não tem linha no custo.`, no.descricao, [], {
        ausente: true,
      });
    }
  }

  // C2: pç/h e colaboradores diferentes dos da Eng. Processo para a mesma operação.
  const operacoes = ctx.processo?.operacoes ?? [];
  for (const linha of dados.processo) {
    const chave = chaveOperacaoMaquina(linha.processo, linha.maquina);
    // No conjunto, a mesma operação e máquina podem estar em duas peças, com pç/h diferentes.
    const op = operacoes.find((o) => chaveOperacaoMaquina(o.descricao, o.maquina) === chave && (!linha.bloco || o.bloco === linha.bloco));
    if (!op) continue;
    const diferencas: string[] = [];
    if (linha.pecasHora != null && op.pecasHora != null && linha.pecasHora !== op.pecasHora) {
      diferencas.push(`pç/h ${formatar(linha.pecasHora)} (Eng. Processo: ${formatar(op.pecasHora)})`);
    }
    if (linha.qtdeColaboradores != null && op.qtdeOperadores != null && linha.qtdeColaboradores !== op.qtdeOperadores) {
      diferencas.push(`${formatar(linha.qtdeColaboradores)} colaborador(es) (Eng. Processo: ${formatar(op.qtdeOperadores)})`);
    }
    if (diferencas.length) {
      const nome = linha.maquina ? `${linha.processo ?? ''} · ${linha.maquina}` : (linha.processo ?? '');
      alertas.adicionar('C2', 'atencao', linha.bloco ? `${linha.bloco}|${chave}` : chave, `"${nome}" no custo com ${diferencas.join(' e ')}.`, nome, [], {
        pecasHora: linha.pecasHora,
        colaboradores: linha.qtdeColaboradores,
        pecasHoraProcesso: op.pecasHora,
        operadoresProcesso: op.qtdeOperadores,
      });
    }
  }

  // C3: custo unitário do material longe das similares (mesmo código ou descrição).
  for (const m of dados.materiais) {
    if (!positivo(m.custoUnitario)) continue;
    const id = identidade(m);
    const usaCodigo = normalizarTexto(m.codigoItem) !== '';
    const ref = comparar(
      referencias,
      (r) =>
        r.custo.materiais.find((x) => positivo(x.custoUnitario) && (usaCodigo ? normalizarTexto(x.codigoItem) : normalizarTexto(x.descricao)) === id)
          ?.custoUnitario ?? null,
      config.minimoReferencias,
    );
    if (ref && foraDaFaixa(m.custoUnitario, ref.meio, config.toleranciaMaterialPct)) {
      alertas.adicionar(
        'C3',
        'atencao',
        `${m.secao}|${id}`,
        `Custo unitário ${moeda(m.custoUnitario)} de "${m.descricao}"; similares: mediana ${moeda(ref.meio)} (${ref.numeros.join(', ')}).`,
        m.descricao,
        ref.numeros,
        { custoUnitario: m.custoUnitario },
      );
    }
  }

  // C4: taxas da máquina diferentes das usadas nas similares (só informa).
  for (const linha of dados.processo) {
    const maquina = normalizarNome(linha.maquina);
    if (!maquina) continue;
    for (const { campo, sigla, rotulo } of TAXAS) {
      const valor = linha[campo];
      if (!positivo(valor)) continue;
      const ref = comparar(
        referencias,
        (r) => r.custo.processo.find((x) => normalizarNome(x.maquina) === maquina && positivo(x[campo]))?.[campo] ?? null,
        config.minimoReferencias,
      );
      if (ref && foraDaFaixa(valor, ref.meio, config.toleranciaMaterialPct)) {
        alertas.adicionar(
          'C4',
          'info',
          `${maquina}|${sigla}`,
          `Taxa ${rotulo} ${moeda(valor)} em "${linha.maquina}"; similares: mediana ${moeda(ref.meio)} (${ref.numeros.join(', ')}).`,
          linha.maquina,
          ref.numeros,
          { taxa: valor },
        );
      }
    }
  }

  // C5: custo total por peça longe das similares.
  const total = custoPorPeca(dados);
  if (positivo(total)) {
    const ref = comparar(referencias, (r) => custoPorPeca(r.custo), config.minimoReferencias);
    if (ref && foraDaFaixa(total, ref.meio, config.toleranciaCustoTotalPct)) {
      alertas.adicionar(
        'C5',
        'atencao',
        'total',
        `Custo por peça ${ctx.composicao === 'multiplo' ? '(média dos itens) ' : ''}${moeda(total)}; similares: mediana ${moeda(ref.meio)} (${ref.numeros.join(', ')}).`,
        'Custo por peça',
        ref.numeros,
        { total },
      );
    }
  }

  return alertas.lista();
}
