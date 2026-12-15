'use client';

import { Save, Trash2, Users } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { AREAS_COM_PADRAO_AV, type AreaComPadraoAvDTO, type PadraoDaEquipeDTO } from '@contratos/avs.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { Botao, BotaoIcone } from '@/compartilhado/ui/Botao';
import { CampoTexto, Selecao } from '@/compartilhado/ui/Campos';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { PainelVidro } from '@/compartilhado/ui/PainelVidro';
import { opcoesDaArea } from '../equipe';
import { ROTULO_AREA } from '../rotulos';
import { useAvsStore } from '../store/use-avs-store';

// =====================================================================================================
// Configurações das AVs → Equipe padrão (só administrador): quem vem preenchido em cada área da Nova AV.
// Uma linha geral por área; padrões por linha de produto (ex.: Eng. Produto da linha "Fogões") são opcionais
// e vencem o geral. O Comercial não entra: é sempre quem abre a AV.
// =====================================================================================================

/** `geral`: a linha "todas as linhas" da área (fixa, sem remover). */
type Linha = PadraoDaEquipeDTO & { chave: string; geral: boolean };

let contador = 0;
const novaChave = () => `p${++contador}`;

/** Garante uma linha geral para cada área (mesmo sem padrão gravado). */
function comLinhasGerais(padroes: PadraoDaEquipeDTO[]): Linha[] {
  const linhas: Linha[] = padroes.map((padrao) => ({ ...padrao, chave: novaChave(), geral: !padrao.linha }));
  for (const area of AREAS_COM_PADRAO_AV) {
    if (!linhas.some((linha) => linha.area === area && !linha.linha)) {
      linhas.push({ area, linha: '', usuarioId: '', chave: novaChave(), geral: true });
    }
  }
  return linhas.sort((a, b) => AREAS_COM_PADRAO_AV.indexOf(a.area) - AREAS_COM_PADRAO_AV.indexOf(b.area) || a.linha.localeCompare(b.linha));
}

export function ConfiguracaoEquipePadrao() {
  const membros = useAvsStore((estado) => estado.membros);
  const carregarMembros = useAvsStore((estado) => estado.carregarMembros);
  const [linhas, setLinhas] = useState<Linha[] | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);

  useEffect(() => {
    void carregarMembros();
    clienteDesktop.avs
      .obterEquipePadrao()
      .then((padroes) => setLinhas(comLinhasGerais(padroes)))
      .catch((falha: unknown) => setErro(mensagemDeErro(falha)));
  }, [carregarMembros]);

  /** Altera uma linha da tabela. */
  const mudar = (chave: string, campos: Partial<Linha>) => {
    setSucesso(null);
    setLinhas((atual) => atual?.map((linha) => (linha.chave === chave ? { ...linha, ...campos } : linha)) ?? null);
  };

  /** Grava todos os padrões (linhas sem pessoa são descartadas). */
  const salvar = async (evento: FormEvent) => {
    evento.preventDefault();
    if (!linhas) return;
    setSalvando(true);
    setErro(null);
    setSucesso(null);
    try {
      const gravados = await clienteDesktop.avs.salvarEquipePadrao(
        linhas.filter((linha) => linha.usuarioId && (linha.geral || linha.linha.trim())).map(({ area, linha, usuarioId }) => ({ area, linha: linha.trim(), usuarioId })),
      );
      setLinhas(comLinhasGerais(gravados));
      setSucesso('Equipe padrão salva. Vale para as próximas AVs.');
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <PainelVidro className="p-6">
      <header className="flex items-start gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primaria/10 text-primaria">
          <Users aria-hidden className="size-5" />
        </div>
        <div>
          <h2 className="text-base font-semibold">Equipe padrão</h2>
          <p className="mt-0.5 text-sm text-texto-secundario">
            Quem já vem escolhido em cada área ao abrir uma AV. O Comercial é sempre quem abre a AV. Um padrão para uma
            linha de produto específica (ex.: Eng. Produto da linha Fogões) vence o padrão geral da área. Só aparecem
            pessoas com a atribuição da área (Embalagem usa a de Produto); ajuste as atribuições em Usuários.
          </p>
        </div>
      </header>

      {erro && <MensagemErro className="mt-4" mensagem={erro} aoFechar={() => setErro(null)} />}

      {linhas && (
        <form onSubmit={(evento) => void salvar(evento)} className="mt-4 flex flex-col gap-3">
          {linhas.map((linha) => (
            <div key={linha.chave} className="grid grid-cols-[10rem_1fr_1fr_2rem] items-end gap-3">
              <p className="pb-2 text-sm font-medium">{ROTULO_AREA[linha.area]}</p>
              <CampoTexto
                rotulo="Linha de produto"
                placeholder={linha.geral ? 'Todas as linhas' : 'Ex.: Fogões'}
                maxLength={60}
                value={linha.linha}
                readOnly={linha.geral}
                onChange={(e) => mudar(linha.chave, { linha: e.target.value })}
              />
              <Selecao
                rotulo="Responsável"
                opcoes={opcoesDaArea(linha.area, membros, '— sem padrão —', linha.usuarioId)}
                value={linha.usuarioId}
                onChange={(e) => mudar(linha.chave, { usuarioId: e.target.value })}
              />
              {!linha.geral ? (
                <BotaoIcone
                  icone={Trash2}
                  rotulo="Remover padrão da linha"
                  onClick={() => setLinhas((atual) => atual?.filter((l) => l.chave !== linha.chave) ?? null)}
                />
              ) : (
                <span />
              )}
            </div>
          ))}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Selecao
              rotulo="Padrão para uma linha específica"
              opcoes={[
                { valor: '', rotulo: 'Adicionar para a área…' },
                ...AREAS_COM_PADRAO_AV.map((area) => ({ valor: area, rotulo: ROTULO_AREA[area] })),
              ]}
              value=""
              onChange={(e) => {
                const area = e.target.value as AreaComPadraoAvDTO;
                if (area) setLinhas((atual) => [...(atual ?? []), { area, linha: '', usuarioId: '', chave: novaChave(), geral: false }]);
              }}
            />
            <div className="flex items-center gap-3">
              {sucesso && <p className="text-sm text-texto-secundario">{sucesso}</p>}
              <Botao type="submit" variante="primario" icone={Save} disabled={salvando}>
                {salvando ? 'Salvando…' : 'Salvar equipe padrão'}
              </Botao>
            </div>
          </div>
        </form>
      )}
    </PainelVidro>
  );
}
