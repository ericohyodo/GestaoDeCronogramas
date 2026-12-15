'use client';

import { Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { SecaoComSugestaoDTO } from '@contratos/avs.contrato';
import type { SugestoesSecaoAvDTO } from '@contratos/ia.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { Botao } from '@/compartilhado/ui/Botao';
import { Ajuda } from '@/compartilhado/ui/Ajuda';

/**
 * Consulta se a IA das AVs está configurada. Sem cache de sessão: a chave pode ser configurada ou removida
 * nas Configurações sem recarregar o app, e a consulta é local (IPC), barata.
 */
function consultarIaConfigurada(): Promise<boolean> {
  return clienteDesktop.ia
    .estadoAvs()
    .then((estado) => estado.configurada)
    .catch(() => false);
}

/**
 * Botão "Sugerir com IA" da aba. Só aparece com a IA das AVs configurada e para quem edita a área (o servidor
 * confere de novo). Pede as sugestões e entrega ao painel; nada é gravado aqui.
 * @param avId AV aberta
 * @param secao aba (produto, processo ou custo)
 * @param podeEditar o usuário logado edita a área desta AV
 * @param aoReceber recebe as sugestões para abrir o painel
 */
export function BotaoSugerirComIa({
  avId,
  secao,
  podeEditar,
  aoReceber,
}: {
  avId: string;
  secao: SecaoComSugestaoDTO;
  podeEditar: boolean;
  aoReceber: (sugestoes: SugestoesSecaoAvDTO) => void;
}) {
  const [configurada, setConfigurada] = useState(false);
  const [pedindo, setPedindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    void consultarIaConfigurada().then((valor) => {
      if (ativo) setConfigurada(valor);
    });
    return () => {
      ativo = false;
    };
  }, []);

  if (!configurada || !podeEditar) return null;

  const pedir = async () => {
    setErro(null);
    setPedindo(true);
    try {
      aoReceber(await clienteDesktop.ia.sugerirSecaoAv({ avId, secao }));
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setPedindo(false);
    }
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-1.5">
        <Botao tamanho="sm" icone={Sparkles} disabled={pedindo} onClick={() => void pedir()}>
          {pedindo ? 'Consultando a IA…' : 'Sugerir com IA'}
        </Botao>
        <Ajuda texto="A IA compara com até 5 AVs parecidas e sugere o que falta. Você aceita ou descarta cada sugestão; só os campos vazios são preenchidos e nada é gravado antes de Salvar." />
      </div>
      {erro && (
        <p role="alert" className="max-w-80 text-right text-xs text-perigo">
          {erro}
        </p>
      )}
    </div>
  );
}
