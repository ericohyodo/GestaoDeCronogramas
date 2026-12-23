'use client';

import { Copy } from 'lucide-react';
import clsx from 'clsx';
import { useEffect, useState } from 'react';
import {
  COMPETENCIA_DA_AREA,
  type AvDetalheDTO,
  type AvResumoDTO,
  type InvestimentoEntrada,
  type ItemDaAvDTO,
  type DesenhoDaAvDTO,
  type ItemSimilarDTO,
  type PropostaDesignDTO,
  type SecaoProdutoDTO,
} from '@contratos/avs.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { AreaTexto } from '@/compartilhado/ui/Campos';
import { Botao } from '@/compartilhado/ui/Botao';
import { DialogoConfirmacao } from '@/compartilhado/ui/DialogoConfirmacao';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { PainelVidro } from '@/compartilhado/ui/PainelVidro';
import { adaptarEstruturaClonada, copiarEstrutura, nosDoItem } from '../estrutura-por-item';
import { ITENS_CHECKLIST_PRODUTO } from '../rotulos';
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
} from './TabelaDeInvestimentos';
import { useAlteracoes, useRegistrarAba, ErroDaAba } from './alteracoes-da-aba';
import { Ajuda } from '@/compartilhado/ui/Ajuda';
import {
  comValorInformado,
  investimentosAoAbrir,
  investimentosAposSalvar,
  mudarInvestimento,
  type LinhaInvestimentoEditavel,
} from '../investimentos-do-produto';
import { estadosDosBlocos, investimentosCompletos, preenchido, todosPreenchidos } from '../blocos';
import { CabecalhoDaSecao, SecaoAv, ProgressoDaAba } from './SecaoAv';
import { BlocoEmbalagem, embalagemCompleta } from './BlocoEmbalagem';
import { TratativaDosDesenhos } from './TratativaDosDesenhos';
import { desenhoTratado, propostaLiberada } from '../desenhos-da-av';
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

function checklistInicial(secao: SecaoProdutoDTO | null): Checklist {
  const resultado = {} as Checklist;
  for (const { chave } of ITENS_CHECKLIST_PRODUTO) {
    resultado[`${chave}Existente`] = secao?.[`${chave}Existente` as keyof SecaoProdutoDTO] === true;
    resultado[`${chave}Disponivel`] = secao?.[`${chave}Disponivel` as keyof SecaoProdutoDTO] === true;
    resultado[`${chave}NaoAplica`] = secao?.[`${chave}NaoAplica` as keyof SecaoProdutoDTO] === true;
  }
  return resultado;
}


function paraNumeroOuNull(texto: string): number | null {
  const limpo = texto.trim();
  return limpo ? Number(limpo) : null;
}

/** Aceite e proposta como a pessoa os vê: o que decide se há algo a gravar. */
const conteudoDaProposta = ({ haProposta, justificativa, desenhoAceito }: PropostaDesignDTO) =>
  JSON.stringify([haProposta, justificativa?.trim() ?? '', desenhoAceito]);

/**
 * Itens similares de uma AV clonada: cada um passa para o item desta que ocupa a mesma posição.
 * @param itensDaOrigem ids dos itens da AV clonada
 * @param itensDoDestino ids dos itens desta AV
 */
function similaresClonados(similares: readonly ItemSimilarDTO[], itensDaOrigem: readonly string[], itensDoDestino: readonly string[]) {
  return similares.map((similar) => {
    const posicao = itensDaOrigem.indexOf(similar.desenho ?? '');
    return { ...similar, desenho: posicao === -1 ? similar.desenho : (itensDoDestino[posicao] ?? null) };
  });
}

/** O estado inicial só é recalculado ao montar: depende de `AvDetalhe` estar montado com
 * `key={av.id}` lá em cima (ver `pagina-detalhe-av.tsx`) pra reiniciar o formulário ao trocar de AV. */
export function AbaEngProduto({ av }: { av: AvDetalheDTO }) {
  const [carregando, setCarregando] = useState(true);
  const [erroCarregamento, setErroCarregamento] = useState<string | null>(null);

  const [checklist, setChecklist] = useState<Checklist>(() => checklistInicial(null));
  const [escopoTecnico, setEscopoTecnico] = useState('');
  const [riscosProjeto, setRiscosProjeto] = useState('');
  const [premissasProjeto, setPremissasProjeto] = useState('');
  const [restricoesProjeto, setRestricoesProjeto] = useState('');
  const [infoComplementar, setInfoComplementar] = useState('');
  const [itemSimilar, setItemSimilar] = useState(false);
  const [itensSimilares, setItensSimilares] = useState<ItemSimilarDTO[]>([]);
  const [investimentos, setInvestimentos] = useState<LinhaInvestimentoEditavel[]>([]);
  const [estrutura, setEstrutura] = useState<NoEditavel[]>([]);
  // Bloco Embalagem: parte da estrutura, com responsável e gravação próprios.
  const [embalagens, setEmbalagens] = useState<NoEditavel[]>([]);
  // "Copiar para os outros itens" à espera de confirmação (algum outro item já tem estrutura).
  const [copiandoEstrutura, setCopiandoEstrutura] = useState<ItemDaAvDTO | null>(null);
  const copiarParaOsOutros = (item: ItemDaAvDTO) =>
    setEstrutura((atual) => copiarEstrutura(atual, item.id, av.itens.map(({ id }) => id), chaveLocal));
  // Estrutura como está gravada (ids reais): é onde a embalagem pode entrar. Atualiza ao carregar e a cada
  // salvamento, para o item novo aparecer no "Entra em" logo depois de salvar a aba.
  const [estruturaGravada, setEstruturaGravada] = useState<NoEditavel[]>([]);
  const meuPerfil = useMeuPerfilAv((estado) => estado.perfil);
  const responsavelEmbalagem = av.membros.embalagem ?? av.membros.produto ?? null;
  const podeEditarEmbalagem =
    !!meuPerfil &&
    meuPerfil.papelAv !== 'visualizador' &&
    (meuPerfil.administrador ||
      meuPerfil.competencias.includes(COMPETENCIA_DA_AREA.embalagem) ||
      meuPerfil.usuarioId === responsavelEmbalagem?.id);

  const [erroSalvar, setErroSalvar] = useState<unknown>(null);
  // Desenhos da AV por código, com o aceite e a proposta Ferkoda de cada um (gravação própria; a liberação
  // depende da aprovação do Comercial).
  const [desenhos, setDesenhos] = useState<DesenhoDaAvDTO[] | null>(null);
  /** Desenhos Ferkoda anexados por código. */
  const [qtdFerkoda, setQtdFerkoda] = useState<Readonly<Record<string, number>>>({});
  // Versão lida ao abrir a aba (gravação otimista); avança a cada salvamento bem-sucedido.
  const [versao, setVersao] = useState<number | null>(null);
  // "Sugerir com IA": resposta no painel e o que foi aceito e ainda não gravado (selo sob o campo).
  const [sugestoes, setSugestoes] = useState<{ pedido: number; dados: SugestoesSecaoAvDTO } | null>(null);
  const [sugeridos, setSugeridos] = useState<ReadonlyMap<CampoDeTextoSugerivelDTO | 'estrutura', string>>(new Map());
  const [avisoSugestao, setAvisoSugestao] = useState<string | null>(null);

  /** Preenche o formulário com uma seção (a desta AV ao abrir, ou a de outra AV ao clonar). */
  const aplicarSecao = (secao: SecaoProdutoDTO, itensDaOrigem?: readonly string[]) => {
        setChecklist(checklistInicial(secao));
        setEscopoTecnico(secao.escopoTecnico ?? '');
        setRiscosProjeto(secao.riscosProjeto ?? '');
        setPremissasProjeto(secao.premissasProjeto ?? '');
        setRestricoesProjeto(secao.restricoesProjeto ?? '');
        setInfoComplementar(secao.infoComplementar ?? '');
        setItemSimilar(secao.itemSimilar === true);
        setItensSimilares(
          itensDaOrigem
            ? similaresClonados(secao.itensSimilares, itensDaOrigem, av.itens.map((item) => item.id))
            : secao.itensSimilares,
        );
        setInvestimentos(investimentosAoAbrir(secao.investimentos, av.etapaAtual.numero, chaveLocal));
        const lidos = estruturaDeDto(secao.estrutura);
        // Clonada de outra AV: cada árvore vai para o item desta que ocupa a mesma posição.
        const nos = itensDaOrigem ? adaptarEstruturaClonada(lidos, itensDaOrigem, av.itens.map((item) => item.id)) : lidos;
        setEstrutura(nos.filter((no) => no.tipo !== 'embalagem'));
        setEstruturaGravada(nos.filter((no) => no.tipo !== 'embalagem'));
        setEmbalagens(nos.filter((no) => no.tipo === 'embalagem'));
  };

  // Recarrega a galeria de anexos depois de copiar os desenhos de outra AV.
  const [versaoDaGaleria, setVersaoDaGaleria] = useState(0);

  /** Clonar de AV anterior: substitui o formulário e copia os desenhos (anexos) da AV escolhida. */
  const clonarDe = async (origem: AvResumoDTO) => {
    const [secao, detalhe] = await Promise.all([
      clienteDesktop.avs.obterSecaoProduto(origem.id),
      clienteDesktop.avs.obter(origem.id),
    ]);
    aplicarSecao(secao, detalhe.itens.map((item) => item.id));
    // O conteúdo agora é o da AV clonada: sugestões pedidas antes e selos não valem mais.
    setSugestoes(null);
    setSugeridos(new Map());
    setAvisoSugestao(null);
    await clienteDesktop.avs.copiarAnexosDeOutraAv({ avIdDestino: av.id, avIdOrigem: origem.id, secao: 'produto' });
    setVersaoDaGaleria((atual) => atual + 1);
  };

  useEffect(() => {
    clienteDesktop.avs
      .listarDesenhos(av.id)
      .then(setDesenhos)
      .catch((falha: unknown) => setErroCarregamento(mensagemDeErro(falha)));
    clienteDesktop.avs
      .obterSecaoProduto(av.id)
      .then((secao) => {
        setVersao(secao.versao);
        aplicarSecao(secao);
      })
      .catch((falha: unknown) => setErroCarregamento(mensagemDeErro(falha)))
      .finally(() => setCarregando(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- carrega uma vez por AV; aplicarSecao só preenche os campos
  }, [av.id]);

  const { sujo, marcarLimpo } = useAlteracoes(
    {
      checklist,
      escopoTecnico,
      riscosProjeto,
      premissasProjeto,
      restricoesProjeto,
      infoComplementar,
      itemSimilar,
      itensSimilares,
      // Linha sem valor não é gravada: não conta como alteração.
      investimentos: comValorInformado(investimentos),
      estrutura,
      // Só o que a pessoa muda: componente novo sem tratativa não conta como alteração.
      desenhos: desenhos?.filter(({ proposta }) => proposta.haProposta || proposta.justificativa || proposta.desenhoAceito).map((desenho) => [desenho.chave, conteudoDaProposta(desenho.proposta)]),
    },
    !carregando && desenhos !== null,
  );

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
        // Em múltiplos itens, a sugestão entra no primeiro; a pessoa confere e copia para os outros.
        const itemId = av.itens[0]?.id ?? null;
        setEstrutura(estruturaDaSugestao(item.sugestao.itens, chaveLocal).map((no) => ({ ...no, itemId })));
        novos.set('estrutura', rotuloDaOrigem(item.sugestao.origem));
      }
    }
    setSugeridos(novos);
  };

  /**
   * Grava o aceite e a proposta dos códigos alterados. A lista vem do servidor depois de salvar a estrutura: na AV de
   * conjunto, os componentes podem ter mudado. Proposta com o Comercial não é tocada.
   */
  const salvarTratativas = async () => {
    const atualizados: DesenhoDaAvDTO[] = [];
    for (const gravado of await clienteDesktop.avs.listarDesenhos(av.id)) {
      const local = desenhos?.find((desenho) => desenho.chave === gravado.chave)?.proposta;
      const mudou = local && conteudoDaProposta(local) !== conteudoDaProposta(gravado.proposta);
      if (!mudou || gravado.proposta.status === 'pendente') {
        atualizados.push(gravado);
        continue;
      }
      const { haProposta, justificativa, desenhoAceito } = local;
      const proposta = await clienteDesktop.avs.salvarPropostaDesign({
        avId: av.id,
        desenho: gravado.chave,
        haProposta,
        justificativa,
        desenhoAceito,
      });
      atualizados.push({ ...gravado, proposta });
    }
    setDesenhos(atualizados);
  };

  const salvar = async (): Promise<boolean> => {
    setErroSalvar(null);
    try {
      const itensInvestimento: InvestimentoEntrada[] = comValorInformado(investimentos)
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
        escopoTecnico: escopoTecnico || null,
        riscosProjeto: riscosProjeto || null,
        premissasProjeto: premissasProjeto || null,
        restricoesProjeto: restricoesProjeto || null,
        infoComplementar: infoComplementar || null,
        itemSimilar,
        itensSimilares: itemSimilar ? itensSimilares.filter((item) => item.texto.trim()) : [],
        investimentos: itensInvestimento,
        estrutura: estruturaParaEnvio(estrutura),
      });
      setVersao(salva.versao);
      setInvestimentos(investimentosAposSalvar);
      setEstruturaGravada(estruturaDeDto(salva.estrutura).filter((no) => no.tipo !== 'embalagem'));
      setSugeridos(new Map());
      setAvisoSugestao(null);
      await salvarTratativas();
      marcarLimpo();
      return true;
    } catch (falha) {
      setErroSalvar(falha);
      return false;
    }
  };

  // Em múltiplos itens, cada um precisa da sua árvore e da sua embalagem.
  const temEmTodosOsItens = (nos: readonly NoEditavel[]) =>
    nos.length > 0 && av.itens.every((item) => nos.some((no) => no.itemId === item.id));
  const embalagemPronta = temEmTodosOsItens(embalagens) && embalagens.every(embalagemCompleta);
  const semAprovacao = desenhos?.filter((desenho) => !propostaLiberada(desenho.proposta)) ?? [];
  // A embalagem é obrigatória para liberar o Produto (outro responsável pode estar devendo só ela).
  const pendenciasParaLiberar = () => [
    ...(embalagemPronta
      ? []
      : [`a embalagem (responsável: ${responsavelEmbalagem?.nome ?? 'ninguém designado'})`]),
    ...(semAprovacao.length === 0
      ? []
      : [`a aprovação da proposta Ferkoda de design pelo Comercial${av.composicao === 'unico' ? '' : ` (${semAprovacao.map((desenho) => desenho.codigo ?? desenho.descricao).join(', ')})`}`]),
  ];
  useRegistrarAba({ sujo, salvar, pendenciasParaLiberar });

  if (carregando) return <PainelVidro className="p-5 text-sm text-texto-secundario">Carregando…</PainelVidro>;
  if (erroCarregamento) return <MensagemErro mensagem={erroCarregamento} />;

  // Liberação fracionada: Dados de entrada → Desenhos (cliente, Ferkoda e proposta) → Estrutura → Embalagem → Riscos e premissas → Investimentos.
  // Dados de entrada: cada item precisa ser "visto" (Existente, Disponível ou N/A).
  const pendenciasDadosDeEntrada = [
    ...ITENS_CHECKLIST_PRODUTO.flatMap(({ chave, rotulo }) => {
      if (checklist[`${chave}NaoAplica`]) return [];
      if (!checklist[`${chave}Existente`] && !checklist[`${chave}Disponivel`]) return [`marcar ${rotulo}`];
      return [];
    }),
    ...(preenchido(escopoTecnico) ? [] : ['escopo técnico']),
  ];
  const estadosBlocos = estadosDosBlocos([
    pendenciasDadosDeEntrada.length === 0,
    // Cada código: desenho Ferkoda anexado ou desenho do cliente aceito (e a proposta, se houver, aprovada).
    !!desenhos && desenhos.every((desenho) => desenhoTratado(desenho, qtdFerkoda[desenho.chave] ?? 0)),
    temEmTodosOsItens(estrutura),
    embalagemPronta,
    todosPreenchidos(riscosProjeto, premissasProjeto, restricoesProjeto),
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
          ajuda="Levantamento do que já existe de informação técnica sobre o item. Para cada linha: marque 'Existente' se o documento existe, 'Disponível' se a engenharia já tem acesso a ele, ou 'N/A' se não se aplica. Os arquivos ficam na pasta da AV."
          aoLimpar={() => {
            setChecklist(checklistInicial(null));
            setEscopoTecnico('');
          }}
        />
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
        {desenhos && (
          <TratativaDosDesenhos
            key={versaoDaGaleria}
            av={av}
            desenhos={desenhos}
            quantidades={qtdFerkoda}
            aoContar={(chave, quantidade) =>
              setQtdFerkoda((atual) => (atual[chave] === quantidade ? atual : { ...atual, [chave]: quantidade }))
            }
            aoMudar={(chave, mudar) =>
              setDesenhos(
                (atual) =>
                  atual?.map((desenho) => (desenho.chave === chave ? { ...desenho, proposta: mudar(desenho.proposta) } : desenho)) ?? null,
              )
            }
            podeEditar={podeEditarAreaDaAv(meuPerfil, av.membros.produto?.id, 'produto')}
            podeDecidir={podeEditarAreaDaAv(meuPerfil, av.membros.comercial?.id, 'comercial')}
          />
        )}
        <ItensSimilares
          marcado={itemSimilar}
          itens={itensSimilares}
          desenhos={desenhos ?? []}
          aoMudar={(marcado, itens) => {
            setItemSimilar(marcado);
            setItensSimilares(itens);
          }}
        />
      </SecaoAv>

      <SecaoAv estado={estadosBlocos[2]} tom="rosa" className={clsx('flex flex-col p-5', av.itens.length > 0 ? 'gap-6' : 'gap-2')}>
        <SeloSugerido origem={sugeridos.get('estrutura')} />
        {av.itens.length > 0 && (
          <p className="text-xs text-texto-secundario">
            Uma árvore por item. As operações da Eng. Processo são as mesmas para todos: aqui entra só o que muda de um item
            para o outro (matérias-primas, insumos e componentes).
          </p>
        )}
        {(av.itens.length > 0 ? av.itens : [null]).map((item) => (
        <ArvoreDeEstrutura
          key={item?.id ?? 'unica'}
          nos={item ? nosDoItem(estrutura, item.id) : estrutura}
          titulo={item ? `Estrutura do item ${item.codigo}` : undefined}
          acoes={
            item && (
              <Botao
                tamanho="xs"
                icone={Copy}
                disabled={!estrutura.some((no) => no.itemId === item.id)}
                onClick={() => (estrutura.some((no) => no.itemId !== item.id) ? setCopiandoEstrutura(item) : copiarParaOsOutros(item))}
              >
                Copiar para os outros itens
              </Botao>
            )
          }
          // O conjunto principal se chama pelo número do desenho do cliente (o código do cliente da aba Comercial).
          nomeDoConjunto={item ? `${item.codigo} — ${item.descricao}` : av.codigo?.trim() || av.descricao}
          // Embalagens ficam no bloco Embalagem, logo abaixo.
          tipos={TIPOS_DOS_MATERIAIS}
          aoLimpar={() => setEstrutura((atual) => (item ? atual.filter((no) => no.itemId !== item.id) : []))}
          aoAdicionar={(dados) => setEstrutura((atual) => [...atual, { chave: chaveLocal(), ...dados, itemId: item?.id ?? null }])}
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
        ))}
        <DialogoConfirmacao
          aberto={copiandoEstrutura !== null}
          titulo="Copiar estrutura"
          mensagem={`A estrutura dos outros itens será substituída pela do item ${copiandoEstrutura?.codigo ?? ''}. Nada é gravado até salvar a aba.`}
          rotuloConfirmar="Copiar"
          rotuloProcessando="Copiando…"
          variante="primario"
          aoConfirmar={async () => {
            if (copiandoEstrutura) copiarParaOsOutros(copiandoEstrutura);
          }}
          aoFechar={() => setCopiandoEstrutura(null)}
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
          itens={av.itens}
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
            setRestricoesProjeto('');
            setInfoComplementar('');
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
              atual.map((linha) => (linha.chave === chave ? mudarInvestimento(linha, campo, valor) : linha)),
            )
          }
        />
      </SecaoAv>

      <ErroDaAba erro={erroSalvar} />
    </form>
  );
}
