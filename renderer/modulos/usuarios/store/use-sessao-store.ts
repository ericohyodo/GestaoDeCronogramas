import { create } from 'zustand';
import type {
  ConcluirPrimeiroAcessoEntrada,
  EntrarEntrada,
  PermissaoDTO,
  PrimeiroAcessoEntrada,
  RedefinirPorCodigoEntrada,
  SessaoDTO,
  SolicitarCodigoEntrada,
  SolicitarCodigoSaida,
} from '@contratos/sessao.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';

interface EstadoSessao {
  sessao: SessaoDTO | null;
  carregando: boolean;
  erro: string | null;
  carregar(): Promise<void>;
  entrar(entrada: EntrarEntrada): Promise<void>;
  primeiroAcesso(entrada: PrimeiroAcessoEntrada): Promise<void>;
  /** Usuário criado sem senha: cadastra e-mail, cria a senha e entra. */
  concluirPrimeiroAcesso(entrada: ConcluirPrimeiroAcessoEntrada): Promise<void>;
  /** "Esqueci minha senha": envia o código ao e-mail cadastrado. */
  solicitarCodigo(entrada: SolicitarCodigoEntrada): Promise<SolicitarCodigoSaida>;
  /** Código recebido + PIN novo: redefine e entra. */
  redefinirPorCodigo(entrada: RedefinirPorCodigoEntrada): Promise<void>;
  sair(): Promise<void>;
}

export const useSessaoStore = create<EstadoSessao>()((set) => ({
  sessao: null,
  carregando: true,
  erro: null,

  async carregar() {
    set({ carregando: true });
    try {
      set({ sessao: await clienteDesktop.sessao.obter(), erro: null });
    } catch (erro) {
      set({ erro: mensagemDeErro(erro) });
    } finally {
      set({ carregando: false });
    }
  },

  async entrar(entrada) {
    set({ sessao: await clienteDesktop.sessao.entrar(entrada), erro: null });
  },

  async concluirPrimeiroAcesso(entrada) {
    set({ sessao: await clienteDesktop.sessao.concluirPrimeiroAcesso(entrada), erro: null });
  },

  async primeiroAcesso(entrada) {
    set({ sessao: await clienteDesktop.sessao.primeiroAcesso(entrada), erro: null });
  },

  solicitarCodigo(entrada) {
    return clienteDesktop.sessao.solicitarCodigo(entrada);
  },

  async redefinirPorCodigo(entrada) {
    set({ sessao: await clienteDesktop.sessao.redefinirPorCodigo(entrada), erro: null });
  },

  async sair() {
    set({ sessao: await clienteDesktop.sessao.sair() });
  },
}));

/** A UI esconde o que o perfil não pode fazer; o processo principal barra de fato. */
export function usePermissao(permissao: PermissaoDTO): boolean {
  return useSessaoStore((estado) => estado.sessao?.permissoes.includes(permissao) ?? false);
}

export function useUsuarioAtual() {
  return useSessaoStore((estado) => estado.sessao?.usuario ?? null);
}
