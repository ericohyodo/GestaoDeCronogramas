export interface SecaoProcesso {
  avId: string;
  prazoProducaoDias: number | null;
  /** Layout da fábrica: "Sem alterações significativas" declarado (libera o bloco sem anexo). */
  layoutSemAlteracoes: boolean;
  atualizadoEm: Date | null;
  atualizadoPor: string | null;
}
