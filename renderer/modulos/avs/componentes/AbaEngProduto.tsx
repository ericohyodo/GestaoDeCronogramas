'use client';

import { FolderOpen, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  type AvDetalheDTO,
  type AvResumoDTO,
  type ClassificacaoInvestimentoDTO,
  type InvestimentoEntrada,
  MATERIAIS_PRINCIPAIS,
  PROCESSOS_PRINCIPAIS,
  type PropostaDesignDTO,
  type SecaoProdutoDTO,
} from '@contratos/avs.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { AreaTexto, Selecao } from '@/compartilhado/ui/Campos';
import { CampoNumero } from '@/compartilhado/ui/CampoNumero';
import { BotaoIcone } from '@/compartilhado/ui/Botao';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { PainelVidro } from '@/compartilhado/ui/PainelVidro';
import { ITENS_CHECKLIST_PRODUTO } from '../rotulos';
import { AnexosGaleria } from './AnexosGaleria';
import { ItensSimilares } from './ItensSimilares';
import { ClonarDeAv } from './ClonarDeAv';
import {
  ArvoreDeEstrutura,
  chavesDoRamo,
  estruturaDeDto,
  estruturaParaEnvio,
  type NoEditavel,
} from './ArvoreDeEstrutura';
import {
  novaLinhaInvestimento,
  semValor,
  TabelaDeInvestimentos,
  type LinhaInvestimentoEditavel,
} from './TabelaDeInvestimentos';
import { CLASSE_CELULA_EDITAVEL } from './TabelaDeMateriais';
import { useAlteracoes, useRegistrarAba, ErroDaAba } from './alteracoes-da-aba';
import { Ajuda } from '@/compartilhado/ui/Ajuda';
import { estadosDosBlocos, investimentosCompletos, preenchido, todosPreenchidos } from '../blocos';
import { CabecalhoDaSecao, SecaoAv, ProgressoDaAba } from './SecaoAv';
import { BlocoEmbalagem, embalagemCompleta } from './BlocoEmbalagem';
import { PropostaDeDesign, propostaLiberada } from './PropostaDeDesign';
import { AceiteDoDesenho } from './AceiteDoDesenho';
import { podeEditarAreaDaAv } from '../store/use-meu-perfil-av';
import { useMeuPerfilAv } from '../store/use-meu-perfil-av';
import { TIPOS_NO_ESTRUTURA } from '@contratos/avs.contrato';
import { PainelDeVerificacao } from './PainelDeVerificacao';
import type { CampoDeTextoSugerivelDTO, SugestoesSecaoAvDTO } from '@contratos/ia.contrato';
import { BotaoSugerirComIa } from './sugestoes/BotaoSugerirComIa';
import { PainelDeSugestoes } from './sugestoes/PainelDeSugestoes';
import { SeloSugerido } from './sugestoes/SeloSugerido';
import { aceitarTexto, estruturaDaSugestao, type ItemDeSugestao, rotuloDaOrigem, textoDoNumero } from '../sugestoes/mesclar';
import { ROTULO_DO_TIPO } from './ModalDoItemDaEstrutura';

/** Rótulo de cada campo de texto que a IA pode sugerir (painel de sugestões). */
const ROTULO_DO_CAMPO: Record<CampoDeTextoSugerivelDTO, string> = {
  escopoTecnico: 'Escopo técnico',
  riscosProjeto: 'Riscos do projeto',
  premissasProjeto: 'Premissas do projeto',
  restricoesProjeto: 'Restrições e barreiras',
};

/** O bloco de estrutura inclui tudo menos embalagem (que tem bloco próprio). */
const TIPOS_DOS_MATERIAIS = TIPOS_NO_ESTRUTURA.filter((tipo) => tipo !== 'embalagem');

let contador = 0;
const chaveLocal = () => `local-${Date.now()}-${contador++}`;

type ChaveChecklist = (typeof ITENS_CHECKLIST_PRODUTO)[number]['chave'];
type Checklist = Record<
  `${ChaveChecklist}Existente` | `${ChaveChecklist}Disponivel` | `${ChaveChecklist}NaoAplica`,
  boolean
>;
type Links = Record<`${ChaveChecklist}Link`, string>;

const CATALOGO_PADRAO: { descricao: string; classificacao: ClassificacaoInvestimentoDTO }[] = [
  { descricao: 'Projeto do Produto', classificacao: 'suporte_desenvolvimento' },
  { descricao: 'Análises Virtuais', classificacao: 'suporte_desenvolvimento' },
  { descricao: 'Testes de Projeto', classificacao: 'suporte_desenvolvimento' },
  { descricao: 'Ferramental de Protótipo', classificacao: 'sup_des_ou_cliente' },
  { descricao: 'Protótipos', classificacao: 'suporte_desenvolvimento' },
  { descricao: 'Montagem e Análise de Protótipos', classificacao: 'suporte_desenvolvimento' },
  { descricao: 'Meios de Validação', classificacao: 'capex' },
  { descricao: 'Testes de Protótipo', classificacao: 'suporte_desenvolvimento' },
  { descricao: 'Corrida Piloto - Materiais', classificacao: 'suporte_desenvolvimento' },
  { descricao: 'Ferramental/Dispositivos de Cliente', classificacao: 'cliente' },
  { descricao: 'Embalagem de Propriedade do Cliente', classificacao: 'cliente' },
  { descricao: 'Engenharia Produto/CAD/Teste (h)', classificacao: 'suporte_desenvolvimento' },
  { descricao: 'Viagens', classificacao: 'suporte_desenvolvimento' },
  { descricao: 'Envios de Amostras', classificacao: 'suporte_desenvolvimento' },
  { descricao: 'Treinamentos', classificacao: 'suporte_desenvolvimento' },
];

function checklistInicial(secao: SecaoProdutoDTO | null): Checklist {
  const resultado = {} as Checklist;
  for (const { chave } of ITENS_CHECKLIST_PRODUTO) {
    resultado[`${chave}Existente`] = secao?.[`${chave}Existente` as keyof SecaoProdutoDTO] === true;
    resultado[`${chave}Disponivel`] = secao?.[`${chave}Disponivel` as keyof SecaoProdutoDTO] === true;
    resultado[`${chave}NaoAplica`] = secao?.[`${chave}NaoAplica` as keyof SecaoProdutoDTO] === true;
  }
  return resultado;
}

function linksIniciais(secao: SecaoProdutoDTO | null): Links {
  const resultado = {} as Links;
  for (const { chave } of ITENS_CHECKLIST_PRODUTO) {
    const valor = secao?.[`${chave}Link` as keyof SecaoProdutoDTO];
    resultado[`${chave}Link`] = typeof valor === 'string' ? valor : '';
  }
  return resultado;
}

function linhasIniciais(secao: SecaoProdutoDTO | null): LinhaInvestimentoEditavel[] {
  if (secao && secao.investimentos.length > 0) {
    return secao.investimentos.map((item) => ({
      chave: item.id,
      descricao: item.descricao,
      classificacao: item.classificacao ?? '',
      valor: item.valor != null ? String(item.valor) : '',
    }));
  }
  // Primeira vez que a seção é aberta: pré-preenche com o catálogo da planilha da Ferkoda.
  return CATALOGO_PADRAO.map((item) => novaLinhaInvestimento(chaveLocal(), item.descricao, item.classificacao));
}

function paraNumeroOuNull(texto: string): number | null {
  const limpo = texto.trim();
  return limpo ? Number(limpo) : null;
}

/** O estado inicial só é recalculado ao montar: depende de `AvDetalhe` estar montado com
 * `key={av.id}` lá em cima (ver `pagina-detalhe-av.tsx`) pra reiniciar o formulário ao trocar de AV. */
export function AbaEngProduto({ av }: { av: AvDetalheDTO }) {
  const [carregando, setCarregando] = useState(true);
  const [erroCarregamento, setErroCarregamento] = useState<string | null>(null);

  const [checklist, setChecklist] = useState<Checklist>(() => checklistInicial(null));
  const [links, setLinks] = useState<Links>(() => linksIniciais(null));
  const [erroLink, setErroLink] = useState<string | null>(null);
  const [escopoTecnico, setEscopoTecnico] = useState('');
  const [riscosProjeto, setRiscosProjeto] = useState('');
  const [premissasProjeto, setPremissasProjeto] = useState('');
  const [recursosProjeto, setRecursosProjeto] = useState('');
  const [restricoesProjeto, setRestricoesProjeto] = useState('');
  const [infoComplementar, setInfoComplementar] = useState('');
  const [prazoPrototipoDias, setPrazoPrototipoDias] = useState('');
  const [complexidade, setComplexidade] = useState('');
  const [materialPrincipal, setMaterialPrincipal] = useState('');
  const [processoPrincipal, setProcessoPrincipal] = useState('');
  const [itemSimilar, setItemSimilar] = useState(false);
  const [itensSimilares, setItensSimilares] = useState<string[]>([]);
  const [investimentos, setInvestimentos] = useState<LinhaInvestimentoEditavel[]>([]);
  const [estrutura, setEstrutura] = useState<NoEditavel[]>([]);
  // Bloco Embalagem: parte da estrutura, com responsável e gravação próprios.
  const [embalagens, setEmbalagens] = useState<NoEditavel[]>([]);
  // Estrutura como está gravada (ids reais): é onde a embalagem pode entrar. Atualiza ao carregar e a cada
  // salvamento, para o item novo aparecer no "Entra em" logo depois de salvar a aba.
  const [estruturaGravada, setEstruturaGravada] = useState<NoEditavel[]>([]);
  const meuPerfil = useMeuPerfilAv((estado) => estado.perfil);
  const responsavelEmbalagem = av.membros.embalagem ?? av.membros.produto ?? null;
  const podeEditarEmbalagem =
    !!meuPerfil &&
    meuPerfil.papelAv !== 'visualizador' &&
    (meuPerfil.administrador || meuPerfil.usuarioId === responsavelEmbalagem?.id);

  const [erroSalvar, setErroSalvar] = useState<unknown>(null);
  // Anexos já gravados na seção (o bloco de anexos conta como completo com ao menos um).
  const [qtdAnexos, setQtdAnexos] = useState(0);
  /** Anexos da aba Comercial (desenho do cliente): sem eles, não há o que aceitar. */
  const [qtdDesenhosDoCliente, setQtdDesenhosDoCliente] = useState(0);
  // Proposta Ferkoda de design (gravação própria; a liberação depende da aprovação do Comercial).
  const [proposta, setProposta] = useState<PropostaDesignDTO | null>(null);
  // Versão lida ao abrir a aba (gravação otimista); avança a cada salvamento bem-sucedido.
  const [versao, setVersao] = useState<number | null>(null);
  // "Sugerir com IA": resposta no painel e o que foi aceito e ainda não gravado (selo sob o campo).
  const [sugestoes, setSugestoes] = useState<{ pedido: number; dados: SugestoesSecaoAvDTO } | null>(null);
  const [sugeridos, setSugeridos] = useState<ReadonlyMap<CampoDeTextoSugerivelDTO | 'estrutura', string>>(new Map());
  const [avisoSugestao, setAvisoSugestao] = useState<string | null>(null);

  /** Preenche o formulário com uma seção (a desta AV ao abrir, ou a de outra AV ao clonar). */
  const aplicarSecao = (secao: SecaoProdutoDTO) => {
        setChecklist(checklistInicial(secao));
        setLinks(linksIniciais(secao));
        setEscopoTecnico(secao.escopoTecnico ?? '');
        setRiscosProjeto(secao.riscosProjeto ?? '');
        setPremissasProjeto(secao.premissasProjeto ?? '');
        setRecursosProjeto(secao.recursosProjeto ?? '');
        setRestricoesProjeto(secao.restricoesProjeto ?? '');
        setInfoComplementar(secao.infoComplementar ?? '');
        setPrazoPrototipoDias(secao.prazoPrototipoDias != null ? String(secao.prazoPrototipoDias) : '');
        setComplexidade(secao.complexidade ?? '');
        setMaterialPrincipal(secao.materialPrincipal ?? '');
        setProcessoPrincipal(secao.processoPrincipal ?? '');
        setItemSimilar(secao.itemSimilar === true);
        setItensSimilares(secao.itensSimilares);
        setInvestimentos(linhasIniciais(secao));
        const nos = estruturaDeDto(secao.estrutura);
        setEstrutura(nos.filter((no) => no.tipo !== 'embalagem'));
        setEstruturaGravada(nos.filter((no) => no.tipo !== 'embalagem'));
        setEmbalagens(nos.filter((no) => no.tipo === 'embalagem'));
  };

  // Recarrega a galeria de anexos depois de copiar os desenhos de outra AV.
  const [versaoDaGaleria, setVersaoDaGaleria] = useState(0);

  /** Clonar de AV anterior: substitui o formulário e copia os desenhos (anexos) da AV escolhida. */
  const clonarDe = async (origem: AvResumoDTO) => {
    const secao = await clienteDesktop.avs.obterSecaoProduto(origem.id);
    aplicarSecao(secao);
    // O conteúdo agora é o da AV clonada: sugestões pedidas antes e selos não valem mais.
    setSugestoes(null);
    setSugeridos(new Map());
    setAvisoSugestao(null);
    await clienteDesktop.avs.copiarAnexosDeOutraAv({ avIdDestino: av.id, avIdOrigem: origem.id, secao: 'produto' });
    setVersaoDaGaleria((atual) => atual + 1);
  };

  useEffect(() => {
    clienteDesktop.avs
      .obterPropostaDesign(av.id)
      .then(setProposta)
      // Sem a proposta (falha de leitura), a aba segue como "sem proposta"; o servidor confere ao liberar.
      .catch(() =>
        setProposta({
          haProposta: false,
          justificativa: null,
          status: 'rascunho',
          enviadaEm: null,
          enviadaPorNome: null,
          decididaEm: null,
          decididaPorNome: null,
          motivoReprovacao: null,
          desenhoAceito: false,
          desenhoAceitoEm: null,
          desenhoAceitoPorNome: null,
        }),
      );
    clienteDesktop.avs
      .obterSecaoProduto(av.id)
      .then((secao) => {
        setVersao(secao.versao);
        aplicarSecao(secao);
      })
      .catch((falha: unknown) => setErroCarregamento(mensagemDeErro(falha)))
      .finally(() => setCarregando(false));
  }, [av.id]);

  const { sujo, marcarLimpo } = useAlteracoes({ checklist, links, escopoTecnico, riscosProjeto, premissasProjeto, recursosProjeto, restricoesProjeto, infoComplementar, prazoPrototipoDias, complexidade, materialPrincipal, processoPrincipal, itemSimilar, itensSimilares, investimentos, estrutura, proposta: proposta && { marcada: proposta.haProposta, texto: proposta.justificativa ?? '', aceito: proposta.desenhoAceito } }, !carregando && proposta !== null);

  /**
   * Aceite de sugestões: textos só nos campos vazios; a estrutura só se ainda não houver nenhum item (as
   * embalagens sugeridas ficam de fora, são do bloco Embalagem). Nada é gravado até o Salvar.
   * @param itens itens aceitos no painel
   */
  const aceitarSugestoes = (itens: ItemDeSugestao[]) => {
    const setters: Record<CampoDeTextoSugerivelDTO, (mudar: (atual: string) => string) => void> = {
      escopoTecnico: setEscopoTecnico,
      riscosProjeto: setRiscosProjeto,
      premissasProjeto: setPremissasProjeto,
      restricoesProjeto: setRestricoesProjeto,
    };
    const valores: Record<CampoDeTextoSugerivelDTO, string> = {
      escopoTecnico,
      riscosProjeto,
      premissasProjeto,
      restricoesProjeto,
    };
    const novos = new Map(sugeridos);
    for (const item of itens) {
      if (item.tipo === 'texto') {
        const { campo, valor } = item.sugestao;
        // Digitado depois de pedir a sugestão: o texto da pessoa fica.
        if (valores[campo].trim()) continue;
        setters[campo]((atual) => aceitarTexto(atual, valor));
        novos.set(campo, rotuloDaOrigem(item.sugestao.origem));
      } else if (item.tipo === 'estrutura') {
        if (estrutura.length > 0) {
          setAvisoSugestao('A estrutura já tem itens: a estrutura sugerida não foi aplicada (limpe a estrutura antes, se quiser usá-la).');
          continue;
        }
        setEstrutura(estruturaDaSugestao(item.sugestao.itens, chaveLocal));
        novos.set('estrutura', rotuloDaOrigem(item.sugestao.origem));
      }
    }
    setSugeridos(novos);
  };

  const salvar = async (): Promise<boolean> => {
    setErroSalvar(null);
    try {
      const itensInvestimento: InvestimentoEntrada[] = investimentos
        .filter((linha) => linha.descricao.trim())
        .map((linha) => ({
          descricao: linha.descricao,
          classificacao: linha.classificacao || null,
          valor: paraNumeroOuNull(linha.valor),
        }));

      const salva = await clienteDesktop.avs.salvarSecaoProduto({
        avId: av.id,
        versaoEsperada: versao,
        ...checklist,
        ...links,
        escopoTecnico: escopoTecnico || null,
        riscosProjeto: riscosProjeto || null,
        premissasProjeto: premissasProjeto || null,
        recursosProjeto: recursosProjeto || null,
        restricoesProjeto: restricoesProjeto || null,
        infoComplementar: infoComplementar || null,
        prazoPrototipoDias: paraNumeroOuNull(prazoPrototipoDias),
        complexidade: complexidade || null,
        materialPrincipal: materialPrincipal || null,
        processoPrincipal: processoPrincipal || null,
        itemSimilar,
        itensSimilares: itemSimilar ? itensSimilares.map((item) => item.trim()).filter(Boolean) : [],
        investimentos: itensInvestimento,
        estrutura: estruturaParaEnvio(estrutura),
      });
      setVersao(salva.versao);
      setEstruturaGravada(estruturaDeDto(salva.estrutura).filter((no) => no.tipo !== 'embalagem'));
      setSugeridos(new Map());
      setAvisoSugestao(null);
      if (proposta && proposta.status !== 'pendente') {
        setProposta(
          await clienteDesktop.avs.salvarPropostaDesign({
            avId: av.id,
            haProposta: proposta.haProposta,
            justificativa: proposta.justificativa,
            desenhoAceito: proposta.desenhoAceito,
          }),
        );
      }
      marcarLimpo();
      return true;
    } catch (falha) {
      setErroSalvar(falha);
      return false;
    }
  };

  // A embalagem é obrigatória para liberar o Produto (outro responsável pode estar devendo só ela).
  const pendenciasParaLiberar = () => [
    ...(embalagens.length > 0 && embalagens.every(embalagemCompleta)
      ? []
      : [`a embalagem (responsável: ${responsavelEmbalagem?.nome ?? 'ninguém designado'})`]),
    ...(propostaLiberada(proposta) ? [] : ['a aprovação da proposta Ferkoda de design pelo Comercial']),
  ];
  useRegistrarAba({ sujo, salvar, pendenciasParaLiberar });

  const procurarArquivo = async (chave: ChaveChecklist) => {
    setErroLink(null);
    try {
      const caminho = await clienteDesktop.avs.selecionarCaminho();
      if (caminho) setLinks((atual) => ({ ...atual, [`${chave}Link`]: caminho }));
    } catch (falha) {
      setErroLink(mensagemDeErro(falha));
    }
  };

  const abrirLink = async (caminho: string) => {
    if (!caminho.trim()) return;
    setErroLink(null);
    try {
      await clienteDesktop.avs.abrirCaminho(caminho);
    } catch (falha) {
      setErroLink(mensagemDeErro(falha));
    }
  };

  if (carregando) return <PainelVidro className="p-5 text-sm text-texto-secundario">Carregando…</PainelVidro>;
  if (erroCarregamento) return <MensagemErro mensagem={erroCarregamento} />;

  // Liberação fracionada: Dados de entrada → Desenhos (cliente, Ferkoda e proposta) → Estrutura → Embalagem → Riscos e premissas → Investimentos.
  // Dados de entrada: cada item precisa ser "visto" (Existente, Disponível ou N/A); Disponível pede o link.
  const pendenciasDadosDeEntrada = [
    ...ITENS_CHECKLIST_PRODUTO.flatMap(({ chave, rotulo }) => {
      if (checklist[`${chave}NaoAplica`]) return [];
      if (!checklist[`${chave}Existente`] && !checklist[`${chave}Disponivel`]) return [`marcar ${rotulo}`];
      if (checklist[`${chave}Disponivel`] && !preenchido(links[`${chave}Link`])) return [`link de ${rotulo}`];
      return [];
    }),
    ...(preenchido(escopoTecnico) ? [] : ['escopo técnico']),
  ];
  const estadosBlocos = estadosDosBlocos([
    pendenciasDadosDeEntrada.length === 0,
    // Desenho Ferkoda anexado ou desenho do cliente aceito como veio (e a proposta, se houver, aprovada).
    (qtdAnexos > 0 || proposta?.desenhoAceito === true) && propostaLiberada(proposta),
    estrutura.length > 0,
    embalagens.length > 0 && embalagens.every(embalagemCompleta),
    todosPreenchidos(riscosProjeto, premissasProjeto, recursosProjeto, restricoesProjeto, prazoPrototipoDias, complexidade),
    investimentosCompletos(investimentos),
  ]);

  return (
    <form
      onSubmit={(evento) => {
        evento.preventDefault();
        void salvar();
      }}
      className="flex flex-col gap-5">
      <PainelDeVerificacao avId={av.id} secao="produto" versaoSalva={versao} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ProgressoDaAba estados={estadosBlocos} rotulos={['Dados de entrada', 'Desenhos', 'Estrutura', 'Embalagem', 'Riscos e premissas', 'Investimentos']} />
        <div className="flex flex-wrap items-start gap-2">
          <BotaoSugerirComIa
            avId={av.id}
            secao="produto"
            podeEditar={podeEditarAreaDaAv(meuPerfil, av.membros.produto?.id, 'produto')}
            aoReceber={(dados) => setSugestoes({ pedido: Date.now(), dados })}
          />
          <ClonarDeAv
            avAtualId={av.id}
            aba="Produto"
            oQueCopia="Copia a estrutura do produto, os textos e o checklist, os investimentos e os desenhos anexados. Os desenhos são copiados na hora (os que esta AV já tem continuam)."
            aoClonar={clonarDe}
          />
        </div>
      </div>
      {sugestoes && (
        <PainelDeSugestoes
          key={sugestoes.pedido}
          sugestoes={sugestoes.dados}
          descrever={(item) => {
            if (item.tipo === 'texto') return { alvo: ROTULO_DO_CAMPO[item.sugestao.campo], valor: item.sugestao.valor };
            if (item.tipo === 'estrutura') {
              return {
                alvo: 'Estrutura do produto',
                valor: item.sugestao.itens
                  .map((no) => {
                    const quantidade = no.quantidade !== null ? ` (${textoDoNumero(no.quantidade)} ${no.unidade ?? ''})`.replace(' )', ')') : '';
                    return `${no.pai !== null ? '   ' : ''}${ROTULO_DO_TIPO[no.tipo]}: ${[no.codigo, no.descricao].filter(Boolean).join(' · ')}${quantidade}`;
                  })
                  .join('\n'),
              };
            }
            return { alvo: '', valor: '' };
          }}
          aoAceitar={(itens) => aceitarSugestoes(itens)}
          aoFechar={() => setSugestoes(null)}
        />
      )}
      {avisoSugestao && <p className="text-xs text-texto-secundario">{avisoSugestao}</p>}
      <SecaoAv estado={estadosBlocos[0]} tom="azul" className="flex flex-col gap-3 p-5">
        <CabecalhoDaSecao
          titulo="Dados de Entrada Técnica"
          ajuda="Levantamento do que já existe de informação técnica sobre o item. Para cada linha: marque 'Existente' se o documento existe, 'Disponível' se a engenharia já tem acesso a ele, e informe onde ficam as evidências (pasta de rede ou link). A lupa busca o arquivo no computador; a pasta abre o local informado."
          aoLimpar={() => {
            setChecklist(checklistInicial(null));
            setLinks(linksIniciais(null));
            setEscopoTecnico('');
          }}
        />
        {erroLink && <MensagemErro mensagem={erroLink} aoFechar={() => setErroLink(null)} />}
        {pendenciasDadosDeEntrada.length > 0 && (
          <p className="text-xs text-texto-secundario">
            Para completar este bloco, falta: {pendenciasDadosDeEntrada.join('; ')}. Marque N/A nos itens que não se
            aplicam.
          </p>
        )}
        <div className="flex flex-col gap-2">
          {ITENS_CHECKLIST_PRODUTO.map(({ chave, rotulo, ajuda }) => (
            <div
              key={chave}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-borda/60 px-3 py-2"
            >
              <span
                className={`flex items-center gap-1.5 text-sm ${checklist[`${chave}NaoAplica`] ? 'text-texto-sutil line-through' : ''}`}
              >
                {rotulo}
                <Ajuda texto={ajuda} />
              </span>
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-4 text-xs text-texto-secundario">
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      className="size-4 accent-primaria"
                      checked={checklist[`${chave}Existente`]}
                      onChange={(e) =>
                        setChecklist((atual) => ({
                          ...atual,
                          [`${chave}Existente`]: e.target.checked,
                          ...(e.target.checked ? { [`${chave}NaoAplica`]: false } : {}),
                        }))
                      }
                    />
                    Existente
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      className="size-4 accent-primaria"
                      checked={checklist[`${chave}Disponivel`]}
                      onChange={(e) =>
                        setChecklist((atual) => ({
                          ...atual,
                          [`${chave}Disponivel`]: e.target.checked,
                          ...(e.target.checked ? { [`${chave}NaoAplica`]: false } : {}),
                        }))
                      }
                    />
                    Disponível
                  </label>
                  <label className="flex items-center gap-1.5" title="Item visto, mas não se aplica a esta AV">
                    <input
                      type="checkbox"
                      className="size-4 accent-primaria"
                      checked={checklist[`${chave}NaoAplica`]}
                      onChange={(e) =>
                        setChecklist((atual) => ({
                          ...atual,
                          [`${chave}NaoAplica`]: e.target.checked,
                          ...(e.target.checked ? { [`${chave}Existente`]: false, [`${chave}Disponivel`]: false } : {}),
                        }))
                      }
                    />
                    N/A
                  </label>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    className={`${CLASSE_CELULA_EDITAVEL} w-56`}
                    value={links[`${chave}Link`]}
                    onChange={(e) => setLinks((atual) => ({ ...atual, [`${chave}Link`]: e.target.value }))}
                    placeholder={checklist[`${chave}NaoAplica`] ? 'Não se aplica' : 'Pasta de evidências ou link'}
                    disabled={checklist[`${chave}NaoAplica`]}
                  />
                  <BotaoIcone
                    icone={Search}
                    rotulo={`Procurar arquivo de ${rotulo}`}
                    onClick={() => void procurarArquivo(chave)}
                  />
                  <BotaoIcone
                    icone={FolderOpen}
                    rotulo={`Abrir evidências de ${rotulo}`}
                    onClick={() => void abrirLink(links[`${chave}Link`])}
                    disabled={!links[`${chave}Link`].trim()}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
        <AreaTexto
          rotulo="Escopo Técnico considerado para Cotação"
          ajuda="Resumo do que está incluído (e do que não está) no preço cotado: o que a Engenharia vai desenvolver, testar e entregar."
          value={escopoTecnico}
          onChange={(e) => setEscopoTecnico(e.target.value)}
        />
        <SeloSugerido origem={sugeridos.get('escopoTecnico')} />
      </SecaoAv>

      <SecaoAv estado={estadosBlocos[1]} tom="verde" className="flex flex-col gap-5 p-5">
        {/* Em cima o desenho que o cliente mandou (aba Comercial), embaixo a versão Ferkoda e a justificativa. */}
        <AnexosGaleria
          avId={av.id}
          secao="comercial"
          titulo="Desenho do cliente (aba Comercial)"
          somenteLeitura
          aoMudarQuantidade={setQtdDesenhosDoCliente}
          textoVazio="O Comercial ainda não anexou o desenho do cliente."
          ajuda="Desenho recebido do cliente, anexado na aba Comercial. Só para consulta aqui."
        />
        {proposta && (
          <AceiteDoDesenho
            proposta={proposta}
            podeEditar={podeEditarAreaDaAv(meuPerfil, av.membros.produto?.id, 'produto')}
            qtdDesenhosDoCliente={qtdDesenhosDoCliente}
            // Exclusivo com a proposta: aceitar desmarca a proposta (o texto da justificativa fica guardado).
            aoMudar={(aceito) =>
              setProposta((atual) =>
                atual && {
                  ...atual,
                  desenhoAceito: aceito,
                  haProposta: aceito ? false : atual.haProposta,
                  desenhoAceitoEm: aceito ? atual.desenhoAceitoEm : null,
                  desenhoAceitoPorNome: aceito ? atual.desenhoAceitoPorNome : null,
                },
              )
            }
          />
        )}
        <AnexosGaleria
          key={versaoDaGaleria}
          aoMudarQuantidade={setQtdAnexos}
          avId={av.id}
          secao="produto"
          titulo="Desenho Ferkoda"
          ajuda="A versão Ferkoda do desenho (e fotos ou PDFs que ajudam a entender o produto). Se ela altera o desenho do cliente, marque abaixo e justifique: a AV só segue com a aprovação do Comercial. Aceita PDF, JPG, JPEG, TIFF, PNG e BMP."
        />
        {proposta && (
          <PropostaDeDesign
            avId={av.id}
            proposta={proposta}
            // Marcar a proposta derruba o aceite do desenho do cliente (são exclusivos).
            aoMudar={(nova) =>
              setProposta(nova.haProposta ? { ...nova, desenhoAceito: false, desenhoAceitoEm: null, desenhoAceitoPorNome: null } : nova)
            }
            podeEditar={podeEditarAreaDaAv(meuPerfil, av.membros.produto?.id, 'produto')}
            podeDecidir={podeEditarAreaDaAv(meuPerfil, av.membros.comercial?.id, 'comercial')}
            qtdDesenhosFerkoda={qtdAnexos}
          />
        )}
        <ItensSimilares
          marcado={itemSimilar}
          itens={itensSimilares}
          aoMudar={(marcado, itens) => {
            setItemSimilar(marcado);
            setItensSimilares(itens);
          }}
        />
      </SecaoAv>

      <SecaoAv estado={estadosBlocos[2]} tom="rosa" className="flex flex-col gap-2 p-5">
        <SeloSugerido origem={sugeridos.get('estrutura')} />
        <ArvoreDeEstrutura
          nos={estrutura}
          // O conjunto principal se chama pelo número do desenho do cliente (o código do cliente da aba Comercial).
          nomeDoConjunto={av.codigo?.trim() || av.descricao}
          // Embalagens ficam no bloco Embalagem, logo abaixo.
          tipos={TIPOS_DOS_MATERIAIS}
          aoLimpar={() => setEstrutura([])}
          aoAdicionar={(dados) => setEstrutura((atual) => [...atual, { chave: chaveLocal(), ...dados }])}
          aoRemover={(chave) =>
            setEstrutura((atual) => {
              const removidos = chavesDoRamo(atual, chave);
              return atual.filter((no) => !removidos.has(no.chave));
            })
          }
          aoMudar={(chave, campo, valor) =>
            setEstrutura((atual) => atual.map((no) => (no.chave === chave ? { ...no, [campo]: valor } : no)))
          }
        />
      </SecaoAv>

      <SecaoAv estado={estadosBlocos[3]} tom="ciano" className="p-5">
        <BlocoEmbalagem
          avId={av.id}
          materiais={estruturaGravada}
          embalagens={embalagens}
          aoMudar={setEmbalagens}
          podeEditar={podeEditarEmbalagem}
          responsavel={responsavelEmbalagem?.nome ?? null}
          nomeDoConjunto={av.codigo?.trim() || av.descricao}
        />
      </SecaoAv>

      <SecaoAv estado={estadosBlocos[4]} tom="ambar" className="flex flex-col gap-4 p-5">
        <CabecalhoDaSecao
          titulo="Riscos, premissas e restrições"
          ajuda="Registro do raciocínio da Engenharia por trás da cotação: o que pode dar errado, o que foi assumido e o que limita a solução."
          aoLimpar={() => {
            setRiscosProjeto('');
            setPremissasProjeto('');
            setRecursosProjeto('');
            setRestricoesProjeto('');
            setInfoComplementar('');
            setPrazoPrototipoDias('');
            setComplexidade('');
            setMaterialPrincipal('');
            setProcessoPrincipal('');
          }}
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <AreaTexto
              rotulo="Riscos do Projeto"
              ajuda="O que pode dar errado no desenvolvimento ou na produção deste item (tolerâncias apertadas, fornecedor único, tecnologia nova, prazo curto…)."
              value={riscosProjeto}
              onChange={(e) => setRiscosProjeto(e.target.value)}
            />
            <SeloSugerido origem={sugeridos.get('riscosProjeto')} />
          </div>
          <div className="flex flex-col gap-1">
            <AreaTexto
              rotulo="Premissas do Projeto"
              ajuda="O que foi assumido como verdade para montar esta análise (volume estável, ferramental dedicado, material fornecido pelo cliente…). Se uma premissa mudar, a análise pode mudar."
              value={premissasProjeto}
              onChange={(e) => setPremissasProjeto(e.target.value)}
            />
            <SeloSugerido origem={sugeridos.get('premissasProjeto')} />
          </div>
          <div className="flex flex-col gap-1">
            <AreaTexto
              rotulo="Recursos do Projeto"
              ajuda="Pessoas, equipamentos, laboratórios e serviços externos necessários para desenvolver o item."
              value={recursosProjeto}
              onChange={(e) => setRecursosProjeto(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <AreaTexto
              rotulo="Restrições e Barreiras"
              ajuda="Limitações que restringem a solução: calendário do cliente, normas, capacidade, materiais indisponíveis, patentes."
              value={restricoesProjeto}
              onChange={(e) => setRestricoesProjeto(e.target.value)}
            />
            <SeloSugerido origem={sugeridos.get('restricoesProjeto')} />
          </div>
        </div>
        <AreaTexto
          rotulo="Informações Complementares"
          ajuda="Qualquer informação técnica relevante que não caiba nos campos acima."
          value={infoComplementar}
          onChange={(e) => setInfoComplementar(e.target.value)}
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <CampoNumero
            rotulo="Prazo do protótipo (dias)"
            ajuda="Quantos dias corridos a engenharia precisa para entregar o protótipo, contados a partir da liberação da AV."
            valor={prazoPrototipoDias}
            aoMudar={(v) => setPrazoPrototipoDias(v)}
          />
          <Selecao
            rotulo="Complexidade"
            ajuda="Avaliação da Engenharia de Produto sobre o esforço e o risco técnico do item: Alta (tecnologia nova ou muitas interfaces), Média (adaptação de algo existente) ou Baixa (similar a um item já produzido)."
            value={complexidade}
            onChange={(e) => setComplexidade(e.target.value)}
            opcoes={[
              { valor: '', rotulo: '— selecione —' },
              ...['Alta', 'Média', 'Baixa'].map((nivel) => ({ valor: nivel, rotulo: nivel })),
              // Valor antigo digitado à mão continua visível em vez de sumir da lista.
              ...(complexidade && !['Alta', 'Média', 'Baixa'].includes(complexidade)
                ? [{ valor: complexidade, rotulo: complexidade }]
                : []),
            ]}
          />
          <Selecao
            rotulo="Material principal"
            ajuda="Material predominante da peça. Junto com a família e o processo principal, é o que o app usa para achar AVs de produtos parecidos e comparar pç/h, custos e itens."
            value={materialPrincipal}
            onChange={(e) => setMaterialPrincipal(e.target.value)}
            opcoes={[
              { valor: '', rotulo: '— selecione —' },
              ...MATERIAIS_PRINCIPAIS.map((material) => ({ valor: material, rotulo: material })),
            ]}
          />
          <Selecao
            rotulo="Processo principal"
            ajuda="Processo de fabricação que define a peça (o mais importante da sequência). Usado para achar AVs de produtos parecidos."
            value={processoPrincipal}
            onChange={(e) => setProcessoPrincipal(e.target.value)}
            opcoes={[
              { valor: '', rotulo: '— selecione —' },
              ...PROCESSOS_PRINCIPAIS.map((processo) => ({ valor: processo, rotulo: processo })),
            ]}
          />
        </div>
      </SecaoAv>

      <SecaoAv estado={estadosBlocos[5]} tom="lilas" className="p-5">
        <TabelaDeInvestimentos
          aoLimpar={() => setInvestimentos([])}
          aoRemoverNaoUtilizados={() => setInvestimentos((atual) => atual.filter((linha) => !semValor(linha)))}
          linhas={investimentos}
          aoAdicionar={() => setInvestimentos((atual) => [...atual, novaLinhaInvestimento(chaveLocal())])}
          aoRemover={(chave) => setInvestimentos((atual) => atual.filter((linha) => linha.chave !== chave))}
          aoMudar={(chave, campo, valor) =>
            setInvestimentos((atual) =>
              atual.map((linha) => (linha.chave === chave ? { ...linha, [campo]: valor } : linha)),
            )
          }
        />
      </SecaoAv>

      <ErroDaAba erro={erroSalvar} />
    </form>
  );
}
