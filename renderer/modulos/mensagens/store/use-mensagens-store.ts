import { create } from 'zustand';
import type { CaixaDeMensagensDTO, ContatoDTO } from '@contratos/mensagens.contrato';
import { clienteDesktop } from '@/compartilhado/api/cliente-desktop';

// =====================================================================================================
// Contatos e conversas do usuário logado. Consulta periódica (o banco é compartilhado entre PCs), como a
// caixa de notificações: o que chegou desde a última leitura vira aviso do Windows.
// =====================================================================================================

interface EstadoMensagens {
  naoLidas: number;
  contatos: ContatoDTO[] | null;
  /** Última mensagem conhecida de cada contato; `null` antes da primeira leitura (nada vira aviso na abertura). */
  ultimas: Record<string, string> | null;
  /** Texto ainda não enviado de cada conversa (trocar de contato ou de tela não perde o que foi digitado). */
  rascunhos: Record<string, string>;
  /** Lê a caixa e devolve quem mandou mensagem desde a última leitura. */
  atualizar(): Promise<ContatoDTO[]>;
  guardarRascunho(contatoId: string, texto: string): void;
  /** Ao sair da conta: esquece tudo do usuário anterior. */
  limpar(): void;
}

const VAZIO = { naoLidas: 0, contatos: null, ultimas: null, rascunhos: {} };

export const useMensagensStore = create<EstadoMensagens>()((set, get) => ({
  ...VAZIO,

  async atualizar() {
    const caixa: CaixaDeMensagensDTO = await clienteDesktop.mensagens.obterCaixa();
    const conhecidas = get().ultimas;
    const novas = conhecidas
      ? caixa.contatos.filter(
          ({ id, naoLidas, ultima }) => naoLidas > 0 && ultima && !ultima.minha && conhecidas[id] !== ultima.id,
        )
      : [];
    set({
      naoLidas: caixa.naoLidas,
      contatos: caixa.contatos,
      ultimas: Object.fromEntries(caixa.contatos.flatMap(({ id, ultima }) => (ultima ? [[id, ultima.id]] : []))),
    });
    return novas;
  },

  guardarRascunho(contatoId, texto) {
    set((estado) => ({ rascunhos: { ...estado.rascunhos, [contatoId]: texto } }));
  },

  limpar() {
    set(VAZIO);
  },
}));
