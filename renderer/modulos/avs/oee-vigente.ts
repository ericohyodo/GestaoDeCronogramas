"use client";

// =====================================================================================================
// OEE vigente das máquinas no SAFER para a Carga Máquina do PCP (AV completa e AV de Portfólio).
//
// - Ao abrir a aba, o SAFER é lido para as máquinas da Eng. Processo e das cargas. Máquina digitada depois
//   é lida quando a pessoa para de digitar.
// - Só quem edita o PCP leva a leitura para as linhas (e a aba fica alterada quando o OEE mudou desde o
//   último salvamento); quem só lê vê o OEE gravado.
// - Só vale eficiência robusta do SAFER, maior que zero e até EFICIENCIA_MAXIMA (150%); o padrão de 65% e
//   leituras fora da faixa ficam de fora (a conta usa a eficiência da Eng. Processo).
// - SAFER fora do ar: cada linha fica com o OEE já gravado.
// =====================================================================================================

import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import { normalizarNome, type OeeVigente } from "@contratos/capacidade-pcp";
import { clienteDesktop } from "@/compartilhado/api/cliente-desktop";
import {
  comOeeVigente,
  type LinhaComOee,
  oeeValido,
} from "./oee-vigente-regras";

export { comOeeVigente, oeeValido, type LinhaComOee };

/** Espera depois da última tecla antes de consultar o SAFER por uma máquina digitada. */
const ESPERA_DA_DIGITACAO_MS = 1200;

/**
 * Lê no SAFER o OEE vigente das máquinas.
 * @param maquinas nomes das máquinas (como digitados)
 * @returns OEE por máquina normalizada (só as válidas); `null` se o SAFER não respondeu
 */
export async function lerOeeVigente(
  maquinas: readonly string[],
): Promise<Map<string, OeeVigente> | null> {
  const nomes = [
    ...new Set(maquinas.map((maquina) => maquina.trim()).filter(Boolean)),
  ];
  if (nomes.length === 0) return new Map();
  try {
    const respostas = await clienteDesktop.avs.obterEficienciasSafer(nomes);
    return new Map(
      respostas
        .filter((r) => oeeValido(r.eficiencia, r.eficienciaOrigem))
        .map((r) => [
          normalizarNome(r.maquina),
          { eficiencia: r.eficiencia, referencia: r.referencia },
        ]),
    );
  } catch {
    return null;
  }
}

/**
 * Leva o OEE vigente do SAFER às linhas da carga.
 * @param cargas linhas atuais
 * @param setCargas atualiza as linhas
 * @param opcoes `pronto`: a aba terminou de carregar; `podeEditar`: quem está vendo edita o PCP;
 *   `maquinasIniciais`: máquinas a ler ao abrir (Eng. Processo + cargas gravadas)
 * @returns a leitura atual (`null` = ainda não lida ou SAFER fora) e a regra para a troca de máquina numa linha
 */
export function useOeeVigente<L extends LinhaComOee>(
  cargas: readonly L[],
  setCargas: Dispatch<SetStateAction<L[]>>,
  opcoes: {
    pronto: boolean;
    podeEditar: boolean;
    maquinasIniciais: readonly string[];
  },
): {
  oeeLido: ReadonlyMap<string, OeeVigente> | null;
  aoTrocarMaquina: (linha: L) => L;
} {
  const { pronto, podeEditar, maquinasIniciais } = opcoes;
  const [oeeLido, setOeeLido] = useState<Map<string, OeeVigente> | null>(null);
  const lidoUmaVez = useRef(false);
  const aplicado = useRef(false);
  const consultadas = useRef(new Set<string>());

  // Leitura descartada se a aba fechar antes da resposta do SAFER.
  const montado = useRef(true);
  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
    };
  }, []);

  // Leitura ao abrir a aba (uma vez).
  useEffect(() => {
    if (!pronto || lidoUmaVez.current) return;
    lidoUmaVez.current = true;
    for (const maquina of maquinasIniciais)
      consultadas.current.add(normalizarNome(maquina));
    void lerOeeVigente(maquinasIniciais).then((oee) => {
      if (montado.current && oee) setOeeLido(oee);
    });
  }, [pronto, maquinasIniciais]);

  // Só quem edita o PCP leva a leitura às linhas (uma vez; depois, a troca de máquina cuida de cada linha).
  useEffect(() => {
    if (!oeeLido || !podeEditar || aplicado.current) return;
    aplicado.current = true;
    setCargas((atual) => atual.map((linha) => comOeeVigente(linha, oeeLido)));
  }, [oeeLido, podeEditar, setCargas]);

  // Máquina digitada depois de abrir: consulta o SAFER quando a pessoa para de digitar.
  const maquinasDasLinhas =
    podeEditar && oeeLido
      ? [
          ...new Set(
            cargas.map((linha) => linha.maquina.trim()).filter(Boolean),
          ),
        ].join("\n")
      : "";
  useEffect(() => {
    if (!maquinasDasLinhas) return;
    const nomes = maquinasDasLinhas
      .split("\n")
      .filter((nome) => !consultadas.current.has(normalizarNome(nome)));
    if (nomes.length === 0) return;
    const espera = setTimeout(() => {
      for (const nome of nomes) consultadas.current.add(normalizarNome(nome));
      void lerOeeVigente(nomes).then((novos) => {
        if (!montado.current || !novos || novos.size === 0) return;
        setOeeLido((atual) => new Map([...(atual ?? []), ...novos]));
        setCargas((atual) =>
          atual.map((linha) =>
            novos.has(normalizarNome(linha.maquina))
              ? comOeeVigente(linha, novos)
              : linha,
          ),
        );
      });
    }, ESPERA_DA_DIGITACAO_MS);
    return () => clearTimeout(espera);
  }, [maquinasDasLinhas, setCargas]);

  /** Trocou a máquina: o OEE gravado era da outra; usa o lido da nova (ou nenhum, até a consulta). */
  const aoTrocarMaquina = (linha: L): L =>
    comOeeVigente(
      { ...linha, oeeVigente: null, oeeVigenteReferencia: null },
      oeeLido ?? new Map(),
    );

  return { oeeLido, aoTrocarMaquina };
}
