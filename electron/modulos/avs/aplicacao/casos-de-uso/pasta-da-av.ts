import type {
  AnexarDocumentosEntrada,
  AnexosSalvosNaPastaDTO,
  AvDetalheDTO,
  ConteudoDaPastaDTO,
  DocumentoDoClienteDTO,
  PastaConfigDTO,
} from '@contratos/avs.contrato';
import { ErroNaoEncontrado } from '../../../../nucleo/aplicacao/erros';
import type { Relogio } from '../../../../nucleo/aplicacao/portas/relogio';
import { type ControleDeVersao, versaoSemControle } from '../../../../nucleo/aplicacao/portas/controle-de-versao';
import { ErroDeDominio, ErroDeValidacao } from '../../../../nucleo/dominio/erro-de-dominio';
import type { Av } from '../../dominio/av';
import {
  nomeDaPastaDaAv,
  nomeSeguroDeArquivo,
  SUBPASTA_ANEXOS,
  SUBPASTA_CHAT,
  SUBPASTAS_DE_ANEXOS_POR_AREA,
  type RepositorioConfigPastaDasAvs,
  SUBPASTA_DOCUMENTOS_DO_CLIENTE,
  validarCaminhoRelativo,
  validarNomeDeDocumento,
  validarPastaRaiz,
  validarTamanhoDeDocumento,
} from '../../dominio/pasta-da-av';
import type { RepositorioPortfolio } from '../../dominio/portfolio';
import type { RepositorioAnexos } from '../../dominio/repositorio-anexos';
import type { RepositorioAvs } from '../../dominio/repositorio-avs';
import type { AutorizacaoAv } from '../autorizacao';
import { construirMapaDeNomes, paraAvDetalheDTO } from '../mapeador-dto';
import type { ArmazenamentoDeArquivos, ConsultaDeUsuarios, GerenciadorDePastas, SeletorDeArquivos } from '../portas';
import { chaveDaSecao } from '../versoes';

// =====================================================================================================
// Pasta da AV no Windows: configuração da raiz, criação (automática e manual), listagem e abertura.
// =====================================================================================================

export interface DependenciasPastaDaAv {
  avs: RepositorioAvs;
  config: RepositorioConfigPastaDasAvs;
  pastas: GerenciadorDePastas;
  /** Diálogo de arquivos (anexar documentos pelo botão). */
  seletor?: SeletorDeArquivos;
  autorizacao: AutorizacaoAv;
  usuarios: ConsultaDeUsuarios;
  relogio: Relogio;
  versoes?: ControleDeVersao;
}

/**
 * Cria a pasta da AV dentro da raiz configurada e grava o caminho na AV.
 * @param deps repositórios e gerenciador de pastas
 * @param av AV recém-criada (ou sem pasta)
 * @returns o caminho criado, ou `null` sem raiz configurada
 */
export async function criarPastaDaAv(deps: Pick<DependenciasPastaDaAv, 'avs' | 'config' | 'pastas'>, av: Av): Promise<string | null> {
  const { pastaRaiz } = await deps.config.obter();
  if (!pastaRaiz) return null;
  const caminho = await deps.pastas.criar(pastaRaiz, nomeDaPastaDaAv(av.numero, av.cliente, av.descricao));
  av.definirPasta(caminho);
  await deps.avs.salvar(av);
  return caminho;
}

/** Raiz das pastas das AVs (qualquer usuário logado consulta). */
export class ObterPastaConfig {
  constructor(private readonly deps: DependenciasPastaDaAv) {}

  async executar(): Promise<PastaConfigDTO> {
    return this.deps.config.obter();
  }
}

/** Administrador define a raiz; ela precisa existir e estar acessível deste computador. */
export class SalvarPastaConfig {
  constructor(private readonly deps: DependenciasPastaDaAv) {}

  async executar(entrada: PastaConfigDTO): Promise<PastaConfigDTO> {
    const usuario = this.deps.usuarios.usuarioAtual();
    if (usuario?.perfil !== 'administrador') {
      throw new ErroDeDominio('SEM_PERMISSAO', 'Só administradores definem a pasta das AVs.');
    }
    const pastaRaiz = validarPastaRaiz(entrada.pastaRaiz);
    if (pastaRaiz && !(await this.deps.pastas.existe(pastaRaiz))) {
      throw new ErroDeValidacao(`A pasta não existe ou não está acessível: ${pastaRaiz}`);
    }
    await this.deps.config.salvar({ pastaRaiz }, usuario.id, this.deps.relogio.agora());
    return this.deps.config.obter();
  }
}

/** Seletor nativo de pasta (Configurações). */
export class SelecionarPastaRaiz {
  constructor(private readonly seletor: SeletorDeArquivos) {}

  async executar(): Promise<string | null> {
    const escolhida = await this.seletor.escolher({ modo: 'pasta' });
    return escolhida?.[0]?.caminhoOriginal ?? null;
  }
}

/** Cria (ou recria) a pasta de uma AV que ficou sem ela — AV antiga ou raiz indisponível na criação. */
export class CriarPastaDaAv {
  constructor(private readonly deps: DependenciasPastaDaAv) {}

  async executar(avId: string): Promise<AvDetalheDTO> {
    const av = await this.deps.avs.obterPorId(avId);
    if (!av) throw new ErroNaoEncontrado('AV');
    await this.deps.autorizacao.exigirEdicaoDaArea(av, 'comercial');
    const caminho = await criarPastaDaAv(this.deps, av);
    if (!caminho) {
      throw new ErroDeDominio('PASTA_NAO_CONFIGURADA', 'O administrador ainda não definiu a pasta das AVs em Configurações.');
    }
    const versoes = this.deps.versoes ?? versaoSemControle;
    return paraAvDetalheDTO(av, construirMapaDeNomes(await this.deps.usuarios.listarAtivos()), versoes.obter(chaveDaSecao(av.id, 'comercial')));
  }
}

/** O que há na pasta da AV, para o visualizador (até 3 níveis e 500 itens). */
export class ListarArquivosDaPasta {
  constructor(private readonly deps: DependenciasPastaDaAv) {}

  async executar(avId: string): Promise<ConteudoDaPastaDTO> {
    const av = await this.deps.avs.obterPorId(avId);
    if (!av) throw new ErroNaoEncontrado('AV');
    if (!av.pasta) return { pasta: null, existe: false, itens: [], limitado: false };
    if (!(await this.deps.pastas.existe(av.pasta))) return { pasta: av.pasta, existe: false, itens: [], limitado: false };
    const { itens, limitado } = await this.deps.pastas.listar(av.pasta);
    return {
      pasta: av.pasta,
      existe: true,
      limitado,
      itens: itens.map((item) => ({ ...item, modificadoEm: item.modificadoEm.toISOString() })),
    };
  }
}

/** Abre a pasta da AV no Explorer, ou um arquivo dela no programa padrão do Windows. */
export class AbrirDaPasta {
  constructor(private readonly deps: DependenciasPastaDaAv) {}

  async executar(entrada: { avId: string; caminhoRelativo?: string | null }): Promise<null> {
    const av = await this.deps.avs.obterPorId(entrada.avId);
    if (!av) throw new ErroNaoEncontrado('AV');
    if (!av.pasta) throw new ErroDeDominio('AV_SEM_PASTA', 'Esta AV ainda não tem pasta.');
    const relativo = entrada.caminhoRelativo ? validarCaminhoRelativo(entrada.caminhoRelativo) : null;
    await this.deps.pastas.abrir(av.pasta, relativo);
    return null;
  }
}

// ── Documentos do cliente (aba Comercial) ─────────────────────────────────────────────────────────

/** Caminho da subpasta Comercial da AV (`null` sem pasta). */
function pastaDosDocumentos(av: Av): string | null {
  return av.pasta ? `${av.pasta}\\${SUBPASTA_DOCUMENTOS_DO_CLIENTE}` : null;
}

/** Documentos do cliente: os arquivos da subpasta Comercial (inclui o que alguém salvou direto na pasta). */
export class ListarDocumentosDoCliente {
  constructor(private readonly deps: DependenciasPastaDaAv) {}

  async executar(avId: string): Promise<DocumentoDoClienteDTO[]> {
    const av = await this.deps.avs.obterPorId(avId);
    if (!av) throw new ErroNaoEncontrado('AV');
    const pasta = pastaDosDocumentos(av);
    if (!pasta || !(await this.deps.pastas.existe(pasta))) return [];
    const { itens } = await this.deps.pastas.listar(pasta);
    return itens
      .filter((item) => !item.ehPasta && item.profundidade === 0)
      .map((item) => ({
        nome: item.nome,
        caminhoRelativo: `${SUBPASTA_DOCUMENTOS_DO_CLIENTE}\\${item.caminhoRelativo}`,
        tamanhoBytes: item.tamanhoBytes ?? 0,
        modificadoEm: item.modificadoEm.toISOString(),
      }))
      .sort((a, b) => b.modificadoEm.localeCompare(a.modificadoEm));
  }
}

/**
 * Grava documentos na subpasta Comercial da AV: arrastados para a tela (conteúdo) ou escolhidos no diálogo
 * (sem `arquivos`). Cria a pasta da AV se ela ainda não existir. Quem edita o Comercial pode anexar.
 * @returns a lista atualizada
 */
export class AnexarDocumentosDoCliente {
  constructor(private readonly deps: DependenciasPastaDaAv) {}

  async executar(entrada: AnexarDocumentosEntrada): Promise<DocumentoDoClienteDTO[]> {
    const av = await this.deps.avs.obterPorId(entrada.avId);
    if (!av) throw new ErroNaoEncontrado('AV');
    await this.deps.autorizacao.exigirEdicaoDaArea(av, 'comercial');
    if (!av.pasta && !(await criarPastaDaAv(this.deps, av))) {
      throw new ErroDeDominio('PASTA_NAO_CONFIGURADA', 'O administrador ainda não definiu a pasta das AVs em Configurações.');
    }
    const pasta = pastaDosDocumentos(av);
    if (!pasta) throw new ErroDeDominio('AV_SEM_PASTA', 'Esta AV ainda não tem pasta.');

    if (entrada.arquivos) {
      // Valida todos antes de gravar o primeiro (um arquivo recusado não deixa a metade gravada).
      const validados = entrada.arquivos.map((arquivo) => {
        const nome = validarNomeDeDocumento(arquivo.nome);
        const bytes = Buffer.from(arquivo.base64, 'base64');
        validarTamanhoDeDocumento(nome, bytes.length);
        return { nome, bytes };
      });
      for (const arquivo of validados) await this.deps.pastas.gravarArquivo(pasta, arquivo.nome, arquivo.bytes);
    } else {
      const escolhidos = await this.deps.seletor?.escolher({ modo: 'documentos' });
      const validados = (escolhidos ?? []).map((arquivo) => {
        const nome = validarNomeDeDocumento(arquivo.nomeArquivo);
        validarTamanhoDeDocumento(nome, arquivo.tamanhoBytes);
        return { nome, origem: arquivo.caminhoOriginal };
      });
      for (const arquivo of validados) await this.deps.pastas.gravarArquivo(pasta, arquivo.nome, { copiarDe: arquivo.origem });
    }
    return new ListarDocumentosDoCliente(this.deps).executar(av.id);
  }
}

// ── Prints das mensagens ──────────────────────────────────────────────────────────────────────────

/**
 * Onde gravar os prints de uma mensagem: `<pasta da AV>\\Chat` (cria a pasta da AV se faltar) ou, sem AV
 * citada, `<pasta raiz das AVs>\\Chat`. Qualquer usuário logado pode enviar mensagem, por isso não exige edição.
 */
export class ObterPastaDoChat {
  constructor(private readonly deps: Pick<DependenciasPastaDaAv, 'avs' | 'config' | 'pastas'>) {}

  /**
   * @param avId AV citada na mensagem, ou `null`
   * @returns caminho da pasta Chat (quem grava cria a subpasta)
   * @throws ErroDeDominio sem pasta das AVs configurada ou acessível
   */
  async executar(avId: string | null): Promise<string> {
    let base: string | null;
    if (avId) {
      const av = await this.deps.avs.obterPorId(avId);
      if (!av) throw new ErroNaoEncontrado('AV');
      // Pasta registrada mas fora de alcance (rede caída, renomeada): recusa, em vez de criar outra e trocar a da AV.
      if (av.pasta && !(await this.deps.pastas.existe(av.pasta))) {
        throw new ErroDeDominio('PASTA_AV_INDISPONIVEL', `A pasta da ${av.numero} não está acessível agora. Tente de novo ou envie só o texto.`);
      }
      base = av.pasta ?? (await criarPastaDaAv(this.deps, av));
    } else {
      base = (await this.deps.config.obter()).pastaRaiz;
      if (base && !(await this.deps.pastas.existe(base))) {
        throw new ErroDeDominio('PASTA_RAIZ_INDISPONIVEL', 'A pasta das AVs não está acessível agora. Tente de novo ou envie só o texto.');
      }
    }
    if (!base) {
      throw new ErroDeDominio(
        'PASTA_NAO_CONFIGURADA',
        'Para enviar prints, o administrador precisa definir a pasta das AVs em Configurações.',
      );
    }
    return `${base}\\${SUBPASTA_CHAT}`;
  }
}

// ── Anexos do app → pasta da AV ───────────────────────────────────────────────────────────────────

export interface DependenciasSalvarAnexosNaPasta extends DependenciasPastaDaAv {
  anexos: RepositorioAnexos;
  armazenamento: ArmazenamentoDeArquivos;
  /** Imagens/desenhos do item de Portfólio (AV de Portfólio); opcional. */
  portfolio?: Pick<RepositorioPortfolio, 'listarAnexos'>;
  armazenamentoPortfolio?: ArmazenamentoDeArquivos;
}

/**
 * Copia todos os anexos guardados no app para a pasta da AV, em `Anexos\<área>` (e `Anexos\Portfólio`),
 * no formato original. Nunca sobrescreve: um nome já existente vira "nome (2).ext". Um arquivo com problema
 * não interrompe os demais; ele volta em `falhas`. Qualquer pessoa que edite alguma área da AV pode usar.
 */
/**
 * Subpasta do código a que o anexo pertence.
 * @param desenho chave do desenho
 * @param itens itens da AV de múltiplos itens
 * @returns nome seguro da pasta, ou `null` quando o anexo é da AV inteira, do conjunto ou sem código definido
 */
function pastaDoDesenho(desenho: string, itens: readonly { id: string; codigo: string }[]): string | null {
  const nome = desenho.replace(/^(cod|desc):/, '');
  const codigo = nome === desenho ? itens.find((item) => item.id === desenho)?.codigo : nome;
  return codigo ? nomeSeguroDeArquivo(codigo.replace(/[\\/]/g, '_')) : null;
}

export class SalvarAnexosNaPasta {
  constructor(private readonly deps: DependenciasSalvarAnexosNaPasta) {}

  /**
   * @param avId id da AV
   * @returns pasta, quantidade salva e falhas por arquivo
   * @throws ErroDeDominio sem pasta configurada; ErroSemPermissaoNaArea sem edição em nenhuma área
   */
  async executar(avId: string): Promise<AnexosSalvosNaPastaDTO> {
    const av = await this.deps.avs.obterPorId(avId);
    if (!av) throw new ErroNaoEncontrado('AV');
    await this.deps.autorizacao.exigirEdicaoDeAlgumaArea(av);
    if (!av.pasta || !(await this.deps.pastas.existe(av.pasta))) {
      if (!(await criarPastaDaAv(this.deps, av))) {
        throw new ErroDeDominio('PASTA_NAO_CONFIGURADA', 'O administrador ainda não definiu a pasta das AVs em Configurações.');
      }
    }
    const pasta = av.pasta!;

    const copias: { nome: string; subpasta: string; origem: string }[] = [];
    for (const anexo of await this.deps.anexos.listar(av.id)) {
      copias.push({
        nome: anexo.nomeArquivo,
        // Desenhos por código: uma subpasta para cada item ou componente.
        subpasta: [SUBPASTAS_DE_ANEXOS_POR_AREA[anexo.secao], pastaDoDesenho(anexo.desenho, av.itens)].filter(Boolean).join('\\'),
        origem: this.deps.armazenamento.caminhoDoArquivo(av.id, anexo.nomeArmazenado),
      });
    }
    if (av.itemPortfolioId && this.deps.portfolio && this.deps.armazenamentoPortfolio) {
      for (const anexo of await this.deps.portfolio.listarAnexos(av.itemPortfolioId)) {
        copias.push({
          nome: anexo.nomeArquivo,
          subpasta: SUBPASTAS_DE_ANEXOS_POR_AREA.portfolio,
          origem: this.deps.armazenamentoPortfolio.caminhoDoArquivo(av.itemPortfolioId, anexo.nomeArmazenado),
        });
      }
    }

    let salvos = 0;
    const falhas: AnexosSalvosNaPastaDTO['falhas'] = [];
    for (const copia of copias) {
      try {
        await this.deps.pastas.gravarArquivo(
          [pasta, SUBPASTA_ANEXOS, copia.subpasta].join('\\'),
          nomeSeguroDeArquivo(copia.nome),
          { copiarDe: copia.origem },
        );
        salvos++;
      } catch (erro) {
        const codigo = (erro as NodeJS.ErrnoException).code;
        falhas.push({
          nome: copia.nome,
          motivo: codigo === 'ENOENT' ? 'arquivo do anexo não encontrado no servidor' : 'não foi possível copiar',
        });
      }
    }
    return { pasta, salvos, falhas };
  }
}
