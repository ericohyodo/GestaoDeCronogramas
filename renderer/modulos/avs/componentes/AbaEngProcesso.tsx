'use client';

import { Gauge, Info, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  type AvDetalheDTO,
  type AvResumoDTO,
  BLOCO_PROCESSO_RAIZ,
  type BlocoProcessoEntrada,
  type EficienciaMaquinaDTO,
  type InvestimentoDTO,
  type NoEstruturaDTO,
  type OperacaoEntrada,
} from '@contratos/avs.contrato';
import { EFICIENCIA_PADRAO } from '@contratos/capacidade-pcp';
import type { SugestoesSecaoAvDTO } from '@contratos/ia.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { Botao } from '@/compartilhado/ui/Botao';
import { CampoNumero } from '@/compartilhado/ui/CampoNumero';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { PainelVidro } from '@/compartilhado/ui/PainelVidro';
import { useAlteracoes, useRegistrarAba, ErroDaAba } from './alteracoes-da-aba';
import { blocoOuDeclarado, estadosDosBlocos, preenchido, tabelaObrigatoriaCompleta } from '../blocos';
import { AnexosGaleria } from './AnexosGaleria';
import { CabecalhoDaSecao, CaixaSemAlteracoes, SecaoAv, ProgressoDaAba, TituloSecao } from './SecaoAv';
import { AcaoComAjuda, BarraDeTemplates } from './BarraDeTemplates';
import { Ajuda } from '@/compartilhado/ui/Ajuda';
import { CLASSE_CELULA_EDITAVEL } from './TabelaDeMateriais';
import {
  agruparPorBloco,
  aplicarDadosDaMaquina,
  aplicarEficienciaEmLote,
  type BlocoEditavel,
  blocoVazio,
  chaveLocal,
  definirBlocos,
  novaLinhaOperacao,
  operacaoCompleta,
  paraEntrada,
  paraLinha,
  type FonteDaPecasHora,
  totalDeOperadores,
} from '../processo/modelo';
import { BlocoDeProcesso, type CampoDaOperacao } from './processo/BlocoDeProcesso';
import { PainelItemSimilar } from './processo/PainelItemSimilar';
import { ClonarDeAv } from './ClonarDeAv';
import { ResumoInvestimentosProcesso } from './processo/ResumoInvestimentosProcesso';
import { PainelDeVerificacao } from './PainelDeVerificacao';
import { BotaoSugerirComIa } from './sugestoes/BotaoSugerirComIa';
import { PainelDeSugestoes } from './sugestoes/PainelDeSugestoes';
import { podeEditarAreaDaAv, useMeuPerfilAv } from '../store/use-meu-perfil-av';
import {
  aceitarOperacoes,
  aplicarEficienciasNasSugeridas,
  type ItemDeSugestao,
  type LinhasSugeridas,
  textoDoNumero,
} from '../sugestoes/mesclar';

const ID_LISTA_OPERACOES = 'av-processo-operacoes';
const ID_LISTA_MAQUINAS = 'av-processo-maquinas';

type Blocos = Record<string, BlocoEditavel>;

/** Ordena os nomes digitados para as sugestões, sem repetir. */
const novosNomes = (valores: (string | null | undefined)[], atuais: string[]) =>
  [...new Set([...atuais, ...valores.map((valor) => valor?.trim() ?? '').filter(Boolean)])].sort((a, b) =>
    a.localeCompare(b, 'pt-BR'),
  );

/**
 * Aba Eng. Processo no formato do "Descritivo de Processo": um bloco por peça (componentes da Estrutura de
 * Produto + montagem final), cada um com croqui e a sequência de operações; cada operação traz máquina, setor,
 * operadores, pç/h, eficiência (do SAFER) e os investimentos dela. Templates por família, item similar
 * (SAFER e AVs anteriores), resumo dos investimentos e prazo.
 *
 * O estado inicial só é recalculado ao montar: depende de `AvDetalhe` estar montado com `key={av.id}`.
 */
export function AbaEngProcesso({ av }: { av: AvDetalheDTO }) {
  const [carregando, setCarregando] = useState(true);
  const [erroCarregamento, setErroCarregamento] = useState<string | null>(null);

  const [prazoProducaoDias, setPrazoProducaoDias] = useState('');
  // Layout da fábrica: anexos (contados pela galeria) ou a declaração "Sem alterações significativas".
  const [layoutSemAlteracoes, setLayoutSemAlteracoes] = useState(false);
  const [qtdAnexosLayout, setQtdAnexosLayout] = useState(0);
  const [blocos, setBlocos] = useState<Blocos>({});
  const [estrutura, setEstrutura] = useState<NoEstruturaDTO[]>([]);
  const [anteriores, setAnteriores] = useState<InvestimentoDTO[]>([]);
  const [sugestoesOperacao, setSugestoesOperacao] = useState<string[]>([]);
  const [sugestoesMaquina, setSugestoesMaquina] = useState<string[]>([]);

  const [destino, setDestino] = useState<string>(BLOCO_PROCESSO_RAIZ);
  const [buscandoSimilar, setBuscandoSimilar] = useState(false);
  // Itens similares indicados pela Eng. de Produto (aba Produto, bloco de anexos).
  const [similaresDoProduto, setSimilaresDoProduto] = useState<string[]>([]);
  const [atualizando, setAtualizando] = useState(false);
  /** Operação cuja máquina está sendo consultada no SAFER (botão da linha). */
  const [linhaPuxando, setLinhaPuxando] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ texto: string; erro: boolean } | null>(null);

  const [erroSalvar, setErroSalvar] = useState<unknown>(null);
  // Versão lida ao abrir a aba (gravação otimista); avança a cada salvamento bem-sucedido.
  const [versao, setVersao] = useState<number | null>(null);
  // "Sugerir com IA": resposta aberta no painel e linhas aceitas ainda não gravadas (selo na tabela).
  // Fica fora do useAlteracoes: o que conta como alteração é a linha que entrou nos blocos.
  const [sugestoes, setSugestoes] = useState<{ pedido: number; dados: SugestoesSecaoAvDTO } | null>(null);
  const [sugeridas, setSugeridas] = useState<LinhasSugeridas>(new Map());
  const meuPerfil = useMeuPerfilAv((estado) => estado.perfil);

  /**
   * Clonar de AV anterior: substitui prazo, operações (com investimentos e croquis) e dados dos blocos pelos da
   * AV escolhida. As peças casam pela Estrutura de Produto (código/descrição); peça que não existe aqui aparece
   * como bloco avulso, com aviso. Os investimentos do formato anterior não são copiados.
   */
  const clonarDe = async (origem: AvResumoDTO) => {
    const secao = await clienteDesktop.avs.obterSecaoProcesso(origem.id);
    setPrazoProducaoDias(secao.prazoProducaoDias != null ? String(secao.prazoProducaoDias) : '');
    // Chaves novas nas linhas: são operações novas desta AV.
    setBlocos(Object.fromEntries(agruparPorBloco(secao.blocos, secao.operacoes.map((operacao) => ({ ...operacao, id: chaveLocal() })))));
    setAnteriores([]);
    // O conteúdo agora é o da AV clonada: sugestões pedidas antes e selos não valem mais.
    setSugestoes(null);
    setSugeridas(new Map());
    setAviso({ texto: `Processo clonado de ${origem.numero}. Revise e salve a aba para gravar.`, erro: false });
  };

  useEffect(() => {
    Promise.all([
      clienteDesktop.avs.obterSecaoProcesso(av.id),
      clienteDesktop.avs.obterSecaoProduto(av.id),
      clienteDesktop.avs.obterCatalogoCusto(),
    ])
      .then(([secao, produto, catalogo]) => {
        setVersao(secao.versao);
        setLayoutSemAlteracoes(secao.layoutSemAlteracoes);
        setPrazoProducaoDias(secao.prazoProducaoDias != null ? String(secao.prazoProducaoDias) : '');
        setBlocos(Object.fromEntries(agruparPorBloco(secao.blocos, secao.operacoes)));
        setEstrutura(produto.estrutura);
        setSimilaresDoProduto(produto.itemSimilar ? produto.itensSimilares : []);
        setAnteriores(secao.investimentos);
        setSugestoesOperacao(catalogo.operacoes);
        setSugestoesMaquina(catalogo.maquinas);
        const primeiro = definirBlocos(produto.estrutura, av, [])[0];
        if (primeiro) setDestino(primeiro.chave);
      })
      .catch((falha: unknown) => setErroCarregamento(mensagemDeErro(falha)))
      .finally(() => setCarregando(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- carrega uma vez por AV (ver comentário da função)
  }, [av.id]);

  const definicoes = useMemo(
    () =>
      definirBlocos(
        estrutura,
        av,
        Object.values(blocos)
          .filter((bloco) => bloco.operacoes.length > 0 || bloco.croqui || bloco.codigoFerkoda || bloco.baseOrigem)
          .map((bloco) => bloco.chave),
      ),
    [estrutura, av, blocos],
  );

  const { sujo, marcarLimpo } = useAlteracoes({ prazoProducaoDias, layoutSemAlteracoes, blocos, anteriores }, !carregando);

  const blocoDe = (chave: string): BlocoEditavel => blocos[chave] ?? blocoVazio(chave);
  const todasAsOperacoes = definicoes.flatMap((definicao) => blocoDe(definicao.chave).operacoes);

  /** Aplica uma mudança num bloco (cria o bloco se ainda não existir). */
  const mudarBloco = (chave: string, mudar: (bloco: BlocoEditavel) => BlocoEditavel) =>
    setBlocos((atual) => ({ ...atual, [chave]: mudar(atual[chave] ?? blocoVazio(chave)) }));

  const mudarOperacao = (chaveBloco: string, chaveLinha: string, campo: CampoDaOperacao, valor: string) =>
    mudarBloco(chaveBloco, (bloco) => ({
      ...bloco,
      operacoes: bloco.operacoes.map((linha) => {
        if (linha.chave !== chaveLinha) return linha;
        // Digitar a eficiência troca a origem para manual.
        if (campo === 'eficiencia') return { ...linha, eficiencia: valor, eficienciaOrigem: valor.trim() ? 'manual' : null, eficienciaLidaEm: null };
        // Digitar a pç/h também: ela deixa de ser a do SAFER, do template ou da outra AV.
        if (campo === 'pecasHora') return { ...linha, pecasHora: valor, pecasHoraOrigem: valor.trim() ? 'manual' : null, pecasHoraReferencia: null };
        return { ...linha, [campo]: valor };
      }),
    }));

  /**
   * Carrega operações num bloco (template, SAFER ou outra AV).
   * @param fonte de onde vieram (marca a origem da pç/h das linhas)
   */
  const carregarNoBloco = (
    chave: string,
    itens: OperacaoEntrada[],
    modo: 'substituir' | 'acrescentar',
    origem: string | null,
    fonte: FonteDaPecasHora,
  ) => {
    const novas = itens.map((item) => paraLinha(item, undefined, fonte));
    mudarBloco(chave, (bloco) => ({
      ...bloco,
      baseOrigem: origem ?? bloco.baseOrigem,
      operacoes: modo === 'substituir' ? novas : [...bloco.operacoes, ...novas],
    }));
  };

  /** Busca no SAFER a eficiência de custo vigente de todas as máquinas da aba. */
  const atualizarEficiencias = async () => {
    setAviso(null);
    const maquinas = [...new Set(todasAsOperacoes.map((linha) => linha.maquina.trim()).filter(Boolean))];
    if (maquinas.length === 0) {
      setAviso({ texto: 'Nenhuma operação com máquina para atualizar.', erro: false });
      return;
    }
    setAtualizando(true);
    try {
      const eficiencias = await clienteDesktop.avs.obterEficienciasSafer(maquinas);
      const porMaquina = new Map(eficiencias.map((item) => [item.maquina, item]));
      const doSafer = eficiencias.filter((item) => item.eficienciaOrigem === 'safer');
      const lidaEm = new Date().toISOString();
      setBlocos((atual) =>
        Object.fromEntries(
          Object.entries(atual).map(([chave, bloco]) => [
            chave,
            {
              ...bloco,
              operacoes: bloco.operacoes.map((linha) => {
                const achada = porMaquina.get(linha.maquina.trim());
                return achada ? aplicarEficienciaEmLote(linha, achada, lidaEm) : linha;
              }),
            },
          ]),
        ),
      );
      const semEficiencia = eficiencias.filter((item) => item.eficienciaOrigem === 'padrao').map((item) => item.maquina);
      const referencia = doSafer[0]?.referencia;
      setAviso({
        texto:
          `Eficiências atualizadas do SAFER${referencia ? ` (referência ${referencia.split('-').reverse().join('/')})` : ''}.` +
          (semEficiencia.length > 0
            ? ` Sem eficiência robusta no SAFER, padrão de ${EFICIENCIA_PADRAO}% (valores digitados mantidos): ${semEficiencia.join(', ')}.`
            : '') +
          ' Salve a aba para gravar.',
        erro: false,
      });
    } catch (falha) {
      setAviso({ texto: mensagemDeErro(falha), erro: true });
    } finally {
      setAtualizando(false);
    }
  };

  /**
   * Botão da linha: busca no SAFER as pçs/h padrão e a eficiência da máquina digitada (sem eficiência robusta,
   * o padrão de 65%) e grava na operação.
   * @param chaveBloco bloco da operação
   * @param chaveLinha operação
   */
  const puxarDadosDaMaquina = async (chaveBloco: string, chaveLinha: string) => {
    const maquina = blocoDe(chaveBloco).operacoes.find((linha) => linha.chave === chaveLinha)?.maquina.trim();
    if (!maquina) return;
    setAviso(null);
    setLinhaPuxando(chaveLinha);
    try {
      const [dados] = await clienteDesktop.avs.obterEficienciasSafer([maquina]);
      if (!dados) return;
      const lidaEm = new Date().toISOString();
      mudarBloco(chaveBloco, (bloco) => ({
        ...bloco,
        operacoes: bloco.operacoes.map((linha) => (linha.chave === chaveLinha ? aplicarDadosDaMaquina(linha, dados, lidaEm) : linha)),
      }));
      setAviso({ texto: textoDosDadosDaMaquina(dados), erro: false });
    } catch (falha) {
      setAviso({ texto: mensagemDeErro(falha), erro: true });
    } finally {
      setLinhaPuxando(null);
    }
  };

  /**
   * Aceite de operações sugeridas: entram no fim de cada peça (sem repetir as existentes) e a eficiência vem
   * do SAFER, ou o padrão de 65% (nunca da IA). Nada é gravado até o Salvar.
   * @param itens itens aceitos no painel
   */
  const aceitarSugestoes = async (itens: ItemDeSugestao[]) => {
    const operacoes = itens.flatMap((item) => (item.tipo === 'operacao' ? [item.sugestao] : []));
    const { blocos: novos, sugeridas: novas } = aceitarOperacoes(blocos, operacoes);
    setBlocos(novos);
    setSugeridas((atual) => new Map([...atual, ...novas]));
    const maquinas = [
      ...new Set(
        Object.values(novos)
          .flatMap((bloco) => bloco.operacoes)
          .filter((linha) => novas.has(linha.chave))
          .map((linha) => linha.maquina.trim())
          .filter(Boolean),
      ),
    ];
    if (maquinas.length === 0) return;
    try {
      const eficiencias = await clienteDesktop.avs.obterEficienciasSafer(maquinas);
      const chaves = new Set(novas.keys());
      setBlocos((atual) => aplicarEficienciasNasSugeridas(atual, chaves, eficiencias, new Date().toISOString()));
      const padrao = eficiencias.filter((item) => item.eficienciaOrigem === 'padrao').map((item) => item.maquina);
      setAviso({
        texto:
          'Eficiências das operações sugeridas lidas do SAFER.' +
          (padrao.length > 0 ? ` Sem eficiência robusta no SAFER, padrão de ${EFICIENCIA_PADRAO}%: ${padrao.join(', ')}.` : '') +
          ' Salve a aba para gravar.',
        erro: false,
      });
    } catch (falha) {
      setAviso({ texto: `Operações aceitas, mas o SAFER não respondeu: ${mensagemDeErro(falha)}`, erro: true });
    }
  };

  const salvar = async (): Promise<boolean> => {
    setErroSalvar(null);
    try {
      const operacoes = definicoes.flatMap((definicao) =>
        blocoDe(definicao.chave)
          .operacoes.filter((linha) => linha.descricao.trim())
          .map((linha) => paraEntrada(linha, definicao.chave)),
      );
      const blocosEntrada: BlocoProcessoEntrada[] = definicoes.map((definicao) => {
        const bloco = blocoDe(definicao.chave);
        return {
          chave: definicao.chave,
          codigoFerkoda: bloco.codigoFerkoda.trim() || null,
          croqui: bloco.croqui,
          baseOrigem: bloco.baseOrigem,
        };
      });

      const salva = await clienteDesktop.avs.salvarSecaoProcesso({
        avId: av.id,
        versaoEsperada: versao,
        prazoProducaoDias: prazoProducaoDias.trim() ? Number(prazoProducaoDias) : null,
        layoutSemAlteracoes,
        blocos: blocosEntrada,
        operacoes,
        investimentos: anteriores.map((item) => ({ descricao: item.descricao, classificacao: item.classificacao, valor: item.valor })),
      });
      // Os nomes digitados passam a ser sugeridos nas próximas operações.
      setSugestoesOperacao((atuais) => novosNomes(operacoes.map((item) => item.descricao), atuais));
      setSugestoesMaquina((atuais) => novosNomes(operacoes.map((item) => item.maquina), atuais));
      setVersao(salva.versao);
      setSugeridas(new Map());
      marcarLimpo();
      return true;
    } catch (falha) {
      setErroSalvar(falha);
      return false;
    }
  };

  useRegistrarAba({ sujo, salvar });

  if (carregando) return <PainelVidro className="p-5 text-sm text-texto-secundario">Carregando…</PainelVidro>;
  if (erroCarregamento) return <MensagemErro mensagem={erroCarregamento} />;

  // Liberação fracionada: Operações → Layout → Prazo. O layout fica completo com anexo OU com a declaração.
  const estadosBlocos = estadosDosBlocos([
    tabelaObrigatoriaCompleta(todasAsOperacoes, (linha) => preenchido(linha.descricao), operacaoCompleta),
    blocoOuDeclarado(qtdAnexosLayout > 0, layoutSemAlteracoes),
    preenchido(prazoProducaoDias),
  ]);
  const definicaoDestino = definicoes.find((definicao) => definicao.chave === destino) ?? definicoes[0];
  const chaveDestino = definicaoDestino?.chave ?? BLOCO_PROCESSO_RAIZ;
  const nomeDestino = definicaoDestino
    ? [definicaoDestino.titulo, definicaoDestino.codigoCliente].filter(Boolean).join(' · ')
    : 'Peça';

  return (
    <form
      onSubmit={(evento) => {
        evento.preventDefault();
        void salvar();
      }}
      className="flex flex-col gap-5"
    >
      <PainelDeVerificacao avId={av.id} secao="processo" versaoSalva={versao} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ProgressoDaAba estados={estadosBlocos} rotulos={['Operações', 'Layout', 'Prazo']} />
        <div className="flex flex-wrap items-start gap-2">
          <BotaoSugerirComIa
            avId={av.id}
            secao="processo"
            podeEditar={podeEditarAreaDaAv(meuPerfil, av.membros.processo?.id, 'processo')}
            aoReceber={(dados) => setSugestoes({ pedido: Date.now(), dados })}
          />
          <ClonarDeAv
            avAtualId={av.id}
            aba="Processo"
            oQueCopia="Copia o prazo de produção, as operações de cada peça com os investimentos e os croquis. As peças são casadas pela Estrutura de Produto: clone o Produto antes, se as peças forem as mesmas."
            aoClonar={clonarDe}
          />
        </div>
      </div>
      {sugestoes && (
        <PainelDeSugestoes
          // Nova resposta, painel novo (os pendentes da anterior não se misturam).
          key={sugestoes.pedido}
          sugestoes={sugestoes.dados}
          descrever={(item) => {
            if (item.tipo !== 'operacao') return { alvo: '', valor: '' };
            const o = item.sugestao;
            const peca = definicoes.find((definicao) => definicao.chave === o.peca);
            const detalhes = [
              o.maquina && `máquina ${o.maquina}`,
              o.setor,
              o.qtdeOperadores !== null && `${textoDoNumero(o.qtdeOperadores)} operador(es)`,
              o.pecasHora !== null && `${textoDoNumero(o.pecasHora)} pç/h`,
            ].filter(Boolean);
            return {
              alvo: peca ? [peca.titulo, peca.codigoCliente].filter(Boolean).join(' · ') : 'Peça',
              valor: [o.descricao, ...detalhes].join(' · '),
            };
          }}
          aoAceitar={(itens) => void aceitarSugestoes(itens)}
          aoFechar={() => setSugestoes(null)}
        />
      )}

      <SecaoAv estado={estadosBlocos[0]} tom="azul" className="flex flex-col gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <TituloSecao>Sequência de operações por peça</TituloSecao>
            <Ajuda texto="Um bloco por peça: os componentes e subconjuntos vêm da Estrutura de Produto (Eng. Produto) e a montagem final fica por último. Cada operação é uma linha inteira, com a máquina, a cadência, a eficiência e os investimentos que ela exige. A sequência alimenta o Mapa de Custo e o PCP." />
          </div>
          <label className="flex items-center gap-2 text-xs text-texto-secundario">
            Peça de destino
            <select
              className={`${CLASSE_CELULA_EDITAVEL} max-w-72`}
              value={chaveDestino}
              onChange={(e) => setDestino(e.target.value)}
            >
              {definicoes.map((definicao) => (
                <option key={definicao.chave} value={definicao.chave}>
                  {[definicao.titulo, definicao.codigoCliente].filter(Boolean).join(' · ')}
                </option>
              ))}
            </select>
          </label>
        </div>

        <BarraDeTemplates
          tipo="operacoes"
          rotuloSalvar="Guardar como modelo"
          rotuloCarregar="Usar modelo da família"
          ajudaSalvar="Grava a sequência desta peça para reaproveitar em outras AVs."
          ajudaCarregar="Substitui a sequência da peça por um modelo já guardado."
          itens={() =>
            blocoDe(chaveDestino)
              .operacoes.filter((linha) => linha.descricao.trim())
              // O template guarda só a sequência: sem bloco e sem investimentos.
              .map((linha) => ({ ...paraEntrada(linha, chaveDestino, false), bloco: undefined }))
          }
          aoCarregar={(itens, nome) =>
            carregarNoBloco(chaveDestino, itens, 'substituir', null, { origem: 'template', referencia: nome ? `Template ${nome}` : 'Template' })
          }
          extra={
            <>
              <AcaoComAjuda ajuda="Copia as operações de um item já produzido (SAFER ou outra AV).">
                <Botao
                  tamanho="sm"
                  icone={Search}
                  aria-expanded={buscandoSimilar}
                  onClick={() => setBuscandoSimilar((atual) => !atual)}
                >
                  Copiar de item existente
                </Botao>
              </AcaoComAjuda>
              <AcaoComAjuda ajuda="Busca no SAFER a eficiência vigente de cada máquina da tabela.">
                <Botao
                  tamanho="sm"
                  icone={Gauge}
                  disabled={atualizando}
                  onClick={() => void atualizarEficiencias()}
                >
                  {atualizando ? 'Consultando o SAFER…' : 'Atualizar eficiências'}
                </Botao>
              </AcaoComAjuda>
            </>
          }
        />
        {similaresDoProduto.length > 0 && (
          <div role="note" className="flex gap-2 rounded-lg border border-alerta/40 bg-alerta/10 px-3 py-2 text-sm">
            <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-alerta" />
            <div>
              <p>
                A Eng. de Produto indicou <strong>item similar</strong>. Puxe as operações considerando{' '}
                {similaresDoProduto.length === 1 ? 'o item' : 'os itens'} abaixo (botão &ldquo;Copiar de item existente&rdquo;):
              </p>
              <ul className="mt-1 list-disc pl-5">
                {similaresDoProduto.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
        {aviso && <p className={aviso.erro ? 'text-xs text-perigo' : 'text-xs text-texto-secundario'}>{aviso.texto}</p>}

        {buscandoSimilar && (
          <PainelItemSimilar
            avId={av.id}
            destino={nomeDestino}
            aoCarregar={(operacoes, modo, origem) => {
              // "AV 26-012 (…)" = outra AV; senão, a folha de processo de um item do SAFER.
              carregarNoBloco(chaveDestino, operacoes, modo, origem, { origem: origem.startsWith('AV ') ? 'av' : 'folha', referencia: origem });
              setBuscandoSimilar(false);
              setAviso({ texto: `${operacoes.length} operações carregadas em ${nomeDestino}. Salve a aba para gravar.`, erro: false });
            }}
          />
        )}

        <div className="flex flex-col gap-4">
          {definicoes.map((definicao) => (
            <BlocoDeProcesso
              key={definicao.chave}
              definicao={definicao}
              bloco={blocoDe(definicao.chave)}
              idListaOperacoes={ID_LISTA_OPERACOES}
              idListaMaquinas={ID_LISTA_MAQUINAS}
              aoMudarBloco={(campo, valor) =>
                mudarBloco(definicao.chave, (bloco) => ({ ...bloco, [campo]: campo === 'codigoFerkoda' ? (valor ?? '') : valor }))
              }
              aoMudarOperacao={(chave, campo, valor) => mudarOperacao(definicao.chave, chave, campo, valor)}
              aoMudarCroqui={(chave, croqui) =>
                mudarBloco(definicao.chave, (bloco) => ({
                  ...bloco,
                  operacoes: bloco.operacoes.map((linha) => (linha.chave === chave ? { ...linha, croqui } : linha)),
                }))
              }
              aoMudarIndireta={(chave, indireta) =>
                mudarBloco(definicao.chave, (bloco) => ({
                  ...bloco,
                  operacoes: bloco.operacoes.map((linha) => (linha.chave === chave ? { ...linha, indireta } : linha)),
                }))
              }
              aoMudarInvestimento={(chave, categoria, campo, valor) =>
                mudarBloco(definicao.chave, (bloco) => ({
                  ...bloco,
                  operacoes: bloco.operacoes.map((linha) =>
                    linha.chave === chave
                      ? {
                          ...linha,
                          investimentos: {
                            ...linha.investimentos,
                            [categoria]: { ...linha.investimentos[categoria], [campo]: valor },
                          },
                        }
                      : linha,
                  ),
                }))
              }
              aoAdicionar={() =>
                mudarBloco(definicao.chave, (bloco) => ({ ...bloco, operacoes: [...bloco.operacoes, novaLinhaOperacao()] }))
              }
              aoMover={(chave, direcao) =>
                mudarBloco(definicao.chave, (bloco) => {
                  const indice = bloco.operacoes.findIndex((linha) => linha.chave === chave);
                  const alvo = indice + direcao;
                  if (indice < 0 || alvo < 0 || alvo >= bloco.operacoes.length) return bloco;
                  const operacoes = [...bloco.operacoes];
                  const [movida] = operacoes.splice(indice, 1);
                  if (movida) operacoes.splice(alvo, 0, movida);
                  return { ...bloco, operacoes };
                })
              }
              aoRemover={(chave) =>
                mudarBloco(definicao.chave, (bloco) => ({
                  ...bloco,
                  operacoes: bloco.operacoes.filter((linha) => linha.chave !== chave),
                }))
              }
              aoPuxarDaMaquina={(chave) => void puxarDadosDaMaquina(definicao.chave, chave)}
              linhaPuxando={linhaPuxando}
              sugeridas={sugeridas}
            />
          ))}
        </div>

        <PainelVidro className="p-5">
          <ResumoInvestimentosProcesso
            operacoes={todasAsOperacoes}
            operadores={totalDeOperadores(todasAsOperacoes)}
            anteriores={anteriores}
            aoDescartarAnteriores={() => setAnteriores([])}
          />
        </PainelVidro>
      </SecaoAv>

      <SecaoAv estado={estadosBlocos[1]} tom="verde" className="flex flex-col gap-3 p-5">
        <AnexosGaleria
          aoMudarQuantidade={setQtdAnexosLayout}
          avId={av.id}
          secao="processo"
          desabilitado={layoutSemAlteracoes}
          titulo="Layout"
          ajuda="Anexe uma imagem ou PDF do layout da fábrica indicando o local onde o item será implantado (máquinas, áreas de armazenagem e fluxo). Aceita PDF, JPG, JPEG, TIFF, PNG e BMP."
        />
        <CaixaSemAlteracoes
          marcada={layoutSemAlteracoes}
          bloqueada={qtdAnexosLayout > 0}
          aoMudar={setLayoutSemAlteracoes}
        />
      </SecaoAv>

      <SecaoAv estado={estadosBlocos[2]} tom="ambar" className="flex flex-col gap-3 p-5">
        <CabecalhoDaSecao
          titulo="Prazo"
          ajuda="Tempo que a fábrica precisa, depois do protótipo aprovado, para ficar pronta para produzir em série (ferramental, ajustes, ensaios)."
          aoLimpar={() => setPrazoProducaoDias('')}
        />
        <CampoNumero
          rotulo="Prazo de produção (dias)"
          ajuda="Quantos dias corridos a Engenharia de Processo precisa para deixar o processo pronto para produzir."
          classeContainer="max-w-48"
          valor={prazoProducaoDias}
          aoMudar={(v) => setPrazoProducaoDias(v)}
        />
      </SecaoAv>

      {/* Sugestões de digitação (não travam o texto livre). */}
      <datalist id={ID_LISTA_OPERACOES}>
        {sugestoesOperacao.map((operacao) => (
          <option key={operacao} value={operacao} />
        ))}
      </datalist>
      <datalist id={ID_LISTA_MAQUINAS}>
        {sugestoesMaquina.map((maquina) => (
          <option key={maquina} value={maquina} />
        ))}
      </datalist>

      <ErroDaAba erro={erroSalvar} />
    </form>
  );
}

/**
 * Aviso depois do botão "Puxar dados da máquina".
 * @param dados resposta do SAFER para a máquina
 * @returns texto com o que foi trazido (ou por que veio o padrão de 65%)
 */
function textoDosDadosDaMaquina(dados: EficienciaMaquinaDTO): string {
  const numero = (valor: number) => valor.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  const pecas = dados.pecasHora != null ? `${numero(dados.pecasHora)} pç/h padrão` : 'sem pç/h padrão no SAFER (mantida a da linha)';
  if (dados.eficienciaOrigem === 'safer') {
    const referencia = dados.referencia ? ` (referência ${dados.referencia.split('-').reverse().join('/')})` : '';
    return `${dados.maquinaSafer ?? dados.maquina}: ${pecas} e eficiência ${numero(dados.eficiencia)}% do SAFER${referencia}. Salve a aba para gravar.`;
  }
  const motivo = dados.maquinaSafer ? 'sem eficiência de custo no SAFER' : 'máquina não encontrada no SAFER';
  return `${dados.maquinaSafer ?? dados.maquina}: ${motivo}; eficiência padrão de ${EFICIENCIA_PADRAO}%, ${pecas}. Salve a aba para gravar.`;
}
