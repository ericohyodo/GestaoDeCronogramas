import type {
  BuscaItemSimilarDTO,
  BuscarItemSimilarEntrada,
  EficienciaMaquinaDTO,
  ItemSaferDTO,
  ItemSimilarAvDTO,
  OperacaoEntrada,
  RoteiroSaferDTO,
  SaferConfigDTO,
  SugestaoItemDTO,
  SugestoesItemSimilarDTO,
} from '@contratos/avs.contrato';
import { EFICIENCIA_PADRAO } from '@contratos/capacidade-pcp';
import type { Relogio } from '../../../../nucleo/aplicacao/portas/relogio';
import { ErroDeDominio, ErroDeValidacao } from '../../../../nucleo/dominio/erro-de-dominio';
import {
  chaveDaMaquina,
  codigoCurtoDoItem,
  type RepositorioConfigSafer,
  validarArquivoAccess,
  validarTermoDeBusca,
} from '../../dominio/safer';
import type { ConsultaAccess, ConsultaDeUsuarios } from '../portas';

// =====================================================================================================
// SAFER na Eng. Processo: busca de item similar (folha de processo) e eficiência de custo das máquinas.
// Tabelas lidas (bdFolhaProcesso.mdb): tblFolhaProcesso, tblItemFolhaProcesso, tblMaquina, tblCelula,
// tblHistoricoOEE_Vigente (TIPO_INFO = 1: uma linha por máquina, IND_EFIC_CUSTO = eficiência do custo).
// bdProduto.mdb: tblPRODUTO (descrição e código do cliente). Nunca lê tblUsuario (tem senhas).
// =====================================================================================================

/** Operação de uma AV anterior (só a sequência: investimento e eficiência são da AV de origem). */
export interface OperacaoDeItemSimilar {
  descricao: string;
  maquina: string | null;
  setor: string | null;
  qtdeOperadores: number | null;
  pecasHora: number | null;
  /** Mão de obra indireta (rateio): faz parte da sequência e vai junto na cópia. */
  indireta: boolean;
}

/** Peça de uma AV anterior com sequência de operações. */
export interface ItemSimilarNaAv {
  avId: string;
  numero: string;
  cliente: string | null;
  descricao: string;
  bloco: string;
  rotuloBloco: string;
  operacoes: OperacaoDeItemSimilar[];
  atualizadoEm: string | null;
}

/** Itens do app com sequência de operações parecida (AVs anteriores). */
export interface BuscaDeItensSimilaresNasAvs {
  buscar(termo: string, avIdIgnorada: string | null, limite: number): Promise<ItemSimilarNaAv[]>;
  /** Peças com operações das AVs mais recentes (para as sugestões do campo). */
  listarRecentes(avIdIgnorada: string | null, limite: number): Promise<ItemSimilarNaAv[]>;
}

/** Confere se um arquivo existe (Configurações). */
export interface VerificadorDeArquivo {
  existe(caminho: string): Promise<boolean>;
}

export interface DependenciasSafer {
  config: RepositorioConfigSafer;
  access: ConsultaAccess;
  avs: BuscaDeItensSimilaresNasAvs;
  arquivos: VerificadorDeArquivo;
  usuarios: ConsultaDeUsuarios;
  relogio: Relogio;
}

const LIMITE_DE_RESULTADOS = 30;

const SQL_BUSCA_FOLHAS = `
  SELECT TOP ${LIMITE_DE_RESULTADOS} f.idFolhaProcesso, f.CLIENTE, f.CODIGO, f.DT_ALTER,
    (SELECT COUNT(*) FROM tblItemFolhaProcesso AS i WHERE i.idFolhaProcesso = f.idFolhaProcesso) AS QTD
  FROM tblFolhaProcesso AS f
  WHERE f.CODIGO LIKE ?
  ORDER BY f.DT_ALTER DESC`;

const SQL_FOLHA_EXATA = `
  SELECT f.idFolhaProcesso, f.CLIENTE, f.CODIGO, f.DT_ALTER,
    (SELECT COUNT(*) FROM tblItemFolhaProcesso AS i WHERE i.idFolhaProcesso = f.idFolhaProcesso) AS QTD
  FROM tblFolhaProcesso AS f
  WHERE f.CLIENTE = ? AND f.CODIGO = ?`;

const SQL_BUSCA_PRODUTOS = `
  SELECT TOP ${LIMITE_DE_RESULTADOS} CLIENTE, CODIGO, CODPROD_CLIENTE, DESCRICAO
  FROM tblPRODUTO
  WHERE CODIGO LIKE ? OR CODPROD_CLIENTE LIKE ?`;

const SQL_PRODUTO_EXATO = `
  SELECT CLIENTE, CODIGO, CODPROD_CLIENTE, DESCRICAO FROM tblPRODUTO WHERE CLIENTE = ? AND CODIGO = ?`;

const SQL_ROTEIRO = `
  SELECT i.itFolhaProcesso, i.SubitFolhaProcesso, i.Operacao, i.idMaquina, m.txtMaquina,
    c1.txtCelula AS CELULA_ITEM, c2.txtCelula AS CELULA_MAQUINA, i.ProducaoHora, i.NumFunc
  FROM (((tblFolhaProcesso AS f
    INNER JOIN tblItemFolhaProcesso AS i ON f.idFolhaProcesso = i.idFolhaProcesso)
    LEFT JOIN tblMaquina AS m ON i.idMaquina = m.idMaquina)
    LEFT JOIN tblCelula AS c1 ON i.idCelula = c1.idCelula)
    LEFT JOIN tblCelula AS c2 ON m.idCelula = c2.idCelula
  WHERE f.CLIENTE = ? AND f.CODIGO = ?
  ORDER BY i.itFolhaProcesso, i.SubitFolhaProcesso`;

const SQL_EFICIENCIAS = `
  SELECT m.idMaquina, m.txtMaquina, o.ANO_BASE, o.MES_BASE, o.IND_EFIC_CUSTO, o.intProducaoHoraPadrao
  FROM tblMaquina AS m INNER JOIN tblHistoricoOEE_Vigente AS o ON o.idMaquina = m.idMaquina
  WHERE o.TIPO_INFO = 1
  ORDER BY o.ANO_BASE, o.MES_BASE`;

/** Termo para LIKE do Access: escapa os curingas digitados e envolve em %. */
function padraoLike(termo: string): string {
  return `%${termo.replace(/\[/g, '[[]').replace(/%/g, '[%]').replace(/_/g, '[_]')}%`;
}

const texto = (valor: unknown): string | null => {
  if (valor == null) return null;
  const limpo = String(valor).trim();
  return limpo ? limpo : null;
};

const numero = (valor: unknown): number | null => {
  if (valor == null || valor === '') return null;
  const n = typeof valor === 'number' ? valor : Number(String(valor).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

/** Data local do Access ("2026-11-13T10:23:20") → ISO; inválida vira `null`. */
const dataIso = (valor: unknown): string | null => {
  const bruto = texto(valor);
  if (!bruto) return null;
  const data = new Date(bruto);
  return Number.isNaN(data.getTime()) ? null : data.toISOString();
};

/** Máquina na tabela de OEE vigente do SAFER. */
interface DadosDaMaquina {
  maquinaSafer: string;
  /** Eficiência de custo em % (> 0); `null` quando o SAFER não tem valor robusto (vazio ou zero). */
  eficiencia: number | null;
  /** Peças por hora padrão (a 100%), `null` sem valor. */
  pecasHora: number | null;
  referencia: string;
}

/**
 * Eficiência a gravar na operação: a de custo do SAFER quando robusta, senão o padrão de 65%.
 * @param dados máquina achada no SAFER (ou `undefined`, quando ele não a conhece)
 */
function eficienciaDaMaquina(dados: DadosDaMaquina | undefined): { eficiencia: number; eficienciaOrigem: 'safer' | 'padrao' } {
  return dados?.eficiencia != null
    ? { eficiencia: dados.eficiencia, eficienciaOrigem: 'safer' }
    : { eficiencia: EFICIENCIA_PADRAO, eficienciaOrigem: 'padrao' };
}

/** Consultas ao SAFER compartilhadas pelos casos de uso. */
class LeitorSafer {
  constructor(private readonly deps: DependenciasSafer) {}

  async arquivos(): Promise<{ folha: string; produtos: string | null }> {
    const config = await this.deps.config.obter();
    if (!config.arquivoFolhaProcesso) {
      throw new ErroDeDominio('SAFER_NAO_CONFIGURADO', 'O administrador ainda não informou o banco do SAFER em Configurações das AVs.');
    }
    return { folha: config.arquivoFolhaProcesso, produtos: config.arquivoProdutos };
  }

  /** Eficiência de custo e peças/hora padrão vigentes de todas as máquinas, pela chave do nome. */
  async maquinas(arquivo: string): Promise<Map<string, DadosDaMaquina>> {
    const linhas = await this.deps.access.consultar(arquivo, SQL_EFICIENCIAS);
    const mapa = new Map<string, DadosDaMaquina>();
    for (const linha of linhas) {
      const nome = texto(linha.txtMaquina);
      if (!nome) continue;
      const indice = numero(linha.IND_EFIC_CUSTO);
      const pecasHora = numero(linha.intProducaoHoraPadrao);
      const ano = numero(linha.ANO_BASE);
      const mes = numero(linha.MES_BASE);
      const referencia = ano && mes ? `${ano}-${String(mes).padStart(2, '0')}` : '';
      // A tabela vigente tem hoje uma linha por máquina; se vier mais de uma, vale a do mês mais recente.
      const chave = chaveDaMaquina(nome);
      const anterior = mapa.get(chave);
      if (anterior && anterior.referencia > referencia) continue;
      mapa.set(chave, {
        maquinaSafer: nome,
        eficiencia: indice != null && indice > 0 ? Math.round(indice * 10000) / 100 : null,
        pecasHora: pecasHora != null && pecasHora > 0 ? pecasHora : null,
        referencia,
      });
    }
    return mapa;
  }
}

/** Configuração do SAFER (qualquer usuário logado consulta). */
export class ObterSaferConfig {
  constructor(private readonly deps: DependenciasSafer) {}

  async executar(): Promise<SaferConfigDTO> {
    return this.deps.config.obter();
  }
}

/** Administrador define onde estão os bancos do SAFER; os arquivos precisam existir. */
export class SalvarSaferConfig {
  constructor(private readonly deps: DependenciasSafer) {}

  async executar(entrada: SaferConfigDTO): Promise<SaferConfigDTO> {
    const usuario = this.deps.usuarios.usuarioAtual();
    if (usuario?.perfil !== 'administrador') {
      throw new ErroDeDominio('SEM_PERMISSAO', 'Só administradores definem os bancos do SAFER.');
    }
    const arquivoFolhaProcesso = validarArquivoAccess(entrada.arquivoFolhaProcesso, 'Folha de processo');
    const arquivoProdutos = validarArquivoAccess(entrada.arquivoProdutos, 'Produtos');
    for (const arquivo of [arquivoFolhaProcesso, arquivoProdutos]) {
      if (arquivo && !(await this.deps.arquivos.existe(arquivo))) {
        throw new ErroDeValidacao(`O arquivo não existe ou não está acessível: ${arquivo}`);
      }
    }
    await this.deps.config.salvar({ arquivoFolhaProcesso, arquivoProdutos }, usuario.id, this.deps.relogio.agora());
    return this.deps.config.obter();
  }
}

/**
 * Busca itens com sequência de operações pelo código (Ferkoda ou do cliente): folhas de processo do SAFER e
 * AVs anteriores do app. Falha no SAFER não impede o resultado das AVs.
 */
export class BuscarItemSimilar {
  private readonly leitor: LeitorSafer;

  constructor(private readonly deps: DependenciasSafer) {
    this.leitor = new LeitorSafer(deps);
  }

  async executar(entrada: BuscarItemSimilarEntrada): Promise<BuscaItemSimilarDTO> {
    const termo = validarTermoDeBusca(entrada.termo);
    const avs: ItemSimilarAvDTO[] = await this.deps.avs.buscar(termo, entrada.avId ?? null, 20);
    try {
      return { safer: await this.buscarNoSafer(termo), erroSafer: null, avs };
    } catch (falha) {
      const mensagem = falha instanceof ErroDeDominio ? falha.message : 'Não foi possível consultar o SAFER.';
      return { safer: [], erroSafer: mensagem, avs };
    }
  }

  private async buscarNoSafer(termo: string): Promise<ItemSaferDTO[]> {
    const { folha, produtos } = await this.leitor.arquivos();
    const padrao = padraoLike(termo);
    const folhas = await this.deps.access.consultar(folha, SQL_BUSCA_FOLHAS, [padrao]);

    // Produtos: descrição e código do cliente; acha também itens buscados pelo código do cliente.
    const porItem = new Map<string, { descricao: string | null; codigoCliente: string | null }>();
    const chave = (cliente: unknown, codigo: unknown) => `${texto(cliente) ?? ''}|${texto(codigo) ?? ''}`.toUpperCase();
    if (produtos) {
      const linhas = await this.deps.access.consultar(produtos, SQL_BUSCA_PRODUTOS, [padrao, padrao]);
      for (const linha of linhas) {
        porItem.set(chave(linha.CLIENTE, linha.CODIGO), {
          descricao: texto(linha.DESCRICAO),
          codigoCliente: texto(linha.CODPROD_CLIENTE),
        });
      }
      const jaAchados = new Set(folhas.map((linha) => chave(linha.CLIENTE, linha.CODIGO)));
      const faltantes = linhas.filter((linha) => !jaAchados.has(chave(linha.CLIENTE, linha.CODIGO))).slice(0, 10);
      for (const linha of faltantes) {
        folhas.push(...(await this.deps.access.consultar(folha, SQL_FOLHA_EXATA, [texto(linha.CLIENTE), texto(linha.CODIGO)])));
      }
      // Folhas achadas pelo código cujo produto não veio na busca: completa a descrição.
      for (const linha of folhas.filter((item) => !porItem.has(chave(item.CLIENTE, item.CODIGO))).slice(0, 10)) {
        const [produto] = await this.deps.access.consultar(produtos, SQL_PRODUTO_EXATO, [texto(linha.CLIENTE), texto(linha.CODIGO)]);
        if (produto) {
          porItem.set(chave(produto.CLIENTE, produto.CODIGO), {
            descricao: texto(produto.DESCRICAO),
            codigoCliente: texto(produto.CODPROD_CLIENTE),
          });
        }
      }
    }

    return folhas
      .filter((linha) => texto(linha.CODIGO) && (numero(linha.QTD) ?? 0) > 0)
      .map((linha) => {
        const produto = porItem.get(chave(linha.CLIENTE, linha.CODIGO));
        return {
          cliente: texto(linha.CLIENTE) ?? '',
          codigo: texto(linha.CODIGO) ?? '',
          descricao: produto?.descricao ?? null,
          codigoCliente: produto?.codigoCliente ?? null,
          quantidadeOperacoes: numero(linha.QTD) ?? 0,
          alteradoEm: dataIso(linha.DT_ALTER),
        };
      });
  }
}

/** Sequência de operações de um item do SAFER, já com setor, operadores e eficiência de custo. */
export class CarregarRoteiroSafer {
  private readonly leitor: LeitorSafer;

  constructor(private readonly deps: DependenciasSafer) {
    this.leitor = new LeitorSafer(deps);
  }

  async executar(entrada: { cliente: string; codigo: string }): Promise<RoteiroSaferDTO> {
    const cliente = entrada.cliente.trim();
    const codigo = entrada.codigo.trim();
    if (!codigo) throw new ErroDeValidacao('Informe o código do item.');
    const { folha, produtos } = await this.leitor.arquivos();

    const [cabecalho] = await this.deps.access.consultar(folha, SQL_FOLHA_EXATA, [cliente, codigo]);
    if (!cabecalho) throw new ErroDeDominio('NAO_ENCONTRADO', `O item ${codigo} não tem folha de processo no SAFER.`);
    const linhas = await this.deps.access.consultar(folha, SQL_ROTEIRO, [cliente, codigo]);
    const maquinas = await this.leitor.maquinas(folha);
    const produto = produtos ? (await this.deps.access.consultar(produtos, SQL_PRODUTO_EXATO, [cliente, codigo]))[0] : undefined;

    const lidoEm = this.deps.relogio.agora().toISOString();
    const operacoes: OperacaoEntrada[] = linhas
      .filter((linha) => texto(linha.Operacao))
      .map((linha) => {
        const maquina = texto(linha.txtMaquina);
        const eficiencia = eficienciaDaMaquina(maquina ? maquinas.get(chaveDaMaquina(maquina)) : undefined);
        return {
          descricao: (texto(linha.Operacao) ?? '').slice(0, 200),
          maquina,
          setor: texto(linha.CELULA_ITEM) ?? texto(linha.CELULA_MAQUINA),
          pecasHora: numero(linha.ProducaoHora),
          qtdeOperadores: numero(linha.NumFunc),
          // Sem eficiência de custo robusta no SAFER: padrão de 65%.
          ...eficiencia,
          eficienciaLidaEm: lidoEm,
        };
      });

    return {
      item: {
        cliente,
        codigo,
        descricao: produto ? texto(produto.DESCRICAO) : null,
        codigoCliente: produto ? texto(produto.CODPROD_CLIENTE) : null,
        quantidadeOperacoes: operacoes.length,
        alteradoEm: dataIso(cabecalho.DT_ALTER),
      },
      operacoes,
      lidoEm,
    };
  }
}

/**
 * Peças/hora padrão e eficiência das máquinas pedidas, uma resposta por máquina: a eficiência de custo do SAFER
 * quando robusta, senão o padrão de 65% (também para máquina que o SAFER não conhece).
 */
export class ObterEficienciasDasMaquinas {
  private readonly leitor: LeitorSafer;

  constructor(private readonly deps: DependenciasSafer) {
    this.leitor = new LeitorSafer(deps);
  }

  async executar(maquinas: string[]): Promise<EficienciaMaquinaDTO[]> {
    const pedidas = [...new Set(maquinas.map((maquina) => maquina.trim()).filter(Boolean))];
    if (pedidas.length === 0) return [];
    const { folha } = await this.leitor.arquivos();
    const cadastro = await this.leitor.maquinas(folha);
    return pedidas.map((maquina) => {
      const achada = cadastro.get(chaveDaMaquina(maquina));
      return {
        maquina,
        maquinaSafer: achada?.maquinaSafer ?? null,
        pecasHora: achada?.pecasHora ?? null,
        ...eficienciaDaMaquina(achada),
        referencia: achada ? achada.referencia || null : null,
      };
    });
  }
}

// --- Sugestões do campo "Template item similar" -------------------------------------------------------

/** Folhas de processo com a quantidade de operações (uma consulta só, ~2.100 linhas). */
const SQL_TODAS_AS_FOLHAS = `
  SELECT f.CLIENTE, f.CODIGO, COUNT(i.itFolhaProcesso) AS QTD
  FROM tblFolhaProcesso AS f INNER JOIN tblItemFolhaProcesso AS i ON f.idFolhaProcesso = i.idFolhaProcesso
  GROUP BY f.CLIENTE, f.CODIGO`;

/** Descrição e código do cliente de todos os produtos (~10 mil linhas, 4 colunas). */
const SQL_TODOS_OS_PRODUTOS = `SELECT CLIENTE, CODIGO, CODPROD_CLIENTE, DESCRICAO FROM tblPRODUTO`;

/** Por quanto tempo a lista do SAFER fica em memória: o SAFER é lido uma vez, não a cada tecla. */
export const VALIDADE_DAS_SUGESTOES_MS = 10 * 60 * 1000;
const LIMITE_DE_AVS_NAS_SUGESTOES = 300;

/**
 * Lista de itens para a auto-sugestão: folhas de processo do SAFER (código curto + descrição do cadastro de
 * produtos) e peças das AVs anteriores. A parte do SAFER fica em cache por 10 minutos (por caminho de banco);
 * falha no SAFER não impede as sugestões das AVs.
 */
export class ListarSugestoesItemSimilar {
  private readonly leitor: LeitorSafer;
  private cache: { chave: string; validoAte: number; itens: SugestaoItemDTO[] } | null = null;

  constructor(private readonly deps: DependenciasSafer) {
    this.leitor = new LeitorSafer(deps);
  }

  async executar(entrada: { avId?: string | null }): Promise<SugestoesItemSimilarDTO> {
    const avs = (await this.deps.avs.listarRecentes(entrada.avId ?? null, LIMITE_DE_AVS_NAS_SUGESTOES)).map(
      (item): SugestaoItemDTO => ({
        origem: 'av',
        codigo: item.rotuloBloco.replace(/^Peça principal( · )?/, '') || item.numero,
        descricao: item.bloco === 'raiz' ? item.descricao : `${item.descricao} (AV ${item.numero})`,
        cliente: item.cliente,
        codigoCliente: null,
        quantidadeOperacoes: item.operacoes.length,
        codigoSafer: null,
        av: item,
      }),
    );
    try {
      return { safer: await this.sugestoesDoSafer(), erroSafer: null, avs };
    } catch (falha) {
      const mensagem = falha instanceof ErroDeDominio ? falha.message : 'Não foi possível consultar o SAFER.';
      return { safer: [], erroSafer: mensagem, avs };
    }
  }

  private async sugestoesDoSafer(): Promise<SugestaoItemDTO[]> {
    const { folha, produtos } = await this.leitor.arquivos();
    const chaveDoCache = `${folha}|${produtos ?? ''}`;
    const agora = this.deps.relogio.agora().getTime();
    if (this.cache && this.cache.chave === chaveDoCache && this.cache.validoAte > agora) return this.cache.itens;

    const folhas = await this.deps.access.consultar(folha, SQL_TODAS_AS_FOLHAS);
    const porItem = new Map<string, { descricao: string | null; codigoCliente: string | null }>();
    const chave = (cliente: unknown, codigo: unknown) => `${texto(cliente) ?? ''}|${texto(codigo) ?? ''}`.toUpperCase();
    if (produtos) {
      for (const linha of await this.deps.access.consultar(produtos, SQL_TODOS_OS_PRODUTOS)) {
        porItem.set(chave(linha.CLIENTE, linha.CODIGO), { descricao: texto(linha.DESCRICAO), codigoCliente: texto(linha.CODPROD_CLIENTE) });
      }
    }

    const itens = folhas
      .filter((linha) => texto(linha.CODIGO) && (numero(linha.QTD) ?? 0) > 0)
      .map((linha): SugestaoItemDTO => {
        const cliente = texto(linha.CLIENTE) ?? '';
        const codigoSafer = texto(linha.CODIGO) ?? '';
        const curto = codigoCurtoDoItem(cliente, codigoSafer);
        const produto = porItem.get(chave(cliente, codigoSafer));
        return {
          origem: 'safer',
          codigo: curto.codigo,
          descricao: produto?.descricao ?? curto.resto,
          cliente,
          codigoCliente: produto?.codigoCliente ?? null,
          quantidadeOperacoes: numero(linha.QTD) ?? 0,
          codigoSafer,
          av: null,
        };
      })
      .sort((a, b) => a.codigo.localeCompare(b.codigo, 'pt-BR'));

    this.cache = { chave: chaveDoCache, validoAte: agora + VALIDADE_DAS_SUGESTOES_MS, itens };
    return itens;
  }
}
