'use client';

import clsx from 'clsx';
import { ChevronDown } from 'lucide-react';
import { useId, useState } from 'react';
import type { AvDetalheDTO, DesenhoDaAvDTO, PropostaDesignDTO } from '@contratos/avs.contrato';
import { Ajuda } from '@/compartilhado/ui/Ajuda';
import { nomeDoDesenho, situacaoDoDesenho } from '../desenhos-da-av';
import { AceiteDoDesenho } from './AceiteDoDesenho';
import { AnexosGaleria } from './AnexosGaleria';
import { DesenhosSemCodigo } from './DesenhosSemCodigo';
import { PropostaDeDesign } from './PropostaDeDesign';
import { TituloSecao } from './SecaoAv';

// =====================================================================================================
// Bloco Desenhos da aba Eng. Produto: para cada código, em cima o desenho do cliente (aba Comercial) com o aceite,
// embaixo a versão Ferkoda com a proposta. Na AV de item único há um só, sem cabeçalho.
// =====================================================================================================

/** Quem pode o quê e o que a aba precisa saber de cada desenho. */
interface PropsDoDesenho {
  avId: string;
  desenho: DesenhoDaAvDTO;
  qtdFerkoda: number;
  aoContarFerkoda: (quantidade: number) => void;
  aoMudar: (mudar: (atual: PropostaDesignDTO) => PropostaDesignDTO) => void;
  /** Eng. Produto da AV (ou administrador). */
  podeEditar: boolean;
  /** Comercial da AV (ou administrador). */
  podeDecidir: boolean;
}

/** Desenho do cliente, aceite, desenho Ferkoda e proposta de um código. */
function TratativaDoDesenho({ avId, desenho, qtdFerkoda, aoContarFerkoda, aoMudar, podeEditar, podeDecidir }: PropsDoDesenho) {
  const [qtdDoCliente, setQtdDoCliente] = useState(0);
  // Na AV de item único, todos os anexos da área são do mesmo desenho.
  const chave = desenho.papel === 'unico' ? undefined : desenho.chave;
  const { proposta } = desenho;

  return (
    <div className="flex flex-col gap-5">
      <AnexosGaleria
        avId={avId}
        secao="comercial"
        desenho={chave}
        titulo="Desenho do cliente (aba Comercial)"
        somenteLeitura
        aoMudarQuantidade={setQtdDoCliente}
        textoVazio="O Comercial ainda não anexou o desenho do cliente."
        ajuda="Desenho recebido do cliente, anexado na aba Comercial. Só para consulta aqui."
      />
      <AceiteDoDesenho
        proposta={proposta}
        podeEditar={podeEditar}
        qtdDesenhosDoCliente={qtdDoCliente}
        // Exclusivo com a proposta: aceitar desmarca a proposta (o texto da justificativa fica guardado).
        aoMudar={(aceito) =>
          aoMudar((atual) => ({
            ...atual,
            desenhoAceito: aceito,
            haProposta: aceito ? false : atual.haProposta,
            desenhoAceitoEm: aceito ? atual.desenhoAceitoEm : null,
            desenhoAceitoPorNome: aceito ? atual.desenhoAceitoPorNome : null,
          }))
        }
      />
      <AnexosGaleria
        aoMudarQuantidade={aoContarFerkoda}
        avId={avId}
        secao="produto"
        desenho={chave}
        titulo="Desenho Ferkoda"
        ajuda="A versão Ferkoda do desenho (e fotos ou PDFs que ajudam a entender o produto). Se ela altera o desenho do cliente, marque abaixo e justifique: a AV só segue com a aprovação do Comercial. Aceita PDF, JPG, JPEG, TIFF, PNG e BMP."
      />
      <PropostaDeDesign
        avId={avId}
        desenho={desenho.chave}
        proposta={proposta}
        // Marcar a proposta derruba o aceite do desenho do cliente (são exclusivos).
        aoMudar={(nova) =>
          aoMudar(() => (nova.haProposta ? { ...nova, desenhoAceito: false, desenhoAceitoEm: null, desenhoAceitoPorNome: null } : nova))
        }
        podeEditar={podeEditar}
        podeDecidir={podeDecidir}
        qtdDesenhosFerkoda={qtdFerkoda}
      />
    </div>
  );
}

/** Código recolhível, com a situação sempre visível. Recolhido, o conteúdo continua montado (a contagem de anexos depende dele). */
function CodigoRecolhivel({ aberto, aoAlternar, ...props }: PropsDoDesenho & { aberto: boolean; aoAlternar: () => void }) {
  const id = useId();
  const situacao = situacaoDoDesenho(props.desenho, props.qtdFerkoda);
  return (
    <div className="rounded-xl border border-borda/70">
      <button
        type="button"
        aria-expanded={aberto}
        aria-controls={id}
        onClick={aoAlternar}
        className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left hover:bg-texto/5"
      >
        <ChevronDown aria-hidden className={clsx('size-4 shrink-0 text-texto-sutil transition-transform', !aberto && '-rotate-90')} />
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{nomeDoDesenho(props.desenho)}</span>
        <span className={`etiqueta ${situacao.classe} shrink-0 rounded-lg px-2.5 py-1 text-xs`}>{situacao.texto}</span>
      </button>
      <div id={id} className={clsx('border-t border-borda/60 p-4', !aberto && 'hidden')}>
        <TratativaDoDesenho {...props} />
      </div>
    </div>
  );
}

/**
 * Tratativa de todos os desenhos da AV.
 * @param quantidades desenhos Ferkoda por chave
 * @param aoContar avisa quantos desenhos Ferkoda o código tem
 * @param aoMudar altera a proposta (e o aceite) de um código
 */
export function TratativaDosDesenhos({
  av,
  desenhos,
  quantidades,
  aoContar,
  aoMudar,
  podeEditar,
  podeDecidir,
}: {
  av: AvDetalheDTO;
  desenhos: readonly DesenhoDaAvDTO[];
  quantidades: Readonly<Record<string, number>>;
  aoContar: (chave: string, quantidade: number) => void;
  aoMudar: (chave: string, mudar: (atual: PropostaDesignDTO) => PropostaDesignDTO) => void;
  podeEditar: boolean;
  podeDecidir: boolean;
}) {
  // Abre com o que espera decisão do Comercial; sem nenhum, com o primeiro código.
  const [abertos, setAbertos] = useState<ReadonlySet<string>>(() => {
    const aguardando = desenhos.filter((desenho) => desenho.proposta.status === 'pendente');
    return new Set((aguardando.length > 0 ? aguardando : desenhos.slice(0, 1)).map((desenho) => desenho.chave));
  });
  const [versao, setVersao] = useState(0);

  const alternar = (chave: string) =>
    setAbertos((atual) => {
      const novo = new Set(atual);
      if (!novo.delete(chave)) novo.add(chave);
      return novo;
    });

  const propsDe = (desenho: DesenhoDaAvDTO): PropsDoDesenho => ({
    avId: av.id,
    desenho,
    qtdFerkoda: quantidades[desenho.chave] ?? 0,
    aoContarFerkoda: (quantidade) => aoContar(desenho.chave, quantidade),
    aoMudar: (mudar) => aoMudar(desenho.chave, mudar),
    podeEditar,
    podeDecidir,
  });

  const primeiro = desenhos[0];
  if (primeiro?.papel === 'unico') return <TratativaDoDesenho {...propsDe(primeiro)} />;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <TituloSecao>Desenhos por código</TituloSecao>
        <Ajuda texto="Cada código tem o seu aceite do desenho do cliente e a sua proposta Ferkoda. O bloco fica completo quando todos forem tratados, e a AV só segue sem proposta esperando o Comercial." />
      </div>
      {av.composicao === 'conjunto' && (
        <p className="text-xs text-texto-secundario">
          Componentes incluídos ou renomeados na estrutura aparecem aqui depois de salvar a aba.
        </p>
      )}
      <div key={versao} className="flex flex-col gap-3">
        <DesenhosSemCodigo
          avId={av.id}
          secao="comercial"
          titulo="Desenhos do cliente sem código definido"
          desenhos={desenhos}
          podeIndicar={podeDecidir}
          aoIndicar={() => setVersao((atual) => atual + 1)}
        />
        <DesenhosSemCodigo
          avId={av.id}
          secao="produto"
          titulo="Desenhos Ferkoda sem código definido"
          desenhos={desenhos}
          podeIndicar={podeEditar}
          aoIndicar={() => setVersao((atual) => atual + 1)}
        />
        {desenhos.map((desenho) => (
          <CodigoRecolhivel
            key={desenho.chave}
            {...propsDe(desenho)}
            aberto={abertos.has(desenho.chave)}
            aoAlternar={() => alternar(desenho.chave)}
          />
        ))}
      </div>
    </div>
  );
}
