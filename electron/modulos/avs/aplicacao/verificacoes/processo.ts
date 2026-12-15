/** Regras da Eng. Processo (P1b–P5): pç/h no SAFER, eficiência, máquinas esquecidas ou estranhas, linhas incompletas. */
import { EFICIENCIA_PADRAO, normalizarNome, referenciaDoProcesso } from '@contratos/capacidade-pcp';
import type { Operacao } from '../../dominio/operacao';
import {
  type Alerta,
  chaveDoNo,
  ColecaoDeAlertas,
  type ContextoDeVerificacao,
  formatar,
  paraOperacaoDeReferencia,
  positivo,
  type Referencia,
} from './tipos';

/** Rótulo da operação na tela. */
const rotulo = (op: Operacao): string => (op.maquina ? `${op.descricao} · ${op.maquina}` : op.descricao);

/**
 * Mês do OEE vigente do SAFER para a mensagem ("2026-07" → "OEE vigente 07/2026").
 * @param referencia mês no formato aaaa-mm
 * @returns o texto, ou "" sem mês
 */
function oeeVigente(referencia: string | null | undefined): string {
  const [ano, mes] = (referencia ?? '').split('-');
  return ano && mes ? `OEE vigente ${mes}/${ano}` : '';
}

/** Máquinas (normalizadas) de uma lista de operações, com o primeiro nome digitado; as indiretas ficam de fora. */
function maquinasDe(operacoes: readonly Operacao[]): Map<string, string> {
  const maquinas = new Map<string, string>();
  for (const op of operacoes) {
    if (op.indireta) continue;
    const chave = normalizarNome(op.maquina);
    if (chave && !maquinas.has(chave)) maquinas.set(chave, (op.maquina as string).trim());
  }
  return maquinas;
}

/**
 * Verifica a Eng. Processo da AV.
 * @param ctx retrato da AV, similares, SAFER e tolerâncias
 * @returns alertas da seção (vazio se a seção não foi gravada)
 */
export function verificarProcesso(ctx: ContextoDeVerificacao): Alerta[] {
  const dados = ctx.processo;
  if (!dados) return [];
  const { config, safer } = ctx;
  const alertas = new ColecaoDeAlertas('processo');
  const operacoes = dados.operacoes;
  const referencias = ctx.referencias.processo.filter(
    (r): r is Referencia & { processo: NonNullable<Referencia['processo']> } => r.processo !== null,
  );
  const comReferencias = referencias.length >= config.minimoReferencias;
  const maquinasNovas = referenciaDoProcesso(operacoes.map(paraOperacaoDeReferencia)).maquinasNovas;

  for (const op of operacoes) {
    const maquina = normalizarNome(op.maquina);
    const descricao = normalizarNome(op.descricao);
    const sufixo = `${normalizarNome(op.bloco)}|${descricao}|${maquina}`;
    const medidos = { pecasHora: op.pecasHora, maquina, eficiencia: op.eficiencia };

    // Mão de obra indireta (ex.: Recebimento) vai para o rateio: fora da conta, sem cobrança de pç/h.
    if (op.indireta) continue;

    // P4: linha incompleta. A máquina é opcional (há operações manuais, como embalar e receber).
    if (!positivo(op.pecasHora)) {
      alertas.adicionar('P4', 'atencao', `op:${sufixo}`, `Operação "${op.descricao}" sem pç/h.`, rotulo(op), [], medidos);
    }

    if (maquina && positivo(op.pecasHora)) {
      // (P1a, a pç/h comparada com a mediana das similares, saiu em 0.20.0: o tamanho da peça muda a pç/h e
      // a AV não tem como saber isso. Fica só a comparação com o SAFER.)
      // P1b: acima do padrão da máquina (a 100%) no SAFER.
      const noSafer = safer?.get(maquina);
      if (noSafer && positivo(noSafer.pecasHora) && op.pecasHora > noSafer.pecasHora) {
        alertas.adicionar(
          'P1b',
          'atencao',
          sufixo,
          `pç/h ${formatar(op.pecasHora)} em "${rotulo(op)}" acima do padrão da máquina no SAFER (${formatar(noSafer.pecasHora)} a 100%${oeeVigente(noSafer.referencia) ? `, ${oeeVigente(noSafer.referencia)}` : ''}).`,
          rotulo(op),
          ['SAFER'],
          medidos,
        );
      }
    }

    // P2: eficiência padrão (info) ou manual longe da eficiência de custo do SAFER (atenção).
    if (op.eficienciaOrigem === 'padrao') {
      alertas.adicionar(
        'P2',
        'info',
        sufixo,
        `Eficiência padrão de ${EFICIENCIA_PADRAO}% em "${rotulo(op)}": o SAFER não tem eficiência robusta para a máquina.`,
        rotulo(op),
        [],
        medidos,
      );
    } else if (op.eficienciaOrigem !== 'safer' && positivo(op.eficiencia) && maquina) {
      const noSafer = safer?.get(maquina);
      if (noSafer && noSafer.eficienciaOrigem === 'safer' && Math.abs(op.eficiencia - noSafer.eficiencia) > config.diferencaEficienciaPp) {
        alertas.adicionar(
          'P2',
          'atencao',
          sufixo,
          `Eficiência ${formatar(op.eficiencia)}% em "${rotulo(op)}"; SAFER: ${formatar(noSafer.eficiencia)}%${oeeVigente(noSafer.referencia) ? ` (${oeeVigente(noSafer.referencia)})` : ''}.`,
          rotulo(op),
          ['SAFER'],
          medidos,
        );
      }
    }
  }

  // P4: conjunto/componente da Estrutura sem nenhuma operação.
  const blocosComOperacao = new Set(operacoes.map((op) => op.bloco));
  for (const no of ctx.produto?.estrutura ?? []) {
    if (no.tipo !== 'conjunto' && no.tipo !== 'componente') continue;
    const chave = chaveDoNo(no);
    if (!blocosComOperacao.has(chave)) {
      alertas.adicionar('P4', 'atencao', `bloco:${chave}`, `"${no.descricao}" está na Estrutura sem nenhuma operação.`, no.descricao, [], {
        operacoes: 0,
      });
    }
  }

  if (comReferencias) {
    const daAv = maquinasDe(operacoes);
    const presenca = new Map<string, { nome: string; numeros: string[] }>();
    for (const r of referencias) {
      for (const [chave, nome] of maquinasDe(r.processo.operacoes)) {
        const atual = presenca.get(chave) ?? { nome, numeros: [] };
        atual.numeros.push(r.numero);
        presenca.set(chave, atual);
      }
    }

    // P3: máquina da maioria das similares que não aparece aqui.
    for (const [chave, { nome, numeros }] of presenca) {
      if (daAv.has(chave) || (numeros.length / referencias.length) * 100 < config.presencaMinimaPct) continue;
      alertas.adicionar(
        'P3',
        'atencao',
        chave,
        `"${nome}" aparece em ${numeros.length} de ${referencias.length} AVs similares (${numeros.join(', ')}) e não está na sequência.`,
        nome,
        numeros,
        { ausente: true },
      );
    }

    // P5: máquina que nenhuma similar usa (máquina em aquisição fica de fora).
    for (const [chave, nome] of daAv) {
      if (presenca.has(chave) || maquinasNovas.has(chave)) continue;
      alertas.adicionar(
        'P5',
        'info',
        chave,
        `"${nome}" não aparece em nenhuma das ${referencias.length} AVs similares. Confira se é a máquina certa.`,
        nome,
        referencias.map((r) => r.numero),
        { maquina: chave },
      );
    }
  }

  return alertas.lista();
}
