'use client';

import { CATEGORIAS_INVESTIMENTO_OPERACAO, type InvestimentoDTO } from '@contratos/avs.contrato';
import { formatarMoeda } from '@/compartilhado/formatacao';
import { formatarNumeroBr } from '@/compartilhado/numero';
import { Botao } from '@/compartilhado/ui/Botao';
import { Ajuda } from '@/compartilhado/ui/Ajuda';
import { TituloSecao } from '../SecaoAv';
import { matrizDeInvestimentos, type LinhaOperacaoProcesso, ROTULO_CATEGORIA } from '../../processo/modelo';


/**
 * Resumo dos investimentos de todas as operações da AV: categoria × quem paga (Ferkoda / Cliente) e total de
 * operadores. Mostra também, só para consulta, os investimentos do formato anterior (por categoria) enquanto
 * não forem descartados.
 */
export function ResumoInvestimentosProcesso({
  operacoes,
  operadores,
  anteriores,
  aoDescartarAnteriores,
}: {
  operacoes: readonly LinhaOperacaoProcesso[];
  operadores: number;
  anteriores: readonly InvestimentoDTO[];
  aoDescartarAnteriores: () => void;
}) {
  const matriz = matrizDeInvestimentos(operacoes);
  const totalFerkoda = CATEGORIAS_INVESTIMENTO_OPERACAO.reduce((soma, categoria) => soma + matriz[categoria].ferkoda, 0);
  const totalCliente = CATEGORIAS_INVESTIMENTO_OPERACAO.reduce((soma, categoria) => soma + matriz[categoria].cliente, 0);
  const celula = 'whitespace-nowrap py-1.5 pl-2 text-right tabular-nums';

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <TituloSecao>Resumo de investimentos da AV</TituloSecao>
        <Ajuda texto="Soma dos investimentos lançados nas operações de todas as peças, por categoria e por quem paga. É o que entra na Finalização Comercial da AV e nos relatórios." />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[22rem] text-xs">
          <thead>
            <tr className="text-[11px] text-texto-secundario">
              <th className="py-1 text-left font-medium">Categoria</th>
              <th className="py-1 text-right font-medium">Ferkoda</th>
              <th className="py-1 text-right font-medium">Cliente</th>
              <th className="py-1 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody>
            {CATEGORIAS_INVESTIMENTO_OPERACAO.map((categoria) => (
              <tr key={categoria} className="border-t border-borda/70">
                <td className="py-1.5">{ROTULO_CATEGORIA[categoria]}</td>
                <td className={celula}>{formatarMoeda(matriz[categoria].ferkoda)}</td>
                <td className={celula}>{formatarMoeda(matriz[categoria].cliente)}</td>
                <td className={celula}>{formatarMoeda(matriz[categoria].ferkoda + matriz[categoria].cliente)}</td>
              </tr>
            ))}
            <tr className="border-t-2 border-borda font-semibold">
              <td className="py-1.5">Total</td>
              <td className={celula}>{formatarMoeda(totalFerkoda)}</td>
              <td className={celula}>{formatarMoeda(totalCliente)}</td>
              <td className={celula}>{formatarMoeda(totalFerkoda + totalCliente)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="text-xs text-texto-secundario">
        {formatarNumeroBr(operadores, 0)} {operadores === 1 ? 'operador' : 'operadores'} somando todas as operações.
      </p>

      {anteriores.length > 0 && (
        <div className="flex flex-col gap-2 rounded-lg border border-alerta/40 bg-alerta/8 p-3">
          <p className="text-xs text-texto">
            Esta AV tem investimentos no formato anterior (por categoria, sem operação). Eles continuam somando na Finalização Comercial
            até serem descartados. Lance os valores nas operações e depois descarte esta lista.
          </p>
          <ul className="text-xs text-texto-secundario">
            {anteriores.map((item) => (
              <li key={item.id}>
                {item.descricao}: <span className="tabular-nums">{formatarMoeda(item.valor)}</span>
              </li>
            ))}
          </ul>
          <div>
            <Botao tamanho="sm" variante="fantasma" onClick={aoDescartarAnteriores}>
              Descartar investimentos do formato anterior
            </Botao>
          </div>
        </div>
      )}
    </div>
  );
}
