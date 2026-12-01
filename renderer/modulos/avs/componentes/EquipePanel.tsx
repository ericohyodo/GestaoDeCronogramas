'use client';

import { useEffect, useState } from 'react';
import { AREAS_EQUIPE_AV, type AreaEquipeAvDTO, type AvDetalheDTO } from '@contratos/avs.contrato';
import { mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { Botao } from '@/compartilhado/ui/Botao';
import { Selecao } from '@/compartilhado/ui/Campos';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { PainelVidro } from '@/compartilhado/ui/PainelVidro';
import { opcoesDaArea } from '../equipe';
import { ROTULO_AREA } from '../rotulos';
import { useAvsStore } from '../store/use-avs-store';
import { TituloSecao } from './SecaoAv';

/** O estado inicial só é recalculado ao montar: depende de `AvDetalhe` estar montado com
 * `key={av.id}` lá em cima (ver `pagina-detalhe-av.tsx`) pra reiniciar a seleção ao trocar de AV. */
export function EquipePanel({ av }: { av: AvDetalheDTO }) {
  const membros = useAvsStore((estado) => estado.membros);
  const carregarMembros = useAvsStore((estado) => estado.carregarMembros);
  const atualizarEquipe = useAvsStore((estado) => estado.atualizarEquipe);
  const aplicarAoGrupo = useAvsStore((estado) => estado.aplicarAoGrupo);

  const [equipe, setEquipe] = useState<Partial<Record<AreaEquipeAvDTO, string>>>(() =>
    Object.fromEntries(AREAS_EQUIPE_AV.map((area) => [area, av.membros[area]?.id ?? ''])),
  );
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aplicarNoGrupo, setAplicarNoGrupo] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    void carregarMembros();
  }, [carregarMembros]);

  // Quando o servidor muda a equipe (ex.: Eng. Produto designado ao salvar a linha na aba Comercial),
  // o painel acompanha. Só sobrescreve se a pessoa não tiver mexido na seleção ainda sem salvar.
  const equipeDoServidor = JSON.stringify(AREAS_EQUIPE_AV.map((area) => av.membros[area]?.id ?? ''));
  const [ultimaDoServidor, setUltimaDoServidor] = useState(equipeDoServidor);
  if (equipeDoServidor !== ultimaDoServidor) {
    const anterior = JSON.parse(ultimaDoServidor) as string[];
    const semEdicaoLocal = AREAS_EQUIPE_AV.every((area, i) => (equipe[area] ?? '') === anterior[i]);
    setUltimaDoServidor(equipeDoServidor);
    if (semEdicaoLocal) setEquipe(Object.fromEntries(AREAS_EQUIPE_AV.map((area) => [area, av.membros[area]?.id ?? ''])));
  }


  const salvar = async () => {
    setSalvando(true);
    setErro(null);
    setAviso(null);
    try {
      await atualizarEquipe({ avId: av.id, membros: equipe });
      if (av.grupo && aplicarNoGrupo) {
        const { aplicadas, ignoradas } = await aplicarAoGrupo({ avId: av.id, secao: 'equipe' });
        setAviso(
          `Equipe aplicada a ${aplicadas} AV(s) do grupo` +
            (ignoradas.length ? `; ignoradas: ${ignoradas.map((i) => `${i.numero} (${i.motivo})`).join(', ')}.` : '.'),
        );
      }
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <PainelVidro className="flex flex-col gap-3 p-5">
      <TituloSecao>Equipe por área</TituloSecao>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {AREAS_EQUIPE_AV.map((area) => (
          <Selecao
            key={area}
            rotulo={ROTULO_AREA[area]}
            ajuda={
              area === 'embalagem'
                ? 'Pessoa responsável pelo bloco Embalagem da estrutura do produto (escolhida entre quem tem a atribuição de Produto).'
                : `Pessoa responsável pela área ${ROTULO_AREA[area]}: só ela (e quem for administrador) preenche a aba correspondente e libera a próxima etapa.`
            }
            opcoes={opcoesDaArea(area, membros, '— ninguém designado —', equipe[area])}
            value={equipe[area] ?? ''}
            onChange={(e) => setEquipe((atual) => ({ ...atual, [area]: e.target.value }))}
          />
        ))}
      </div>
      {av.grupo && (
        <label className="flex items-center gap-2 text-xs text-texto-secundario">
          <input
            type="checkbox"
            className="size-4 accent-primaria"
            checked={aplicarNoGrupo}
            onChange={(e) => setAplicarNoGrupo(e.target.checked)}
          />
          Aplicar também às demais AVs do grupo &ldquo;{av.grupo.nome}&rdquo;
        </label>
      )}
      {aviso && <p className="text-xs text-texto-secundario">{aviso}</p>}
      {erro && <MensagemErro mensagem={erro} />}
      <Botao variante="secundario" onClick={() => void salvar()} disabled={salvando} className="self-end">
        {salvando ? 'Salvando…' : 'Salvar equipe'}
      </Botao>
    </PainelVidro>
  );
}
