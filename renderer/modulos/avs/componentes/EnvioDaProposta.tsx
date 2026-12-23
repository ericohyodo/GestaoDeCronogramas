'use client';

import { Send } from 'lucide-react';
import { useState } from 'react';
import type { AvDetalheDTO } from '@contratos/avs.contrato';
import { mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { dataLocal, formatarDataLocal, hojeIso } from '@/compartilhado/formatacao';
import { Botao } from '@/compartilhado/ui/Botao';
import { CampoData } from '@/compartilhado/ui/Campos';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { useAvsStore } from '../store/use-avs-store';
import { podeEditarAreaDaAv, useMeuPerfilAv } from '../store/use-meu-perfil-av';
import { SecaoAv, TituloSecao } from './SecaoAv';

// =====================================================================================================
// Finalização Comercial: o Comercial informa o dia em que enviou a proposta ao cliente. Sem essa data
// a AV não é finalizada (nem a de portfólio concluída). Usado na AV normal e na de portfólio.
// =====================================================================================================

/**
 * Bloco "Envio da proposta".
 * @param av AV aberta
 */
export function EnvioDaProposta({ av }: { av: AvDetalheDTO }) {
  const informar = useAvsStore((estado) => estado.informarEnvioDaProposta);
  const meuPerfil = useMeuPerfilAv((estado) => estado.perfil);
  const gravada = av.dataProposta ? dataLocal(av.dataProposta) : '';
  const [data, setData] = useState(gravada);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const naEtapa = av.etapaAtual.chave === 'proposta_enviada';
  const editavel = naEtapa && podeEditarAreaDaAv(meuPerfil, av.membros.comercial?.id, 'comercial');
  const alterada = data !== gravada;

  /** Grava a data digitada (vazia = desfaz o envio). */
  const salvar = async () => {
    setSalvando(true);
    setErro(null);
    try {
      await informar(av.id, data || null);
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setSalvando(false);
    }
  };

  if (!naEtapa) {
    return (
      <SecaoAv tom="azul" className="flex flex-col gap-2 p-5">
        <TituloSecao>Envio da proposta</TituloSecao>
        <p className="text-sm text-texto-secundario">
          {av.propostaEnviada && av.dataProposta
            ? `Proposta enviada ao cliente em ${formatarDataLocal(av.dataProposta)}.`
            : av.etapaAtual.terminal || av.etapaAtual.chave === 'sd_aberta'
              ? 'Data de envio da proposta não registrada.'
              : 'A data de envio é informada pelo Comercial depois que o Mapa de Custo for liberado.'}
        </p>
      </SecaoAv>
    );
  }

  return (
    <SecaoAv tom="azul" className="flex flex-col gap-3 p-5">
      <TituloSecao>Envio da proposta</TituloSecao>
      <p className="text-sm text-texto-secundario">
        {av.propostaEnviada
          ? 'Proposta registrada como enviada. Corrija a data, se precisar.'
          : 'Envie a proposta ao cliente com os valores abaixo e informe aqui a data do envio.'}
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <CampoData
          rotulo="Data de envio da proposta *"
          value={data}
          max={hojeIso()}
          disabled={!editavel || salvando}
          onChange={(e) => setData(e.target.value)}
          classeContainer="w-56"
        />
        {editavel && (
          <Botao icone={Send} disabled={!alterada || salvando} onClick={salvar}>
            {salvando ? 'Salvando…' : 'Salvar data'}
          </Botao>
        )}
      </div>
      {!editavel && <p className="text-xs text-texto-sutil">Só o Comercial da AV (ou o administrador) informa a data.</p>}
      {erro && <MensagemErro mensagem={erro} />}
    </SecaoAv>
  );
}
