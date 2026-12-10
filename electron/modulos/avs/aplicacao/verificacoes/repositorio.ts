/** Porta de gravação das verificações: tolerâncias e justificativas dos alertas. */
import type { ConfigVerificacao } from './config';

export interface JustificativaSalva {
  /** Regra + alvo do alerta (estável entre verificações). */
  chave: string;
  /** Impressão dos valores medidos quando o alerta foi justificado. */
  assinatura: string;
  motivo: string;
  /** Seção e texto do alerta quando foi justificado (registro para o Resumo); `null` em linhas antigas. */
  secao?: string | null;
  mensagem?: string | null;
  usuarioId: string | null;
  justificadoEm: Date;
}

export interface RepositorioVerificacoes {
  /** Tolerâncias gravadas; os padrões preenchem as chaves ausentes. */
  obterConfig(): Promise<ConfigVerificacao>;
  salvarConfig(config: ConfigVerificacao): Promise<void>;
  listarJustificativas(avId: string): Promise<JustificativaSalva[]>;
  /** Upsert por (avId, chave): justificar de novo substitui a assinatura e o motivo. */
  salvarJustificativas(avId: string, itens: JustificativaSalva[]): Promise<void>;
}
