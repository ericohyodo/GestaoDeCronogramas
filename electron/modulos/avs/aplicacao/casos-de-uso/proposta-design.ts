import type {
  DecidirPropostaDesignEntrada,
  DesenhoDaAvDTO,
  EnviarPropostaDesignEntrada,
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
import { ErroDeValidacao } from '../../../../nucleo/dominio/erro-de-dominio';
import type { AutorizacaoAv } from '../autorizacao';
import { type ConsultaDeDesenhos, contarAnexosDoDesenho, DESENHO_DA_AV, type DesenhoDaAv, nomeDoDesenho } from '../desenhos-da-av';
import { linkDaAv, resumoDaAv } from '../notificacoes-av';
import type { ConsultaDeUsuarios } from '../portas';

// =====================================================================================================
// Proposta Ferkoda de design (aba Produto): o Eng. Produto marca, justifica e envia; o Comercial aprova ou
// reprova. Cada desenho da AV (item, conjunto ou componente) tem o seu aceite e a sua proposta. A trava do fluxo fica em `AvancarEtapa` (a AV não sai do Eng. Produto sem a aprovação).
// =====================================================================================================

export interface DependenciasPropostaDesign {
  avs: RepositorioAvs;
  propostas: RepositorioPropostaDesign;
  anexos: Pick<RepositorioAnexos, 'listar'>;
  desenhos: Pick<ConsultaDeDesenhos, 'listar'>;
  autorizacao: AutorizacaoAv;
  usuarios: ConsultaDeUsuarios;
  relogio: Relogio;
  notificador?: Notificador;
}

/**
 * AV, desenho e proposta de uma operação.
 * @param chave desenho tratado (ausente = o da AV)
 * @throws ErroDeValidacao quando o código saiu da AV
 */
async function carregar(
  deps: DependenciasPropostaDesign,
  avId: string,
  chave: string = DESENHO_DA_AV,
): Promise<{ av: Av; desenho: DesenhoDaAv; proposta: PropostaDesign }> {
  const av = await deps.avs.obterPorId(avId);
  if (!av) throw new ErroNaoEncontrado('AV');
  const desenho = (await deps.desenhos.listar(av)).find((item) => item.chave === chave);
  if (!desenho) throw new ErroDeValidacao('Este código não está mais na AV. Feche e abra a AV para atualizar a lista.');
  const proposta = (await deps.propostas.listar(av.id)).find((item) => item.desenho === chave);
  return { av, desenho, proposta: proposta ?? propostaVazia(av.id, chave, deps.relogio.agora()) };
}

/** Nome do código nos avisos, quando a AV tem mais de um desenho. */
const sufixoDoDesenho = (desenho: DesenhoDaAv): string => (desenho.papel === 'unico' ? '' : ` (${nomeDoDesenho(desenho)})`);

async function paraDto(deps: DependenciasPropostaDesign, proposta: PropostaDesign): Promise<PropostaDesignDTO> {
  return montarDto(proposta, new Map((await deps.usuarios.listarAtivos()).map((usuario) => [usuario.id, usuario.nome])));
}

function montarDto(proposta: PropostaDesign, nomes: ReadonlyMap<string, string>): PropostaDesignDTO {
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

/** Desenhos da AV por código, cada um com o seu aceite e a sua proposta. */
export class ListarDesenhosDaAv {
  constructor(private readonly deps: DependenciasPropostaDesign) {}

  async executar(avId: string): Promise<DesenhoDaAvDTO[]> {
    const av = await this.deps.avs.obterPorId(avId);
    if (!av) throw new ErroNaoEncontrado('AV');
    const [desenhos, propostas, ativos] = await Promise.all([
      this.deps.desenhos.listar(av),
      this.deps.propostas.listar(av.id),
      this.deps.usuarios.listarAtivos(),
    ]);
    const nomes = new Map(ativos.map((usuario) => [usuario.id, usuario.nome]));
    const agora = this.deps.relogio.agora();
    return desenhos.map((desenho) => ({
      ...desenho,
      proposta: montarDto(propostas.find((p) => p.desenho === desenho.chave) ?? propostaVazia(av.id, desenho.chave, agora), nomes),
    }));
  }
}

/**
 * Eng. Produto marca se há proposta e escreve a justificativa (gravado com a aba ou à parte), e aceita (ou não)
 * o desenho do cliente como veio. `desenhoAceito` ausente não mexe no aceite.
 */
export class SalvarPropostaDesign {
  constructor(private readonly deps: DependenciasPropostaDesign) {}

  async executar(entrada: SalvarPropostaDesignEntrada): Promise<PropostaDesignDTO> {
    const { av, desenho, proposta } = await carregar(this.deps, entrada.avId, entrada.desenho);
    const usuario = await this.deps.autorizacao.exigirEdicaoDaArea(av, 'produto');
    const agora = this.deps.relogio.agora();
    let editada = editarProposta(proposta, entrada.haProposta, entrada.justificativa, agora);
    if (entrada.desenhoAceito !== undefined) {
      const doCliente = contarAnexosDoDesenho(await this.deps.anexos.listar(av.id), 'comercial', desenho);
      editada = definirAceiteDoDesenho(editada, entrada.desenhoAceito, doCliente, usuario.id, agora);
    }
    if (editada !== proposta) await this.deps.propostas.salvar(editada);
    return paraDto(this.deps, editada);
  }
}

/** Envia ao Comercial: a AV fica parada no Eng. Produto até a decisão. */
export class EnviarPropostaDesign {
  constructor(private readonly deps: DependenciasPropostaDesign) {}

  async executar(entrada: EnviarPropostaDesignEntrada): Promise<PropostaDesignDTO> {
    const { av, desenho, proposta } = await carregar(this.deps, entrada.avId, entrada.desenho);
    const usuario = await this.deps.autorizacao.exigirEdicaoDaArea(av, 'produto');
    const desenhos = contarAnexosDoDesenho(await this.deps.anexos.listar(av.id), 'produto', desenho);
    const enviada = enviarProposta(proposta, desenhos, usuario.id, this.deps.relogio.agora());
    await this.deps.propostas.salvar(enviada);
    const aprovador = aprovadorDaAv(av);
    if (aprovador) {
      await (this.deps.notificador ?? semNotificacao).notificar({
        usuarioIds: [aprovador],
        excetoUsuarioId: usuario.id,
        tipo: 'av.proposta_design',
        titulo: `${av.numero}: proposta Ferkoda de design${sufixoDoDesenho(desenho)} aguardando a sua aprovação`,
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
    const { av, desenho, proposta } = await carregar(this.deps, entrada.avId, entrada.desenho);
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
          ? `${av.numero}: proposta Ferkoda de design${sufixoDoDesenho(desenho)} aprovada`
          : `${av.numero}: proposta Ferkoda de design${sufixoDoDesenho(desenho)} reprovada`,
        mensagem: entrada.aprovar ? 'A AV pode seguir para a próxima etapa quando não houver outra proposta aguardando.' : `Motivo: ${decidida.motivoReprovacao}`,
        link: linkDaAv(av.id),
      });
    }
    return paraDto(this.deps, decidida);
  }
}
