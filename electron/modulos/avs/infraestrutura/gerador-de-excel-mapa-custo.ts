// =====================================================================================================
// Converte a planilha do Mapa de Custo em `.xlsx` com write-excel-file: uma aba, cabeçalho da AV, cada bloco
// como tabela (título, cabeçalho colorido, linhas, subtotal) e o resumo no fim. Valores fixos, sem fórmulas;
// textos sempre como texto (nada que comece com "=" vira fórmula).
// =====================================================================================================
import writeExcelFile, { type Cell, type CellObject, type Row } from 'write-excel-file/node';
import type { GeradorDeExcelMapaCusto, PlanilhaMapaCusto, TipoColunaPlanilha } from '../aplicacao/portas';

// ----------------------------------------------------------------------------------------------------
// Aparência
// ----------------------------------------------------------------------------------------------------
const AZUL = '#1F4E8C';
const AZUL_CLARO = '#E8EEF7';
const BORDA = '#C9D3E0';

/** Formato do Excel por tipo de coluna (o Excel mostra no padrão do Windows: 1.234,56 em pt-BR). */
const FORMATO: Record<Exclude<TipoColunaPlanilha, 'texto'>, string> = {
  numero: '#,##0.00##',
  inteiro: '#,##0',
  // Valores em R$: sempre ao menos 2 casas; custo por peça mostra até 4 quando existem ("R$ 0,0234").
  moeda_peca: '"R$" #,##0.00##',
  moeda: '"R$" #,##0.00',
};

const LARGURA_MINIMA = 10;
const LARGURA_MAXIMA = 45;

const borda = { borderColor: BORDA, borderStyle: 'thin' } as const;

/** Estilo extra aplicado a uma célula de dado (faixa alternada, negrito do subtotal). */
interface EstiloExtra {
  backgroundColor?: string;
  fontWeight?: 'bold';
}

/**
 * Célula de dado conforme o tipo da coluna.
 * @param valor texto, número ou vazio
 * @param tipo tipo da coluna
 * @param extra estilo adicional (ex.: negrito no subtotal)
 */
function celula(valor: string | number | null, tipo: TipoColunaPlanilha, extra: EstiloExtra = {}): CellObject {
  if (tipo === 'texto' || typeof valor === 'string') {
    return { value: valor == null ? '' : String(valor), type: String, wrap: true, alignVertical: 'top', ...borda, ...extra };
  }
  return { value: valor ?? undefined, type: Number, format: FORMATO[tipo], alignVertical: 'top', ...borda, ...extra };
}

// ----------------------------------------------------------------------------------------------------
// Montagem das linhas
// ----------------------------------------------------------------------------------------------------

/**
 * Linhas e larguras da aba. Separado da gravação para poder ser testado.
 * @param planilha conteúdo montado no caso de uso
 * @returns linhas (2D) e largura de cada coluna, em caracteres
 */
export function montarLinhasDaPlanilha(planilha: PlanilhaMapaCusto): { linhas: Row[]; larguras: number[] } {
  const totalDeColunas = Math.max(2, ...planilha.tabelas.map((tabela) => tabela.colunas.length));
  const larguras = Array.from({ length: totalDeColunas }, () => LARGURA_MINIMA);
  const medir = (coluna: number, texto: string) => {
    larguras[coluna] = Math.min(LARGURA_MAXIMA, Math.max(larguras[coluna] ?? LARGURA_MINIMA, texto.length + 2));
  };
  /** Completa a linha com células vazias até o total de colunas. */
  const completar = (celulas: Cell[]): Row => [...celulas, ...Array<Cell>(totalDeColunas - celulas.length).fill(null)];
  const linhas: Row[] = [];
  const vazia = () => linhas.push(completar([]));

  // Cabeçalho da AV
  linhas.push(completar([{ value: planilha.titulo, type: String, fontWeight: 'bold', fontSize: 14, textColor: AZUL, columnSpan: totalDeColunas }]));
  for (const { rotulo, valor } of planilha.cabecalho) {
    const conteudo: CellObject =
      typeof valor === 'number'
        ? { value: valor, type: Number, format: FORMATO.inteiro, align: 'left' }
        : { value: valor ?? '—', type: String, wrap: true };
    linhas.push(completar([{ value: rotulo, type: String, fontWeight: 'bold' }, { ...conteudo, columnSpan: totalDeColunas - 1 }]));
  }

  // Tabelas dos blocos
  for (const tabela of planilha.tabelas) {
    vazia();
    linhas.push(completar([{ value: tabela.titulo, type: String, fontWeight: 'bold', fontSize: 12, textColor: AZUL, columnSpan: totalDeColunas }]));
    linhas.push(
      completar(
        tabela.colunas.map((coluna, indice) => {
          medir(indice, coluna.titulo);
          return { value: coluna.titulo, type: String, fontWeight: 'bold', textColor: '#FFFFFF', backgroundColor: AZUL, wrap: true, ...borda };
        }),
      ),
    );
    if (tabela.linhas.length === 0) {
      linhas.push(completar([{ value: 'Sem itens', type: String, fontStyle: 'italic', textColor: '#6B7280', columnSpan: tabela.colunas.length }]));
    }
    tabela.linhas.forEach((valores, indiceDaLinha) => {
      const fundo = indiceDaLinha % 2 === 1 ? { backgroundColor: AZUL_CLARO } : {};
      linhas.push(
        completar(
          valores.map((valor, indice) => {
            if (typeof valor === 'string') medir(indice, valor);
            if (typeof valor === 'number') medir(indice, valor.toFixed(4));
            return celula(valor, tabela.colunas[indice]?.tipo ?? 'texto', fundo);
          }),
        ),
      );
    });
    if (tabela.subtotal !== null) {
      const ultima = tabela.colunas.length - 1;
      const tipo = tabela.colunas[ultima]?.tipo ?? 'moeda';
      linhas.push(
        completar([
          { value: 'Subtotal', type: String, fontWeight: 'bold', backgroundColor: AZUL_CLARO, columnSpan: ultima, ...borda },
          ...Array<Cell>(ultima - 1).fill(null),
          celula(tabela.subtotal, tipo === 'texto' ? 'moeda' : tipo, { fontWeight: 'bold', backgroundColor: AZUL_CLARO }),
        ]),
      );
    }
  }

  // Resumo
  if (planilha.resumo.length > 0) {
    vazia();
    linhas.push(completar([{ value: 'Resumo', type: String, fontWeight: 'bold', fontSize: 12, textColor: AZUL, columnSpan: totalDeColunas }]));
    for (const item of planilha.resumo) {
      linhas.push(completar([{ value: item.rotulo, type: String, fontWeight: 'bold', ...borda }, celula(item.valor, item.tipo, { fontWeight: 'bold' })]));
    }
  }
  return { linhas, larguras };
}

// ----------------------------------------------------------------------------------------------------
// Gravação
// ----------------------------------------------------------------------------------------------------

export class GeradorDeExcelMapaCustoArquivo implements GeradorDeExcelMapaCusto {
  /** @returns bytes do `.xlsx` */
  async gerar(planilha: PlanilhaMapaCusto): Promise<Uint8Array> {
    const { linhas, larguras } = montarLinhasDaPlanilha(planilha);
    const buffer = await writeExcelFile(linhas, {
      sheet: 'Mapa de Custo',
      columns: larguras.map((width) => ({ width })),
      orientation: 'landscape',
    }).toBuffer();
    return new Uint8Array(buffer);
  }
}
