import type { AvDetalheDTO, DesenhoDaAvDTO, PropostaDesignDTO } from '@contratos/avs.contrato';

// =====================================================================================================
// Desenhos da AV por código (abas Comercial e Eng. Produto): nomes, situação e o que libera cada um.
// Funções puras (sem React).
// =====================================================================================================

/** Nome do desenho nas listas: código e descrição. */
export function nomeDoDesenho({ papel, codigo, descricao }: Pick<DesenhoDaAvDTO, 'papel' | 'codigo' | 'descricao'>): string {
  const nome = [codigo?.trim(), descricao.trim()].filter(Boolean).join(' · ');
  return papel === 'conjunto' ? `Conjunto ${nome}` : nome;
}

/**
 * Código a partir da chave guardada, para telas que não carregam os desenhos (ex.: Eng. Processo).
 * @returns o código, ou `null` quando não há referência ou o item saiu da AV
 */
export function codigoDaChave(av: Pick<AvDetalheDTO, 'composicao' | 'itens' | 'codigo'>, chave: string | null): string | null {
  if (chave === null || av.composicao === 'unico') return null;
  if (av.composicao === 'multiplo') return av.itens.find((item) => item.id === chave)?.codigo ?? null;
  return chave === '' ? `conjunto ${av.codigo ?? ''}`.trim() : chave.replace(/^(cod|desc):/, '');
}

/** Proposta pronta para liberar o desenho (sem proposta, ou aprovada). */
export function propostaLiberada(proposta: PropostaDesignDTO): boolean {
  return !proposta.haProposta || proposta.status === 'aprovada';
}

/**
 * O desenho já foi tratado? Aceito como veio, ou com desenho Ferkoda anexado, e sem proposta esperando o Comercial.
 * @param qtdFerkoda desenhos Ferkoda anexados para o código
 */
export function desenhoTratado({ proposta }: Pick<DesenhoDaAvDTO, 'proposta'>, qtdFerkoda: number): boolean {
  return (qtdFerkoda > 0 || proposta.desenhoAceito) && propostaLiberada(proposta);
}

/** Situação do desenho em poucas palavras, com o tom da etiqueta. */
export function situacaoDoDesenho({ proposta }: Pick<DesenhoDaAvDTO, 'proposta'>, qtdFerkoda: number): { texto: string; classe: string } {
  if (proposta.haProposta) {
    if (proposta.status === 'pendente') return { texto: 'Proposta com o Comercial', classe: 'tom-alerta' };
    if (proposta.status === 'aprovada') return { texto: 'Proposta aprovada', classe: 'tom-sucesso' };
    if (proposta.status === 'reprovada') return { texto: 'Proposta reprovada', classe: 'tom-perigo' };
    return { texto: 'Proposta não enviada', classe: 'tom-info' };
  }
  if (proposta.desenhoAceito) return { texto: 'Desenho do cliente aceito', classe: 'tom-sucesso' };
  if (qtdFerkoda > 0) return { texto: 'Desenho Ferkoda anexado', classe: 'tom-sucesso' };
  return { texto: 'Falta tratar', classe: 'tom-alerta' };
}
