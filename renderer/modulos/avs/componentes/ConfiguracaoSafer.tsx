'use client';

import { Database } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import type { SaferConfigDTO } from '@contratos/avs.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { Botao } from '@/compartilhado/ui/Botao';
import { CampoTexto } from '@/compartilhado/ui/Campos';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { PainelVidro } from '@/compartilhado/ui/PainelVidro';

/**
 * Seção "SAFER" das Configurações das AVs (só administrador): onde ficam os bancos Access que a Eng. Processo
 * consulta (só leitura) para o item similar e as eficiências das máquinas.
 */
export function ConfiguracaoSafer() {
  const [salva, setSalva] = useState<SaferConfigDTO | null>(null);
  const [folha, setFolha] = useState('');
  const [produtos, setProdutos] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);

  useEffect(() => {
    clienteDesktop.avs
      .obterSaferConfig()
      .then((config) => {
        setSalva(config);
        setFolha(config.arquivoFolhaProcesso ?? '');
        setProdutos(config.arquivoProdutos ?? '');
      })
      .catch((falha: unknown) => setErro(mensagemDeErro(falha)));
  }, []);

  /** Grava os caminhos (vazio desliga a consulta ao SAFER). */
  const salvar = async (evento: FormEvent) => {
    evento.preventDefault();
    setSalvando(true);
    setErro(null);
    setSucesso(null);
    try {
      const config = await clienteDesktop.avs.salvarSaferConfig({
        arquivoFolhaProcesso: folha.trim() || null,
        arquivoProdutos: produtos.trim() || null,
      });
      setSalva(config);
      setSucesso('Bancos do SAFER salvos.');
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setSalvando(false);
    }
  };

  const alterado =
    salva !== null && (folha.trim() !== (salva.arquivoFolhaProcesso ?? '') || produtos.trim() !== (salva.arquivoProdutos ?? ''));

  return (
    <PainelVidro className="p-6">
      <header className="flex items-start gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primaria/10 text-primaria">
          <Database aria-hidden className="size-5" />
        </div>
        <div>
          <h2 className="text-base font-semibold">SAFER</h2>
          <p className="mt-0.5 text-sm text-texto-secundario">
            Bancos do SAFER que a Eng. Processo consulta (só leitura) para buscar a sequência de operações de um item
            similar e a eficiência de custo das máquinas. Use o caminho de rede, que todos os computadores acessam. Cada
            computador precisa do driver do Access de 64 bits (Microsoft Access Database Engine).
          </p>
        </div>
      </header>

      {erro && <MensagemErro className="mt-4" mensagem={erro} aoFechar={() => setErro(null)} />}

      {salva && (
        <form onSubmit={(evento) => void salvar(evento)} className="mt-4 flex flex-col gap-4">
          <CampoTexto
            rotulo="Folha de processo (bdFolhaProcesso.mdb)"
            ajuda="Folhas de processo, máquinas, células e eficiência vigente das máquinas."
            placeholder="Ex.: \\servidor\E\GESTAO\ENGENHARIA\bdFolhaProcesso.mdb"
            maxLength={260}
            value={folha}
            onChange={(e) => setFolha(e.target.value)}
          />
          <CampoTexto
            rotulo="Produtos (bdProduto.mdb)"
            ajuda="Cadastro de produtos: descrição e código do cliente, para buscar o item pelo código do cliente."
            placeholder="Ex.: \\servidor\E\GESTAO\VENDAS\bdProduto.mdb"
            maxLength={260}
            value={produtos}
            onChange={(e) => setProdutos(e.target.value)}
          />
          <div className="flex items-center justify-end gap-3">
            {sucesso && <p className="text-sm text-texto-secundario">{sucesso}</p>}
            <Botao type="submit" variante="primario" disabled={salvando || !alterado}>
              {salvando ? 'Salvando…' : 'Salvar bancos do SAFER'}
            </Botao>
          </div>
        </form>
      )}
    </PainelVidro>
  );
}
