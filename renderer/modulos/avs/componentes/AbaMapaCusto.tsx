'use client';

import { useEffect, useState } from 'react';
import {
  BLOCO_PROCESSO_RAIZ,
  INCOTERMS,
  SECOES_CUSTO_MATERIAL,
  type AvDetalheDTO,
  type IncotermDTO,
  type ItemCatalogoMaterialDTO,
  type ItemCustoMaterialEntrada,
  type ItemCustoProcessoEntrada,
  type NoEstruturaDTO,
  type OperacaoDTO,
  type SecaoCustoDTO,
  type SecaoCustoMaterialDTO,
  type TipoNoEstruturaDTO,
} from '@contratos/avs.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { formatarMoeda } from '@/compartilhado/formatacao';
import { CASAS_MINIMAS_MOEDA, formatarNumeroBr } from '@/compartilhado/numero';
import { Botao } from '@/compartilhado/ui/Botao';
import { FileSpreadsheet, ListOrdered, Network } from 'lucide-react';
import { AreaTexto, Selecao } from '@/compartilhado/ui/Campos';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { PainelVidro } from '@/compartilhado/ui/PainelVidro';
import { ROTULO_SECAO_CUSTO_MATERIAL } from '../rotulos';
import { estruturaDeDto } from './ArvoreDeEstrutura';
import { itensDaEstruturaParaCusto, mesclarItensDaEstrutura, type ItemDaEstruturaParaCusto } from '../estrutura-para-custo';
import { custosPorGrupo, grupoDaLinha, gruposDoCusto, quantidadesPorBloco } from '../custo-por-composicao';
import { casarComOperacoes } from '../casar-operacoes';
import { BarraDeTemplates } from './BarraDeTemplates';
import { calcularCustoTotal, novaLinhaMaterial, TabelaDeMateriais, type LinhaMaterialEditavel } from './TabelaDeMateriais';
import {
  alterarLinhaProcesso,
  calcularLinhaProcesso,
  custoEhManual,
  novaLinhaProcesso,
  type LinhaProcessoEditavel,
} from '../linha-de-processo';
import { CustosPorGrupo } from './CustosPorGrupo';
import { TabelaDeProcesso } from './TabelaDeProcesso';
import { useAlteracoes, useRegistrarAba, ErroDaAba } from './alteracoes-da-aba';
import { estadosDosBlocos, preenchido, tabelaObrigatoriaCompleta, tabelaOpcionalCompleta } from '../blocos';
import { CabecalhoDaSecao, SecaoAv, type TomSecao, ProgressoDaAba } from './SecaoAv';
import { PainelDeVerificacao } from './PainelDeVerificacao';
import type { SugestoesSecaoAvDTO } from '@contratos/ia.contrato';
import { BotaoSugerirComIa } from './sugestoes/BotaoSugerirComIa';
import { PainelDeSugestoes } from './sugestoes/PainelDeSugestoes';
import { SeloSugerido } from './sugestoes/SeloSugerido';
import { aceitarMateriais, aceitarTaxas, type ItemDeSugestao, textoDoNumero } from '../sugestoes/mesclar';
import { podeEditarAreaDaAv, useMeuPerfilAv } from '../store/use-meu-perfil-av';
import { montarExportacaoDoMapaDeCusto } from '../planilha-mapa-custo';
import { aplicarCustoUnitario, encontrarSimilares, type LinhaSimilar } from '../materiais-similares';
import { ModalAplicarCustoNasIguais } from './ModalAplicarCustoNasIguais';

/** Selo de uma tabela com linhas sugeridas e ainda não gravadas. */
function seloDaTabela(linhas: readonly { chave: string }[], sugeridas: ReadonlySet<string>): string | undefined {
  const n = linhas.filter((linha) => sugeridas.has(linha.chave)).length;
  return n > 0 ? `${n} ${n === 1 ? 'linha' : 'linhas'}` : undefined;
}

const TOM_MATERIAL: Record<SecaoCustoMaterialDTO, TomSecao> = {
  materia_prima: 'verde',
  outros_insumos: 'ambar',
  embalagem: 'lilas',
};

let contador = 0;
const chaveLocal = () => `local-${Date.now()}-${contador++}`;

function paraLinhasMateriais(av: AvDetalheDTO, secao: SecaoCustoDTO, filtro: SecaoCustoMaterialDTO): LinhaMaterialEditavel[] {
  return secao.materiais
    .filter((item) => item.secao === filtro)
    .map((item) => ({
      chave: item.id,
      codigoItem: item.codigoItem ?? '',
      descricao: item.descricao,
      qtdeBruta: item.qtdeBruta != null ? String(item.qtdeBruta) : '',
      qtdeNet: item.qtdeNet != null ? String(item.qtdeNet) : '',
      unidadeMedida: item.unidadeMedida ?? '',
      custoUnitario: item.custoUnitario != null ? String(item.custoUnitario) : '',
      custoTotal: item.custoTotal != null ? String(item.custoTotal) : '',
      grupo: grupoDaLinha(av, item),
    }));
}

function paraLinhasProcesso(av: AvDetalheDTO, itens: (ItemCustoProcessoEntrada & { id: string })[]): LinhaProcessoEditavel[] {
  return itens.map((item) => {
    const linha = {
      chave: item.id,
      processo: item.processo ?? '',
      maquina: item.maquina ?? '',
      pecasHora: item.pecasHora != null ? String(item.pecasHora) : '',
      eficiencia: item.eficiencia != null ? String(item.eficiencia) : '',
      qtdeColaboradores: item.qtdeColaboradores != null ? String(item.qtdeColaboradores) : '',
      taxaMod: item.taxaMod != null ? String(item.taxaMod) : '',
      taxaMoi: item.taxaMoi != null ? String(item.taxaMoi) : '',
      taxaGgf: item.taxaGgf != null ? String(item.taxaGgf) : '',
      custoTotal: item.custoTotal != null ? String(item.custoTotal) : '',
      // Só o conjunto separa as operações por peça; em múltiplos itens elas valem para todos.
      ...(av.composicao === 'conjunto' ? { grupo: grupoDaLinha(av, item), quantidade: String(item.quantidade ?? 1) } : {}),
    };
    // Custo salvo diferente da soma das taxas foi digitado à mão: continua assim até ser apagado.
    return { ...linha, custoManual: custoEhManual(linha) };
  });
}

function linhaDeProcessoComOperacao(chave: string, operacao: OperacaoDTO, base?: LinhaProcessoEditavel): LinhaProcessoEditavel {
  return {
    ...(base ?? novaLinhaProcesso(chave)),
    chave: base?.chave ?? chave,
    processo: operacao.descricao,
    maquina: operacao.maquina ?? '',
    pecasHora: operacao.pecasHora != null ? String(operacao.pecasHora) : '',
    eficiencia: operacao.eficiencia != null ? String(operacao.eficiencia) : '',
    // Operadores definidos na Eng. Processo; sem número lá, mantém o que já estava digitado.
    qtdeColaboradores:
      operacao.qtdeOperadores != null ? String(operacao.qtdeOperadores) : (base?.qtdeColaboradores ?? ''),
  };
}

/** Traz a sequência da Eng. Processo: cada operação atualiza a linha de mesma operação + máquina (senão a próxima livre;
 * colaboradores = operadores da Eng. Processo; preserva taxas e custo já digitados) e as que ainda não têm linha entram
 * ao final. Mão de obra indireta (rateio) não entra no custo da peça: a linha dela sai (ver casarComOperacoes). */
function aplicarOperacoes(
  linhas: LinhaProcessoEditavel[],
  todas: OperacaoDTO[],
  /** Conjunto: peças de cada componente por conjunto. `null` nas demais AVs. */
  quantidades: ReadonlyMap<string, number> | null,
): LinhaProcessoEditavel[] {
  const { pares, sobras } = casarComOperacoes(linhas, todas, (linha) => ({
    operacao: linha.processo,
    maquina: linha.maquina,
    ...(quantidades ? { bloco: linha.grupo } : {}),
  }));
  const atualizadas = pares.map(({ operacao, base }) => {
    const linha = linhaDeProcessoComOperacao(chaveLocal(), operacao, base);
    if (!quantidades) return linha;
    // A quantidade muda o custo automático da linha (o digitado à mão fica).
    return alterarLinhaProcesso({ ...linha, grupo: operacao.bloco }, 'quantidade', String(quantidades.get(operacao.bloco) ?? 1));
  });
  return [...atualizadas, ...sobras];
}

function paraItensProcesso(linhas: LinhaProcessoEditavel[]): ItemCustoProcessoEntrada[] {
  return linhas.map((linha) => ({
    processo: linha.processo || null,
    maquina: linha.maquina || null,
    pecasHora: paraNumeroOuNull(linha.pecasHora),
    eficiencia: paraNumeroOuNull(linha.eficiencia),
    qtdeColaboradores: paraNumeroOuNull(linha.qtdeColaboradores),
    taxaMod: paraNumeroOuNull(linha.taxaMod),
    taxaMoi: paraNumeroOuNull(linha.taxaMoi),
    taxaGgf: paraNumeroOuNull(linha.taxaGgf),
    custoTotal: paraNumeroOuNull(linha.custoTotal),
    // Sem peça na AV de item único e na de múltiplos itens (o servidor também ignora).
    ...(linha.grupo ? { bloco: linha.grupo, quantidade: paraNumeroOuNull(linha.quantidade ?? '') ?? 1 } : {}),
  }));
}

type ComponenteDaEstrutura = ItemDaEstruturaParaCusto;

/** Tipos da estrutura do produto que alimentam cada seção do mapa (insumos da árvore → "Outros insumos"). */
const TIPOS_DA_ESTRUTURA_POR_SECAO: Record<SecaoCustoMaterialDTO, readonly TipoNoEstruturaDTO[]> = {
  materia_prima: ['componente', 'materia_prima'],
  outros_insumos: ['insumo'],
  embalagem: ['embalagem'],
};

const ROTULO_ITENS_DA_ESTRUTURA: Record<SecaoCustoMaterialDTO, string> = {
  materia_prima: 'componente(s) e matéria(s)-prima(s)',
  outros_insumos: 'insumo(s)',
  embalagem: 'embalagem(ns)',
};


/** Traz os itens da estrutura para a seção (ver `mesclarItensDaEstrutura`). */
const mesclarComponentes = (linhas: LinhaMaterialEditavel[], componentes: ComponenteDaEstrutura[]): LinhaMaterialEditavel[] =>
  mesclarItensDaEstrutura(linhas, componentes, () => novaLinhaMaterial(chaveLocal()));

function paraNumeroOuNull(texto: string): number | null {
  const limpo = texto.trim();
  return limpo ? Number(limpo) : null;
}

/** O estado inicial só é recalculado ao montar: depende de `AvDetalhe` estar montado com
 * `key={av.id}` lá em cima (ver `pagina-detalhe-av.tsx`) pra reiniciar o formulário ao trocar de AV. */
export function AbaMapaCusto({ av }: { av: AvDetalheDTO }) {
  const [carregando, setCarregando] = useState(true);
  const [erroCarregamento, setErroCarregamento] = useState<string | null>(null);
  const [operacoes, setOperacoes] = useState<string[]>([]);
  const [maquinas, setMaquinas] = useState<string[]>([]);
  const [catalogoMateriaPrima, setCatalogoMateriaPrima] = useState<ItemCatalogoMaterialDTO[]>([]);
  const [catalogoEmbalagem, setCatalogoEmbalagem] = useState<ItemCatalogoMaterialDTO[]>([]);

  const [incoterm, setIncoterm] = useState<IncotermDTO | ''>('');
  const [observacoes, setObservacoes] = useState('');
  const [materiaPrima, setMateriaPrima] = useState<LinhaMaterialEditavel[]>([]);
  const [outrosInsumos, setOutrosInsumos] = useState<LinhaMaterialEditavel[]>([]);
  const [embalagem, setEmbalagem] = useState<LinhaMaterialEditavel[]>([]);
  const [processo, setProcesso] = useState<LinhaProcessoEditavel[]>([]);
  const [avisoPorSecao, setAvisoPorSecao] = useState<Partial<Record<SecaoCustoMaterialDTO, string>>>({});
  const [itensDaEstrutura, setItensDaEstrutura] = useState<Record<SecaoCustoMaterialDTO, ComponenteDaEstrutura[]>>({
    materia_prima: [],
    outros_insumos: [],
    embalagem: [],
  });
  const [operacoesDaEngenharia, setOperacoesDaEngenharia] = useState<OperacaoDTO[]>([]);
  const [estrutura, setEstrutura] = useState<NoEstruturaDTO[]>([]);
  const conjunto = av.composicao === 'conjunto';
  // As indiretas (rateio) não entram no custo da peça.
  const operacoesDiretas = operacoesDaEngenharia.filter((op) => !op.indireta);
  const [avisoImportacao, setAvisoImportacao] = useState<string | null>(null);

  const [erroSalvar, setErroSalvar] = useState<unknown>(null);
  // Versão lida ao abrir a aba (gravação otimista); avança a cada salvamento bem-sucedido.
  const [versao, setVersao] = useState<number | null>(null);
  // "Sugerir com IA": resposta no painel e linhas tocadas pelas sugestões aceitas, até o Salvar.
  const [sugestoes, setSugestoes] = useState<{ pedido: number; dados: SugestoesSecaoAvDTO } | null>(null);
  const [sugeridas, setSugeridas] = useState<ReadonlySet<string>>(new Set());
  const meuPerfil = useMeuPerfilAv((estado) => estado.perfil);
  // Exportação em Excel (só quem edita o Custo; o app confere de novo).
  const [exportando, setExportando] = useState(false);
  const [erroExportar, setErroExportar] = useState<string | null>(null);
  // Custo unitário recém-digitado oferecido às linhas do mesmo material (modal de confirmação).
  const [propostaDeCusto, setPropostaDeCusto] = useState<{
    descricao: string;
    custoUnitario: string;
    similares: LinhaSimilar[];
  } | null>(null);

  useEffect(() => {
    Promise.all([
      clienteDesktop.avs.obterSecaoCusto(av.id),
      clienteDesktop.avs.obterCatalogoCusto(),
      clienteDesktop.avs.obterSecaoProcesso(av.id),
      clienteDesktop.avs.obterSecaoProduto(av.id),
    ])
      .then(([secao, catalogo, secaoProcesso, secaoProduto]) => {
        setVersao(secao.versao);
        setIncoterm(secao.incoterm ?? '');
        setObservacoes(secao.observacoes ?? '');
        const arvore = estruturaDeDto(secaoProduto.estrutura);
        const daEstrutura = {} as Record<SecaoCustoMaterialDTO, ComponenteDaEstrutura[]>;
        for (const secaoAtual of SECOES_CUSTO_MATERIAL) {
          daEstrutura[secaoAtual] = itensDaEstruturaParaCusto(arvore, TIPOS_DA_ESTRUTURA_POR_SECAO[secaoAtual], av.composicao);
        }
        setItensDaEstrutura(daEstrutura);
        setEstrutura(secaoProduto.estrutura);
        // Seção sem itens salvos já nasce com o que a Eng. Produto especificou na estrutura, nas quantidades da árvore.
        const inicial = (secaoAtual: SecaoCustoMaterialDTO) => {
          const salvas = paraLinhasMateriais(av, secao, secaoAtual);
          return salvas.length === 0 && daEstrutura[secaoAtual].length > 0
            ? mesclarComponentes([], daEstrutura[secaoAtual])
            : salvas;
        };
        setMateriaPrima(inicial('materia_prima'));
        setOutrosInsumos(inicial('outros_insumos'));
        setEmbalagem(inicial('embalagem'));
        setOperacoesDaEngenharia(secaoProcesso.operacoes);
        // Sem custo de processo salvo, a tabela já nasce com a sequência definida pela Eng. Processo.
        setProcesso(
          secao.processo.length === 0 && secaoProcesso.operacoes.length > 0
            ? aplicarOperacoes([], secaoProcesso.operacoes, av.composicao === 'conjunto' ? quantidadesPorBloco(secaoProduto.estrutura) : null)
            : paraLinhasProcesso(av, secao.processo),
        );
        setOperacoes(catalogo.operacoes);
        setMaquinas(catalogo.maquinas);
        setCatalogoMateriaPrima(catalogo.materiaPrima);
        setCatalogoEmbalagem(catalogo.embalagem);
      })
      .catch((falha: unknown) => setErroCarregamento(mensagemDeErro(falha)))
      .finally(() => setCarregando(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- carrega uma vez por AV (ver comentário da função)
  }, [av.id]);

  const totaisPorSecao: Record<SecaoCustoMaterialDTO, LinhaMaterialEditavel[]> = {
    materia_prima: materiaPrima,
    outros_insumos: outrosInsumos,
    embalagem,
  };
  const setPorSecao: Record<SecaoCustoMaterialDTO, typeof setMateriaPrima> = {
    materia_prima: setMateriaPrima,
    outros_insumos: setOutrosInsumos,
    embalagem: setEmbalagem,
  };
  // "Outros insumos" reaproveita o mesmo catálogo de matéria-prima — na planilha original os
  // dois blocos usam a mesma faixa de dropdown ('base MP'!C2:C152), não têm listas separadas.
  const catalogoPorSecao: Record<SecaoCustoMaterialDTO, ItemCatalogoMaterialDTO[]> = {
    materia_prima: catalogoMateriaPrima,
    outros_insumos: catalogoMateriaPrima,
    embalagem: catalogoEmbalagem,
  };

  const totalGeral =
    [...materiaPrima, ...outrosInsumos, ...embalagem, ...processo].reduce(
      (soma, linha) => soma + (Number(linha.custoTotal) || 0),
      0,
    ) || 0;

  // Itens (múltiplos itens) ou peças (conjunto) em que as tabelas são separadas; vazio na AV de item único.
  const linhasDeMaterial = [...materiaPrima, ...outrosInsumos, ...embalagem];
  const grupos = gruposDoCusto(av, estrutura, [...linhasDeMaterial, ...processo].map((linha) => linha.grupo ?? ''));
  const paraCusto = (linhas: readonly { grupo?: string; custoTotal: string }[]) =>
    linhas.map((linha) => ({ grupo: linha.grupo ?? '', custoTotal: Number(linha.custoTotal) || 0 }));
  const custosDosGrupos = custosPorGrupo(av, grupos, paraCusto(linhasDeMaterial), paraCusto(processo));

  const { sujo, marcarLimpo } = useAlteracoes({ incoterm, observacoes, materiaPrima, outrosInsumos, embalagem, processo }, !carregando);

  /**
   * Aceite de sugestões: materiais completam a linha existente (mesmo código ou descrição) ou entram no fim;
   * taxas só nas vazias da linha de mesmo processo e máquina. Custo unitário nunca vem da IA.
   * @param itens itens aceitos no painel
   */
  const aceitarSugestoes = (itens: ItemDeSugestao[]) => {
    const materiais = itens.flatMap((item) => (item.tipo === 'material' ? [item.sugestao] : []));
    const taxas = itens.flatMap((item) => (item.tipo === 'taxas' ? [item.sugestao] : []));
    const tocadas = new Set(sugeridas);
    if (materiais.length > 0) {
      const { porSecao, sugeridas: novas } = aceitarMateriais(totaisPorSecao, materiais, chaveLocal);
      // Material novo da IA entra no 1º item (a IA trabalha sobre ele) ou na montagem do conjunto.
      const grupoPadrao = conjunto ? BLOCO_PROCESSO_RAIZ : av.itens[0]?.id;
      const comGrupo = (linhas: LinhaMaterialEditavel[]) =>
        linhas.map((linha) => (grupoPadrao && !linha.grupo ? { ...linha, grupo: grupoPadrao } : linha));
      setMateriaPrima(comGrupo(porSecao.materia_prima));
      setOutrosInsumos(comGrupo(porSecao.outros_insumos));
      setEmbalagem(comGrupo(porSecao.embalagem));
      for (const chave of novas.keys()) tocadas.add(chave);
    }
    if (taxas.length > 0) {
      const { linhas, sugeridas: novas } = aceitarTaxas(processo, taxas);
      setProcesso(linhas);
      for (const chave of novas.keys()) tocadas.add(chave);
    }
    setSugeridas(tocadas);
  };

  const salvar = async (): Promise<boolean> => {
    setErroSalvar(null);
    try {
      const materiais: ItemCustoMaterialEntrada[] = SECOES_CUSTO_MATERIAL.flatMap((secaoAtual) =>
        totaisPorSecao[secaoAtual]
          .filter((linha) => linha.descricao.trim())
          .map((linha) => ({
            secao: secaoAtual,
            codigoItem: linha.codigoItem || null,
            descricao: linha.descricao,
            qtdeBruta: paraNumeroOuNull(linha.qtdeBruta),
            qtdeNet: paraNumeroOuNull(linha.qtdeNet),
            unidadeMedida: linha.unidadeMedida || null,
            custoUnitario: paraNumeroOuNull(linha.custoUnitario),
            custoTotal: paraNumeroOuNull(linha.custoTotal),
            itemId: av.composicao === 'multiplo' ? linha.grupo : null,
            bloco: conjunto ? linha.grupo : null,
          })),
      );

      const itensProcesso = paraItensProcesso(processo);

      const salva = await clienteDesktop.avs.salvarSecaoCusto({
        avId: av.id,
        versaoEsperada: versao,
        incoterm: incoterm || null,
        observacoes: observacoes || null,
        materiais,
        processo: itensProcesso,
      });
      setVersao(salva.versao);
      setSugeridas(new Set());
      marcarLimpo();
      return true;
    } catch (falha) {
      setErroSalvar(falha);
      return false;
    }
  };

  useRegistrarAba({ sujo, salvar });

  /**
   * Ao sair do "Custo unit." de uma linha: procura o mesmo material nas três tabelas e, se houver, abre o modal.
   * @param chave linha em que o custo foi digitado
   */
  const oferecerCustoNasIguais = (chave: string) => {
    const similares = encontrarSimilares(totaisPorSecao, chave);
    if (similares.length === 0) return;
    const origem = [...materiaPrima, ...outrosInsumos, ...embalagem].find((linha) => linha.chave === chave);
    if (!origem) return;
    setPropostaDeCusto({ descricao: origem.descricao.trim() || origem.codigoItem.trim(), custoUnitario: origem.custoUnitario, similares });
  };

  /** "Aplicar a todas": grava o custo (na tela) nas linhas listadas no modal. */
  const aplicarPropostaDeCusto = () => {
    if (!propostaDeCusto) return;
    const chaves = new Set(propostaDeCusto.similares.map((item) => item.linha.chave));
    const novas = aplicarCustoUnitario(totaisPorSecao, chaves, propostaDeCusto.custoUnitario);
    setMateriaPrima(novas.materia_prima);
    setOutrosInsumos(novas.outros_insumos);
    setEmbalagem(novas.embalagem);
    setPropostaDeCusto(null);
  };

  /**
   * Exporta em Excel o que está na tela (custos) com os investimentos e custos logísticos salvos nas outras
   * abas, lidos agora para virem atualizados. Cancelar o "Salvar como" não é erro.
   */
  const exportarExcel = async () => {
    setErroExportar(null);
    setExportando(true);
    try {
      const [produto, processoSalvo, pcp] = await Promise.all([
        clienteDesktop.avs.obterSecaoProduto(av.id),
        clienteDesktop.avs.obterSecaoProcesso(av.id),
        clienteDesktop.avs.obterSecaoPcp(av.id),
      ]);
      await clienteDesktop.avs.exportarMapaCustoExcel(
        montarExportacaoDoMapaDeCusto({
          avId: av.id,
          av,
          grupos,
          incoterm,
          observacoes,
          materiais: totaisPorSecao,
          processo,
          produto,
          processoSalvo,
          pcp,
        }),
      );
    } catch (falha) {
      setErroExportar(mensagemDeErro(falha));
    } finally {
      setExportando(false);
    }
  };

  if (carregando) return <PainelVidro className="p-5 text-sm text-texto-secundario">Carregando…</PainelVidro>;
  if (erroCarregamento) return <MensagemErro mensagem={erroCarregamento} />;

  // Liberação fracionada: Condições → Matéria-prima → Outros insumos (opc.) → Embalagem (opc.) → Processo.
  const materialIniciado = (linha: LinhaMaterialEditavel) => preenchido(linha.descricao);
  const materialCompleto = (linha: LinhaMaterialEditavel) => preenchido(linha.custoTotal);
  const estadosBlocos = estadosDosBlocos([
    preenchido(incoterm),
    tabelaObrigatoriaCompleta(materiaPrima, materialIniciado, materialCompleto),
    tabelaOpcionalCompleta(outrosInsumos, materialIniciado, materialCompleto),
    tabelaOpcionalCompleta(embalagem, materialIniciado, materialCompleto),
    tabelaObrigatoriaCompleta(
      processo,
      (linha) => preenchido(linha.processo),
      (linha) => preenchido(linha.custoTotal),
    ),
  ]);
  /** Posição do bloco de cada seção de material na sequência (logo após Condições). */
  const blocoDaSecao = (secaoAtual: SecaoCustoMaterialDTO) =>
    estadosBlocos[1 + SECOES_CUSTO_MATERIAL.indexOf(secaoAtual)];

  return (
    <form
      onSubmit={(evento) => {
        evento.preventDefault();
        void salvar();
      }}
      className="flex flex-col gap-5">
      <PainelDeVerificacao avId={av.id} secao="custo" versaoSalva={versao} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ProgressoDaAba estados={estadosBlocos} rotulos={['Condições', 'Matéria-prima', 'Outros insumos', 'Embalagem', 'Processo']} />
        <div className="flex flex-wrap items-center gap-2">
          {podeEditarAreaDaAv(meuPerfil, av.membros.custo?.id, 'custo') && (
            <Botao
              icone={FileSpreadsheet}
              onClick={() => void exportarExcel()}
              disabled={exportando}
              title="Gera um arquivo Excel com os blocos desta aba (como estão na tela), os investimentos da Eng. Produto e da Eng. Processo e os custos logísticos do PCP (como estão salvos)."
            >
              {exportando ? 'Gerando Excel…' : 'Exportar Excel'}
            </Botao>
          )}
          <BotaoSugerirComIa
            avId={av.id}
            secao="custo"
            podeEditar={podeEditarAreaDaAv(meuPerfil, av.membros.custo?.id, 'custo')}
            aoReceber={(dados) => setSugestoes({ pedido: Date.now(), dados })}
          />
        </div>
      </div>
      {erroExportar && <MensagemErro mensagem={erroExportar} />}
      {sugestoes && (
        <PainelDeSugestoes
          key={sugestoes.pedido}
          sugestoes={sugestoes.dados}
          descrever={(item) => {
            if (item.tipo === 'material') {
              const m = item.sugestao;
              const quantidade = [m.qtdeBruta !== null && `bruta ${textoDoNumero(m.qtdeBruta)}`, m.qtdeNet !== null && `líquida ${textoDoNumero(m.qtdeNet)}`, m.unidadeMedida]
                .filter(Boolean)
                .join(' ');
              return {
                alvo: ROTULO_SECAO_CUSTO_MATERIAL[m.secao],
                valor: [m.codigoItem, m.descricao, quantidade].filter(Boolean).join(' · '),
              };
            }
            if (item.tipo === 'taxas') {
              const t = item.sugestao;
              const taxas = [
                t.taxaMod !== null && `MOD R$ ${formatarNumeroBr(t.taxaMod, 2, { minimas: CASAS_MINIMAS_MOEDA })}`,
                t.taxaMoi !== null && `MOI R$ ${formatarNumeroBr(t.taxaMoi, 2, { minimas: CASAS_MINIMAS_MOEDA })}`,
                t.taxaGgf !== null && `GGF R$ ${formatarNumeroBr(t.taxaGgf, 2, { minimas: CASAS_MINIMAS_MOEDA })}`,
              ].filter(Boolean);
              return {
                alvo: `Taxas · ${[t.processo, t.maquina].filter(Boolean).join(' · ')}`,
                valor: `${taxas.join(' · ')} (só as taxas vazias da linha são preenchidas)`,
              };
            }
            return { alvo: '', valor: '' };
          }}
          aoAceitar={(itens) => aceitarSugestoes(itens)}
          aoFechar={() => setSugestoes(null)}
        />
      )}
      <SecaoAv estado={estadosBlocos[0]} tom="azul" className="flex flex-col gap-4 p-5">
        <CabecalhoDaSecao
          titulo="Condições"
          ajuda="Condições comerciais que afetam o custo final da proposta."
          aoLimpar={() => {
            setIncoterm('');
            setObservacoes('');
          }}
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Selecao
            rotulo="Incoterm"
            ajuda="Regra internacional de frete que define quem paga transporte, seguro e risco até a entrega (EXW, FOB, CIF, DAP…). Muda o custo que entra na proposta."
            value={incoterm}
            onChange={(e) => setIncoterm(e.target.value as IncotermDTO | '')}
            opcoes={[{ valor: '', rotulo: '— não definido —' }, ...INCOTERMS.map((i) => ({ valor: i, rotulo: i }))]}
          />
        </div>
        <AreaTexto
          rotulo="Observações"
          ajuda="Hipóteses e informações que explicam os números do mapa: cotação de matéria-prima usada, câmbio, rendimento, sucata considerada."
          value={observacoes} onChange={(e) => setObservacoes(e.target.value)} />
      </SecaoAv>

      {SECOES_CUSTO_MATERIAL.map((secaoAtual) => (
        <SecaoAv estado={blocoDaSecao(secaoAtual)} tom={TOM_MATERIAL[secaoAtual]} key={secaoAtual} className="p-5">
          <TabelaDeMateriais
            acoes={
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Botao
                    tamanho="sm"
                    icone={Network}
                    disabled={itensDaEstrutura[secaoAtual].length === 0}
                    title={
                      itensDaEstrutura[secaoAtual].length === 0
                        ? `A Eng. Produto ainda não salvou ${ROTULO_ITENS_DA_ESTRUTURA[secaoAtual]} na estrutura do produto`
                        : 'Traz cada item da estrutura do produto numa linha, na ordem da árvore (o componente e, logo abaixo, a matéria-prima dele), com a quantidade de cada um. Linhas que já existem mantêm o custo digitado.'
                    }
                    onClick={() => {
                      setPorSecao[secaoAtual]((atual) => mesclarComponentes(atual, itensDaEstrutura[secaoAtual]));
                      setAvisoPorSecao((atual) => ({
                        ...atual,
                        [secaoAtual]: `${itensDaEstrutura[secaoAtual].length} ${ROTULO_ITENS_DA_ESTRUTURA[secaoAtual]} da estrutura do produto trazidos. Salve o mapa para gravar.`,
                      }));
                    }}
                  >
                    Trazer da Estrutura do produto
                  </Botao>
                </div>
                {avisoPorSecao[secaoAtual] && <p className="text-xs text-texto-secundario">{avisoPorSecao[secaoAtual]}</p>}
                <SeloSugerido origem={seloDaTabela(totaisPorSecao[secaoAtual], sugeridas)} />
              </div>
            }
            aoLimpar={() => setPorSecao[secaoAtual]([])}
            aoSairDoCustoUnitario={oferecerCustoNasIguais}
            aoCalcular={() => setPorSecao[secaoAtual]((atual) => atual.map(calcularCustoTotal))}
            titulo={ROTULO_SECAO_CUSTO_MATERIAL[secaoAtual]}
            idCatalogo={`av-catalogo-materiais-${secaoAtual}`}
            catalogo={catalogoPorSecao[secaoAtual]}
            linhas={totaisPorSecao[secaoAtual]}
            grupos={grupos}
            semTotal={av.composicao === 'multiplo'}
            aoAdicionar={(grupo) =>
              setPorSecao[secaoAtual]((atual) => [...atual, novaLinhaMaterial(chaveLocal(), grupo)])
            }
            aoRemover={(chave) =>
              setPorSecao[secaoAtual]((atual) => atual.filter((linha) => linha.chave !== chave))
            }
            aoMudar={(chave, campo, valor) =>
              setPorSecao[secaoAtual]((atual) =>
                atual.map((linha) => {
                  if (linha.chave !== chave) return linha;
                  const atualizada = { ...linha, [campo]: valor };
                  // Escolher uma descrição do catálogo já preenche o código correspondente.
                  if (campo === 'descricao') {
                    const encontrado = catalogoPorSecao[secaoAtual].find(
                      (item) => item.descricao === valor,
                    );
                    if (encontrado) atualizada.codigoItem = encontrado.codigo;
                  }
                  return atualizada;
                }),
              )
            }
          />
        </SecaoAv>
      ))}

      <SecaoAv estado={estadosBlocos[4]} tom="ciano" className="p-5">
        <TabelaDeProcesso
          aoLimpar={() => setProcesso([])}
          aoCalcular={() => setProcesso((atual) => atual.map(calcularLinhaProcesso))}
          linhas={processo}
          operacoes={operacoes}
          maquinas={maquinas}
          acoes={
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Botao
                  tamanho="sm"
                  icone={ListOrdered}
                  disabled={operacoesDiretas.length === 0}
                  title={
                    operacoesDiretas.length === 0
                      ? operacoesDaEngenharia.length === 0
                        ? 'A Eng. Processo ainda não salvou operações'
                        : 'Todas as operações da Eng. Processo são indiretas (rateio)'
                      : undefined
                  }
                  onClick={() => {
                    setProcesso((atual) =>
                      aplicarOperacoes(atual, operacoesDaEngenharia, conjunto ? quantidadesPorBloco(estrutura) : null),
                    );
                    setAvisoImportacao(
                      `${operacoesDiretas.length} operações da Eng. Processo trazidas. Salve o mapa para gravar.`,
                    );
                  }}
                >
                  Trazer operações da Eng. Processo
                </Botao>
              </div>
              <BarraDeTemplates
                tipo="custo_processo"
                // O modelo vale para qualquer AV: a peça e a quantidade desta não vão junto.
                itens={() => paraItensProcesso(processo).map((item) => ({ ...item, bloco: undefined, quantidade: undefined }))}
                aoCarregar={(itens) =>
                  setProcesso(paraLinhasProcesso(
                      av,
                      itens.map((item) => ({ id: chaveLocal(), ...item, bloco: BLOCO_PROCESSO_RAIZ, quantidade: 1 })),
                    ),
                  )
                }
              />
              {avisoImportacao && <p className="text-xs text-texto-secundario">{avisoImportacao}</p>}
              <SeloSugerido origem={seloDaTabela(processo, sugeridas)} />
            </div>
          }
          grupos={conjunto ? grupos : []}
          aoAdicionar={(grupo) => setProcesso((atual) => [...atual, novaLinhaProcesso(chaveLocal(), grupo)])}
          aoRemover={(chave) => setProcesso((atual) => atual.filter((linha) => linha.chave !== chave))}
          aoMudar={(chave, campo, valor) =>
            setProcesso((atual) =>
              atual.map((linha) => (linha.chave === chave ? alterarLinhaProcesso(linha, campo, valor) : linha)),
            )
          }
        />
      </SecaoAv>

      {grupos.length > 0 && (
        <SecaoAv tom="azul" className="p-5">
          <CustosPorGrupo av={av} linhas={custosDosGrupos} />
        </SecaoAv>
      )}

      <ModalAplicarCustoNasIguais
        proposta={propostaDeCusto}
        aoAplicar={aplicarPropostaDeCusto}
        aoFechar={() => setPropostaDeCusto(null)}
      />

      <div className="flex items-center justify-between">
        {/* Em múltiplos itens não há total geral: cada item tem o seu custo, na tabela acima. */}
        {av.composicao === 'multiplo' ? (
          <span />
        ) : (
          <p className="text-sm">
            Total geral: <span className="font-semibold">{formatarMoeda(totalGeral)}</span>
          </p>
        )}
        <ErroDaAba erro={erroSalvar} />
      </div>
    </form>
  );
}
