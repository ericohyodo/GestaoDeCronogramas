'use client';

import { Rows3, Undo2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AtualizarComercialEntrada, AvDetalheDTO, ContatoAvEntrada } from '@contratos/avs.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { AreaTexto, CampoData, CampoTexto, Selecao } from '@/compartilhado/ui/Campos';
import { Botao } from '@/compartilhado/ui/Botao';
import { CampoNumero } from '@/compartilhado/ui/CampoNumero';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { linhasDosItens, novaLinhaDeItem, prepararItens, ROTULO_COMPOSICAO, separarCodigos, type LinhaDeItem } from '../itens-da-av';
import { useAvsStore } from '../store/use-avs-store';
import { useAlteracoes, useRegistrarAba, ErroDaAba } from './alteracoes-da-aba';
import { DesenhosDoCliente } from './DesenhosDoCliente';
import { DocumentosDoCliente } from './DocumentosDoCliente';
import { podeEditarAreaDaAv, useMeuPerfilAv } from '../store/use-meu-perfil-av';
import { estadosDosBlocos, preenchido, tabelaObrigatoriaCompleta, todosPreenchidos } from '../blocos';
import { CabecalhoDaSecao, SecaoAv, TituloSecao, ProgressoDaAba } from './SecaoAv';
import { TabelaDeItensDaAv } from './TabelaDeItensDaAv';
import { novaLinhaContato, TabelaDeContatos, type LinhaContatoEditavel } from './TabelaDeContatos';

// Os contatos são uma lista à parte (TabelaDeContatos); por isso os quatro campos antigos ficam de fora.
type CamposTexto = Omit<
  AtualizarComercialEntrada,
  'avId' | 'itens' | 'volumeAnual' | 'contatoComercial' | 'emailComercial' | 'foneComercial' | 'contatoTecnico'
>;

const LINHAS_DE_PRODUTO = ['Fogões', 'Automotivo', 'Armamento', 'Não Letais', 'Eletrônico', 'Outros'];
const FAMILIAS = ['Venturi', 'Base de Queimador', 'Capa', 'Mufla', 'Cartucho', 'Espalhador', 'Tubo Sede', 'Porta Sinal', 'Outros'];
const RESPONSAVEIS_PELA_EMBALAGEM = ['Ferkoda', 'Cliente'];

/** Opções fixas do dropdown; um valor antigo (digitado livremente antes) continua selecionável. */
function opcoesDe(lista: string[], atual: string | null | undefined) {
  const extra = atual && !lista.includes(atual) ? [atual] : [];
  return [{ valor: '', rotulo: '— selecione —' }, ...[...lista, ...extra].map((item) => ({ valor: item, rotulo: item }))];
}

let contador = 0;
const chaveLocal = () => `local-${Date.now()}-${contador++}`;

function paraFormulario(av: AvDetalheDTO): CamposTexto & { volumeAnual: string } {
  return {
    cliente: av.cliente ?? '',
    codigo: av.codigo ?? '',
    descricao: av.descricao,
    solicitante: av.solicitante ?? '',
    prazoCliente: av.prazoCliente ?? '',
    programa: av.programa ?? '',
    volumeAnual: av.volumeAnual != null ? String(av.volumeAnual) : '',
    anoSopEop: av.anoSopEop ?? '',
    linha: av.linha ?? '',
    origemProjeto: av.origemProjeto ?? '',
    familia: av.familia ?? '',
    localEntrega: av.localEntrega ?? '',
    conceitoLogistico: av.conceitoLogistico ?? '',
    respEmbalagem: av.respEmbalagem ?? '',
    infoComplementarComercial: av.infoComplementarComercial ?? '',
  };
}

function contatosParaEnvio(linhas: LinhaContatoEditavel[]): ContatoAvEntrada[] {
  return linhas
    .filter((linha) => [linha.nome, linha.area, linha.telefone, linha.email].some((valor) => valor.trim()))
    .map((linha) => ({ nome: linha.nome, area: linha.area, telefone: linha.telefone, email: linha.email }));
}

type CampoDoProduto = 'descricao' | 'codigo' | 'volumeAnual' | 'linha';

/** O estado inicial só é recalculado ao montar: depende de `AvDetalhe` estar montado com
 * `key={av.id}` lá em cima (ver `pagina-detalhe-av.tsx`) pra reiniciar o formulário ao trocar de AV. */
export function AbaComercial({ av }: { av: AvDetalheDTO }) {
  const meuPerfil = useMeuPerfilAv((estado) => estado.perfil);
  const atualizarComercial = useAvsStore((estado) => estado.atualizarComercial);
  const [campos, setCampos] = useState(() => paraFormulario(av));
  // Produtos da AV de múltiplos itens; `null` nas demais. "Separar em itens" os cria numa AV de item único.
  const [itens, setItens] = useState<LinhaDeItem[] | null>(() => (av.composicao === 'multiplo' ? linhasDosItens(av.itens) : null));
  const separando = itens !== null && av.composicao !== 'multiplo';
  // `null` enquanto carrega; os contatos vêm de uma chamada própria.
  const [contatos, setContatos] = useState<LinhaContatoEditavel[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [erroSalvar, setErroSalvar] = useState<unknown>(null);
  // Versão lida ao abrir a aba (gravação otimista); avança a cada salvamento bem-sucedido.
  const [versao, setVersao] = useState(av.versaoComercial);
  // Todos os códigos da AV têm desenho do cliente (gravados na hora).
  const [desenhosCompletos, setDesenhosCompletos] = useState(false);

  useEffect(() => {
    let cancelado = false;
    clienteDesktop.avs
      .obterContatos(av.id)
      .then((lista) => {
        if (cancelado) return;
        setContatos(
          lista.map((contato) => ({
            chave: contato.id,
            nome: contato.nome,
            area: contato.area ?? '',
            telefone: contato.telefone ?? '',
            email: contato.email ?? '',
          })),
        );
      })
      .catch((falha: unknown) => !cancelado && setErro(mensagemDeErro(falha)));
    return () => {
      cancelado = true;
    };
  }, [av.id]);

  const def = <K extends keyof CamposTexto>(campo: K) => ({
    value: campos[campo] ?? '',
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setCampos((atual) => ({ ...atual, [campo]: e.target.value })),
  });
  const defSelecao = (campo: 'linha' | 'familia' | 'respEmbalagem') => ({
    value: campos[campo] ?? '',
    onChange: (e: React.ChangeEvent<HTMLSelectElement>) => setCampos((atual) => ({ ...atual, [campo]: e.target.value })),
  });

  const limpar = (lista: (keyof CamposTexto | 'volumeAnual')[]) => {
    setCampos((atual) => {
      const novo: Record<string, unknown> = { ...atual };
      for (const campo of lista) novo[campo] = '';
      return novo as typeof atual;
    });
  };

  // Campos do produto de uma AV que herdou dados do grupo: em alerta (vermelho) até serem preenchidos à mão.
  const original = paraFormulario(av);
  const alerta = (campo: CampoDoProduto) => {
    const atual = String(campos[campo] ?? '').trim();
    const pendente =
      av.camposPendentes.includes(campo) && (atual === '' || atual === String(original[campo] ?? '').trim());
    return pendente ? { erro: 'Preencher manualmente', className: 'bg-perigo/5' } : {};
  };

  // Sem ids e chaves, que mudam ao salvar.
  const itensComparaveis =
    itens?.map((linha) => [linha.codigo.trim(), linha.descricao.trim(), linha.volumeAnual]).filter((partes) => partes.some(Boolean)) ?? null;
  const { sujo, marcarLimpo } = useAlteracoes({ campos, contatos, itens: itensComparaveis }, contatos !== null);

  /** "Separar em itens": uma linha por código do campo Código do cliente, para revisar antes de salvar. */
  const separarEmItens = () => {
    const codigos = separarCodigos(campos.codigo ?? '');
    setItens(
      codigos.length > 0
        ? codigos.map((codigo) => novaLinhaDeItem(codigo, campos.descricao))
        : [{ ...novaLinhaDeItem(campos.codigo ?? '', campos.descricao), volumeAnual: campos.volumeAnual }, novaLinhaDeItem()],
    );
  };

  const salvar = async (): Promise<boolean> => {
    setErroSalvar(null);
    const lista = itens ? prepararItens(itens, 'item') : null;
    if (lista?.erro) {
      setErroSalvar(new Error(lista.erro));
      return false;
    }
    try {
      const atualizada = await atualizarComercial({
        avId: av.id,
        versaoEsperada: versao,
        ...campos,
        volumeAnual: campos.volumeAnual.trim() ? Number(campos.volumeAnual) : null,
        ...(lista?.itens ? { itens: lista.itens } : {}),
      });
      // Os itens novos voltam com id: sem isto, o próximo salvamento os trocaria por outros.
      if (itens) setItens(linhasDosItens(atualizada.itens));
      if (contatos !== null) {
        await clienteDesktop.avs.salvarContatos({ avId: av.id, contatos: contatosParaEnvio(contatos) });
      }
      setVersao(atualizada.versaoComercial);
      marcarLimpo();
      return true;
    } catch (falha) {
      setErroSalvar(falha);
      return false;
    }
  };

  useRegistrarAba({ sujo, salvar });

  // Liberação fracionada: Identificação → Desenho do item → Contato → Logística → Observações (opcional).
  const estadosBlocos = estadosDosBlocos([
    todosPreenchidos(
      campos.descricao,
      campos.cliente,
      campos.solicitante,
      ...(itens ? itens.filter((item) => item.codigo.trim()).map((item) => item.volumeAnual) : [campos.codigo, campos.volumeAnual]),
      campos.linha,
      campos.familia,
      campos.prazoCliente,
    ),
    desenhosCompletos,
    tabelaObrigatoriaCompleta(
      contatos ?? [],
      (contato) => [contato.nome, contato.area, contato.telefone, contato.email].some(preenchido),
      (contato) => preenchido(contato.nome) && (preenchido(contato.email) || preenchido(contato.telefone)),
    ),
    todosPreenchidos(campos.localEntrega, campos.conceitoLogistico, campos.respEmbalagem),
    true,
  ]);

  return (
    <form
      onSubmit={(evento) => {
        evento.preventDefault();
        void salvar();
      }}
      className="flex flex-col gap-5"
    >
      <ProgressoDaAba estados={estadosBlocos} rotulos={['Identificação', av.composicao === 'unico' ? 'Desenho do item' : 'Desenhos', 'Contatos', 'Logística', 'Observações']} />
      <SecaoAv estado={estadosBlocos[0]} tom="azul" className="flex flex-col gap-4 p-5">
        <CabecalhoDaSecao
          titulo="Identificação"
          ajuda="Dados que identificam o item que o cliente quer cotar e de que negócio ele faz parte."
          aoLimpar={() =>
            limpar([
              'descricao',
              'cliente',
              'codigo',
              'solicitante',
              'volumeAnual',
              'linha',
              'familia',
              'prazoCliente',
            ])
          }
        />
        <CampoTexto
          rotulo={itens ? 'Descrição da AV' : av.composicao === 'conjunto' ? 'Descrição do conjunto' : 'Descrição do item/produto'}
          ajuda="Nome do item como o cliente o chama, de forma que qualquer pessoa reconheça o produto (ex.: Mufla M8HB0010A). Cada AV de um grupo tem a sua."
          maxLength={200}
          required
          {...def('descricao')}
          {...alerta('descricao')}
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <CampoTexto
            rotulo="Cliente"
            ajuda="Empresa que está pedindo a cotação (razão social ou nome pelo qual ela é conhecida)."
            {...def('cliente')}
          />
          {!itens && (
            <CampoTexto
              rotulo={av.composicao === 'conjunto' ? 'Código do conjunto' : 'Código do cliente'}
              ajuda="Código ou número da peça no sistema do cliente (part number). Serve para conferir se estamos falando do mesmo item."
              {...def('codigo')}
              {...alerta('codigo')}
            />
          )}
          <CampoTexto
            rotulo="Solicitante"
            ajuda="Pessoa do cliente que fez a solicitação da cotação."
            {...def('solicitante')}
          />
          {!itens && (
            <CampoNumero
              rotulo="Volume anual"
              ajuda="Quantidade de peças por ano prevista pelo cliente. Base para dimensionar capacidade, ferramental e custo por peça."
              valor={campos.volumeAnual}
              aoMudar={(v) => setCampos((atual) => ({ ...atual, volumeAnual: v }))}
              {...alerta('volumeAnual')}
            />
          )}
          <Selecao
            rotulo="Linha"
            ajuda="Segmento de mercado a que o produto pertence (Fogões, Automotivo, Armamento…)."
            opcoes={opcoesDe(LINHAS_DE_PRODUTO, campos.linha)}
            {...defSelecao('linha')}
            {...alerta('linha')}
          />
          <Selecao
            rotulo="Família"
            ajuda="Família do produto na fábrica (Venturi, Base de Queimador, Capa, Mufla, Cartucho, Espalhador, Tubo Sede, Porta Sinal…). Agrupa itens parecidos para comparar custos e processos."
            opcoes={opcoesDe(FAMILIAS, campos.familia)}
            {...defSelecao('familia')}
          />
          {/* Origem, Programa e Ano SOP/EOP saíram da tela na 0.18.0; os valores antigos continuam guardados. */}
          <CampoData
            rotulo="Prazo para AV"
            ajuda="Data limite para a Ferkoda entregar a análise de viabilidade (a proposta) ao cliente."
            {...def('prazoCliente')}
          />
        </div>
        {itens && (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">Itens da AV</p>
            {separando && (
              <p role="status" className="etiqueta tom-alerta rounded-xl px-3.5 py-2.5 text-sm">
                Revise os itens e salve a aba para a AV virar de múltiplos itens. A mudança não pode ser desfeita depois de
                salva. Estrutura, embalagem e materiais já lançados ficam no primeiro item; as operações passam a valer para
                todos.
                {campos.volumeAnual.trim() &&
                  ` O volume atual da AV (${Number(campos.volumeAnual).toLocaleString('pt-BR')} pç/ano) deixa de valer: informe o de cada item.`}
              </p>
            )}
            <TabelaDeItensDaAv tipo="item" linhas={itens} aoMudar={setItens} />
          </div>
        )}
        {av.composicao === 'conjunto' && (
          <p className="text-xs text-texto-secundario">
            Tipo da AV: {ROTULO_COMPOSICAO.conjunto}. Os componentes são alterados na estrutura do produto, na aba Eng. Produto.
          </p>
        )}
        {av.composicao === 'unico' && av.tipo === 'completa' && (
          <div>
            {separando ? (
              <Botao tamanho="sm" icone={Undo2} onClick={() => setItens(null)}>
                Desistir de separar
              </Botao>
            ) : (
              <Botao
                tamanho="sm"
                icone={Rows3}
                onClick={separarEmItens}
                title="Para AVs com vários códigos no mesmo campo: cada código vira um item, com estrutura, volume e custo próprios."
              >
                Separar em itens
              </Botao>
            )}
          </div>
        )}
      </SecaoAv>

      <SecaoAv estado={estadosBlocos[1]} tom="ambar" className="p-5">
        <DesenhosDoCliente
          av={av}
          podeEditar={podeEditarAreaDaAv(meuPerfil, av.membros.comercial?.id, 'comercial')}
          aoMudarCompleto={setDesenhosCompletos}
        />
        <div className="mt-5">
          <DocumentosDoCliente avId={av.id} podeEditar={podeEditarAreaDaAv(meuPerfil, av.membros.comercial?.id, 'comercial')} />
        </div>
      </SecaoAv>

      <SecaoAv estado={estadosBlocos[2]} tom="verde" className="flex flex-col gap-4 p-5">
        {contatos === null ? (
          <>
            <TituloSecao>Contato</TituloSecao>
            <p className="text-sm text-texto-secundario">Carregando…</p>
          </>
        ) : (
          <TabelaDeContatos
            linhas={contatos}
            aoLimpar={() => setContatos([])}
            aoAdicionar={() => setContatos((atual) => [...(atual ?? []), novaLinhaContato(chaveLocal())])}
            aoRemover={(chave) => setContatos((atual) => (atual ?? []).filter((linha) => linha.chave !== chave))}
            aoMudar={(chave, campo, valor) =>
              setContatos((atual) =>
                (atual ?? []).map((linha) => (linha.chave === chave ? { ...linha, [campo]: valor } : linha)),
              )
            }
          />
        )}
      </SecaoAv>

      <SecaoAv estado={estadosBlocos[3]} tom="ciano" className="flex flex-col gap-4 p-5">
        <CabecalhoDaSecao
          titulo="Logística"
          ajuda="Como o produto chega ao cliente: para onde vai, de que forma é entregue e quem cuida da embalagem."
          aoLimpar={() => limpar(['localEntrega', 'conceitoLogistico', 'respEmbalagem'])}
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <CampoTexto
            rotulo="Local de entrega"
            ajuda="Planta ou endereço do cliente onde o produto será entregue."
            {...def('localEntrega')}
          />
          <CampoTexto
            rotulo="Conceito logístico"
            ajuda="Forma de abastecimento combinada com o cliente: milk run, entrega direta, consignação, estoque-pulmão, frequência de entrega etc."
            {...def('conceitoLogistico')}
          />
          <Selecao
            rotulo="Responsabilidade de embalagem final"
            ajuda="Quem fornece e responde pela embalagem final do produto: a Ferkoda ou o Cliente (embalagem retornável do cliente, por exemplo)."
            opcoes={opcoesDe(RESPONSAVEIS_PELA_EMBALAGEM, campos.respEmbalagem)}
            {...defSelecao('respEmbalagem')}
          />
        </div>
      </SecaoAv>

      <SecaoAv estado={estadosBlocos[4]} tom="lilas" className="flex flex-col gap-3 p-5">
        <CabecalhoDaSecao titulo="Observações" aoLimpar={() => limpar(['infoComplementarComercial'])} />
        <AreaTexto
          rotulo="Informações complementares"
          ajuda="Qualquer informação comercial que ajude as outras áreas e não tenha campo próprio: combinados com o cliente, contexto da negociação, urgências."
          rows={4}
          {...def('infoComplementarComercial')}
        />
      </SecaoAv>

      {erro && <MensagemErro mensagem={erro} />}
      <ErroDaAba erro={erroSalvar} />
    </form>
  );
}
