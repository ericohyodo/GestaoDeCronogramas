/** Regras do PCP (K1–K5): carga que falta, pç/h divergente, eficiência própria, estouro de turnos, eficiência 0. */
import {
  classificarLinha,
  eficienciaDeReferenciaDaLinha,
  estourosDaCarga,
  type LinhaDeCarga,
  normalizarNome,
  referenciaDoProcesso,
  TURNOS_MAXIMOS_POR_DIA,
} from '@contratos/capacidade-pcp';
import type { CargaMaquina } from '../../dominio/secao-pcp';
import {
  type Alerta,
  chaveOperacaoMaquina,
  ColecaoDeAlertas,
  type ContextoDeVerificacao,
  formatar,
  paraOperacaoDeReferencia,
  positivo,
} from './tipos';

const rotulo = (operacao: string, maquina: string | null): string => (maquina ? `${operacao} · ${maquina}` : operacao);

const paraLinhaDeCarga = (carga: CargaMaquina): LinhaDeCarga => ({
  operacao: carga.operacao,
  maquina: carga.maquina,
  pecasHora: carga.pecasHora,
  conversao: carga.conversao,
  cargaAtual: carga.cargaAtualPecas,
  eficiencia: carga.eficiencia,
  oeeVigente: carga.oeeVigente,
});

/**
 * Verifica o PCP da AV contra a Eng. Processo e a capacidade.
 * @param ctx retrato da AV e parâmetros de capacidade
 * @returns alertas da seção; o estouro (K4) roda mesmo sem Eng. Processo (AVP)
 */
export function verificarPcp(ctx: ContextoDeVerificacao): Alerta[] {
  const alertas = new ColecaoDeAlertas('pcp');
  const operacoes = ctx.processo?.operacoes ?? null;
  const cargas = ctx.pcp?.cargas ?? [];
  const referencia = operacoes ? referenciaDoProcesso(operacoes.map(paraOperacaoDeReferencia)) : null;

  // K1: operação do Processo sem carga (máquina em aquisição não entra na análise de carga).
  if (operacoes && referencia) {
    const chavesDoPcp = new Set(cargas.map((c) => chaveOperacaoMaquina(c.operacao, c.maquina)));
    for (const op of operacoes) {
      // Mão de obra indireta (rateio) não vai para a Carga Máquina.
      if (op.indireta) continue;
      const chave = chaveOperacaoMaquina(op.descricao, op.maquina);
      const maquina = normalizarNome(op.maquina);
      if (chavesDoPcp.has(chave) || (maquina && referencia.maquinasNovas.has(maquina))) continue;
      alertas.adicionar(
        'K1',
        'atencao',
        chave,
        `A operação "${rotulo(op.descricao, op.maquina)}" da Eng. Processo não tem carga no PCP.`,
        rotulo(op.descricao, op.maquina),
        [],
        // Alerta de ausência: a assinatura não depende das outras cargas (justificar uma não cai ao lançar outra).
        { ausente: true },
      );
    }
  }

  for (const carga of cargas) {
    const chave = chaveOperacaoMaquina(carga.operacao, carga.maquina);
    const classe = classificarLinha(carga, referencia);
    const nome = rotulo(carga.operacao, carga.maquina);
    const medidos = { pecasHora: carga.pecasHora, eficiencia: carga.eficiencia };

    // K2: pç/h diferente da operação ligada.
    const op = classe.ligadaAoProcesso ? operacoes?.find((o) => chaveOperacaoMaquina(o.descricao, o.maquina) === chave) : undefined;
    if (op && positivo(op.pecasHora) && positivo(carga.pecasHora) && Math.abs(op.pecasHora - carga.pecasHora) > 1e-9) {
      alertas.adicionar(
        'K2',
        'atencao',
        chave,
        `pç/h ${formatar(carga.pecasHora)} no PCP para "${nome}"; Eng. Processo: ${formatar(op.pecasHora)}.`,
        nome,
        [],
        { ...medidos, pecasHoraProcesso: op.pecasHora },
      );
    }

    // K3: eficiência própria do PCP (diferença permitida, só informa).
    const eficienciaReferencia = eficienciaDeReferenciaDaLinha(carga, classe);
    const origemDaReferencia = positivo(carga.oeeVigente) ? 'OEE vigente no SAFER' : 'Eng. Processo';
    if (positivo(carga.eficiencia) && eficienciaReferencia !== null && carga.eficiencia !== eficienciaReferencia) {
      alertas.adicionar(
        'K3',
        'info',
        chave,
        `Eficiência ${formatar(carga.eficiencia)}% no PCP para "${nome}"; ${origemDaReferencia}: ${formatar(eficienciaReferencia)}%.`,
        nome,
        [],
        medidos,
      );
    }

    // K5: a Eng. Processo lançou eficiência 0 e o PCP não informou a própria (nem há OEE vigente).
    if (classe.eficienciaReferenciaZerada && !positivo(carga.eficiencia) && !positivo(carga.oeeVigente)) {
      alertas.adicionar(
        'K5',
        'atencao',
        chave,
        `A Eng. Processo lançou eficiência 0 para "${nome}"; a conta usa o padrão. Informe a eficiência.`,
        nome,
        [],
        medidos,
      );
    }
  }

  // K4: estouro de turnos (exige justificativa: decisão da avaliação conjunta).
  for (const estouro of estourosDaCarga(cargas.map(paraLinhaDeCarga), ctx.volumeAnual, ctx.capacidade, referencia)) {
    alertas.adicionar(
      'K4',
      'atencao',
      estouro.identificador,
      `"${estouro.rotulo}" precisa de ${formatar(estouro.turnos)} turnos por dia com o item (limite ${TURNOS_MAXIMOS_POR_DIA}).`,
      estouro.rotulo,
      [],
      { turnos: estouro.turnos },
    );
  }

  return alertas.lista();
}
