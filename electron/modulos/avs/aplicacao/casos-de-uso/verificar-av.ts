import { normalizarNome } from '@contratos/capacidade-pcp';
import type {
  AlertaDTO,
  EficienciaMaquinaDTO,
  SecaoVerificadaDTO,
  VerificacaoAvDTO,
  VerificarAvEntrada,
} from '@contratos/avs.contrato';
import { ErroNaoEncontrado } from '../../../../nucleo/aplicacao/erros';
import type { RepositorioConfigCapacidade } from '../../dominio/capacidade';
import type { Semelhanca } from '../../dominio/similaridade';
import type { RepositorioAvs } from '../../dominio/repositorio-avs';
import type { RepositorioSecaoCusto } from '../../dominio/repositorio-secao-custo';
import type { RepositorioSecaoProcesso } from '../../dominio/repositorio-secao-processo';
import type { RepositorioSecaoProduto } from '../../dominio/repositorio-secao-produto';
import type { RepositorioSecaoPcp } from '../../dominio/secao-pcp';
import type { ConsultaDeUsuarios } from '../portas';
import { verificarCusto } from '../verificacoes/custo';
import { verificarPcp } from '../verificacoes/pcp';
import { verificarProcesso } from '../verificacoes/processo';
import { verificarProduto } from '../verificacoes/produto';
import type { JustificativaSalva, RepositorioVerificacoes } from '../verificacoes/repositorio';
import type { Alerta, ContextoDeVerificacao, MaquinaNoSafer, Referencia, SecaoVerificada } from '../verificacoes/tipos';
import type { BuscarAvsSimilares } from './avs-similares';

const LIMITE_DE_SIMILARES = 5;
const SECOES: readonly SecaoVerificada[] = ['produto', 'processo', 'pcp', 'custo'];

const REGRAS_DA_SECAO: Record<SecaoVerificada, (ctx: ContextoDeVerificacao) => Alerta[]> = {
  produto: verificarProduto,
  processo: verificarProcesso,
  pcp: verificarPcp,
  custo: verificarCusto,
};

export interface DependenciasVerificarAv {
  avs: RepositorioAvs;
  similares: Pick<BuscarAvsSimilares, 'executar'>;
  produto: RepositorioSecaoProduto;
  processo: RepositorioSecaoProcesso;
  pcp: RepositorioSecaoPcp;
  custo: RepositorioSecaoCusto;
  capacidade: RepositorioConfigCapacidade;
  verificacoes: RepositorioVerificacoes;
  /**
   * Pç/h padrão e eficiência das máquinas no SAFER (`ObterEficienciasDasMaquinas`). `null` = não consultar:
   * usado pela trava do avanço, que roda dentro da transação e não pode esperar o PowerShell.
   */
  safer: { executar(maquinas: string[]): Promise<EficienciaMaquinaDTO[]> } | null;
  usuarios: ConsultaDeUsuarios;
}

/**
 * Verifica uma AV pelas regras, comparando com as AVs similares e o SAFER (sem IA).
 * Leitura pura: quem pode ver a AV pode verificar; justificar exige a área (JustificarAlertas).
 */
export class VerificarAv {
  constructor(private readonly deps: DependenciasVerificarAv) {}

  async executar(entrada: VerificarAvEntrada): Promise<VerificacaoAvDTO> {
    const av = await this.deps.avs.obterPorId(entrada.avId);
    if (!av) throw new ErroNaoEncontrado('AV');
    const secoes = entrada.secao ? [entrada.secao] : SECOES;

    const [produto, processo, pcp, custo, capacidade, config, similares] = await Promise.all([
      this.deps.produto.obter(av.id),
      this.deps.processo.obter(av.id),
      this.deps.pcp.obter(av.id),
      this.deps.custo.obter(av.id),
      this.deps.capacidade.obter(),
      this.deps.verificacoes.obterConfig(),
      // Sem corte: as vagas de referência ficam com as similares que têm a seção (ver referenciasComDados).
      this.deps.similares.executar(av.id, Number.POSITIVE_INFINITY),
    ]);

    const referencias = {} as Record<SecaoVerificada, Referencia[]>;
    for (const secao of SECOES) {
      referencias[secao] = secoes.includes(secao) ? await this.referenciasComDados(similares.porSecao[secao], secao) : [];
    }

    let safer: Map<string, MaquinaNoSafer> | null = this.deps.safer ? new Map() : null;
    let saferDisponivel = this.deps.safer !== null;
    if (this.deps.safer && secoes.includes('processo') && processo) {
      try {
        safer = await this.lerSafer(processo.operacoes.map((op) => op.maquina ?? ''));
      } catch {
        // Sem detalhes do erro no log: o caminho do banco e a mensagem do PowerShell ficam de fora.
        console.warn('[avs] SAFER indisponível na verificação; as regras dele não rodaram.');
        safer = null;
        saferDisponivel = false;
      }
    }

    const ctx: ContextoDeVerificacao = {
      composicao: av.composicao,
      itens: av.itens,
      volumeAnual: av.volumeAnual,
      produto,
      processo,
      pcp,
      custo,
      referencias,
      safer,
      capacidade,
      config,
    };
    const alertas = secoes.flatMap((secao) => REGRAS_DA_SECAO[secao](ctx));

    return {
      avId: av.id,
      alertas: await this.comJustificativas(av.id, alertas),
      similares: similares.ranking.slice(0, LIMITE_DE_SIMILARES).map((s) => ({
        avId: s.avId,
        numero: s.numero,
        descricao: s.descricao,
        pontos: s.pontos,
        motivos: s.motivos,
      })),
      referenciasPorSecao: {
        produto: referencias.produto.length,
        processo: referencias.processo.length,
        pcp: referencias.pcp.length,
        custo: referencias.custo.length,
      },
      saferDisponivel,
    };
  }

  /**
   * Para o AvancarEtapa: alertas de atenção da seção sem justificativa válida (mesma chave e assinatura).
   * @param avId AV que vai avançar
   * @param secao área da etapa atual
   */
  async abertosQueBloqueiam(avId: string, secao: SecaoVerificadaDTO): Promise<AlertaDTO[]> {
    const { alertas } = await this.executar({ avId, secao });
    return alertas.filter((a) => a.gravidade === 'atencao' && a.justificativa === null);
  }

  /** Carrega da similar só a seção comparada (as regras não leem as outras). */
  /**
   * As melhores similares (na ordem do ranking) que têm a seção gravada, até o limite. Sem isto, AVPs e AVs
   * antigas sem a seção ocupariam as vagas e o painel contaria referências que nenhuma regra usa.
   */
  private async referenciasComDados(candidatas: readonly Semelhanca[], secao: SecaoVerificada): Promise<Referencia[]> {
    const referencias: Referencia[] = [];
    for (const candidata of candidatas) {
      if (referencias.length >= LIMITE_DE_SIMILARES) break;
      const referencia = await this.referencia(candidata.avId, candidata.numero, secao);
      if (referencia[secao] !== null) referencias.push(referencia);
    }
    return referencias;
  }

  private async referencia(avId: string, numero: string, secao: SecaoVerificada): Promise<Referencia> {
    const ref: Referencia = { numero, produto: null, processo: null, pcp: null, custo: null };
    if (secao === 'produto') ref.produto = await this.deps.produto.obter(avId);
    if (secao === 'processo') ref.processo = await this.deps.processo.obter(avId);
    if (secao === 'pcp') ref.pcp = await this.deps.pcp.obter(avId);
    if (secao === 'custo') ref.custo = await this.deps.custo.obter(avId);
    return ref;
  }

  /** Máquinas da AV no SAFER, por nome normalizado. */
  private async lerSafer(maquinas: string[]): Promise<Map<string, MaquinaNoSafer>> {
    const respostas = await (this.deps.safer?.executar(maquinas.filter((m) => m.trim() !== '')) ?? []);
    return new Map(
      respostas.map((r) => [
        normalizarNome(r.maquina),
        { pecasHora: r.pecasHora, eficiencia: r.eficiencia, eficienciaOrigem: r.eficienciaOrigem, referencia: r.referencia },
      ]),
    );
  }

  /** Marca cada alerta com a justificativa válida (mesma chave e mesma assinatura). */
  private async comJustificativas(avId: string, alertas: Alerta[]): Promise<AlertaDTO[]> {
    const salvas = new Map<string, JustificativaSalva>(
      (await this.deps.verificacoes.listarJustificativas(avId)).map((j) => [j.chave, j]),
    );
    const validas = alertas.filter((a) => salvas.get(a.chave)?.assinatura === a.assinatura);
    const nomes = validas.length
      ? new Map((await this.deps.usuarios.listarAtivos()).map((u) => [u.id, u.nome]))
      : new Map<string, string>();
    return alertas.map((a) => {
      const salva = salvas.get(a.chave);
      const valida = salva && salva.assinatura === a.assinatura;
      return {
        ...a,
        justificativa: valida
          ? { motivo: salva.motivo, por: salva.usuarioId ? (nomes.get(salva.usuarioId) ?? null) : null, em: salva.justificadoEm.toISOString() }
          : null,
      };
    });
  }
}
