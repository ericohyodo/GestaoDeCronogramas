'use client';

import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useState } from 'react';
import type { AreaEquipeAvDTO } from '@contratos/avs.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { Botao } from '@/compartilhado/ui/Botao';
import { CampoTexto, Selecao } from '@/compartilhado/ui/Campos';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { Modal, RodapeModal } from '@/compartilhado/ui/Modal';
import { AREAS_SELECIONAVEIS, opcoesDaArea, padroesGerais } from '../equipe';
import { ROTULO_AREA } from '../rotulos';
import { useMeuPerfilAv } from '../store/use-meu-perfil-av';
import { useAvsStore } from '../store/use-avs-store';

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
    setSalvando(true);
    setErro(null);
    try {
      const nova = await criar({
        descricao,
        cliente: cliente || null,
        codigo: codigo || null,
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
      <CampoTexto
        rotulo="Descrição do item/produto"
        value={descricao}
        onChange={(e) => setDescricao(e.target.value)}
        placeholder="Ex.: Suporte de queimador para fogão modelo X"
        maxLength={200}
        required
      />
      <div className="grid grid-cols-2 gap-3">
        <CampoTexto rotulo="Cliente" value={cliente} onChange={(e) => setCliente(e.target.value)} />
        <CampoTexto rotulo="Código" value={codigo} onChange={(e) => setCodigo(e.target.value)} />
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
          classeContainer="col-span-2"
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

      {erro && <MensagemErro mensagem={erro} />}
      <RodapeModal>
        <Botao variante="fantasma" onClick={aoFechar} disabled={salvando}>
          Cancelar
        </Botao>
        <Botao type="submit" variante="primario" disabled={salvando}>
          {salvando ? 'Criando…' : 'Criar AV'}
        </Botao>
      </RodapeModal>
    </form>
  );
}
