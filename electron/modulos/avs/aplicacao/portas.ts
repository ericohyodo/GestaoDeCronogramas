import type { LinhaResumoPlanilhaDTO, TabelaPlanilhaDTO } from '@contratos/avs.contrato';
import type { PerfilDeSimilaridade } from '../dominio/similaridade';
import type { PadraoDaArea } from './equipe-padrao';
import type { PerfilDTO } from '@contratos/sessao.contrato';
import type { SdDTO } from '@contratos/sds.contrato';

export interface UsuarioAtualAv {
  id: string;
  nome: string;
  perfil: PerfilDTO;
}

/** Fornecida pelo módulo `usuarios`, sem expor seu domínio interno. */
export interface ConsultaDeUsuarios {
  usuarioAtual(): UsuarioAtualAv | null;
  listarAtivos(): Promise<{ id: string; nome: string }[]>;
  obterPerfilGlobal(id: string): Promise<PerfilDTO | null>;
}

/** Padrões de responsável por área (Configurações das AVs). */
export interface RepositorioEquipePadrao {
  listar(): Promise<PadraoDaArea[]>;
  /** Troca todos os padrões de uma vez. */
  substituir(padroes: PadraoDaArea[]): Promise<void>;
}

/** Fornecida pelo módulo `sds`: cria a SD de uma AV sem expor o domínio de SDs. */
export interface CriadorDePreSd {
  /** `dataEnvioCotacao` (AAAA-MM-DD): a data de envio da proposta informada na Finalização Comercial. */
  criar(entrada: { avId: string; avNumero: string; usuarioId: string | null; dataEnvioCotacao?: string | null }): Promise<SdDTO>;
}

/** Abre uma pasta (rede/local) no explorador de arquivos, ou uma URL no navegador padrão. */
export interface AbridorDeCaminho {
  /** `null` quando abriu com sucesso; mensagem de erro caso contrário. */
  abrir(caminho: string): Promise<string | null>;
}

export interface ArquivoSelecionado {
  caminhoOriginal: string;
  nomeArquivo: string;
  /** Tamanho lido no momento da seleção, para recusar arquivos grandes antes de copiar. */
  tamanhoBytes: number;
}

export interface OpcoesSeletorDeArquivos {
  /** Padrão: seleção múltipla dos tipos de desenho/imagem aceitos como anexo. `pasta`: escolhe uma pasta. */
  modo?: 'anexos' | 'qualquer-arquivo' | 'pasta' | 'documentos';
}

/** Abre o diálogo nativo de seleção de arquivos do SO. */
export interface SeletorDeArquivos {
  /** `null` quando o usuário cancelou. */
  escolher(opcoes?: OpcoesSeletorDeArquivos): Promise<ArquivoSelecionado[] | null>;
}

export interface ArquivoArmazenado {
  nomeArmazenado: string;
  tipoMime: string | null;
  tamanhoBytes: number;
}

/** Copia/lê/apaga os arquivos de anexo em disco, ao lado do banco de dados. */
export interface ArmazenamentoDeArquivos {
  copiarParaAnexos(avId: string, arquivo: ArquivoSelecionado): Promise<ArquivoArmazenado>;
  lerConteudoBase64(avId: string, nomeArmazenado: string): Promise<string>;
  excluirArquivo(avId: string, nomeArmazenado: string): Promise<void>;
  /** Abre o arquivo no programa padrão do Windows (ex.: TIFF, que o app não pré-visualiza). */
  abrirNoProgramaPadrao(avId: string, nomeArmazenado: string): Promise<void>;
  /** Caminho absoluto de um anexo gravado (para copiar de uma AV para outra). */
  caminhoDoArquivo(avId: string, nomeArmazenado: string): string;
}

/** Um arquivo ou subpasta dentro da pasta da AV. */
export interface ItemDaPasta {
  /** Caminho relativo à pasta da AV (com `\\`). */
  caminhoRelativo: string;
  nome: string;
  ehPasta: boolean;
  tamanhoBytes: number | null;
  modificadoEm: Date;
  /** 0 = direto na pasta da AV. */
  profundidade: number;
}

/** Pastas das AVs no Windows (rede ou local). */
export interface GerenciadorDePastas {
  /** Cria `<raiz>\\<nome>` (reaproveita se já existir) e devolve o caminho completo. */
  criar(raiz: string, nome: string): Promise<string>;
  existe(caminho: string): Promise<boolean>;
  listar(caminho: string): Promise<{ itens: ItemDaPasta[]; limitado: boolean }>;
  /** Abre a pasta (relativo nulo) ou um item dela; recusa caminhos fora da pasta. */
  abrir(base: string, relativo: string | null): Promise<void>;
  /**
   * Grava um arquivo em `<pasta>` (cria a pasta se faltar). Nunca sobrescreve: acrescenta " (2)", " (3)"...
   * @param conteudo bytes do arquivo, ou o caminho de um arquivo do computador a copiar
   * @returns o nome gravado
   */
  gravarArquivo(pasta: string, nome: string, conteudo: Uint8Array | { copiarDe: string }): Promise<string>;
}

/** Valor aceito como parâmetro de consulta (nunca concatenado ao SQL). */
export type ParametroDeConsulta = string | number | null;

/**
 * Consulta só leitura a um banco Access (.mdb/.accdb) da rede — usado para o SAFER.
 * O SQL é sempre fixo no código do app; os valores vindos da tela entram só como parâmetros `?`.
 */
export interface ConsultaAccess {
  consultar(arquivo: string, sql: string, parametros?: readonly ParametroDeConsulta[]): Promise<Record<string, unknown>[]>;
}

/** Perfis de todas as AVs para a busca de similares (uma consulta só: com menos de 100 AVs, cabe em memória). */
export interface ConsultaDeSimilaridade {
  listarPerfis(): Promise<PerfilDeSimilaridade[]>;
}

/** Planilha do Mapa de Custo pronta para virar `.xlsx`: cabeçalho da AV, tabelas dos blocos e resumo. */
export interface PlanilhaMapaCusto {
  titulo: string;
  /** Pares rótulo/valor do cabeçalho (número = volume anual). */
  cabecalho: { rotulo: string; valor: string | number | null }[];
  tabelas: TabelaPlanilhaDTO[];
  resumo: LinhaResumoPlanilhaDTO[];
}

/** Como a coluna é formatada (repassado à infraestrutura, que não importa os contratos). */
export type TipoColunaPlanilha = TabelaPlanilhaDTO['colunas'][number]['tipo'];

/** Gera os bytes do `.xlsx` (a biblioteca de Excel fica na infraestrutura). */
export interface GeradorDeExcelMapaCusto {
  gerar(planilha: PlanilhaMapaCusto): Promise<Uint8Array>;
}
