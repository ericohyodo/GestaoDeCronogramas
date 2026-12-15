'use client';

import { useEffect, useState } from 'react';
import type { ModelosDeEmailDTO } from '@contratos/email.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';

// =====================================================================================================
// Configurações → E-mail → Avisos automáticos: liga ou desliga cada modelo (só administrador). Os modelos
// só saem com os envios automáticos ligados na configuração acima.
// =====================================================================================================

const MODELOS: { chave: keyof ModelosDeEmailDTO; titulo: string; descricao: string }[] = [
  {
    chave: 'atribuicao',
    titulo: 'Atribuições e aprovações',
    descricao: 'AV designada, etapa que chegou à área, tarefa atribuída e proposta Ferkoda aguardando aprovação.',
  },
  {
    chave: 'prazos',
    titulo: 'Prazos',
    descricao: 'Prazo da área vencendo ou atrasado, prazo do cliente (5 dias e vencido) e tarefas vencendo ou atrasadas.',
  },
  {
    chave: 'resumo_diario',
    titulo: 'Resumo diário',
    descricao: 'Segunda a sexta, às 7h00: todas as pendências de cada pessoa (AVs, aprovações e atividades de projeto).',
  },
];

export function ModelosDeEmail() {
  const [modelos, setModelos] = useState<ModelosDeEmailDTO | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    clienteDesktop.email
      .obterModelos()
      .then(setModelos)
      .catch((falha: unknown) => setErro(mensagemDeErro(falha)));
  }, []);

  /** Grava na hora ao marcar ou desmarcar. */
  const alternar = async (chave: keyof ModelosDeEmailDTO, ligado: boolean) => {
    if (!modelos) return;
    setErro(null);
    const anterior = modelos;
    setModelos({ ...modelos, [chave]: ligado });
    try {
      setModelos(await clienteDesktop.email.salvarModelos({ ...anterior, [chave]: ligado }));
    } catch (falha) {
      setModelos(anterior);
      setErro(mensagemDeErro(falha));
    }
  };

  return (
    <div className="mt-6 max-w-xl">
      <p className="text-sm font-medium">Avisos automáticos</p>
      <p className="mt-0.5 text-xs text-texto-secundario">
        Os avisos de uma pessoa saem juntos num e-mail, 30 minutos depois do primeiro. Nada sai com os envios
        automáticos desligados.
      </p>
      {erro && <MensagemErro className="mt-2" mensagem={erro} aoFechar={() => setErro(null)} />}
      {modelos && (
        <div className="mt-3 flex flex-col gap-2">
          {MODELOS.map((modelo) => (
            <label key={modelo.chave} className="flex items-start gap-3 rounded-lg border border-borda/60 px-3 py-2">
              <input
                type="checkbox"
                className="mt-0.5 size-4 accent-primaria"
                checked={modelos[modelo.chave]}
                onChange={(e) => void alternar(modelo.chave, e.target.checked)}
              />
              <span>
                <span className="block text-sm font-medium">{modelo.titulo}</span>
                <span className="block text-xs text-texto-secundario">{modelo.descricao}</span>
              </span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
