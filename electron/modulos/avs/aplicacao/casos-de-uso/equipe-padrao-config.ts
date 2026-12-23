import type { CandidatoDaEquipeDTO, PadraoDaEquipeDTO } from '@contratos/avs.contrato';
import { AREAS_COM_PADRAO_AV } from '@contratos/avs.contrato';
import type { CasoDeUso } from '../../../../nucleo/aplicacao/caso-de-uso';
import { ErroDeValidacao } from '../../../../nucleo/dominio/erro-de-dominio';
import type { RepositorioPerfisAv } from '../../dominio/repositorio-perfis-av';
import type { AutorizacaoAv } from '../autorizacao';
import { COMPETENCIA_POR_AREA } from '../validar-membros';
import type { ConsultaDeUsuarios, RepositorioEquipePadrao } from '../portas';

// =====================================================================================================
// Equipe padrão configurável (Configurações das AVs) e lista de candidatos por competência.
// =====================================================================================================

const TAMANHO_MAXIMO_DA_LINHA = 60;

/** Qualquer pessoa logada: os padrões preenchem o formulário de Nova AV. */
export class ObterEquipePadrao implements CasoDeUso<void, PadraoDaEquipeDTO[]> {
  constructor(
    private readonly repositorio: RepositorioEquipePadrao,
    private readonly autorizacao: AutorizacaoAv,
  ) {}

  async executar(): Promise<PadraoDaEquipeDTO[]> {
    this.autorizacao.exigirAutenticado();
    return this.repositorio.listar();
  }
}

/** Administrador: troca os padrões. Cada pessoa precisa ter a competência da área. */
export class SalvarEquipePadrao implements CasoDeUso<PadraoDaEquipeDTO[], PadraoDaEquipeDTO[]> {
  constructor(
    private readonly repositorio: RepositorioEquipePadrao,
    private readonly autorizacao: AutorizacaoAv,
    private readonly usuarios: ConsultaDeUsuarios,
    private readonly perfis: RepositorioPerfisAv,
  ) {}

  async executar(padroes: PadraoDaEquipeDTO[]): Promise<PadraoDaEquipeDTO[]> {
    this.autorizacao.exigirAdministrador();
    const ativos = new Map((await this.usuarios.listarAtivos()).map((usuario) => [usuario.id, usuario.nome]));
    const vistos = new Set<string>();
    const limpos: PadraoDaEquipeDTO[] = [];
    for (const padrao of padroes) {
      if (!(AREAS_COM_PADRAO_AV as readonly string[]).includes(padrao.area)) throw new ErroDeValidacao('Área inválida.');
      const linha = padrao.linha.trim().slice(0, TAMANHO_MAXIMO_DA_LINHA);
      const chave = `${padrao.area}|${linha.toLowerCase()}`;
      if (vistos.has(chave)) throw new ErroDeValidacao('Há dois padrões para a mesma área e linha.');
      vistos.add(chave);
      const nome = ativos.get(padrao.usuarioId);
      if (!nome) throw new ErroDeValidacao('Responsável indicado não existe ou está inativo.');
      const competencias = (await this.perfis.obterPerfil(padrao.usuarioId))?.competencias ?? [];
      if (!competencias.includes(COMPETENCIA_POR_AREA[padrao.area])) {
        throw new ErroDeValidacao(`${nome} não tem a atribuição necessária para essa área. Ajuste em Usuários.`);
      }
      limpos.push({ area: padrao.area, linha, usuarioId: padrao.usuarioId });
    }
    await this.repositorio.substituir(limpos);
    return this.repositorio.listar();
  }
}

/** Usuários ativos com as competências: a tela filtra cada seletor pela competência da área. */
export class ListarCandidatosDaEquipe implements CasoDeUso<void, CandidatoDaEquipeDTO[]> {
  constructor(
    private readonly usuarios: ConsultaDeUsuarios,
    private readonly perfis: RepositorioPerfisAv,
  ) {}

  async executar(): Promise<CandidatoDaEquipeDTO[]> {
    const competencias = new Map((await this.perfis.listarPerfis()).map((perfil) => [perfil.usuarioId, perfil.competencias]));
    return (await this.usuarios.listarAtivos()).map((usuario) => ({
      id: usuario.id,
      nome: usuario.nome,
      competencias: competencias.get(usuario.id) ?? [],
    }));
  }
}
