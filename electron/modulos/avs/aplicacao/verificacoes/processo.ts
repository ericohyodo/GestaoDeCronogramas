/** Regras da Eng. Processo (P1b, P3 e P4): produtividade acima do SAFER, operações esquecidas e linhas incompletas. */
import { normalizarNome } from '@contratos/capacidade-pcp';
import type { Operacao } from '../../dominio/operacao';
import { acoesDaOperacao, temAcaoEmComum } from './acoes-da-operacao';
import {
  type Alerta,
  chaveDoNo,
  ColecaoDeAlertas,
  type ContextoDeVerificacao,
  type MaquinaNoSafer,
  formatar,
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

/**
 * O que está acima do SAFER numa operação, em texto (vazio = nada acima).
 * @param op operação da AV
 * @param noSafer dados da máquina no SAFER
 */
function acimaDoSafer(op: Operacao, noSafer: MaquinaNoSafer): string[] {
  const acima: string[] = [];
  if (positivo(op.pecasHora) && positivo(noSafer.pecasHora) && op.pecasHora > noSafer.pecasHora) {
    acima.push(`pç/h ${formatar(op.pecasHora)} (SAFER: ${formatar(noSafer.pecasHora)} a 100%)`);
  }
  // Eficiência trazida do próprio SAFER não é comparada: o mês vigente pode ter mudado depois.
  if (
    op.eficienciaOrigem !== 'safer' &&
    noSafer.eficienciaOrigem === 'safer' &&
    positivo(op.eficiencia) &&
    op.eficiencia > noSafer.eficiencia
  ) {
    acima.push(`eficiência ${formatar(op.eficiencia)}% (SAFER: ${formatar(noSafer.eficiencia)}%)`);
  }
  return acima;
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

    // P1b: produtividade acima do SAFER. Um aviso só por operação, sem exigir justificativa; abaixo não avisa.
    // (A pç/h não é comparada com as similares: o tamanho da peça muda a pç/h.)
    const noSafer = maquina ? safer?.get(maquina) : undefined;
    const acima = noSafer ? acimaDoSafer(op, noSafer) : [];
    if (noSafer && acima.length > 0) {
      const mes = oeeVigente(noSafer.referencia);
      alertas.adicionar(
        'P1b',
        'info',
        sufixo,
        `"${rotulo(op)}" acima do SAFER: ${acima.join(' e ')}${mes ? `, ${mes}` : ''}.`,
        rotulo(op),
        ['SAFER'],
        medidos,
      );
    }
  }

  // P4: conjunto/componente da Estrutura sem nenhuma operação. Em múltiplos itens o roteiro é um só, da AV
  // inteira: componente dentro da árvore de um item é material, sem operações próprias.
  const blocosComOperacao = new Set(operacoes.map((op) => op.bloco));
  for (const no of ctx.composicao === 'multiplo' ? [] : (ctx.produto?.estrutura ?? [])) {
    if (no.tipo !== 'conjunto' && no.tipo !== 'componente') continue;
    const chave = chaveDoNo(no);
    if (!blocosComOperacao.has(chave)) {
      alertas.adicionar('P4', 'atencao', `bloco:${chave}`, `"${no.descricao}" está na Estrutura sem nenhuma operação.`, no.descricao, [], {
        operacoes: 0,
      });
    }
  }

  // P3: operação que a maioria das similares tem e que não existe aqui. A máquina não entra na comparação: a mesma
  // operação pode ser feita em várias. (P5, máquina que nenhuma similar usa, saiu em 0.24.0 pelo mesmo motivo.)
  if (comReferencias) {
    const daAv = operacoes.map((op) => acoesDaOperacao(op.descricao));
    const porReferencia = referencias.map((r) => ({
      numero: r.numero,
      operacoes: r.processo.operacoes
        .filter((op) => !op.indireta)
        .map((op) => ({ nome: op.descricao.trim(), acoes: acoesDaOperacao(op.descricao) })),
    }));
    // O que já foi conferido, para nomes diferentes da mesma ação não repetirem o alerta.
    const ausentes: string[][] = [];
    for (const { nome, acoes } of porReferencia.flatMap((r) => r.operacoes)) {
      if (acoes.length === 0 || [...daAv, ...ausentes].some((outras) => temAcaoEmComum(acoes, outras))) continue;
      const numeros = porReferencia
        .filter((r) => r.operacoes.some((outra) => temAcaoEmComum(acoes, outra.acoes)))
        .map((r) => r.numero);
      if ((numeros.length / referencias.length) * 100 < config.presencaMinimaPct) continue;
      ausentes.push(acoes);
      alertas.adicionar(
        'P3',
        'atencao',
        acoes.join('+'),
        `Operação "${nome}" aparece em ${numeros.length} de ${referencias.length} AVs similares e não está na sequência.`,
        nome,
        numeros,
        { ausente: true },
      );
    }
  }

  return alertas.lista();
}
