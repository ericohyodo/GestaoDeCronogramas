'use client';

import { Plus, Save, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { Botao, BotaoIcone } from '@/compartilhado/ui/Botao';
import { EntradaNumero } from '@/compartilhado/ui/CampoNumero';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { embalagensParaEnvio, formatarQuantidade, pecasValidas, quantidadeDasPecas } from '../quantidade-da-embalagem';
import { estruturaDeDto, type NoEditavel } from './ArvoreDeEstrutura';
import { ROTULO_DO_TIPO } from './ModalDoItemDaEstrutura';
import { CLASSE_CELULA_EDITAVEL } from './TabelaDeMateriais';
import { CabecalhoDaSecao } from './SecaoAv';

// =====================================================================================================
// Bloco Embalagem da aba Produto: as embalagens fazem parte da estrutura do produto (o Mapa de Custo lê a
// mesma estrutura), mas são montadas pelo responsável pela Embalagem da AV, com gravação própria.
// Cada embalagem indica em que item da estrutura entra (ou no conjunto principal).
// =====================================================================================================

let contador = 0;
const chaveLocal = () => `emb-${Date.now()}-${contador++}`;

/** Item ainda não gravado (chave local): não pode receber embalagem até a aba ser salva. */
const ehLocal = (no: NoEditavel) => no.chave.startsWith('local-');

/** Embalagem completa: descrição e peças por embalagem válidas. */
export function embalagemCompleta(no: NoEditavel): boolean {
  return no.descricao.trim() !== '' && pecasValidas(no.pecasPorEmbalagem) !== null;
}

export function BlocoEmbalagem({
  avId,
  materiais,
  embalagens,
  aoMudar,
  podeEditar,
  responsavel,
  nomeDoConjunto,
}: {
  avId: string;
  /** Itens da estrutura (sem embalagens): onde cada embalagem pode entrar. */
  materiais: readonly NoEditavel[];
  embalagens: NoEditavel[];
  aoMudar: (embalagens: NoEditavel[]) => void;
  /** Responsável pela Embalagem desta AV (ou administrador). */
  podeEditar: boolean;
  /** Nome de quem responde pela embalagem (para os avisos). */
  responsavel: string | null;
  nomeDoConjunto: string;
}) {
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);

  const incompletas = embalagens.filter((no) => !embalagemCompleta(no)).length;
  const locais = materiais.filter((no) => FILHOS_RECEBEM.has(no.tipo) && !ehLocal(no));
  const opcoesDoPai = [
    { valor: '', rotulo: `${nomeDoConjunto} (conjunto principal)` },
    ...locais.map((no) => ({ valor: no.chave, rotulo: `${ROTULO_DO_TIPO[no.tipo]}: ${no.descricao || no.codigo}` })),
  ];

  /** Altera um campo de uma embalagem (e recalcula a quantidade a partir das peças). */
  const mudar = (chave: string, campos: Partial<NoEditavel>) => {
    setSucesso(null);
    aoMudar(
      embalagens.map((no) => {
        if (no.chave !== chave) return no;
        const novo = { ...no, ...campos };
        const quantidade = quantidadeDasPecas(novo.pecasPorEmbalagem, novo.qtdEmbalagens);
        return quantidade ? { ...novo, quantidade } : novo;
      }),
    );
  };

  const adicionar = () =>
    aoMudar([
      ...embalagens,
      {
        chave: chaveLocal(),
        paiChave: null,
        tipo: 'embalagem',
        codigo: '',
        descricao: '',
        quantidade: '',
        unidade: 'cx',
        pecasPorEmbalagem: '',
        qtdEmbalagens: '1',
      },
    ]);

  /** Grava só as embalagens (os materiais continuam como estão gravados). */
  const salvar = async () => {
    setSalvando(true);
    setErro(null);
    setSucesso(null);
    try {
      const gravada = await clienteDesktop.avs.salvarEmbalagens({ avId, embalagens: embalagensParaEnvio(embalagens) });
      aoMudar(estruturaDeDto(gravada).filter((no) => no.tipo === 'embalagem'));
      setSucesso('Embalagem salva.');
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <CabecalhoDaSecao
        titulo="Embalagem"
        ajuda="Embalagens que vão na estrutura do produto e no Mapa de Custo. Informe quantas embalagens levam quantas peças (2 caixas para 100 peças = 0,02 cx por peça). Escolha em que item da estrutura a embalagem entra; itens novos da estrutura aparecem aqui depois de salvar a aba."
        aoLimpar={() => podeEditar && aoMudar([])}
      />
      <p className="text-xs text-texto-secundario">
        Responsável: <span className="font-medium text-texto">{responsavel ?? 'ninguém designado (o Eng. Produto preenche)'}</span>
        {!podeEditar && ' — só ele (ou um administrador) altera este bloco.'}
      </p>

      {embalagens.length === 0 ? (
        <p className="rounded-lg border border-dashed border-borda px-3 py-4 text-center text-sm text-texto-secundario">
          Nenhuma embalagem informada. A aba Produto só fica completa com a embalagem.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="text-left text-xs text-texto-secundario">
                <th className="px-2 py-1 font-medium">Entra em</th>
                <th className="px-2 py-1 font-medium">Código</th>
                <th className="px-2 py-1 font-medium">Descrição</th>
                <th className="px-2 py-1 text-right font-medium">Embalagens</th>
                <th className="px-2 py-1 font-medium">Un.</th>
                <th className="px-2 py-1 text-right font-medium">Peças</th>
                <th className="px-2 py-1 text-right font-medium">Por peça</th>
                <th className="w-8" />
              </tr>
            </thead>
            <tbody>
              {embalagens.map((no) => (
                <tr key={no.chave} className="border-t border-borda/60">
                  <td className="px-2 py-1">
                    <select
                      aria-label="Item da estrutura em que a embalagem entra"
                      className={CLASSE_CELULA_EDITAVEL}
                      disabled={!podeEditar}
                      value={no.paiChave ?? ''}
                      onChange={(e) => mudar(no.chave, { paiChave: e.target.value || null })}
                    >
                      {opcoesDoPai.map((opcao) => (
                        <option key={opcao.valor} value={opcao.valor}>
                          {opcao.rotulo}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-2 py-1">
                    <input aria-label="Código da embalagem" className={CLASSE_CELULA_EDITAVEL} disabled={!podeEditar} value={no.codigo} onChange={(e) => mudar(no.chave, { codigo: e.target.value })} />
                  </td>
                  <td className="px-2 py-1">
                    <input aria-label="Descrição da embalagem" className={CLASSE_CELULA_EDITAVEL} maxLength={200} disabled={!podeEditar} value={no.descricao} onChange={(e) => mudar(no.chave, { descricao: e.target.value })} />
                  </td>
                  <td className="px-2 py-1">
                    <EntradaNumero aria-label="Quantidade de embalagens" className={`${CLASSE_CELULA_EDITAVEL} text-right`} disabled={!podeEditar} valor={no.qtdEmbalagens} aoMudar={(v) => mudar(no.chave, { qtdEmbalagens: v })} />
                  </td>
                  <td className="px-2 py-1">
                    <input aria-label="Unidade da embalagem" className={CLASSE_CELULA_EDITAVEL} maxLength={10} disabled={!podeEditar} value={no.unidade} onChange={(e) => mudar(no.chave, { unidade: e.target.value })} />
                  </td>
                  <td className="px-2 py-1">
                    <EntradaNumero aria-label="Quantidade de peças" className={`${CLASSE_CELULA_EDITAVEL} text-right`} disabled={!podeEditar} valor={no.pecasPorEmbalagem} aoMudar={(v) => mudar(no.chave, { pecasPorEmbalagem: v })} />
                  </td>
                  <td className="px-2 py-1 text-right tabular-nums text-texto-secundario">{formatarQuantidade(no.quantidade)}</td>
                  <td className="px-1 py-1">
                    {podeEditar && (
                      <BotaoIcone icone={Trash2} rotulo="Remover embalagem" onClick={() => aoMudar(embalagens.filter((e) => e.chave !== no.chave))} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {erro && <MensagemErro mensagem={erro} aoFechar={() => setErro(null)} />}
      {podeEditar && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Botao tamanho="xs" icone={Plus} onClick={adicionar}>
            Adicionar embalagem
          </Botao>
          <div className="flex items-center gap-3">
            {sucesso && <p className="text-xs text-texto-secundario">{sucesso}</p>}
            {incompletas > 0 && (
              <p className="text-xs text-texto-secundario">
                Para salvar, preencha a descrição e as peças (número inteiro) de {incompletas === 1 ? 'uma embalagem' : `${incompletas} embalagens`}.
              </p>
            )}
            <Botao variante="secundario" icone={Save} disabled={salvando || incompletas > 0} onClick={() => void salvar()}>
              {salvando ? 'Salvando…' : 'Salvar embalagem'}
            </Botao>
          </div>
        </div>
      )}
    </div>
  );
}

/** Tipos que recebem itens dentro (onde uma embalagem pode entrar). */
const FILHOS_RECEBEM = new Set(['conjunto', 'componente']);
