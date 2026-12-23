import type { CenariosMarkupDTO, SalvarCenariosMarkupEntrada } from '@contratos/avs.contrato';
import type { CasoDeUso } from '../../../../nucleo/aplicacao/caso-de-uso';
import { ErroNaoEncontrado } from '../../../../nucleo/aplicacao/erros';
import { type ControleDeVersao, versaoSemControle } from '../../../../nucleo/aplicacao/portas/controle-de-versao';
import type { GeradorDeId } from '../../../../nucleo/aplicacao/portas/gerador-de-id';
import { ErroDeDominio } from '../../../../nucleo/dominio/erro-de-dominio';
import type { Av } from '../../dominio/av';
import { type CenarioMarkup, normalizarCenarios, type RepositorioCenariosMarkup } from '../../dominio/cenario-markup';
import { obterEtapaAv } from '../../dominio/etapa-av';
import type { RepositorioAvs } from '../../dominio/repositorio-avs';
import type { AutorizacaoAv } from '../autorizacao';

// =====================================================================================================
// Cenários de markup da Finalização Comercial. Preço e margem são dados sensíveis: até a LEITURA exige
// a permissão do Comercial (ou administrador), e nada daqui vai para os relatórios nem para a IA.
// =====================================================================================================

const chaveDosCenarios = (avId: string) => `av-markup:${avId}`;

export interface DependenciasDosCenarios {
  avs: RepositorioAvs;
  cenarios: RepositorioCenariosMarkup;
  autorizacao: AutorizacaoAv;
  geradorDeId: GeradorDeId;
  versoes?: ControleDeVersao;
}

/** Busca a AV e confirma que o usuário logado responde pelo Comercial dela. */
async function obterAvDoComercial(deps: DependenciasDosCenarios, avId: string): Promise<Av> {
  const av = await deps.avs.obterPorId(avId);
  if (!av) throw new ErroNaoEncontrado('AV');
  await deps.autorizacao.exigirEdicaoDaArea(av, 'comercial');
  return av;
}

/** Monta a resposta para a tela (sem o id da AV e a ordem, que são implícitos). */
const paraDTO = (cenarios: CenarioMarkup[], versao: number): CenariosMarkupDTO => ({
  cenarios: cenarios.map(({ id, nome, markup, escolhido }) => ({ id, nome, markup, escolhido })),
  versao,
});

/** Lê os cenários de markup da AV. */
export class ObterCenariosMarkup implements CasoDeUso<string, CenariosMarkupDTO> {
  constructor(private readonly deps: DependenciasDosCenarios) {}

  /** @param avId AV aberta */
  async executar(avId: string): Promise<CenariosMarkupDTO> {
    const av = await obterAvDoComercial(this.deps, avId);
    return paraDTO(
      await this.deps.cenarios.listar(av.id),
      (this.deps.versoes ?? versaoSemControle).obter(chaveDosCenarios(av.id)),
    );
  }
}

/** Grava a lista inteira de cenários (gravação otimista). Não vale em AV encerrada. */
export class SalvarCenariosMarkup implements CasoDeUso<SalvarCenariosMarkupEntrada, CenariosMarkupDTO> {
  constructor(private readonly deps: DependenciasDosCenarios) {}

  /** @param entrada AV, versão lida e cenários na ordem da tela */
  async executar(entrada: SalvarCenariosMarkupEntrada): Promise<CenariosMarkupDTO> {
    const av = await obterAvDoComercial(this.deps, entrada.avId);
    if (obterEtapaAv(av.etapaAtual).terminal) {
      throw new ErroDeDominio('AV_JA_FINALIZADA', 'Esta AV já está em uma etapa final.');
    }
    const cenarios = normalizarCenarios(entrada.cenarios).map((dados, ordem) => ({
      id: this.deps.geradorDeId.gerar(),
      avId: av.id,
      ordem,
      ...dados,
    }));
    const versao = (this.deps.versoes ?? versaoSemControle).confirmar(chaveDosCenarios(av.id), entrada.versaoEsperada);
    await this.deps.cenarios.substituir(av.id, cenarios);
    return paraDTO(cenarios, versao);
  }
}
