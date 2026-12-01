'use client';

import { ShieldAlert } from 'lucide-react';
import { CabecalhoPagina } from '@/compartilhado/ui/CabecalhoPagina';
import { EstadoVazio } from '@/compartilhado/ui/EstadoVazio';
import { PainelVidro } from '@/compartilhado/ui/PainelVidro';
import { ConfiguracaoEquipePadrao } from '@/modulos/avs/componentes/ConfiguracaoEquipePadrao';
import { ConfiguracaoPastaDasAvs } from '@/modulos/avs/componentes/ConfiguracaoPastaDasAvs';
import { ConfiguracaoSafer } from '@/modulos/avs/componentes/ConfiguracaoSafer';
import { ConfiguracaoEmail } from '@/modulos/email/componentes/ConfiguracaoEmail';
import { ConfiguracaoIa } from '@/modulos/ia/componentes/ConfiguracaoIa';
import { usePermissao } from '@/modulos/usuarios/store/use-sessao-store';

export default function ConfiguracoesDasAvs() {
  const ehAdministrador = usePermissao('administracao');

  return (
    <div className="flex flex-col gap-6 p-6">
      <CabecalhoPagina titulo="Configurações — AVs" descricao="Ajustes do módulo de AVs para todos os usuários." />
      {ehAdministrador ? (
        <>
          <ConfiguracaoIa escopo="avs" />
          <ConfiguracaoEmail />
          {/* Quem vem preenchido em cada área da Nova AV. */}
          <ConfiguracaoEquipePadrao />
          {/* Pasta onde o app cria a pasta de cada AV nova (entradas do Comercial). */}
          <ConfiguracaoPastaDasAvs />
          {/* Bancos do SAFER (Access) lidos pela Eng. Processo: item similar e eficiências. */}
          <ConfiguracaoSafer />
        </>
      ) : (
        <PainelVidro>
          <EstadoVazio
            icone={ShieldAlert}
            titulo="Somente administradores"
            descricao="Peça a um administrador para alterar as configurações do módulo de AVs."
          />
        </PainelVidro>
      )}
    </div>
  );
}
