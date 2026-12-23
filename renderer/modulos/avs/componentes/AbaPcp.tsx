'use client';

import { AlertTriangle, ListOrdered } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { classificarLinha, normalizarNome, referenciaDoProcesso } from '@contratos/capacidade-pcp';
import type {
  AvDetalheDTO,
  CapacidadeConfigDTO,
  CargaMaquinaEntrada,
  CustoLogisticoEntrada,
  OperacaoDTO,
} from '@contratos/avs.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { Botao } from '@/compartilhado/ui/Botao';
import { AreaTexto } from '@/compartilhado/ui/Campos';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { PainelVidro } from '@/compartilhado/ui/PainelVidro';
import { useAlteracoes, useRegistrarAba, ErroDaAba } from './alteracoes-da-aba';
import { blocoOuDeclarado, estadosDosBlocos, preenchido, tabelaObrigatoriaCompleta } from '../blocos';
import { CabecalhoDaSecao, CaixaSemAlteracoes, SecaoAv, ProgressoDaAba } from './SecaoAv';
import {
  linhaCompletaOuMaquinaNova,
  novaLinhaCarga,
  TabelaDeCargas,
  type LinhaCargaEditavel,
} from './TabelaDeCargas';
import {
  novaLinhaCustoLogistico,
  TabelaDeCustosLogisticos,
  type LinhaCustoLogisticoEditavel,
} from './TabelaDeCustosLogisticos';
import { PainelDeVerificacao } from './PainelDeVerificacao';
import { casarComOperacoes } from '../casar-operacoes';
import { quantidadesPorBloco } from '../custo-por-composicao';
import { comOeeVigente, useOeeVigente } from '../oee-vigente';
import { podeEditarAreaDaAv, useMeuPerfilAv } from '../store/use-meu-perfil-av';

let contador = 0;
const chaveLocal = () => `local-${Date.now()}-${contador++}`;

const numeroOuNull = (texto: string): number | null => (texto.trim() === '' ? null : Number(texto));
const textoDe = (valor: number | null | undefined) => (valor != null ? String(valor) : '');

/** Traz a sequência da Eng. Processo: cada operação atualiza a linha de mesma operação + máquina (senão a
 * próxima livre), mantendo as cargas já digitadas; as sem linha entram ao final e as linhas a mais continuam.
 * Mão de obra indireta (rateio) não entra na Carga Máquina: a linha dela sai (ver casarComOperacoes).
 * No conjunto, a linha nova já nasce com a conversão do componente: 2 peças por conjunto = 0,5 conjunto por peça. */
function aplicarOperacoes(
  linhas: LinhaCargaEditavel[],
  todas: OperacaoDTO[],
  quantidades: ReadonlyMap<string, number>,
): LinhaCargaEditavel[] {
  const { pares, sobras } = casarComOperacoes(linhas, todas, (linha) => ({ operacao: linha.operacao, maquina: linha.maquina }));
  const atualizadas = pares.map(({ operacao, base: existente }) => {
    const porConjunto = quantidades.get(operacao.bloco) ?? 1;
    const base = existente ?? {
      ...novaLinhaCarga(chaveLocal()),
      ...(porConjunto > 0 && porConjunto !== 1 ? { conversao: String(Math.round((1 / porConjunto) * 1e6) / 1e6) } : {}),
    };
    const maquina = operacao.maquina ?? '';
    // Máquina diferente: o OEE gravado na linha era o da outra máquina.
    const mesmaMaquina = normalizarNome(base.maquina) === normalizarNome(maquina);
    return {
      ...base,
      operacao: operacao.descricao,
      maquina,
      pecasHora: textoDe(operacao.pecasHora),
      daEngenharia: true,
      ...(mesmaMaquina ? {} : { oeeVigente: null, oeeVigenteReferencia: null }),
    };
  });
  return [...atualizadas, ...sobras];
}

function cargasParaEnvio(linhas: LinhaCargaEditavel[]): CargaMaquinaEntrada[] {
  return linhas
    .filter((linha) => linha.operacao.trim())
    .map((linha) => ({
      operacao: linha.operacao,
      maquina: linha.maquina.trim() || null,
      pecasHora: numeroOuNull(linha.pecasHora),
      conversao: numeroOuNull(linha.conversao),
      cargaAtualPecas: numeroOuNull(linha.cargaAtual),
      eficiencia: numeroOuNull(linha.eficiencia),
      oeeVigente: linha.oeeVigente ?? null,
      oeeVigenteReferencia: linha.oeeVigente != null ? (linha.oeeVigenteReferencia ?? null) : null,
    }));
}

/**
 * Operações da Eng. Processo preparadas para o PCP (máquinas em aquisição e eficiências).
 * @param operacoes operações da seção de processo
 */
function referenciaDaEngenharia(operacoes: OperacaoDTO[]) {
  return referenciaDoProcesso(
    operacoes.map((operacao) => ({
      descricao: operacao.descricao,
      maquina: operacao.maquina,
      eficiencia: operacao.eficiencia,
      investimentoMaquina: operacao.investimentos.maquina.valor,
      indireta: operacao.indireta,
    })),
  );
}

/**
 * Faixa mostrada depois do salvamento que avisou a equipe de um estouro novo.
 * @param maquinas máquinas acima de 3 turnos avisadas agora
 */
export function AvisoDeEstouro({ maquinas }: { maquinas: string[] }) {
  if (maquinas.length === 0) return null;
  return (
    <div role="status" className="flex gap-2 rounded-lg border border-alerta/40 bg-alerta/10 px-3 py-2 text-sm">
      <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-alerta" />
      <p>
        Capacidade acima de 3 turnos em: <strong>{maquinas.join(', ')}</strong>. A equipe da AV foi avisada para avaliar
        em conjunto como proceder.
      </p>
    </div>
  );
}

function custosParaEnvio(linhas: LinhaCustoLogisticoEditavel[]): CustoLogisticoEntrada[] {
  return linhas
    .filter((linha) => linha.descricao.trim())
    .map((linha) => ({ descricao: linha.descricao, valor: numeroOuNull(linha.valor) }));
}

/** O estado inicial só é recalculado ao montar: depende de `AvDetalhe` estar montado com
 * `key={av.id}` lá em cima (ver `pagina-detalhe-av.tsx`) pra reiniciar o formulário ao trocar de AV. */
export function AbaPcp({ av }: { av: AvDetalheDTO }) {
  const [carregando, setCarregando] = useState(true);
  const [erroCarregamento, setErroCarregamento] = useState<string | null>(null);

  const [cargas, setCargas] = useState<LinhaCargaEditavel[]>([]);
  const [custos, setCustos] = useState<LinhaCustoLogisticoEditavel[]>([]);
  const [observacoes, setObservacoes] = useState('');
  // Declarações "Sem alterações significativas" de cada bloco opcional.
  const [custosSemAlteracoes, setCustosSemAlteracoes] = useState(false);
  const [observacoesSemAlteracoes, setObservacoesSemAlteracoes] = useState(false);
  const [operacoesDaEngenharia, setOperacoesDaEngenharia] = useState<OperacaoDTO[]>([]);
  // Conjunto: peças de cada componente por conjunto; vazio nas demais AVs.
  const [quantidades, setQuantidades] = useState<ReadonlyMap<string, number>>(new Map());
  const [sugestoesOperacao, setSugestoesOperacao] = useState<string[]>([]);
  const [sugestoesMaquina, setSugestoesMaquina] = useState<string[]>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  // Máquinas da Eng. Processo e das cargas gravadas: as primeiras a ler no SAFER.
  const [maquinasIniciais, setMaquinasIniciais] = useState<string[]>([]);
  // Horas por turno e dias produtivos por mês (Configurações); padrão até a leitura chegar.
  const [capacidade, setCapacidade] = useState<CapacidadeConfigDTO>({ horasPorTurno: 8, diasProdutivosMes: 22 });
  const [erroSalvar, setErroSalvar] = useState<unknown>(null);
  // Máquinas acima de 3 turnos avisadas à equipe no último salvamento.
  const [estourosAvisados, setEstourosAvisados] = useState<string[]>([]);
  // Versão lida ao abrir a aba (gravação otimista); avança a cada salvamento bem-sucedido.
  const [versao, setVersao] = useState<number | null>(null);

  useEffect(() => {
    Promise.all([
      clienteDesktop.avs.obterSecaoPcp(av.id),
      clienteDesktop.avs.obterSecaoProcesso(av.id),
      clienteDesktop.avs.obterCatalogoCusto(),
      clienteDesktop.avs.obterCapacidadeConfig(),
      av.composicao === 'conjunto' ? clienteDesktop.avs.obterSecaoProduto(av.id) : null,
    ])
      .then(([secao, processo, catalogo, parametros, produto]) => {
        const porConjunto = produto ? quantidadesPorBloco(produto.estrutura) : new Map<string, number>();
        setQuantidades(porConjunto);
        setCapacidade(parametros);
        setVersao(secao.versao);
        setObservacoes(secao.observacoes ?? '');
        setCustosSemAlteracoes(secao.custosSemAlteracoes);
        setObservacoesSemAlteracoes(secao.observacoesSemAlteracoes);
        setCustos(
          secao.custos.map((custo) => ({ chave: custo.id, descricao: custo.descricao, valor: textoDe(custo.valor) })),
        );
        setOperacoesDaEngenharia(processo.operacoes);
        const salvas: LinhaCargaEditavel[] = secao.cargas.map((carga) => ({
          chave: carga.id,
          operacao: carga.operacao,
          maquina: carga.maquina ?? '',
          pecasHora: textoDe(carga.pecasHora),
          conversao: textoDe(carga.conversao),
          cargaAtual: textoDe(carga.cargaAtualPecas),
          eficiencia: textoDe(carga.eficiencia),
          oeeVigente: carga.oeeVigente,
          oeeVigenteReferencia: carga.oeeVigenteReferencia,
        }));
        // Linhas gravadas que já casam com a Eng. Processo abrem com operação e máquina travadas.
        const referenciaInicial = referenciaDaEngenharia(processo.operacoes);
        for (const linha of salvas) {
          const situacao = classificarLinha({ operacao: linha.operacao, maquina: linha.maquina || null }, referenciaInicial);
          linha.daEngenharia = situacao.ligadaAoProcesso || situacao.maquinaNova;
        }
        // Sem carga salva, já nasce com as operações definidas pela Eng. Processo.
        const diretas = processo.operacoes.filter((op) => !op.indireta);
        setCargas(salvas.length === 0 && diretas.length > 0 ? aplicarOperacoes([], diretas, porConjunto) : salvas);
        setMaquinasIniciais([...processo.operacoes.map((op) => op.maquina ?? ''), ...secao.cargas.map((c) => c.maquina ?? '')]);
        setSugestoesOperacao(catalogo.operacoes);
        setSugestoesMaquina(catalogo.maquinas);
      })
      .catch((falha: unknown) => setErroCarregamento(mensagemDeErro(falha)))
      .finally(() => setCarregando(false));
  }, [av.id, av.composicao]);

  // Máquinas em aquisição e eficiências da Eng. Processo (o servidor usa a mesma regra ao salvar).
  const referencia = useMemo(() => referenciaDaEngenharia(operacoesDaEngenharia), [operacoesDaEngenharia]);
  // As indiretas (rateio) não vão para a Carga Máquina.
  const operacoesDiretas = useMemo(() => operacoesDaEngenharia.filter((op) => !op.indireta), [operacoesDaEngenharia]);

  // OEE vigente do SAFER nas linhas (só para quem edita o PCP; a aba fica alterada se ele mudou).
  const meuPerfil = useMeuPerfilAv((estado) => estado.perfil);
  const { oeeLido, aoTrocarMaquina } = useOeeVigente(cargas, setCargas, {
    pronto: !carregando && !erroCarregamento,
    podeEditar: podeEditarAreaDaAv(meuPerfil, av.membros.pcp?.id, 'pcp'),
    maquinasIniciais,
  });

  const { sujo, marcarLimpo } = useAlteracoes(
    { cargas, custos, observacoes, custosSemAlteracoes, observacoesSemAlteracoes },
    !carregando,
  );

  const salvar = async (): Promise<boolean> => {
    setErroSalvar(null);
    try {
      const salva = await clienteDesktop.avs.salvarSecaoPcp({
        avId: av.id,
        versaoEsperada: versao,
        observacoes: observacoes || null,
        cargas: cargasParaEnvio(cargas),
        custos: custosParaEnvio(custos),
        custosSemAlteracoes,
        observacoesSemAlteracoes,
      });
      setVersao(salva.versao);
      setEstourosAvisados(salva.estourosAvisadosAgora);
      marcarLimpo();
      return true;
    } catch (falha) {
      setErroSalvar(falha);
      return false;
    }
  };

  useRegistrarAba({ sujo, salvar });

  if (carregando) return <PainelVidro className="p-5 text-sm text-texto-secundario">Carregando…</PainelVidro>;
  if (erroCarregamento) return <MensagemErro mensagem={erroCarregamento} />;

  // Liberação fracionada: Cargas → Custos logísticos → Observações (o layout da fábrica é da Eng. Processo).
  // As cargas pedem o volume anual (aba Comercial) para calcular a futura; linha de máquina em aquisição conta
  // como completa. Os dois últimos ficam completos com conteúdo OU com "Sem alterações significativas".
  const temVolumeAnual = av.volumeAnual != null && av.volumeAnual > 0;
  const estadosBlocos = estadosDosBlocos([
    temVolumeAnual &&
      tabelaObrigatoriaCompleta(
        cargas,
        (carga) => preenchido(carga.operacao),
        (carga) => linhaCompletaOuMaquinaNova(carga, referencia),
      ),
    blocoOuDeclarado(
      tabelaObrigatoriaCompleta(custos, (custo) => preenchido(custo.descricao), (custo) => preenchido(custo.valor)),
      custosSemAlteracoes,
    ),
    blocoOuDeclarado(preenchido(observacoes), observacoesSemAlteracoes),
  ]);

  return (
    <form
      onSubmit={(evento) => {
        evento.preventDefault();
        void salvar();
      }}
      className="flex flex-col gap-5"
    >
      <PainelDeVerificacao avId={av.id} secao="pcp" versaoSalva={versao} />
      <ProgressoDaAba estados={estadosBlocos} rotulos={['Carga de máquina', 'Custos', 'Observações']} />
      <AvisoDeEstouro maquinas={estourosAvisados} />
      <SecaoAv estado={estadosBlocos[0]} tom="azul" className="p-5">
        <TabelaDeCargas
          linhas={cargas}
          referencia={referencia}
          operacoes={sugestoesOperacao}
          maquinas={sugestoesMaquina}
          volumeAnual={av.volumeAnual}
          parametros={capacidade}
          aoLimpar={() => setCargas([])}
          aoAdicionar={() => setCargas((atual) => [...atual, novaLinhaCarga(chaveLocal())])}
          aoRemover={(chave) => setCargas((atual) => atual.filter((linha) => linha.chave !== chave))}
          aoMudar={(chave, campo, valor) =>
            setCargas((atual) =>
              atual.map((linha) => {
                if (linha.chave !== chave) return linha;
                const nova = { ...linha, [campo]: valor };
                return campo === 'maquina' ? aoTrocarMaquina(nova) : nova;
              }),
            )
          }
          acoes={
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Botao
                  tamanho="sm"
                  icone={ListOrdered}
                  disabled={operacoesDiretas.length === 0}
                  title={
                    operacoesDiretas.length === 0
                      ? operacoesDaEngenharia.length === 0
                        ? 'A Eng. Processo ainda não salvou operações'
                        : 'Todas as operações da Eng. Processo são indiretas (rateio)'
                      : undefined
                  }
                  onClick={() => {
                    setCargas((atual) => {
                      const novas = aplicarOperacoes(atual, operacoesDaEngenharia, quantidades);
                      return oeeLido ? novas.map((linha) => comOeeVigente(linha, oeeLido)) : novas;
                    });
                    setAviso(`${operacoesDiretas.length} operações da Eng. Processo trazidas. Salve a aba para gravar.`);
                  }}
                >
                  Trazer operações da Eng. Processo
                </Botao>
              </div>
              {av.composicao === 'multiplo' && (
                <p className="text-xs text-texto-secundario">
                  A carga usa a soma dos volumes dos {av.itens.length} itens: as operações são as mesmas para todos.
                </p>
              )}
              {av.composicao === 'conjunto' && (
                <p className="text-xs text-texto-secundario">
                  O volume é o do conjunto. Componente com 2 peças por conjunto entra com conversão 0,5. Confira a conversão das
                  linhas já gravadas se a quantidade mudar na estrutura.
                </p>
              )}
              {aviso && <p className="text-xs text-texto-secundario">{aviso}</p>}
            </div>
          }
        />
      </SecaoAv>

      <SecaoAv estado={estadosBlocos[1]} tom="ambar" className="flex flex-col gap-3 p-5">
        <TabelaDeCustosLogisticos
          linhas={custos}
          desabilitado={custosSemAlteracoes}
          aoLimpar={() => setCustos([])}
          aoAdicionar={() => setCustos((atual) => [...atual, novaLinhaCustoLogistico(chaveLocal())])}
          aoRemover={(chave) => setCustos((atual) => atual.filter((linha) => linha.chave !== chave))}
          aoMudar={(chave, campo, valor) =>
            setCustos((atual) => atual.map((linha) => (linha.chave === chave ? { ...linha, [campo]: valor } : linha)))
          }
        />
        <CaixaSemAlteracoes marcada={custosSemAlteracoes} bloqueada={custos.length > 0} aoMudar={setCustosSemAlteracoes} />
      </SecaoAv>

      <SecaoAv estado={estadosBlocos[2]} tom="lilas" className="flex flex-col gap-3 p-5">
        <CabecalhoDaSecao titulo="Observações" aoLimpar={() => setObservacoes('')} />
        <AreaTexto
          rotulo="Observações do PCP"
          ajuda="Anotações do PCP sobre a análise de capacidade: gargalos, hipóteses assumidas, turnos considerados, restrições de abastecimento ou qualquer informação que ajude quem for decidir."
          rows={10}
          disabled={observacoesSemAlteracoes}
          value={observacoes}
          onChange={(e) => setObservacoes(e.target.value)}
        />
        <CaixaSemAlteracoes
          marcada={observacoesSemAlteracoes}
          bloqueada={preenchido(observacoes)}
          aoMudar={setObservacoesSemAlteracoes}
        />
      </SecaoAv>

      <ErroDaAba erro={erroSalvar} />
    </form>
  );
}
