/** Regras da Eng. Produto (E2–E4): itens que as similares têm, riscos e premissas, quantidades vazias. */
import type { NoEstrutura } from '../../dominio/estrutura-produto';
import { type Alerta, chaveDoNo, ColecaoDeAlertas, type ContextoDeVerificacao, normalizarTexto } from './tipos';

const ROTULO_DO_TIPO: Record<string, string> = { componente: 'Componente', insumo: 'Insumo' };

/** Componentes e insumos de uma estrutura, por tipo|descrição normalizada, com o primeiro nome digitado. */
function itensComparaveis(estrutura: readonly NoEstrutura[]): Map<string, { tipo: string; descricao: string }> {
  const itens = new Map<string, { tipo: string; descricao: string }>();
  for (const no of estrutura) {
    if (no.tipo !== 'componente' && no.tipo !== 'insumo') continue;
    const chave = `${no.tipo}|${normalizarTexto(no.descricao)}`;
    if (!itens.has(chave)) itens.set(chave, { tipo: no.tipo, descricao: no.descricao.trim() });
  }
  return itens;
}

/**
 * Verifica a Eng. Produto da AV.
 * @param ctx retrato da AV, similares e tolerâncias
 * @returns alertas da seção (vazio se a seção não foi gravada)
 */
export function verificarProduto(ctx: ContextoDeVerificacao): Alerta[] {
  const dados = ctx.produto;
  if (!dados) return [];
  const { config } = ctx;
  const alertas = new ColecaoDeAlertas('produto');

  // E2: componente/insumo que a maioria das similares tem e esta AV não.
  const referencias = ctx.referencias.produto.filter((r) => r.produto !== null);
  if (referencias.length >= config.minimoReferencias) {
    const daAv = itensComparaveis(dados.estrutura);
    const presenca = new Map<string, { tipo: string; descricao: string; numeros: string[] }>();
    for (const r of referencias) {
      for (const [chave, item] of itensComparaveis(r.produto?.estrutura ?? [])) {
        const atual = presenca.get(chave) ?? { ...item, numeros: [] };
        atual.numeros.push(r.numero);
        presenca.set(chave, atual);
      }
    }
    for (const [chave, item] of presenca) {
      if (daAv.has(chave) || (item.numeros.length / referencias.length) * 100 < config.presencaMinimaPct) continue;
      alertas.adicionar(
        'E2',
        'info',
        chave,
        `${ROTULO_DO_TIPO[item.tipo] ?? 'Item'} "${item.descricao}" aparece em ${item.numeros.length} de ${referencias.length} AVs similares (${item.numeros.join(', ')}) e não está na estrutura.`,
        item.descricao,
        item.numeros,
        { itens: [...daAv.keys()].sort().join(',') },
      );
    }
  }

  // E3: riscos e premissas registram o raciocínio da cotação.
  if (!normalizarTexto(dados.secao.riscosProjeto)) {
    alertas.adicionar('E3', 'info', 'riscos', 'Riscos do Projeto em branco.', 'Riscos do Projeto', [], { vazio: true });
  }
  if (!normalizarTexto(dados.secao.premissasProjeto)) {
    alertas.adicionar('E3', 'info', 'premissas', 'Premissas do Projeto em branco.', 'Premissas do Projeto', [], { vazio: true });
  }

  // E4: quantidade zero ou vazia (a embalagem é de outro bloco e tem verificação própria).
  for (const no of dados.estrutura) {
    if (no.tipo === 'embalagem' || (no.quantidade != null && no.quantidade > 0)) continue;
    const produto = ctx.itens?.find((item) => item.id === no.itemId)?.codigo;
    const chave = produto ? `${normalizarTexto(produto)}|${chaveDoNo(no)}` : chaveDoNo(no);
    alertas.adicionar('E4', 'atencao', chave, `"${no.descricao}" está na estrutura${produto ? ` do item ${produto}` : ''} sem quantidade.`, no.descricao, [], {
      quantidade: no.quantidade,
    });
  }

  return alertas.lista();
}
