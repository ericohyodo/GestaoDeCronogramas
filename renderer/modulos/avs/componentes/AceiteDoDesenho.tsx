'use client';

import { CircleCheck } from 'lucide-react';
import type { PropostaDesignDTO } from '@contratos/avs.contrato';
import { formatarDataHora } from '@/compartilhado/formatacao';
import { Ajuda } from '@/compartilhado/ui/Ajuda';

// Aceite do desenho do cliente (aba Eng. Produto, bloco Desenhos): a Eng. Produto aceita o desenho enviado pelo
// Comercial como veio. Libera o bloco seguinte sem o desenho Ferkoda e é exclusivo com a proposta Ferkoda de
// design. O servidor registra quem aceitou e quando, ao salvar a aba.

/**
 * Por que a caixa está travada (ou `null` se pode ser marcada).
 * @param podeEditar o usuário edita a área de Produto desta AV
 * @param qtdDesenhosDoCliente anexos da aba Comercial
 * @param proposta proposta Ferkoda de design da AV
 */
export function motivoDoAceiteTravado(podeEditar: boolean, qtdDesenhosDoCliente: number, proposta: PropostaDesignDTO): string | null {
  if (!podeEditar) return 'Só o responsável pela Eng. Produto marca o aceite.';
  if (proposta.status === 'pendente') return 'A proposta Ferkoda de design está com o Comercial para aprovação.';
  if (qtdDesenhosDoCliente === 0 && !proposta.desenhoAceito) return 'O Comercial ainda não anexou o desenho do cliente.';
  return null;
}

/**
 * Caixa "Aceite do desenho do cliente" com o registro de quem aceitou.
 * @param proposta proposta da AV (carrega o aceite)
 * @param aoMudar marca ou desmarca o aceite (a tela desmarca a proposta, que é exclusiva)
 * @param podeEditar o usuário edita a área de Produto desta AV
 * @param qtdDesenhosDoCliente anexos da aba Comercial
 */
export function AceiteDoDesenho({
  proposta,
  aoMudar,
  podeEditar,
  qtdDesenhosDoCliente,
}: {
  proposta: PropostaDesignDTO;
  aoMudar: (aceito: boolean) => void;
  podeEditar: boolean;
  qtdDesenhosDoCliente: number;
}) {
  const travado = motivoDoAceiteTravado(podeEditar, qtdDesenhosDoCliente, proposta);
  let registro: string | null = null;
  if (proposta.desenhoAceito) {
    registro = proposta.desenhoAceitoEm
      ? `Aceito por ${proposta.desenhoAceitoPorNome ?? 'usuário inativo'} em ${formatarDataHora(proposta.desenhoAceitoEm)}.`
      : 'O aceite será registrado com o seu nome ao salvar a aba.';
  }

  return (
    <div className="flex flex-col gap-1 rounded-xl border border-borda/70 p-4">
      <label className="flex items-center gap-2 text-sm font-medium" title={travado ?? undefined}>
        <input
          type="checkbox"
          className="size-4 accent-primaria"
          disabled={travado !== null}
          checked={proposta.desenhoAceito}
          onChange={(e) => aoMudar(e.target.checked)}
        />
        Aceite do desenho do cliente
        <Ajuda texto="Marque quando o desenho enviado pelo Comercial serve como veio. O aceite libera o próximo bloco sem o desenho Ferkoda. Se o desenho precisar mudar, use a proposta Ferkoda de design (as duas opções não andam juntas)." />
      </label>
      {registro && (
        <p className="flex items-center gap-1.5 pl-6 text-xs text-texto-secundario">
          <CircleCheck aria-hidden className="size-3.5 text-sucesso" />
          {registro}
        </p>
      )}
      {!proposta.desenhoAceito && travado && podeEditar && <p className="pl-6 text-xs text-texto-secundario">{travado}</p>}
    </div>
  );
}
