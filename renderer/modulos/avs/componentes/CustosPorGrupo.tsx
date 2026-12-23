import type { AvDetalheDTO } from '@contratos/avs.contrato';
import { formatarNumeroBr } from '@/compartilhado/numero';
import { CelulaCabecalho, CelulaTabela, LinhaTabela, Tabela } from '@/compartilhado/ui/Tabela';
import { somaDoConjunto, type LinhaDeCusto } from '../custo-por-composicao';
import { TituloSecao } from './SecaoAv';

/** Valor por peça em R$, com até 4 casas. */
const reais = (valor: number) => `R$ ${formatarNumeroBr(valor, 4, { minimas: 2 })}`;

/**
 * Custo de cada item (múltiplos itens) ou de cada peça do conjunto, este com a soma do conjunto embaixo.
 * @param av AV aberta
 * @param linhas resultado de `custosPorGrupo`
 */
export function CustosPorGrupo({ av, linhas }: { av: AvDetalheDTO; linhas: readonly LinhaDeCusto[] }) {
  const conjunto = av.composicao === 'conjunto';
  const soma = conjunto ? somaDoConjunto(linhas) : null;
  const numero = 'text-right tabular-nums';
  return (
    <div className="flex flex-col gap-2">
      <TituloSecao>{conjunto ? 'Custo do conjunto' : 'Custo por item'}</TituloSecao>
      <p className="text-xs text-texto-secundario">
        {conjunto
          ? 'Por conjunto: materiais e operações de cada componente, já vezes a quantidade dele na estrutura.'
          : 'Materiais de cada item mais o processo, que é o mesmo para todos.'}
      </p>
      <Tabela>
        <thead>
          <tr>
            <CelulaCabecalho className="pl-3">{conjunto ? 'Componente' : 'Código'}</CelulaCabecalho>
            <CelulaCabecalho>Descrição</CelulaCabecalho>
            {!conjunto && <CelulaCabecalho className="w-32 text-right">Volume anual</CelulaCabecalho>}
            <CelulaCabecalho className="w-32 text-right">Materiais</CelulaCabecalho>
            <CelulaCabecalho className="w-32 text-right">Processo</CelulaCabecalho>
            <CelulaCabecalho className="w-32 pr-3 text-right">{conjunto ? 'Custo' : 'Custo / pç'}</CelulaCabecalho>
          </tr>
        </thead>
        <tbody>
          {linhas.map((linha) => (
            <LinhaTabela key={linha.chave}>
              <CelulaTabela className="py-2 pl-3 font-medium [overflow-wrap:anywhere]">{linha.codigo ?? '—'}</CelulaTabela>
              <CelulaTabela className="py-2 text-texto-secundario [overflow-wrap:anywhere]">{linha.descricao}</CelulaTabela>
              {!conjunto && <CelulaTabela className={`py-2 ${numero}`}>{linha.volumeAnual?.toLocaleString('pt-BR') ?? '—'}</CelulaTabela>}
              <CelulaTabela className={`py-2 ${numero}`}>{reais(linha.materiais)}</CelulaTabela>
              <CelulaTabela className={`py-2 ${numero}`}>{reais(linha.processo)}</CelulaTabela>
              <CelulaTabela className={`py-2 pr-3 font-semibold ${numero}`}>{reais(linha.custo)}</CelulaTabela>
            </LinhaTabela>
          ))}
        </tbody>
        {soma && (
          <tfoot>
            <tr className="bg-primaria/8 font-semibold">
              <td colSpan={2} className="px-3 py-2.5 [overflow-wrap:anywhere]">
                Soma do conjunto{av.codigo ? ` ${av.codigo}` : ''}
              </td>
              <td className={`px-3 py-2.5 ${numero}`}>{reais(soma.materiais)}</td>
              <td className={`px-3 py-2.5 ${numero}`}>{reais(soma.processo)}</td>
              <td className={`px-3 py-2.5 ${numero}`}>{reais(soma.custo)}</td>
            </tr>
          </tfoot>
        )}
      </Tabela>
    </div>
  );
}
