'use client';

import clsx from 'clsx';
import { Plus, Save, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AvDetalheDTO, CenariosMarkupDTO } from '@contratos/avs.contrato';
import { clienteDesktop } from '@/compartilhado/api/cliente-desktop';
import { formatarMoeda } from '@/compartilhado/formatacao';
import { formatarNumeroBr } from '@/compartilhado/numero';
import { Botao, BotaoIcone } from '@/compartilhado/ui/Botao';
import { EntradaNumero } from '@/compartilhado/ui/CampoNumero';
import { CLASSE_CAMPO } from '@/compartilhado/ui/Campos';
import { CelulaCabecalho, CelulaTabela, LinhaTabela, Tabela } from '@/compartilhado/ui/Tabela';
import { simularMarkup } from '../markup';
import { podeEditarAreaDaAv, useMeuPerfilAv } from '../store/use-meu-perfil-av';
import { ErroDaAba, useAlteracoes, useRegistrarAba } from './alteracoes-da-aba';
import { SecaoAv, TituloSecao } from './SecaoAv';

// =====================================================================================================
// Finalização Comercial: simulação de preço por markup sobre o custo por peça. Preço e margem são dados
// sensíveis: só o Comercial da AV e o administrador veem (o servidor também recusa a leitura).
// =====================================================================================================

const MAXIMO_DE_CENARIOS = 10;
const MARKUP_MAXIMO = 1000;

interface Linha {
  chave: string;
  nome: string;
  /** Texto canônico do percentual ("30", "27.5"); "" = não informado. */
  markup: string;
  escolhido: boolean;
}

/** Valor por peça em R$, com até 4 casas (como no Mapa de Custo). */
const reaisPorPeca = (valor: number) => `R$ ${formatarNumeroBr(valor, 4, { minimas: 2 })}`;
const paraLinhas = (dto: CenariosMarkupDTO): Linha[] =>
  dto.cenarios.map(({ id, nome, markup, escolhido }) => ({ chave: id, nome, markup: String(markup), escolhido }));

/**
 * Bloco "Cenários de markup". Não aparece para quem não é do Comercial.
 * @param av AV aberta
 * @param custoPorPeca custo por peça vigente (R$); `null` ou 0 = ainda não lançado
 */
export function CenariosDeMarkup({ av, custoPorPeca }: { av: AvDetalheDTO; custoPorPeca: number | null }) {
  const perfil = useMeuPerfilAv((estado) => estado.perfil);
  if (!podeEditarAreaDaAv(perfil, av.membros.comercial?.id, 'comercial')) return null;
  return <Conteudo av={av} custoPorPeca={custoPorPeca} />;
}

function Conteudo({ av, custoPorPeca }: { av: AvDetalheDTO; custoPorPeca: number | null }) {
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [versao, setVersao] = useState<number | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const carregado = versao !== null;
  const editavel = carregado && !av.etapaAtual.terminal && !salvando;

  useEffect(() => {
    let vivo = true;
    clienteDesktop.avs
      .obterCenariosMarkup(av.id)
      .then((dto) => {
        if (!vivo) return;
        setLinhas(paraLinhas(dto));
        setVersao(dto.versao);
      })
      .catch((falha: unknown) => vivo && setErro(falha));
    return () => {
      vivo = false;
    };
  }, [av.id]);

  // Sem a `chave`, que é só da tela.
  const dados = linhas.map(({ nome, markup, escolhido }) => ({ nome: nome.trim(), markup, escolhido }));
  const { sujo, marcarLimpo } = useAlteracoes(dados, carregado);

  /** Grava todos os cenários. @returns `false` se faltou dado ou o servidor recusou */
  const salvar = async (): Promise<boolean> => {
    if (dados.some((linha) => !linha.nome || linha.markup === '')) {
      setErro(new Error('Informe o nome e o markup de todos os cenários.'));
      return false;
    }
    setSalvando(true);
    setErro(null);
    try {
      const salvo = await clienteDesktop.avs.salvarCenariosMarkup({
        avId: av.id,
        versaoEsperada: versao,
        cenarios: dados.map((linha) => ({ ...linha, markup: Number(linha.markup) })),
      });
      setVersao(salvo.versao);
      marcarLimpo();
      return true;
    } catch (falha) {
      setErro(falha);
      return false;
    } finally {
      setSalvando(false);
    }
  };
  useRegistrarAba({ sujo, salvar });

  const mudar = (chave: string, campos: Partial<Linha>) =>
    setLinhas((atuais) => atuais.map((linha) => (linha.chave === chave ? { ...linha, ...campos } : linha)));
  /** Marca o cenário adotado na proposta (clicar no marcado desmarca). */
  const escolher = (chave: string) =>
    setLinhas((atuais) => atuais.map((linha) => ({ ...linha, escolhido: linha.chave === chave && !linha.escolhido })));
  const adicionar = () =>
    setLinhas((atuais) => [
      ...atuais,
      { chave: crypto.randomUUID(), nome: `Cenário ${atuais.length + 1}`, markup: '', escolhido: false },
    ]);

  return (
    <SecaoAv tom="verde" className="flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <TituloSecao>Cenários de markup</TituloSecao>
          <p className="text-sm text-texto-secundario">
            Preço = custo por peça × (1 + markup). Investimentos não entram. Visível só para o Comercial e o
            administrador.
          </p>
        </div>
        <p className="text-sm">
          Custo por peça:{' '}
          <span className="font-semibold tabular-nums">{custoPorPeca ? reaisPorPeca(custoPorPeca) : '—'}</span>
        </p>
      </div>

      {!custoPorPeca && (
        <p className="etiqueta tom-alerta rounded-xl px-3.5 py-2.5 text-sm">
          O custo por peça ainda não foi lançado: os preços aparecem quando ele for salvo.
        </p>
      )}

      {linhas.length > 0 && (
        <Tabela>
          <thead>
            <tr>
              <CelulaCabecalho>Escolhido</CelulaCabecalho>
              <CelulaCabecalho>Cenário</CelulaCabecalho>
              <CelulaCabecalho>Markup (%)</CelulaCabecalho>
              <CelulaCabecalho>Preço / pç</CelulaCabecalho>
              <CelulaCabecalho>Lucro bruto / pç</CelulaCabecalho>
              <CelulaCabecalho>Margem s/ preço</CelulaCabecalho>
              <CelulaCabecalho>Faturamento anual</CelulaCabecalho>
              <CelulaCabecalho>
                <span className="sr-only">Ações</span>
              </CelulaCabecalho>
            </tr>
          </thead>
          <tbody>
            {linhas.map((linha) => {
              const resultado = simularMarkup(custoPorPeca, linha.markup === '' ? null : Number(linha.markup), av.volumeAnual);
              return (
                <LinhaTabela key={linha.chave} className={clsx(linha.escolhido && 'bg-sucesso/10')}>
                  <CelulaTabela>
                    <input
                      type="checkbox"
                      checked={linha.escolhido}
                      disabled={!editavel}
                      onChange={() => escolher(linha.chave)}
                      aria-label={`Usar ${linha.nome} na proposta`}
                      className="size-4 accent-primaria"
                    />
                  </CelulaTabela>
                  <CelulaTabela>
                    <input
                      type="text"
                      value={linha.nome}
                      maxLength={60}
                      disabled={!editavel}
                      onChange={(e) => mudar(linha.chave, { nome: e.target.value })}
                      aria-label="Nome do cenário"
                      className={clsx(CLASSE_CAMPO, 'h-8 min-w-36')}
                    />
                  </CelulaTabela>
                  <CelulaTabela>
                    <EntradaNumero
                      valor={linha.markup}
                      casas={2}
                      maximo={MARKUP_MAXIMO}
                      disabled={!editavel}
                      aoMudar={(markup) => mudar(linha.chave, { markup })}
                      aria-label={`Markup de ${linha.nome} em porcentagem`}
                      className={clsx(CLASSE_CAMPO, 'h-8 w-24')}
                    />
                  </CelulaTabela>
                  <CelulaTabela className="font-semibold tabular-nums">
                    {resultado ? reaisPorPeca(resultado.preco) : '—'}
                  </CelulaTabela>
                  <CelulaTabela className="tabular-nums">{resultado ? reaisPorPeca(resultado.lucro) : '—'}</CelulaTabela>
                  <CelulaTabela className="tabular-nums">
                    {resultado ? `${formatarNumeroBr(resultado.margem, 2)}%` : '—'}
                  </CelulaTabela>
                  <CelulaTabela className="tabular-nums">{formatarMoeda(resultado?.faturamentoAnual ?? null)}</CelulaTabela>
                  <CelulaTabela>
                    <BotaoIcone
                      icone={Trash2}
                      rotulo={`Remover ${linha.nome}`}
                      disabled={!editavel}
                      onClick={() => setLinhas((atuais) => atuais.filter((outra) => outra.chave !== linha.chave))}
                    />
                  </CelulaTabela>
                </LinhaTabela>
              );
            })}
          </tbody>
        </Tabela>
      )}
      {carregado && linhas.length === 0 && (
        <p className="text-sm text-texto-secundario">Nenhum cenário ainda.</p>
      )}

      {erro !== null && <ErroDaAba erro={erro} />}
      {!av.etapaAtual.terminal && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Botao icone={Plus} disabled={!editavel || linhas.length >= MAXIMO_DE_CENARIOS} onClick={adicionar}>
            Adicionar cenário
          </Botao>
          <Botao variante="primario" icone={Save} disabled={!editavel || !sujo} onClick={() => void salvar()}>
            {salvando ? 'Salvando…' : 'Salvar cenários'}
          </Botao>
        </div>
      )}
    </SecaoAv>
  );
}
