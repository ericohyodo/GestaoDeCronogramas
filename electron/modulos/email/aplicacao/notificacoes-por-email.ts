// =====================================================================================================
// Notificações por e-mail (etapa 2): avisos do app que viram e-mail, agrupados em 30 min por pessoa, e o
// resumo diário das pendências (segunda a sexta, 7h00). Vários PCs rodam as rotinas; o banco garante que
// cada lote e cada resumo do dia saem uma vez só.
// =====================================================================================================

import type { CasoDeUso } from '../../../nucleo/aplicacao/caso-de-uso';
import type { GeradorDeId } from '../../../nucleo/aplicacao/portas/gerador-de-id';
import type { Relogio } from '../../../nucleo/aplicacao/portas/relogio';
import type { EnfileirarEmail } from './casos-de-uso';
import {
  type AvisoDoEmail,
  emailDeAvisos,
  emailResumoDiario,
  type PendenciasDoUsuario,
  type Situacao,
} from './modelos';
import type { RepositorioConfiguracaoEmail } from './portas';

/** Janela de agrupamento: avisos de uma pessoa saem juntos 30 min depois do primeiro. */
export const JANELA_DOS_AVISOS_MS = 30 * 60_000;
/** Resumo diário: a partir das 7h00 (hora local), de segunda a sexta, até o meio-dia. */
export const HORA_DO_RESUMO = 7;
const HORA_LIMITE_DO_RESUMO = 12;

export const MODELOS_DE_EMAIL = ['atribuicao', 'prazos', 'resumo_diario'] as const;
export type ModeloDeEmail = (typeof MODELOS_DE_EMAIL)[number];

/** Que tipo de notificação vira e-mail, em que seção e com que situação. */
const CATEGORIA_POR_TIPO: Record<string, { categoria: AvisoDoEmail['categoria']; situacao?: Situacao }> = {
  'av.designado': { categoria: 'atribuicao' },
  'av.etapa_liberada': { categoria: 'atribuicao' },
  'tarefa.atribuida': { categoria: 'atribuicao' },
  'av.proposta_design': { categoria: 'aprovacao' },
  'av.area_vencendo': { categoria: 'prazo', situacao: 'vencendo' },
  'av.area_atrasada': { categoria: 'prazo', situacao: 'atrasada' },
  'av.prazo_proximo': { categoria: 'prazo', situacao: 'vencendo' },
  'av.prazo_vencido': { categoria: 'prazo', situacao: 'atrasada' },
  'tarefa.vencendo': { categoria: 'prazo', situacao: 'vencendo' },
  'tarefa.atrasada': { categoria: 'prazo', situacao: 'atrasada' },
};

/** Modelo que liga/desliga cada seção (aprovação segue o de atribuição). */
const MODELO_DA_CATEGORIA: Record<AvisoDoEmail['categoria'], ModeloDeEmail> = {
  atribuicao: 'atribuicao',
  aprovacao: 'atribuicao',
  prazo: 'prazos',
};

export interface EventoDeEmail {
  id: string;
  usuarioId: string;
  categoria: AvisoDoEmail['categoria'];
  tipo: string;
  titulo: string;
  mensagem: string;
  situacao: Situacao | null;
  chave: string | null;
  criadoEm: Date;
}

export interface FilaDeEventosDeEmail {
  /** Grava o evento (repetido com o mesmo tipo e chave é ignorado). */
  registrar(evento: EventoDeEmail): Promise<void>;
  /** Reserva (só para esta instância) os eventos de quem tem o primeiro aviso anterior a `limite`. */
  reservarLotes(limite: Date, gerarLote: () => string): Promise<{ usuarioId: string; eventos: EventoDeEmail[] }[]>;
  /** Marca o resumo do dia como iniciado; `false` se outro PC já marcou. */
  reservarResumoDoDia(dia: string, instancia: string, agora: Date): Promise<boolean>;
}

export interface ModelosAtivos {
  /** Modelos ligados (todos, por padrão). */
  obter(): Promise<Record<ModeloDeEmail, boolean>>;
  salvar(modelos: Record<ModeloDeEmail, boolean>): Promise<void>;
}

/** Nome e e-mail de quem recebe (módulo de usuários). */
export interface ContatosDosUsuarios {
  contato(usuarioId: string): Promise<{ nome: string; email: string | null; ativo: boolean } | null>;
}

/** Pendências de cada pessoa no dia (AVs, propostas e tarefas de projeto), por id de usuário. */
export interface FonteDePendencias {
  doDia(dia: string): Promise<Map<string, PendenciasDoUsuario>>;
}

/** Dia local AAAA-MM-DD. */
export function diaLocal(instante: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${instante.getFullYear()}-${p(instante.getMonth() + 1)}-${p(instante.getDate())}`;
}

const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0] ?? nome;

/** Recebe as notificações do app (decorando o Notificador) e guarda as que viram e-mail. */
export class RegistrarEventoDeEmail {
  constructor(
    private readonly fila: FilaDeEventosDeEmail,
    private readonly modelos: ModelosAtivos,
    private readonly relogio: Relogio,
    private readonly geradorDeId: GeradorDeId,
  ) {}

  /** @param destinatarios ids já sem repetição e sem o autor do evento */
  async executar(entrada: { tipo: string; titulo: string; mensagem: string; chave?: string | null }, destinatarios: string[]): Promise<void> {
    const regra = CATEGORIA_POR_TIPO[entrada.tipo];
    if (!regra || destinatarios.length === 0) return;
    if (!(await this.modelos.obter())[MODELO_DA_CATEGORIA[regra.categoria]]) return;
    const agora = this.relogio.agora();
    for (const usuarioId of destinatarios) {
      await this.fila.registrar({
        id: this.geradorDeId.gerar(),
        usuarioId,
        categoria: regra.categoria,
        tipo: entrada.tipo,
        titulo: entrada.titulo,
        mensagem: entrada.mensagem,
        situacao: regra.situacao ?? null,
        chave: entrada.chave ?? null,
        criadoEm: agora,
      });
    }
  }
}

/** Rotina (a cada minuto): junta os avisos de cada pessoa da janela de 30 min num e-mail. */
export class ProcessarAvisosPorEmail implements CasoDeUso<void, number> {
  constructor(
    private readonly configuracao: RepositorioConfiguracaoEmail,
    private readonly fila: FilaDeEventosDeEmail,
    private readonly contatos: ContatosDosUsuarios,
    private readonly enfileirar: EnfileirarEmail,
    private readonly relogio: Relogio,
    private readonly geradorDeId: GeradorDeId,
  ) {}

  /** @returns quantos e-mails entraram na fila */
  async executar(): Promise<number> {
    if (!(await this.configuracao.obter())?.ativo) return 0;
    const agora = this.relogio.agora();
    const lotes = await this.fila.reservarLotes(new Date(agora.getTime() - JANELA_DOS_AVISOS_MS), () => this.geradorDeId.gerar());
    let enfileirados = 0;
    for (const lote of lotes) {
      const contato = await this.contatos.contato(lote.usuarioId);
      if (!contato?.ativo || !contato.email) continue;
      const email = emailDeAvisos(
        primeiroNome(contato.nome),
        lote.eventos.map((e) => ({ categoria: e.categoria, titulo: e.titulo, mensagem: e.mensagem, situacao: e.situacao ?? undefined })),
        agora,
      );
      if (await this.enfileirar.executar({ tipo: 'avisos', mensagem: { para: [contato.email], copia: [], ...email } })) enfileirados++;
    }
    return enfileirados;
  }
}

/** Rotina (a cada minuto): de segunda a sexta, a partir das 7h00, um PC gera o resumo do dia para todos. */
export class EnviarResumoDiario implements CasoDeUso<void, number> {
  constructor(
    private readonly configuracao: RepositorioConfiguracaoEmail,
    private readonly modelos: ModelosAtivos,
    private readonly fila: FilaDeEventosDeEmail,
    private readonly fonte: FonteDePendencias,
    private readonly contatos: ContatosDosUsuarios,
    private readonly enfileirar: EnfileirarEmail,
    private readonly relogio: Relogio,
    private readonly instancia: string,
  ) {}

  /** @returns quantos resumos entraram na fila (0 fora do horário ou se outro PC já gerou) */
  async executar(): Promise<number> {
    const agora = this.relogio.agora();
    const diaDaSemana = agora.getDay();
    const hora = agora.getHours();
    if (diaDaSemana === 0 || diaDaSemana === 6 || hora < HORA_DO_RESUMO || hora >= HORA_LIMITE_DO_RESUMO) return 0;
    if (!(await this.configuracao.obter())?.ativo || !(await this.modelos.obter()).resumo_diario) return 0;
    const dia = diaLocal(agora);
    if (!(await this.fila.reservarResumoDoDia(dia, this.instancia, agora))) return 0;

    let enfileirados = 0;
    for (const [usuarioId, pendencias] of await this.fonte.doDia(dia)) {
      if (pendencias.avs.length + pendencias.tarefas.length + pendencias.aprovacoes.length === 0) continue;
      const contato = await this.contatos.contato(usuarioId);
      if (!contato?.ativo || !contato.email) continue;
      const email = emailResumoDiario(primeiroNome(contato.nome), pendencias, agora);
      if (await this.enfileirar.executar({ tipo: 'resumo_diario', mensagem: { para: [contato.email], copia: [], ...email } })) enfileirados++;
    }
    return enfileirados;
  }
}
