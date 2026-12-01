export const PERFIS = ['administrador', 'gestor', 'usuario', 'visualizador'] as const;
export type PerfilDTO = (typeof PERFIS)[number];

/**
 * Permissões exigidas por cada canal IPC. O backend é quem decide quais o perfil possui
 * e as envia na sessão, para a UI esconder o que a pessoa não pode fazer.
 */
export const PERMISSOES = ['leitura', 'tarefas', 'planejamento', 'administracao'] as const;
export type PermissaoDTO = (typeof PERMISSOES)[number];

export interface UsuarioDTO {
  id: string;
  nome: string;
  login: string;
  email: string | null;
  departamento: string | null;
  /** Primeiro acesso pendente (ainda não cadastrou e-mail e senha). */
  precisaDefinirSenha: boolean;
  perfil: PerfilDTO;
  ativo: boolean;
  criadoEm: string;
  ultimoAcessoEm: string | null;
}

export interface SessaoDTO {
  usuario: UsuarioDTO | null;
  permissoes: PermissaoDTO[];
  /** true quando ainda não existe nenhum usuário: a tela de login pede a criação do administrador. */
  precisaConfigurar: boolean;
}

export interface EntrarEntrada {
  login: string;
  senha: string;
}

/** Primeiro acesso de um usuário criado sem senha: ele mesmo cadastra o e-mail e cria a senha. */
export interface ConcluirPrimeiroAcessoEntrada {
  login: string;
  /** Dispensado quando o e-mail já está cadastrado (reset de senha). */
  email?: string;
  senha: string;
}

/** "Esqueci minha senha": pede o código por e-mail. */
export interface SolicitarCodigoEntrada {
  login: string;
}

export interface SolicitarCodigoSaida {
  /** E-mail para onde o código foi, parcialmente escondido ("e***@ferkoda.com"). */
  emailMascarado: string;
}

/** Código recebido por e-mail + PIN novo; entra direto. */
export interface RedefinirPorCodigoEntrada {
  login: string;
  codigo: string;
  senha: string;
}

export interface PrimeiroAcessoEntrada {
  nome: string;
  login: string;
  senha: string;
}

export interface UsuarioOnlineDTO {
  id: string;
  nome: string;
  perfil: PerfilDTO;
  /** Desde quando está com o aplicativo aberto (a instância mais antiga da pessoa). */
  desde: string;
  /** Quantas instâncias do aplicativo a pessoa tem abertas agora. */
  instancias: number;
}
