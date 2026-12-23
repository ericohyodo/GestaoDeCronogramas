'use client';

import { type FormEvent, useState } from 'react';
import type { AvResumoDTO } from '@contratos/avs.contrato';
import { mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { Botao } from '@/compartilhado/ui/Botao';
import { AreaTexto } from '@/compartilhado/ui/Campos';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { Modal, RodapeModal } from '@/compartilhado/ui/Modal';
import { useAvsStore } from '../store/use-avs-store';

const MINIMO = 10;
const MAXIMO = 500;

export type AcaoDeExclusao = 'excluir' | 'restaurar';

const TEXTOS: Record<AcaoDeExclusao, { titulo: string; descricao: string; botao: string; processando: string; exemplo: string }> = {
  excluir: {
    titulo: 'Excluir',
    descricao:
      'A AV vai para a aba "Excluídas" e nenhum dado é apagado. Se ela foi analisada e é inviável, use "Declinar AV".',
    botao: 'Excluir AV',
    processando: 'Excluindo…',
    exemplo: 'Ex.: aberta em duplicidade com a AV 26-037.',
  },
  restaurar: {
    titulo: 'Restaurar',
    descricao: 'A AV volta para a etapa em que estava. O prazo da área recomeça a contar de hoje.',
    botao: 'Restaurar AV',
    processando: 'Restaurando…',
    exemplo: 'Ex.: o cliente retomou o projeto.',
  },
};

/**
 * Pede a justificativa e exclui (ou restaura) a AV.
 * @param alvo AV e ação; `null` = fechado
 * @param aoFechar chamado ao cancelar ou concluir
 */
export function ExcluirAvModal({
  alvo,
  aoFechar,
}: {
  alvo: { av: Pick<AvResumoDTO, 'id' | 'numero'>; acao: AcaoDeExclusao } | null;
  aoFechar: () => void;
}) {
  return (
    <Modal
      aberto={alvo !== null}
      aoFechar={aoFechar}
      titulo={alvo ? `${TEXTOS[alvo.acao].titulo} ${alvo.av.numero}` : ''}
      descricao={alvo ? TEXTOS[alvo.acao].descricao : undefined}
      largura="sm"
    >
      {alvo && <Conteudo avId={alvo.av.id} acao={alvo.acao} aoFechar={aoFechar} />}
    </Modal>
  );
}

function Conteudo({ avId, acao, aoFechar }: { avId: string; acao: AcaoDeExclusao; aoFechar: () => void }) {
  const executar = useAvsStore((estado) => estado[acao]);
  const [justificativa, setJustificativa] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const textos = TEXTOS[acao];

  const enviar = async (evento: FormEvent) => {
    evento.preventDefault();
    setSalvando(true);
    setErro(null);
    try {
      await executar({ avId, justificativa });
      aoFechar();
    } catch (falha) {
      setErro(mensagemDeErro(falha));
      setSalvando(false);
    }
  };

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4">
      <AreaTexto
        rotulo="Justificativa *"
        dica={`De ${MINIMO} a ${MAXIMO} caracteres. Fica registrada no histórico da AV.`}
        value={justificativa}
        maxLength={MAXIMO}
        onChange={(e) => setJustificativa(e.target.value)}
        placeholder={textos.exemplo}
        required
      />
      {erro && <MensagemErro mensagem={erro} />}
      <RodapeModal>
        <Botao variante="fantasma" onClick={aoFechar} disabled={salvando}>
          Cancelar
        </Botao>
        <Botao
          type="submit"
          variante={acao === 'excluir' ? 'perigo' : 'primario'}
          disabled={salvando || justificativa.trim().length < MINIMO}
        >
          {salvando ? textos.processando : textos.botao}
        </Botao>
      </RodapeModal>
    </form>
  );
}
