import { ErroDeDominio, ErroDeValidacao } from '../../../nucleo/dominio/erro-de-dominio';
import { normalizarTextoOpcional } from '../../../nucleo/dominio/texto';

// =====================================================================================================
// Proposta Ferkoda de design: o desenho do cliente alterado por causa dos nossos processos. O Eng. Produto
// justifica e envia; o Comercial aprova (a AV segue) ou reprova com motivo (volta para o Eng. Produto).
// =====================================================================================================

export const STATUS_PROPOSTA_DESIGN = ['rascunho', 'pendente', 'aprovada', 'reprovada'] as const;
export type StatusPropostaDesign = (typeof STATUS_PROPOSTA_DESIGN)[number];

export const TAMANHO_MAXIMO_JUSTIFICATIVA = 4000;

export interface PropostaDesign {
  avId: string;
  /** Chave do desenho (código) tratado; vazio na AV de item único e no próprio conjunto. */
  desenho: string;
  /** Há proposta Ferkoda (o desenho do cliente foi alterado)? Sem proposta, o fluxo segue normal. */
  haProposta: boolean;
  justificativa: string | null;
  status: StatusPropostaDesign;
  enviadaEm: Date | null;
  enviadaPor: string | null;
  decididaEm: Date | null;
  decididaPor: string | null;
  motivoReprovacao: string | null;
  /** Aceite do desenho do cliente como veio (exclusivo com a proposta): quando e por quem. */
  desenhoAceitoEm: Date | null;
  desenhoAceitoPor: string | null;
  atualizadoEm: Date;
}

export interface RepositorioPropostaDesign {
  /** Propostas e aceites da AV, um por desenho já tratado. */
  listar(avId: string): Promise<PropostaDesign[]>;
  salvar(proposta: PropostaDesign): Promise<void>;
}

/** Proposta vazia (desenho que ainda não foi tratado). */
export function propostaVazia(avId: string, desenho: string, agora: Date): PropostaDesign {
  return {
    avId,
    desenho,
    haProposta: false,
    justificativa: null,
    status: 'rascunho',
    enviadaEm: null,
    enviadaPor: null,
    decididaEm: null,
    decididaPor: null,
    motivoReprovacao: null,
    desenhoAceitoEm: null,
    desenhoAceitoPor: null,
    atualizadoEm: agora,
  };
}

/**
 * Aceite do desenho do cliente pela Eng. Produto (libera o bloco Desenhos sem o desenho Ferkoda).
 * Exclusivo com a proposta Ferkoda de design. Aceitar de novo mantém o primeiro registro; desmarcar limpa.
 * @param atual proposta da AV (já com a edição de `haProposta` aplicada)
 * @param aceito caixa marcada
 * @param qtdDesenhosDoCliente anexos da aba Comercial
 * @param usuarioId quem marcou
 * @param agora instante do aceite
 * @returns a proposta com o aceite (ou a mesma, se nada mudou)
 */
export function definirAceiteDoDesenho(
  atual: PropostaDesign,
  aceito: boolean,
  qtdDesenhosDoCliente: number,
  usuarioId: string,
  agora: Date,
): PropostaDesign {
  if (!aceito) {
    return atual.desenhoAceitoEm ? { ...atual, desenhoAceitoEm: null, desenhoAceitoPor: null, atualizadoEm: agora } : atual;
  }
  if (atual.desenhoAceitoEm) return atual;
  if (atual.haProposta) {
    throw new ErroDeValidacao('Há proposta Ferkoda de design marcada: desmarque-a para aceitar o desenho do cliente como veio.');
  }
  if (qtdDesenhosDoCliente === 0) {
    throw new ErroDeValidacao('O Comercial ainda não anexou o desenho do cliente: não há o que aceitar.');
  }
  return { ...atual, desenhoAceitoEm: agora, desenhoAceitoPor: usuarioId, atualizadoEm: agora };
}

/** A proposta impede a AV de sair do Eng. Produto? (existe e ainda não foi aprovada) */
export function propostaBloqueiaAvanco(proposta: PropostaDesign | null): boolean {
  return !!proposta?.haProposta && proposta.status !== 'aprovada';
}

/**
 * Edição pelo Eng. Produto. Mudar o conteúdo de uma proposta já decidida volta ao rascunho (precisa de nova
 * aprovação); uma proposta enviada não pode ser editada até o Comercial decidir.
 */
export function editarProposta(atual: PropostaDesign, haProposta: boolean, justificativa: string | null | undefined, agora: Date): PropostaDesign {
  const texto = normalizarTextoOpcional(justificativa);
  if (texto && texto.length > TAMANHO_MAXIMO_JUSTIFICATIVA) {
    throw new ErroDeValidacao(`A justificativa pode ter até ${TAMANHO_MAXIMO_JUSTIFICATIVA} caracteres.`);
  }
  const mudou = atual.haProposta !== haProposta || (atual.justificativa ?? null) !== texto;
  if (!mudou) return atual;
  if (atual.status === 'pendente') {
    throw new ErroDeDominio('PROPOSTA_EM_APROVACAO', 'A proposta está com o Comercial para aprovação. Aguarde a decisão para alterá-la.');
  }
  // Proposta marcada derruba o aceite do desenho do cliente (são exclusivos).
  const aceite = haProposta ? { desenhoAceitoEm: null, desenhoAceitoPor: null } : {};
  return { ...atual, ...aceite, haProposta, justificativa: texto, status: 'rascunho', atualizadoEm: agora };
}

/** Envio para aprovação: precisa da justificativa e do desenho Ferkoda anexado. */
export function enviarProposta(atual: PropostaDesign, qtdDesenhosFerkoda: number, usuarioId: string, agora: Date): PropostaDesign {
  if (!atual.haProposta) throw new ErroDeValidacao('Marque que há proposta Ferkoda de design antes de enviar.');
  if (!atual.justificativa) throw new ErroDeValidacao('Escreva as alterações e a justificativa antes de enviar.');
  if (qtdDesenhosFerkoda === 0) throw new ErroDeValidacao('Anexe o desenho Ferkoda antes de enviar.');
  if (atual.status === 'pendente') throw new ErroDeDominio('PROPOSTA_EM_APROVACAO', 'A proposta já está com o Comercial.');
  if (atual.status === 'aprovada') throw new ErroDeDominio('PROPOSTA_JA_APROVADA', 'Esta proposta já foi aprovada.');
  return {
    ...atual,
    status: 'pendente',
    enviadaEm: agora,
    enviadaPor: usuarioId,
    decididaEm: null,
    decididaPor: null,
    motivoReprovacao: null,
    atualizadoEm: agora,
  };
}

/** Decisão do Comercial. Reprovar exige o motivo. */
export function decidirProposta(atual: PropostaDesign, aprovar: boolean, motivo: string | null | undefined, usuarioId: string, agora: Date): PropostaDesign {
  if (atual.status !== 'pendente') throw new ErroDeDominio('PROPOSTA_NAO_PENDENTE', 'Não há proposta aguardando aprovação.');
  const texto = normalizarTextoOpcional(motivo);
  if (!aprovar && !texto) throw new ErroDeValidacao('Informe o motivo da reprovação.');
  return {
    ...atual,
    status: aprovar ? 'aprovada' : 'reprovada',
    decididaEm: agora,
    decididaPor: usuarioId,
    motivoReprovacao: aprovar ? null : texto,
    atualizadoEm: agora,
  };
}
