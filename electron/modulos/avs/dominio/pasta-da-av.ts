import { ErroDeValidacao } from '../../../nucleo/dominio/erro-de-dominio';
import { normalizarTextoOpcional } from '../../../nucleo/dominio/texto';

// =====================================================================================================
// Pasta da AV no Windows (entradas do Comercial: e-mails, desenhos, orçamentos)
// =====================================================================================================

/** Onde as pastas das AVs são criadas (administrador define em Configurações). */
export interface ConfigPastaDasAvs {
  pastaRaiz: string | null;
}

export interface RepositorioConfigPastaDasAvs {
  obter(): Promise<ConfigPastaDasAvs>;
  salvar(config: ConfigPastaDasAvs, usuarioId: string, instante: Date): Promise<void>;
}

/** Limite do nome da pasta: deixa folga para os arquivos dentro dela no limite de 260 caracteres do Windows. */
const TAMANHO_MAXIMO_NOME = 120;

/**
 * Nome da pasta da AV: "AV 26-036 - Cliente - Descrição", sem caracteres proibidos no Windows.
 * @param numero número da AV
 * @param cliente cliente (opcional)
 * @param descricao descrição do item
 * @returns nome seguro para pasta
 */
export function nomeDaPastaDaAv(numero: string, cliente: string | null, descricao: string): string {
  const limpar = (texto: string) =>
    texto
      .replace(/[<>:"/\\|?*]/g, ' ')
      .replace(/[\u0000-\u001f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  const partes = [numero, cliente ?? '', descricao].map(limpar).filter(Boolean);
  // Windows não aceita nome terminado em ponto ou espaço.
  return partes.join(' - ').slice(0, TAMANHO_MAXIMO_NOME).replace(/[. ]+$/, '');
}

/**
 * Valida a pasta raiz informada: caminho absoluto do Windows (C:\…) ou de rede (\\servidor\compartilhamento).
 * @param texto caminho digitado ou escolhido; vazio desliga a criação automática
 * @returns o caminho sem barra final, ou `null`
 * @throws ErroDeValidacao se não for um caminho absoluto
 */
export function validarPastaRaiz(texto: string | null | undefined): string | null {
  const caminho = normalizarTextoOpcional(texto);
  if (!caminho) return null;
  if (caminho.length > 200) throw new ErroDeValidacao('O caminho da pasta deve ter no máximo 200 caracteres.');
  if (!/^[a-zA-Z]:\\/.test(caminho) && !/^\\\\[^\\]+\\[^\\]+/.test(caminho)) {
    throw new ErroDeValidacao('Informe um caminho completo, como E:\\COMERCIAL - AV\\AVs ou \\\\servidor\\pasta.');
  }
  return caminho.replace(/\\+$/, '');
}

/**
 * Confere que um caminho relativo (vindo da tela) fica dentro da pasta da AV.
 * @param relativo caminho relativo à pasta da AV
 * @throws ErroDeValidacao se tentar sair da pasta (`..`) ou for absoluto
 */
export function validarCaminhoRelativo(relativo: string): string {
  const partes = relativo.split(/[\\/]+/).filter(Boolean);
  if (partes.length === 0 || partes.some((parte) => parte === '..' || parte === '.') || /^[a-zA-Z]:/.test(relativo)) {
    throw new ErroDeValidacao('Arquivo inválido.');
  }
  return partes.join('\\');
}

// ── Documentos do cliente (aba Comercial) ─────────────────────────────────────────────────────────

/** Subpasta da pasta da AV com os documentos recebidos do cliente (e-mails, cotações, desenhos). */
export const SUBPASTA_DOCUMENTOS_DO_CLIENTE = 'Comercial';

/** Tipos aceitos: e-mails do Outlook, PDFs, planilhas, textos e imagens. */
export const EXTENSOES_DOCUMENTOS_DO_CLIENTE = [
  'msg', 'eml', 'pdf', 'xlsx', 'xlsm', 'xls', 'csv', 'docx', 'doc', 'txt', 'png', 'jpg', 'jpeg', 'tif', 'tiff', 'bmp',
] as const;

export const TAMANHO_MAXIMO_DOCUMENTO_EM_BYTES = 25 * 1024 * 1024;

/**
 * Nome de arquivo seguro para gravar na pasta (sem caminho nem caracteres proibidos no Windows) e de tipo aceito.
 * @throws ErroDeValidacao para tipo não aceito ou nome vazio
 */
export function validarNomeDeDocumento(nome: string): string {
  const base = nome.split(/[\\/]/).pop() ?? '';
  const limpo = base.replace(/[<>:"|?*\u0000-\u001f]/g, '_').replace(/[. ]+$/, '').trim().slice(0, 150);
  const extensao = limpo.includes('.') ? limpo.split('.').pop()!.toLowerCase() : '';
  if (!limpo || !(EXTENSOES_DOCUMENTOS_DO_CLIENTE as readonly string[]).includes(extensao)) {
    throw new ErroDeValidacao(
      `Tipo de arquivo não aceito: ${base || '(sem nome)'}. Aceitos: ${EXTENSOES_DOCUMENTOS_DO_CLIENTE.join(', ')}.`,
    );
  }
  return limpo;
}

/** @throws ErroDeValidacao acima de 25 MB */
export function validarTamanhoDeDocumento(nome: string, bytes: number): void {
  if (bytes > TAMANHO_MAXIMO_DOCUMENTO_EM_BYTES) {
    throw new ErroDeValidacao(`${nome} passa de 25 MB. Salve-o direto na pasta da AV pelo ícone da pasta.`);
  }
}

// ── Prints das mensagens (chat) ───────────────────────────────────────────────────────────────────

/** Subpasta com os prints enviados nas mensagens (na pasta da AV citada ou, sem AV, na pasta raiz das AVs). */
export const SUBPASTA_CHAT = 'Chat';

// ── Anexos do app salvos na pasta da AV ───────────────────────────────────────────────────────────

/** Subpasta da pasta da AV que recebe a cópia dos anexos guardados no app. */
export const SUBPASTA_ANEXOS = 'Anexos';

/** Subpasta por área da AV (e a do Portfólio), dentro de `Anexos`. */
export const SUBPASTAS_DE_ANEXOS_POR_AREA = {
  comercial: 'Comercial',
  produto: 'Eng. Produto',
  processo: 'Eng. Processo',
  pcp: 'PCP',
  custo: 'Custo',
  portfolio: 'Portfólio',
} as const;

/**
 * Nome de arquivo seguro para o Windows, mantendo a extensão original (o formato não muda).
 * @param nome nome original do anexo
 * @returns nome sem caminho nem caracteres proibidos; "anexo" quando sobrar vazio
 */
export function nomeSeguroDeArquivo(nome: string): string {
  const base = (nome.split(/[\/]/).pop() ?? '').replace(/[<>:"|?*\u0000-\u001f]/g, '_').replace(/[. ]+$/, '').trim();
  if (!base) return 'anexo';
  if (base.length <= 150) return base;
  const ponto = base.lastIndexOf('.');
  const extensao = ponto > 0 && base.length - ponto <= 10 ? base.slice(ponto) : '';
  return base.slice(0, 150 - extensao.length) + extensao;
}
