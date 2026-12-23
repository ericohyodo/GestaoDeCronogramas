import type { AlteracaoDeOutroDTO, AreaEquipeAvDTO } from '@contratos/avs.contrato';
import type { CasoDeUso } from '../../../../nucleo/aplicacao/caso-de-uso';
import type { Relogio } from '../../../../nucleo/aplicacao/portas/relogio';
import { type RepositorioAlteracoesDeOutros, responsavelDaArea } from '../../dominio/alteracao-de-outro';
import type { RepositorioAvs } from '../../dominio/repositorio-avs';
import type { ConsultaDeUsuarios } from '../portas';

interface AreaAlterada {
  avId: string;
  area: AreaEquipeAvDTO;
}

interface OpcoesDaMarca<Entrada, Saida> {
  /** AV e área que a gravação altera (`null`: nada a assinalar). Lido antes de gravar. */
  alvo(entrada: Entrada): AreaAlterada | Promise<AreaAlterada | null>;
  /** Conteúdo gravado da área: salvar sem mudar nada não assinala. Ausente, toda gravação é alteração. */
  conteudo?(avId: string): Promise<unknown>;
  /** A gravação aconteceu? (ex.: `false` quando a escolha de arquivos foi cancelada) */
  gravou?(saida: Saida): boolean;
}

/** Campos que mudam a cada gravação sem que o conteúdo tenha mudado. */
const CAMPOS_DE_CONTROLE = new Set(['versao', 'versaoComercial', 'atualizadoEm', 'atualizadoPor']);

/**
 * Texto comparável de um conteúdo gravado. Os ids são gerados de novo a cada gravação: viram a ordem em que
 * aparecem, o que preserva a ligação entre pai e filho.
 */
export function assinaturaDoConteudo(conteudo: unknown): string {
  const ordemDosIds = new Map<string, number>();
  return JSON.stringify(conteudo, (campo, valor: unknown) => {
    if (CAMPOS_DE_CONTROLE.has(campo)) return undefined;
    if ((campo !== 'id' && campo !== 'paiId') || typeof valor !== 'string') return valor;
    if (!ordemDosIds.has(valor)) ordemDosIds.set(valor, ordemDosIds.size);
    return ordemDosIds.get(valor);
  });
}

/** Assinala na AV o que foi alterado por quem não é o responsável da área (colega da área ou administrador). */
export class MarcadorDeAlteracoes {
  constructor(
    private readonly avs: Pick<RepositorioAvs, 'obterPorId'>,
    private readonly alteracoes: RepositorioAlteracoesDeOutros,
    private readonly usuarios: Pick<ConsultaDeUsuarios, 'usuarioAtual'>,
    private readonly relogio: Relogio,
  ) {}

  /**
   * Envolve um caso de uso de gravação: a permissão continua sendo conferida por ele; aqui só se registra.
   * @returns o mesmo caso de uso, com o registro depois da gravação
   */
  marcar<Entrada, Saida>(
    casoDeUso: CasoDeUso<Entrada, Saida>,
    { alvo, conteudo, gravou = () => true }: OpcoesDaMarca<Entrada, Saida>,
  ): CasoDeUso<Entrada, Saida> {
    return {
      executar: async (entrada) => {
        const alterada = await alvo(entrada);
        const usuario = this.usuarios.usuarioAtual();
        const av = alterada && (await this.avs.obterPorId(alterada.avId));
        if (!av || !usuario || responsavelDaArea(av, alterada.area) === usuario.id) return casoDeUso.executar(entrada);

        const antes = conteudo && assinaturaDoConteudo(await conteudo(av.id));
        const saida = await casoDeUso.executar(entrada);
        const mudou = !conteudo || assinaturaDoConteudo(await conteudo(av.id)) !== antes;
        if (gravou(saida) && mudou) {
          await this.alteracoes.registrar({
            avId: av.id,
            area: alterada.area,
            usuarioId: usuario.id,
            alteradoEm: this.relogio.agora(),
          });
        }
        return saida;
      },
    };
  }
}

/** Quem alterou cada área da AV sem ser o responsável, da alteração mais recente para a mais antiga. */
export class ListarAlteracoesDeOutros implements CasoDeUso<string, AlteracaoDeOutroDTO[]> {
  constructor(private readonly alteracoes: RepositorioAlteracoesDeOutros) {}

  async executar(avId: string): Promise<AlteracaoDeOutroDTO[]> {
    return (await this.alteracoes.listar(avId)).map((alteracao) => ({
      area: alteracao.area,
      usuarioNome: alteracao.usuarioNome,
      alteradoEm: alteracao.alteradoEm.toISOString(),
    }));
  }
}
