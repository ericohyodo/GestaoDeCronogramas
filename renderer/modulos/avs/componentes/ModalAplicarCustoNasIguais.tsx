'use client';

// =====================================================================================================
// Mapa de Custo: depois de digitar o custo unitário de um material, oferece o mesmo custo às outras linhas
// do mesmo material (código igual ou descrição parecida). Lista o que vai mudar e pede "Aplicar a todas"
// ou "Não aplicar".
// =====================================================================================================
import { CASAS_MINIMAS_MOEDA, formatarNumeroBr } from '@/compartilhado/numero';
import { Botao } from '@/compartilhado/ui/Botao';
import { Modal, RodapeModal } from '@/compartilhado/ui/Modal';
import type { LinhaSimilar } from '../materiais-similares';
import { ROTULO_SECAO_CUSTO_MATERIAL } from '../rotulos';

/** Custo em R$ com 2 a 4 casas, no padrão brasileiro; vazio vira "—". */
const custoEmTexto = (texto: string): string => (texto.trim() ? `R$ ${formatarNumeroBr(texto, 4, { minimas: CASAS_MINIMAS_MOEDA })}` : '—');

/**
 * @param proposta material de origem, custo digitado e linhas encontradas; `null` = fechado
 * @param aoAplicar aplica o custo em todas as linhas listadas
 * @param aoFechar fecha sem aplicar
 */
export function ModalAplicarCustoNasIguais({
  proposta,
  aoAplicar,
  aoFechar,
}: {
  proposta: { descricao: string; custoUnitario: string; similares: LinhaSimilar[] } | null;
  aoAplicar: () => void;
  aoFechar: () => void;
}) {
  const quantidade = proposta?.similares.length ?? 0;
  return (
    <Modal aberto={proposta !== null} titulo="Aplicar o custo nos itens iguais?" aoFechar={aoFechar} largura="md">
      {proposta && (
        <div className="flex flex-col gap-3 text-sm">
          <p className="text-texto-secundario">
            {quantidade === 1 ? 'Há outro item' : `Há outros ${quantidade} itens`} de{' '}
            <span className="font-semibold text-texto">{proposta.descricao || 'mesmo material'}</span> no Mapa de Custo.
            Aplicar o custo unitário de <span className="font-semibold text-texto tabular-nums">{custoEmTexto(proposta.custoUnitario)}</span>{' '}
            {quantidade === 1 ? 'nele' : 'em todos'}? O custo total de cada um é recalculado pela sua quantidade bruta.
          </p>
          <ul className="flex max-h-64 flex-col gap-1 overflow-y-auto rounded-lg border border-borda/60 bg-superficie-solida/60 p-2">
            {proposta.similares.map(({ secao, linha }) => (
              <li key={linha.chave} className="flex flex-wrap items-baseline justify-between gap-2 px-1 py-0.5">
                <span className="min-w-0 break-words">
                  <span className="text-xs text-texto-sutil">{ROTULO_SECAO_CUSTO_MATERIAL[secao]} · </span>
                  {[linha.codigoItem, linha.descricao].filter((parte) => parte.trim()).join(' · ')}
                </span>
                <span className="text-xs tabular-nums text-texto-secundario">
                  {custoEmTexto(linha.custoUnitario)} → {custoEmTexto(proposta.custoUnitario)}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-texto-sutil">Nada é gravado antes do “Salvar”.</p>
        </div>
      )}
      <RodapeModal>
        <Botao variante="fantasma" onClick={aoFechar}>
          Não aplicar
        </Botao>
        <Botao variante="primario" onClick={aoAplicar}>
          Aplicar a todas
        </Botao>
      </RodapeModal>
    </Modal>
  );
}
