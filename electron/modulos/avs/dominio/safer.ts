import { ErroDeValidacao } from '../../../nucleo/dominio/erro-de-dominio';
import { normalizarTextoOpcional } from '../../../nucleo/dominio/texto';

// =====================================================================================================
// SAFER: sistema da fábrica em bancos Access (.mdb) na rede. O app só consulta (nunca grava):
// folhas de processo (sequência de operações por item), máquinas e eficiência de custo por máquina.
// =====================================================================================================

export interface ConfigSafer {
  /** bdFolhaProcesso.mdb (folhas de processo, máquinas, eficiências). */
  arquivoFolhaProcesso: string | null;
  /** bdProduto.mdb (cadastro de produtos: código do cliente). */
  arquivoProdutos: string | null;
}

export interface RepositorioConfigSafer {
  obter(): Promise<ConfigSafer>;
  salvar(config: ConfigSafer, usuarioId: string, instante: Date): Promise<void>;
}

/**
 * Valida o caminho de um banco Access: caminho completo (C:\… ou \\servidor\…) terminando em .mdb ou .accdb.
 * @param texto caminho digitado
 * @param campo nome do campo para a mensagem
 * @returns o caminho ou `null` (vazio desliga a consulta)
 * @throws ErroDeValidacao se o caminho não for válido
 */
export function validarArquivoAccess(texto: string | null | undefined, campo: string): string | null {
  const caminho = normalizarTextoOpcional(texto);
  if (!caminho) return null;
  if (caminho.length > 260) throw new ErroDeValidacao(`${campo}: o caminho deve ter no máximo 260 caracteres.`);
  if (!/^[a-zA-Z]:\\/.test(caminho) && !/^\\\\[^\\]+\\[^\\]+/.test(caminho)) {
    throw new ErroDeValidacao(`${campo}: informe um caminho completo, como \\\\servidor\\E\\GESTAO\\banco.mdb.`);
  }
  if (/[;"]/.test(caminho)) throw new ErroDeValidacao(`${campo}: o caminho não pode ter ponto e vírgula nem aspas.`);
  if (!/\.(mdb|accdb)$/i.test(caminho)) throw new ErroDeValidacao(`${campo}: o arquivo deve ser um banco Access (.mdb ou .accdb).`);
  return caminho;
}

/**
 * Forma comparável do nome de uma máquina: só letras e números, sem zeros à esquerda nos números.
 * "PR-046", "PR46" e "pr 46" viram "PR46"; "MU-001 (B)" vira "MU1B".
 * @param nome nome da máquina
 * @returns chave de comparação
 */
export function chaveDaMaquina(nome: string): string {
  return nome
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .map((parte) => (/^\d+$/.test(parte) ? String(Number(parte)) : parte.replace(/(\D)0+(\d)/g, '$1$2')))
    .join('');
}

/**
 * Código curto de um item do SAFER para as sugestões. Nos itens Ferkoda o código do SAFER traz a família antes
 * do número do desenho ("VENTURI D23295", "BASE 740 D27715"): fica o número ("D23295"). Nos itens de cliente,
 * o próprio código.
 * @param cliente cliente da folha de processo
 * @param codigo código da folha de processo
 * @returns código curto e o resto do texto (para servir de descrição quando o cadastro não tiver uma)
 */
export function codigoCurtoDoItem(cliente: string, codigo: string): { codigo: string; resto: string } {
  const texto = codigo.trim();
  if (cliente.trim().toUpperCase() === 'FERKODA') {
    const achados = [...texto.matchAll(/(?:^|\s)(D\d{3,}[A-Z0-9-]*)(?=\s|$)/gi)];
    const ultimo = achados.at(-1)?.[1];
    if (ultimo) return { codigo: ultimo.toUpperCase(), resto: texto.replace(ultimo, '').replace(/\s+/g, ' ').trim() };
  }
  return { codigo: texto, resto: '' };
}

/**
 * Termo de busca de item: sem espaços nas pontas, de 3 a 40 caracteres.
 * @param termo texto digitado
 * @returns termo validado
 */
export function validarTermoDeBusca(termo: string): string {
  const texto = termo.trim();
  if (texto.length < 3) throw new ErroDeValidacao('Digite ao menos 3 caracteres do código.');
  if (texto.length > 40) throw new ErroDeValidacao('O código buscado deve ter no máximo 40 caracteres.');
  return texto;
}
