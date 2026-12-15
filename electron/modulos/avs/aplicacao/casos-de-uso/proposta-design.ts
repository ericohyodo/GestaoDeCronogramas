import type {
  DecidirPropostaDesignEntrada,
  PropostaDesignDTO,
  SalvarPropostaDesignEntrada,
} from '@contratos/avs.contrato';
import { ErroNaoEncontrado } from '../../../../nucleo/aplicacao/erros';
import type { Relogio } from '../../../../nucleo/aplicacao/portas/relogio';
import { type Notificador, semNotificacao } from '../../../../nucleo/aplicacao/portas/notificador';
import type { Av } from '../../dominio/av';
import {
  decidirProposta,
  definirAceiteDoDesenho,
  editarProposta,
  enviarProposta,
  type PropostaDesign,
  propostaVazia,
  type RepositorioPropostaDesign,
} from '../../dominio/proposta-design';
import type { RepositorioAnexos } from '../../dominio/repositorio-anexos';
import type { RepositorioAvs } from '../../dominio/repositorio-avs';
import type { AutorizacaoAv } from '../autorizacao';
import { linkDaAv, resumoDaAv } from '../notificacoes-av';
import type { ConsultaDeUsuarios } from '../portas';

// =====================================================================================================
// Proposta Ferkoda de design (aba Produto): o Eng. Produto marca, justifica e envia; o Comercial aprova ou
// reprova. A trava do fluxo fica em `AvancarEtapa` (a AV não sai do Eng. Produto sem a aprovação).
// =====================================================================================================

export interface DependenciasPropostaDesign {
  avs: RepositorioAvs;
  propostas: RepositorioPropostaDesign;
  anexos: Pick<RepositorioAnexos, 'listar'>;
  autorizacao: AutorizacaoAv;
  usuarios: ConsultaDeUsuarios;
  relogio: Relogio;
  notificador?: Notificador;
}

async function carregar(deps: DependenciasPropostaDesign, avId: string): Promise<{ av: Av; proposta: PropostaDesign }> {
  const av = await deps.avs.obterPorId(avId);
  if (!av) throw new ErroNaoEncontrado('AV');
  return { av, proposta: (await deps.propostas.obter(av.id)) ?? propostaVazia(av.id, deps.relogio.agora()) };
}

async function paraDto(deps: DependenciasPropostaDesign, proposta: PropostaDesign): Promise<PropostaDesignDTO> {
  const nomes = new Map((await deps.usuarios.listarAtivos()).map((usuario) => [usuario.id, usuario.nome]));
  const nome = (id: string | null) => (id ? (nomes.get(id) ?? null) : null);
  return {
    haProposta: proposta.haProposta,
    justificativa: proposta.justificativa,
    status: proposta.status,
    enviadaEm: proposta.enviadaEm?.toISOString() ?? null,
    enviadaPorNome: nome(proposta.enviadaPor),
    decididaEm: proposta.decididaEm?.toISOString() ?? null,
    decididaPorNome: nome(proposta.decididaPor),
    motivoReprovacao: proposta.motivoReprovacao,
    desenhoAceito: proposta.desenhoAceitoEm !== null,
    desenhoAceitoEm: proposta.desenhoAceitoEm?.toISOString() ?? null,
    desenhoAceitoPorNome: nome(proposta.desenhoAceitoPor),
  };
}

/** Quem aprova: o Comercial designado na AV (na prática, quem a abriu). */
function aprovadorDaAv(av: Av): string | null {
  return av.membros.comercial ?? av.criadoPor;
}

export class ObterPropostaDesign {
  constructor(private readonly deps: DependenciasPropostaDesign) {}

  async executar(avId: string): Promise<PropostaDesignDTO> {
    return paraDto(this.deps, (await carregar(this.deps, avId)).proposta);
  }
}

/**
 * Eng. Produto marca se há proposta e escreve a justificativa (gravado com a aba ou à parte), e aceita (ou não)
 * o desenho do cliente como veio. `desenhoAceito` ausente não mexe no aceite.
 */
export class SalvarPropostaDesign {
  constructor(private readonly deps: DependenciasPropostaDesign) {}

  async executar(entrada: SalvarPropostaDesignEntrada): Promise<PropostaDesignDTO> {
    const { av, proposta } = await carregar(this.deps, entrada.avId);
    const usuario = await this.deps.autorizacao.exigirEdicaoDaArea(av, 'produto');
    const agora = this.deps.relogio.agora();
    let editada = editarProposta(proposta, entrada.haProposta, entrada.justificativa, agora);
    if (entrada.desenhoAceito !== undefined) {
      const doCliente = (await this.deps.anexos.listar(av.id)).filter((anexo) => anexo.secao === 'comercial').length;
      editada = definirAceiteDoDesenho(editada, entrada.desenhoAceito, doCliente, usuario.id, agora);
    }
    if (editada !== proposta) await this.deps.propostas.salvar(editada);
    return paraDto(this.deps, editada);
  }
}

/** Envia ao Comercial: a AV fica parada no Eng. Produto até a decisão. */
export class EnviarPropostaDesign {
  constructor(private readonly deps: DependenciasPropostaDesign) {}

  async executar(avId: string): Promise<PropostaDesignDTO> {
    const { av, proposta } = await carregar(this.deps, avId);
    const usuario = await this.deps.autorizacao.exigirEdicaoDaArea(av, 'produto');
    const desenhos = (await this.deps.anexos.listar(av.id)).filter((anexo) => anexo.secao === 'produto').length;
    const enviada = enviarProposta(proposta, desenhos, usuario.id, this.deps.relogio.agora());
    await this.deps.propostas.salvar(enviada);
    const aprovador = aprovadorDaAv(av);
    if (aprovador) {
      await (this.deps.notificador ?? semNotificacao).notificar({
        usuarioIds: [aprovador],
        excetoUsuarioId: usuario.id,
        tipo: 'av.proposta_design',
        titulo: `${av.numero}: proposta Ferkoda de design aguardando a sua aprovação`,
        mensagem: `${resumoDaAv(av)} — a AV está parada no Eng. Produto até a aprovação.`,
        link: linkDaAv(av.id),
      });
    }
    return paraDto(this.deps, enviada);
  }
}

/** Comercial aprova (a AV pode seguir) ou reprova com motivo (volta ao Eng. Produto). */
export class DecidirPropostaDesign {
  constructor(private readonly deps: DependenciasPropostaDesign) {}

  async executar(entrada: DecidirPropostaDesignEntrada): Promise<PropostaDesignDTO> {
    const { av, proposta } = await carregar(this.deps, entrada.avId);
    const usuario = await this.deps.autorizacao.exigirEdicaoDaArea(av, 'comercial');
    const decidida = decidirProposta(proposta, entrada.aprovar, entrada.motivo, usuario.id, this.deps.relogio.agora());
    await this.deps.propostas.salvar(decidida);
    const engProduto = av.membros.produto;
    if (engProduto) {
      await (this.deps.notificador ?? semNotificacao).notificar({
        usuarioIds: [engProduto],
        excetoUsuarioId: usuario.id,
        tipo: 'av.proposta_design_decidida',
        titulo: entrada.aprovar
          ? `${av.numero}: proposta Ferkoda de design aprovada`
          : `${av.numero}: proposta Ferkoda de design reprovada`,
        mensagem: entrada.aprovar ? 'A AV pode seguir para a próxima etapa.' : `Motivo: ${decidida.motivoReprovacao}`,
        link: linkDaAv(av.id),
      });
    }
    return paraDto(this.deps, decidida);
  }
}
