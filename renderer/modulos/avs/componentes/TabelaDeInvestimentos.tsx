'use client';

import { Eraser, Plus, Trash2 } from 'lucide-react';
import { CLASSIFICACOES_INVESTIMENTO, type ClassificacaoInvestimentoDTO } from '@contratos/avs.contrato';
import { formatarMoeda } from '@/compartilhado/formatacao';
import { EntradaNumero } from '@/compartilhado/ui/CampoNumero';
import { Botao, BotaoIcone } from '@/compartilhado/ui/Botao';
import { CelulaCabecalho, CelulaTabela, LinhaTabela, Tabela } from '@/compartilhado/ui/Tabela';
import { CATALOGO_DE_INVESTIMENTOS, type LinhaInvestimentoEditavel } from '../investimentos-do-produto';
import { ROTULO_CLASSIFICACAO_INVESTIMENTO } from '../rotulos';
import { CLASSE_CELULA_EDITAVEL } from './TabelaDeMateriais';
import { Ajuda } from '@/compartilhado/ui/Ajuda';
import { BotaoLimparCampos, TituloSecao } from './SecaoAv';

/** Sugestões de descrição: os itens da lista padrão, para recolocar um que saiu. */
const ID_LISTA_INVESTIMENTOS = 'investimentos-padrao';

export function novaLinhaInvestimento(chave: string, descricao = '', classificacao: ClassificacaoInvestimentoDTO | '' = ''): LinhaInvestimentoEditavel {
  return { chave, descricao, classificacao, valor: '' };
}

/** Linha sem valor informado (vazio ou zero): é a que "Remover não utilizados" tira. */
export function semValor(linha: LinhaInvestimentoEditavel): boolean {
  const valor = Number(linha.valor);
  return linha.valor.trim() === '' || !Number.isFinite(valor) || valor === 0;
}

export function TabelaDeInvestimentos({
  linhas,
  aoMudar,
  aoAdicionar,
  aoRemover,
  aoLimpar,
  aoRemoverNaoUtilizados,
}: {
  aoLimpar: () => void;
  /** Opcional: mostra "Remover não utilizados" (tira as linhas sem valor). */
  aoRemoverNaoUtilizados?: () => void;
  linhas: LinhaInvestimentoEditavel[];
  aoMudar: (chave: string, campo: keyof LinhaInvestimentoEditavel, valor: string) => void;
  aoAdicionar: () => void;
  aoRemover: (chave: string) => void;
}) {
  const totalGeral = linhas.reduce((soma, linha) => soma + (Number(linha.valor) || 0), 0);

  const subtotaisPorClassificacao = CLASSIFICACOES_INVESTIMENTO.map((classificacao) => ({
    classificacao,
    total: linhas
      .filter((linha) => linha.classificacao === classificacao)
      .reduce((soma, linha) => soma + (Number(linha.valor) || 0), 0),
  })).filter((item) => item.total !== 0);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <TituloSecao>Investimentos</TituloSecao>
          <Ajuda texto="Tudo o que precisa ser comprado ou desenvolvido para produzir o item: ferramentas, dispositivos, meios de controle, embalagens, adequações. Informe a descrição, quem paga e o valor." />
        </div>
        <div className="flex items-center gap-2">
          {aoRemoverNaoUtilizados && (
            <Botao
              tamanho="sm"
              variante="fantasma"
              icone={Eraser}
              title="Tira da lista os itens que ficaram sem valor"
              onClick={aoRemoverNaoUtilizados}
              disabled={!linhas.some(semValor)}
            >
              Remover não utilizados
            </Botao>
          )}
          <BotaoLimparCampos aoLimpar={aoLimpar} disabled={linhas.length === 0} />
          <BotaoIcone icone={Plus} rotulo="Adicionar item de investimento" onClick={aoAdicionar} />
        </div>
      </div>
      <datalist id={ID_LISTA_INVESTIMENTOS}>
        {CATALOGO_DE_INVESTIMENTOS.map((item) => (
          <option key={item.descricao} value={item.descricao} />
        ))}
      </datalist>
      {linhas.some((linha) => linha.valor.trim() === '') && (
        <p className="text-xs text-texto-secundario">
          Preencha só o que se aplica: ao salvar com algum valor informado, as linhas sem valor saem da lista.
        </p>
      )}
      {linhas.length > 0 && (
        <>
          <Tabela>
            <thead>
              <tr>
                <CelulaCabecalho className="pl-3" ajuda="O que precisa ser adquirido ou desenvolvido (ex.: ferramental progressivo, gabarito de solda, dispositivo de controle).">
                  Descrição
                </CelulaCabecalho>
                <CelulaCabecalho className="w-56" ajuda="Quem arca com o investimento: Capex (Ferkoda), Suporte Desenvolvimento, Sup. Des. ou Cliente, ou Cliente.">
                  Classificação
                </CelulaCabecalho>
                <CelulaCabecalho className="w-32" ajuda="Valor do investimento em reais (R$).">
                  Valor
                </CelulaCabecalho>
                <CelulaCabecalho className="w-10 pr-3">
                  <span className="sr-only">Remover</span>
                </CelulaCabecalho>
              </tr>
            </thead>
            <tbody>
              {linhas.map((linha) => (
                <LinhaTabela key={linha.chave}>
                  <CelulaTabela className="pl-3">
                    <input
                      className={CLASSE_CELULA_EDITAVEL}
                      value={linha.descricao}
                      onChange={(e) => aoMudar(linha.chave, 'descricao', e.target.value)}
                      list={ID_LISTA_INVESTIMENTOS}
                      placeholder="Descrição do investimento"
                    />
                  </CelulaTabela>
                  <CelulaTabela>
                    <select
                      className={CLASSE_CELULA_EDITAVEL}
                      value={linha.classificacao}
                      onChange={(e) => aoMudar(linha.chave, 'classificacao', e.target.value)}
                    >
                      <option value="">— não definida —</option>
                      {CLASSIFICACOES_INVESTIMENTO.map((classificacao) => (
                        <option key={classificacao} value={classificacao}>
                          {ROTULO_CLASSIFICACAO_INVESTIMENTO[classificacao]}
                        </option>
                      ))}
                    </select>
                  </CelulaTabela>
                  <CelulaTabela>
                    <EntradaNumero
                      casas={2}
                      className={CLASSE_CELULA_EDITAVEL}
                      moeda
                      valor={linha.valor}
                      aoMudar={(v) => aoMudar(linha.chave, 'valor', v)}
                    />
                  </CelulaTabela>
                  <CelulaTabela className="pr-3">
                    <BotaoIcone icone={Trash2} rotulo="Remover item" onClick={() => aoRemover(linha.chave)} />
                  </CelulaTabela>
                </LinhaTabela>
              ))}
            </tbody>
          </Tabela>
          <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1 text-xs text-texto-secundario">
            {subtotaisPorClassificacao.map(({ classificacao, total }) => (
              <span key={classificacao}>
                {ROTULO_CLASSIFICACAO_INVESTIMENTO[classificacao]}: <span className="font-medium text-texto">{formatarMoeda(total)}</span>
              </span>
            ))}
            <span>
              Total: <span className="font-semibold text-texto">{formatarMoeda(totalGeral)}</span>
            </span>
          </div>
        </>
      )}
    </div>
  );
}
