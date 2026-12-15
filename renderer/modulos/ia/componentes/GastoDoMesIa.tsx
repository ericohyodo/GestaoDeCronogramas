'use client';

import { useEffect, useState } from 'react';
import type { FuncaoIaDTO, GastoIaDoMesDTO } from '@contratos/ia.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';

const ROTULO_DA_FUNCAO: Record<FuncaoIaDTO, string> = {
  analisar_cronograma: 'Análise de cronograma',
  analisar_portfolio: 'Análise do portfólio',
  chat_projetos: 'Chat de Projetos',
  analisar_avs: 'Análise das AVs',
  chat_avs: 'Chat das AVs',
  sugerir_produto: 'Sugerir com IA · Produto',
  sugerir_processo: 'Sugerir com IA · Processo',
  sugerir_custo: 'Sugerir com IA · Custo',
};

const dolar = (valor: number) =>
  valor.toLocaleString('pt-BR', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const inteiro = (valor: number) => valor.toLocaleString('pt-BR');

/**
 * "Gasto do mês" (só administrador): consumo estimado de todas as funções de IA do app no mês corrente,
 * pela tabela de preços do app. Não mostra conteúdo de perguntas nem respostas (o registro não os guarda).
 */
export function GastoDoMesIa() {
  const [gasto, setGasto] = useState<GastoIaDoMesDTO | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    clienteDesktop.ia
      .gastoDoMes()
      .then(setGasto)
      .catch((falha: unknown) => setErro(mensagemDeErro(falha)));
  }, []);

  if (erro) return <p className="mt-6 text-xs text-perigo">Gasto do mês indisponível: {erro}</p>;
  if (!gasto) return null;
  const [ano, mes] = gasto.mes.split('-');

  return (
    <section className="mt-6 max-w-xl" aria-labelledby="gasto-ia-titulo">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id="gasto-ia-titulo" className="text-sm font-semibold text-texto">
          Gasto do mês ({mes}/{ano})
        </h3>
        <span className="text-sm font-semibold tabular-nums text-texto">{dolar(gasto.totalUsd)}</span>
      </div>
      <p className="text-xs text-texto-secundario">
        Estimativa de todas as funções de IA do app (Projetos e AVs), pela tabela de preços do app. A cobrança real é
        a da fatura do provedor.
      </p>
      {gasto.porFuncao.length === 0 ? (
        <p className="mt-2 text-xs text-texto-secundario">Nenhuma chamada à IA neste mês.</p>
      ) : (
        <table className="mt-2 w-full text-xs">
          <thead className="text-texto-secundario">
            <tr>
              <th scope="col" className="py-1 text-left font-medium">Função</th>
              <th scope="col" className="py-1 text-right font-medium">Chamadas</th>
              <th scope="col" className="py-1 text-right font-medium">Tokens (entrada / saída)</th>
              <th scope="col" className="py-1 text-right font-medium">Estimado</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {gasto.porFuncao.map((linha) => (
              <tr key={linha.funcao} className="border-t border-borda/60">
                <td className="py-1 text-left">{ROTULO_DA_FUNCAO[linha.funcao] ?? linha.funcao}</td>
                <td className="py-1 text-right">{inteiro(linha.chamadas)}</td>
                <td className="py-1 text-right">
                  {inteiro(linha.tokensEntrada)} / {inteiro(linha.tokensSaida)}
                </td>
                <td className="py-1 text-right">{dolar(linha.custoEstimadoUsd)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
