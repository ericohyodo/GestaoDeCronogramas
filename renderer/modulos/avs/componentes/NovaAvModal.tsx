'use client';

import clsx from 'clsx';
import { useRouter } from 'next/navigation';
import { Boxes, Package, Rows3, type LucideIcon } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { COMPOSICOES_AV, type AreaEquipeAvDTO, type ComposicaoAvDTO } from '@contratos/avs.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { Botao } from '@/compartilhado/ui/Botao';
import { CampoNumero } from '@/compartilhado/ui/CampoNumero';
import { CampoTexto, Selecao } from '@/compartilhado/ui/Campos';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { Modal, RodapeModal } from '@/compartilhado/ui/Modal';
import { AREAS_SELECIONAVEIS, opcoesDaArea, padroesGerais } from '../equipe';
import { linhasEmBranco, prepararItens, ROTULO_COMPOSICAO, type LinhaDeItem } from '../itens-da-av';
import { ROTULO_AREA } from '../rotulos';
import { useMeuPerfilAv } from '../store/use-meu-perfil-av';
import { useAvsStore } from '../store/use-avs-store';
import { TabelaDeItensDaAv } from './TabelaDeItensDaAv';

/** Linhas em branco com que o modal abre em cada tipo. */
const LINHAS_INICIAIS = 4;

const DETALHE_DO_TIPO: Record<ComposicaoAvDTO, { icone: LucideIcon; texto: string }> = {
  unico: { icone: Package, texto: 'Um produto, com uma estrutura e um custo.' },
  multiplo: { icone: Rows3, texto: 'Produtos parecidos, com o mesmo roteiro. Cada um tem a sua estrutura e o seu custo.' },
  conjunto: { icone: Boxes, texto: 'Um produto montado com componentes, cada um com o seu roteiro.' },
};

export function NovaAvModal({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void }) {
  return (
    <Modal aberto={aberto} aoFechar={aoFechar} titulo="Nova AV" descricao="Abertura comercial de uma Análise de Viabilidade." largura="lg">
      <Conteudo aoFechar={aoFechar} />
    </Modal>
  );
}

function Conteudo({ aoFechar }: { aoFechar: () => void }) {
  const router = useRouter();
  const criar = useAvsStore((estado) => estado.criar);
  const membros = useAvsStore((estado) => estado.membros);
  const carregarMembros = useAvsStore((estado) => estado.carregarMembros);

  // Escolha obrigatória: sem ela o restante do formulário não aparece.
  const [composicao, setComposicao] = useState<ComposicaoAvDTO | null>(null);
  const [itens, setItens] = useState<LinhaDeItem[]>(() => linhasEmBranco(LINHAS_INICIAIS));
  const [componentes, setComponentes] = useState<LinhaDeItem[]>(() => linhasEmBranco(LINHAS_INICIAIS));
  const [volumeAnual, setVolumeAnual] = useState('');
  const [descricao, setDescricao] = useState('');
  const [cliente, setCliente] = useState('');
  const [codigo, setCodigo] = useState('');
  const [complexidade, setComplexidade] = useState('');
  const [solicitante, setSolicitante] = useState('');
  const [prazoCliente, setPrazoCliente] = useState('');
  const meuPerfil = useMeuPerfilAv((estado) => estado.perfil);
  const carregarMeuPerfil = useMeuPerfilAv((estado) => estado.carregar);
  const [equipe, setEquipe] = useState<Partial<Record<AreaEquipeAvDTO, string>>>({});
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    void carregarMembros();
    void carregarMeuPerfil();
    // Pré-preenche com os padrões gerais (Configurações das AVs); a pessoa pode trocar antes de criar.
    clienteDesktop.avs
      .obterEquipePadrao()
      .then((padroes) => setEquipe((atual) => ({ ...padroesGerais(padroes), ...atual })))
      .catch(() => undefined);
  }, [carregarMembros, carregarMeuPerfil]);

  const enviar = async (evento: FormEvent) => {
    evento.preventDefault();
    if (!composicao) return;
    setErro(null);
    const lista =
      composicao === 'multiplo' ? prepararItens(itens, 'item') : composicao === 'conjunto' ? prepararItens(componentes, 'componente') : null;
    if (lista?.erro) {
      setErro(lista.erro);
      return;
    }
    setSalvando(true);
    try {
      const nova = await criar({
        composicao,
        ...(composicao === 'multiplo' ? { itens: lista?.itens ?? [] } : {}),
        ...(composicao === 'conjunto'
          ? {
              componentes: (lista?.itens ?? []).map((item) => ({ codigo: item.codigo, descricao: item.descricao })),
              volumeAnual: volumeAnual.trim() ? Number(volumeAnual) : null,
            }
          : {}),
        descricao,
        cliente: cliente || null,
        codigo: composicao === 'multiplo' ? null : codigo || null,
        complexidade: complexidade || null,
        solicitante: solicitante || null,
        prazoCliente: prazoCliente || null,
        // O Comercial é quem abre a AV.
        membros: { ...equipe, comercial: meuPerfil?.usuarioId ?? null },
      });
      aoFechar();
      router.push(`/avs/detalhe/?id=${nova.id}`);
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4">
      <fieldset>
        <legend className="mb-1.5 text-xs font-medium text-texto-secundario">Tipo de AV (obrigatório)</legend>
        <div className="grid grid-cols-3 gap-2">
          {COMPOSICOES_AV.map((tipo) => {
            const { icone: Icone, texto } = DETALHE_DO_TIPO[tipo];
            return (
              <label
                key={tipo}
                className={clsx(
                  'flex cursor-pointer flex-col gap-1 rounded-lg border px-3 py-2.5 focus-within:ring-2 focus-within:ring-primaria/40',
                  composicao === tipo ? 'border-primaria bg-primaria/10' : 'border-borda bg-superficie-solida/60 hover:border-primaria/50',
                )}
              >
                <input
                  type="radio"
                  name="composicao"
                  className="sr-only"
                  checked={composicao === tipo}
                  onChange={() => {
                    setComposicao(tipo);
                    setErro(null);
                  }}
                />
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <Icone aria-hidden className={clsx('size-4', composicao === tipo ? 'text-primaria' : 'text-texto-sutil')} />
                  {ROTULO_COMPOSICAO[tipo]}
                </span>
                <span className="text-xs text-texto-secundario">{texto}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      {composicao && (
        <>
      {composicao === 'conjunto' ? (
        <>
          <div className="grid grid-cols-[1fr_2fr_1fr] gap-3">
            <CampoTexto rotulo="Código do conjunto" value={codigo} onChange={(e) => setCodigo(e.target.value)} required />
            <CampoTexto
              rotulo="Descrição do conjunto"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              maxLength={200}
              required
            />
            <CampoNumero rotulo="Volume anual" valor={volumeAnual} aoMudar={setVolumeAnual} />
          </div>
          <div>
            <p className="text-xs font-medium text-texto-secundario">Componentes (2º nível)</p>
            <p className="mb-1 text-xs text-texto-sutil">
              Já entram na estrutura do produto, com quantidade 1. A Eng. Produto ajusta e inclui matérias-primas e insumos.
            </p>
            <TabelaDeItensDaAv tipo="componente" linhas={componentes} aoMudar={setComponentes} />
          </div>
        </>
      ) : (
        <CampoTexto
          rotulo={composicao === 'multiplo' ? 'Descrição da AV' : 'Descrição do item/produto'}
          dica={composicao === 'multiplo' ? 'O nome do grupo de itens, que identifica a AV nas listas.' : undefined}
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          placeholder={composicao === 'multiplo' ? 'Ex.: Suportes de queimador da linha X' : 'Ex.: Suporte de queimador para fogão modelo X'}
          maxLength={200}
          required
        />
      )}
      {composicao === 'multiplo' && <TabelaDeItensDaAv tipo="item" linhas={itens} aoMudar={setItens} />}
      <div className="grid grid-cols-2 gap-3">
        <CampoTexto rotulo="Cliente" value={cliente} onChange={(e) => setCliente(e.target.value)} />
        {composicao === 'unico' && <CampoTexto rotulo="Código" value={codigo} onChange={(e) => setCodigo(e.target.value)} />}
        <CampoTexto
          rotulo="Complexidade"
          value={complexidade}
          onChange={(e) => setComplexidade(e.target.value)}
          placeholder="Ex.: Baixa, média, alta"
        />
        <CampoTexto
          rotulo="Solicitante"
          value={solicitante}
          onChange={(e) => setSolicitante(e.target.value)}
        />
        <CampoTexto
          rotulo="Prazo do cliente"
          type="date"
          classeContainer={composicao === 'unico' ? 'col-span-2' : undefined}
          value={prazoCliente}
          onChange={(e) => setPrazoCliente(e.target.value)}
        />
      </div>

      <div>
        <p className="mb-2 text-xs font-medium text-texto-secundario">Equipe responsável por área</p>
        <p className="mb-2 text-xs text-texto-sutil">
          Cada área lista só quem tem a atribuição dela. Os nomes já vêm com o padrão configurado; Eng. Produto em
          branco é definido pela linha, ao preenchê-la na aba Comercial.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <CampoTexto rotulo={ROTULO_AREA.comercial} value={membros.find((membro) => membro.id === meuPerfil?.usuarioId)?.nome ?? ''} readOnly dica="Quem abre a AV." />
          {AREAS_SELECIONAVEIS.map((area) => (
            <Selecao
              key={area}
              rotulo={ROTULO_AREA[area]}
              opcoes={opcoesDaArea(area, membros, area === 'produto' ? '— pelo padrão da linha —' : '— ninguém designado ainda —', equipe[area])}
              value={equipe[area] ?? ''}
              onChange={(e) => setEquipe((atual) => ({ ...atual, [area]: e.target.value || undefined }))}
            />
          ))}
        </div>
      </div>
        </>
      )}

      {erro && <MensagemErro mensagem={erro} />}
      <RodapeModal>
        <Botao variante="fantasma" onClick={aoFechar} disabled={salvando}>
          Cancelar
        </Botao>
        <Botao type="submit" variante="primario" disabled={salvando || !composicao}>
          {salvando ? 'Criando…' : 'Criar AV'}
        </Botao>
      </RodapeModal>
    </form>
  );
}
