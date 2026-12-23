'use client';

import { SearchX } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { classeBotao } from '@/compartilhado/ui/Botao';
import { EstadoVazio } from '@/compartilhado/ui/EstadoVazio';
import { PainelVidro } from '@/compartilhado/ui/PainelVidro';
import { AvDetalhe } from '@/modulos/avs/componentes/AvDetalhe';
import { lerAba } from '@/modulos/avs/componentes/AbasDaAv';
import { useAvsStore } from '@/modulos/avs/store/use-avs-store';

/** Export estático não gera páginas para IDs desconhecidos no build, por isso o detalhe usa
 * query string: /avs/detalhe/?id=<uuid> — mesmo padrão de /cronograma/. */
export function PaginaDetalheAv() {
  const parametros = useSearchParams();
  const id = parametros.get('id');
  // Volta de outra tela (ex.: Mensagens) na aba em que a pessoa estava.
  const aba = lerAba(parametros.get('aba'));
  const carregarUm = useAvsStore((estado) => estado.carregarUm);
  const av = useAvsStore((estado) => estado.detalhesPorId[id ?? '']);

  const [falha, setFalha] = useState<{ id: string; mensagem: string } | null>(null);
  const erro = falha?.id === id ? falha.mensagem : null;
  const router = useRouter();
  const rota = usePathname();

  // Links antigos e avisos apontam para /avs/detalhe: a AV de portfólio abre no módulo dela (e vice-versa).
  const moduloCerto = av ? (av.tipo === 'portfolio' ? '/portfolio/' : '/avs/') : null;
  useEffect(() => {
    if (av && moduloCerto && !rota.startsWith(moduloCerto)) router.replace(`${moduloCerto}detalhe/?id=${av.id}${aba ? `&aba=${aba}` : ''}`);
  }, [aba, av, moduloCerto, rota, router]);

  useEffect(() => {
    if (!id) return;
    carregarUm(id).catch((motivo: unknown) => setFalha({ id, mensagem: mensagemDeErro(motivo) }));
  }, [id, carregarUm]);

  if (!id || erro) {
    return (
      <div className="p-6">
        <PainelVidro>
          <EstadoVazio
            icone={SearchX}
            titulo="AV não encontrada"
            descricao={erro ?? 'Nenhuma AV foi informada.'}
            acao={
              <Link href="/avs/" className={classeBotao()}>
                Voltar para AVs
              </Link>
            }
          />
        </PainelVidro>
      </div>
    );
  }

  if (!av) return null;

  return (
    <div className="p-6">
      <AvDetalhe key={av.id} av={av} abaInicial={aba} />
    </div>
  );
}
