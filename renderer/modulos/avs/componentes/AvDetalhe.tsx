'use client';

import { Ban, MessagesSquare, Save, SkipForward } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type AlertaDTO,
  type AvDetalheDTO,
  type ItemJustificativaEntrada,
  SECOES_VERIFICADAS,
  type SecaoVerificadaDTO,
} from '@contratos/avs.contrato';
import { ErroDaApi, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { Botao } from '@/compartilhado/ui/Botao';
import { DialogoConfirmacao } from '@/compartilhado/ui/DialogoConfirmacao';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { Modal, RodapeModal } from '@/compartilhado/ui/Modal';
import { PainelVidro } from '@/compartilhado/ui/PainelVidro';
import { AbaComercial } from './AbaComercial';
import { AbaEngProcesso } from './AbaEngProcesso';
import { AbaEngProduto } from './AbaEngProduto';
import { AbaMapaCusto } from './AbaMapaCusto';
import { AbaPcp } from './AbaPcp';
import { AbaResumo } from './AbaResumo';
import { AlteradoPorOutro } from './AlteradoPorOutro';
import { AbasDaAv, type AbaAv } from './AbasDaAv';
import { RecarregarAbaContexto, RegistroDaAbaContexto, type RegistroDaAba } from './alteracoes-da-aba';
import { DeclinarModal } from './DeclinarModal';
import { EquipePanel } from './EquipePanel';
import { EtapaBadge } from './EtapaBadge';
import { IdentificacaoDaAv } from './IdentificacaoDaAv';
import { HistoricoPanel } from './HistoricoPanel';
import { ModalAlertasAbertos } from './ModalAlertasAbertos';
import { agruparAlertas } from '../verificacao/agrupar';
import { PastaDaAv } from './PastaDaAv';
import { useAvsStore } from '../store/use-avs-store';
import { AbaPcpPortfolio } from './portfolio/AbaPcpPortfolio';
import { AbaResumoPortfolio } from './portfolio/AbaResumoPortfolio';
import {
  AbaComercialPortfolio,
  AbaCustoPortfolio,
  AbaProcessoPortfolio,
  AbaProdutoPortfolio,
} from './portfolio/AbasPortfolio';
import { podeEditarAreaDaAv, useMeuPerfilAv } from '../store/use-meu-perfil-av';

/** Da Finalização Comercial em diante (e nas AVs encerradas) a AV abre na aba Finalização Comercial. */
function abreNoResumo(av: AvDetalheDTO): boolean {
  return av.etapaAtual.terminal || av.etapaAtual.chave === 'proposta_enviada' || av.etapaAtual.chave === 'sd_aberta';
}

/** Abas que passam pela verificação (Produto, Processo, PCP, Custo). */
const ehSecaoVerificada = (aba: AbaAv): aba is SecaoVerificadaDTO =>
  (SECOES_VERIFICADAS as readonly string[]).includes(aba);

/** Quem chama isto precisa montar com `key={av.id}`, pra reiniciar a aba selecionada e os
 * formulários ao trocar de AV (ver `pagina-detalhe-av.tsx`). */
export function AvDetalhe({ av, abaInicial = null }: { av: AvDetalheDTO; abaInicial?: AbaAv | null }) {
  const avancarEtapa = useAvsStore((estado) => estado.avancarEtapa);
  const carregarGrupos = useAvsStore((estado) => estado.carregarGrupos);
  const aplicarAoGrupo = useAvsStore((estado) => estado.aplicarAoGrupo);
  const verificar = useAvsStore((estado) => estado.verificar);
  const justificarAlertas = useAvsStore((estado) => estado.justificarAlertas);
  const grupos = useAvsStore((estado) => estado.grupos);
  const meuPerfil = useMeuPerfilAv((estado) => estado.perfil);
  const carregarMeuPerfil = useMeuPerfilAv((estado) => estado.carregar);
  const [operando, setOperando] = useState<'salvar' | 'liberar' | 'trocar' | null>(null);
  const [erroAvanco, setErroAvanco] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const router = useRouter();
  const [declinando, setDeclinando] = useState(false);
  const [confirmandoMensagem, setConfirmandoMensagem] = useState(false);
  const [abaAtiva, setAbaAtiva] = useState<AbaAv>(
    () => abaInicial ?? (abreNoResumo(av) ? 'resumo' : (av.etapaAtual.area ?? 'resumo')),
  );
  const [abaPendente, setAbaPendente] = useState<AbaAv | null>(null);
  // Incrementado para remontar a aba (reler o banco) depois de um conflito de edição.
  const [recarga, setRecarga] = useState(0);
  // Muda a cada gravação: relê quem alterou a aba sem ser o responsável.
  const [gravacoes, setGravacoes] = useState(0);
  const recarregarAba = useCallback(() => setRecarga((n) => n + 1), []);
  // Quantas outras AVs abertas do grupo receberiam os dados; `null` = sem pergunta em andamento.
  const [perguntaGrupo, setPerguntaGrupo] = useState<number | null>(null);
  // Alertas de atenção sem justificativa da aba ativa; `null` = modal fechado.
  const [alertasAbertos, setAlertasAbertos] = useState<AlertaDTO[] | null>(null);
  const [erroAlertas, setErroAlertas] = useState<string | null>(null);

  // A aba aberta se registra aqui: é ela quem sabe se há edição pendente e como gravá-la.
  const abaRegistrada = useRef<RegistroDaAba | null>(null);
  const registrar = useCallback((registro: RegistroDaAba | null) => {
    abaRegistrada.current = registro;
  }, []);

  // Só para mostrar "AV i de N" e os atalhos para as outras AVs do grupo no cabeçalho.
  const grupoId = av.grupo?.id;
  useEffect(() => {
    if (grupoId) carregarGrupos().catch(() => undefined);
  }, [grupoId, carregarGrupos]);
  const avsDoGrupo = grupos.find((grupo) => grupo.id === grupoId)?.avs ?? [];

  useEffect(() => {
    // Relê sempre: outro usuário pode ter entrado nesta janela desde a última vez.
    void carregarMeuPerfil(true);
  }, [carregarMeuPerfil]);

  const etapa = av.etapaAtual;
  const portfolio = av.tipo === 'portfolio';
  const ehAbaDeArea = abaAtiva !== 'resumo';
  // Mesma regra do servidor: grava a aba o responsável, quem tem a atribuição da área ou o administrador.
  const responsavelDaAba = ehAbaDeArea ? av.membros[abaAtiva] : undefined;
  const somenteLeitura = ehAbaDeArea && meuPerfil !== null && !podeEditarAreaDaAv(meuPerfil, responsavelDaAba?.id, abaAtiva);
  const podeLiberar =
    !etapa.terminal &&
    etapa.area === abaAtiva &&
    etapa.chave !== 'proposta_enviada' &&
    etapa.chave !== 'sd_aberta';
  const podeDeclinarAgora = !etapa.terminal;

  const salvar = async (): Promise<boolean> => {
    const registro = abaRegistrada.current;
    const salvou = registro ? await registro.salvar() : true;
    setGravacoes((n) => n + 1);
    return salvou;
  };

  const salvarAba = async () => {
    setOperando('salvar');
    setAviso(null);
    if (await salvar()) setAviso(`Salvo às ${new Date().toLocaleTimeString('pt-BR', { timeStyle: 'short' })}.`);
    setOperando(null);
  };

  const avancar = async () => {
    const atualizada = await avancarEtapa({ avId: av.id });
    setAbaAtiva(abreNoResumo(atualizada) ? 'resumo' : (atualizada.etapaAtual.area ?? 'resumo'));
  };

  /**
   * Verifica a seção da aba ativa (com SAFER) e abre o modal se houver atenção sem justificativa.
   * @returns true quando há alerta aberto (o avanço deve esperar o modal)
   */
  const abrirAlertasSeHouver = async (): Promise<boolean> => {
    if (!ehSecaoVerificada(abaAtiva)) return false;
    const { abertos } = agruparAlertas((await verificar({ avId: av.id, secao: abaAtiva })).alertas);
    setAlertasAbertos(abertos.length > 0 ? abertos : null);
    return abertos.length > 0;
  };

  /** Avança; se o servidor ainda vê alerta aberto (verificação velha), verifica de novo e reabre o modal. */
  const avancarConferindoAlertas = async () => {
    try {
      await avancar();
    } catch (falha) {
      if (falha instanceof ErroDaApi && falha.codigo === 'ALERTAS_SEM_JUSTIFICATIVA' && (await abrirAlertasSeHouver())) {
        setErroAlertas('Os valores mudaram desde a última verificação. Confira os alertas de novo.');
        return;
      }
      throw falha;
    }
  };

  const justificarELiberar = async (itens: ItemJustificativaEntrada[]) => {
    setOperando('liberar');
    setErroAlertas(null);
    try {
      await justificarAlertas({ avId: av.id, itens });
      setAlertasAbertos(null);
      await avancarConferindoAlertas();
    } catch (falha) {
      // "O alerta mudou": mostra no modal com a lista atualizada. Outro erro (proposta sem aprovação, conflito,
      // rede) com tudo justificado: o modal fecha, então a mensagem vai para a área de erro da AV.
      const mensagem = mensagemDeErro(falha);
      const reaberto = await abrirAlertasSeHouver().catch(() => false);
      if (reaberto) setErroAlertas(mensagem);
      else setErroAvanco(mensagem);
    } finally {
      setOperando(null);
    }
  };

  const salvarELiberar = async () => {
    setOperando('liberar');
    setAviso(null);
    setErroAvanco(null);
    try {
      if (!(await salvar())) return;
      const pendencias = abaRegistrada.current?.pendenciasParaLiberar?.() ?? [];
      if (pendencias.length > 0) {
        setErroAvanco(`Antes de liberar, falta: ${pendencias.join('; ')}.`);
        return;
      }
      setErroAlertas(null);
      if (await abrirAlertasSeHouver()) return;
      // Comercial de uma AV em grupo: oferece levar os dados para as demais antes de liberar.
      if (abaAtiva === 'comercial' && av.grupo) {
        const grupoId = av.grupo.id;
        const grupo = (await carregarGrupos()).find((g) => g.id === grupoId);
        const outras = grupo?.avs.filter((outra) => outra.id !== av.id && !outra.etapaAtual.terminal).length ?? 0;
        if (outras > 0) {
          setPerguntaGrupo(outras);
          return;
        }
      }
      await avancarConferindoAlertas();
    } catch (falha) {
      setErroAvanco(mensagemDeErro(falha));
    } finally {
      setOperando(null);
    }
  };

  const decidirGrupo = async (aplicar: boolean) => {
    setPerguntaGrupo(null);
    setOperando('liberar');
    setErroAvanco(null);
    try {
      if (aplicar) {
        const { aplicadas, ignoradas } = await aplicarAoGrupo({ avId: av.id, secao: 'comercial' });
        setAviso(
          `Dados aplicados a ${aplicadas} AV(s) do grupo` +
            (ignoradas.length ? `; ignoradas: ${ignoradas.map((i) => `${i.numero} (${i.motivo})`).join(', ')}.` : '.'),
        );
      }
      await avancarConferindoAlertas();
    } catch (falha) {
      setErroAvanco(mensagemDeErro(falha));
    } finally {
      setOperando(null);
    }
  };

  const selecionarAba = (aba: AbaAv) => {
    if (aba === abaAtiva) return;
    setAviso(null);
    if (abaRegistrada.current?.sujo) setAbaPendente(aba);
    else setAbaAtiva(aba);
  };

  /** Abre o chat com esta AV citada e o caminho de volta para esta aba; com alteração não salva, confirma antes. */
  const irParaMensagens = () =>
    router.push(`/mensagens/?${new URLSearchParams({ av: av.id, voltar: av.id, numero: av.numero, aba: abaAtiva })}`);
  const enviarMensagem = () => {
    if (abaRegistrada.current?.sujo) setConfirmandoMensagem(true);
    else irParaMensagens();
  };

  const sairDaAba = async (gravar: boolean) => {
    if (!abaPendente) return;
    setOperando('trocar');
    if (!gravar || (await salvar())) {
      setAbaAtiva(abaPendente);
      setAbaPendente(null);
    }
    setOperando(null);
  };

  return (
    <div className="flex flex-col gap-5">
      <PainelVidro className="flex flex-col gap-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-texto-sutil">{portfolio ? 'AV de Item de Portfólio' : 'AV'}</p>
            <IdentificacaoDaAv av={av} />
            {av.grupo && (
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-titulo-secao">
                <span className="font-medium">Grupo: {av.grupo.nome}</span>
                {avsDoGrupo.length > 0 && (
                  <>
                    <span>
                      · AV {avsDoGrupo.findIndex((outra) => outra.id === av.id) + 1} de {avsDoGrupo.length}
                    </span>
                    {avsDoGrupo
                      .filter((outra) => outra.id !== av.id)
                      .map((outra) => (
                        <Link
                          key={outra.id}
                          href={`/avs/detalhe/?id=${outra.id}`}
                          className="tabular-nums text-primaria hover:text-primaria-hover"
                        >
                          {outra.numero}
                        </Link>
                      ))}
                  </>
                )}
              </p>
            )}
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <EtapaBadge etapa={etapa} />
            {/* Preenchida sozinha: é o dia em que a AV foi criada no sistema. */}
            {av.criadoPorNome && (
              <p className="text-xs text-texto-secundario">
                Aberta por: <span className="font-medium text-texto">{av.criadoPorNome}</span>
              </p>
            )}
            <p className="text-xs text-texto-secundario">
              Data de abertura:{' '}
              <span className="font-medium tabular-nums text-texto">
                {new Date(av.criadoEm).toLocaleDateString('pt-BR')}
              </span>
            </p>
            {/* Pasta no Windows com as entradas do Comercial (e-mails, desenhos, orçamentos). */}
            <PastaDaAv av={av} />
            <Botao tamanho="sm" icone={MessagesSquare} onClick={enviarMensagem}>
              Enviar mensagem
            </Botao>
          </div>
        </div>

        {etapa.terminal ? (
          <p className="text-sm text-texto-secundario">
            {etapa.chave === 'projeto_criado' ? (
              <>
                Esta AV foi concluída: a SD recebeu o aceite e o projeto foi criado.{' '}
                {av.cronogramaId && (
                  <Link href={`/cronograma/?id=${av.cronogramaId}`} className="text-primaria hover:text-primaria-hover">
                    Abrir o projeto
                  </Link>
                )}
              </>
            ) : etapa.chave === 'portfolio_concluida' ? (
              'AV de portfólio concluída: a checagem foi encerrada na proposta.'
            ) : etapa.chave === 'excluida' ? (
              'Esta AV foi excluída. A justificativa está no histórico de etapas; só o administrador pode restaurá-la, na aba Excluídas da lista.'
            ) : (
              'Esta AV foi declinada e não pode mais avançar.'
            )}
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {etapa.chave === 'sd_aberta' && (
              <p className="text-sm text-texto-secundario">
                Análise finalizada: a SD foi criada. O Comercial preenche e abre a SD; o aceite da Engenharia cria
                o projeto e conclui esta AV.{' '}
                <Link href="/sds/" className="text-primaria hover:text-primaria-hover">
                  Ir para Gestão SDs
                </Link>
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {podeDeclinarAgora && (
                <Botao variante="perigo" icone={Ban} onClick={() => setDeclinando(true)}>
                  Declinar AV
                </Botao>
              )}
            </div>
          </div>
        )}
        {erroAvanco && <MensagemErro mensagem={erroAvanco} aoFechar={() => setErroAvanco(null)} />}
      </PainelVidro>

      <div className="flex flex-col gap-5">
        <div data-tour="abas-av">
          <AbasDaAv abaAtiva={abaAtiva} aoSelecionar={selecionarAba} etapaAtual={etapa} />
        </div>
        {/* minmax(0, …): um texto longo sem espaços (códigos do cliente) não alarga a coluna além da tela. */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <RegistroDaAbaContexto.Provider value={registrar}>
            <RecarregarAbaContexto.Provider value={recarregarAba}>
            <div key={`${abaAtiva}-${recarga}`} className="flex flex-col gap-5">
              {somenteLeitura && (
                <p className="etiqueta tom-info rounded-xl px-3.5 py-2.5 text-sm">
                  Somente leitura: esta aba é editada{' '}
                  {responsavelDaAba ? (
                    <>
                      por <span className="font-semibold">{responsavelDaAba.nome}</span>
                    </>
                  ) : (
                    'pelo responsável pela área'
                  )}
                  , por quem
                  tem a atribuição desta área ou pelo administrador.
                </p>
              )}
              {ehAbaDeArea && <AlteradoPorOutro avId={av.id} area={abaAtiva} recarga={gravacoes} />}
              {portfolio ? (
                // AV de Item de Portfólio: as mesmas áreas, mas cada uma confere o item-modelo.
                <>
                  {abaAtiva === 'comercial' && <AbaComercialPortfolio av={av} />}
                  {abaAtiva === 'produto' && <AbaProdutoPortfolio av={av} />}
                  {abaAtiva === 'processo' && <AbaProcessoPortfolio av={av} />}
                  {abaAtiva === 'pcp' && <AbaPcpPortfolio av={av} />}
                  {abaAtiva === 'custo' && <AbaCustoPortfolio av={av} />}
                  {abaAtiva === 'resumo' && <AbaResumoPortfolio av={av} />}
                </>
              ) : (
                <>
                  {abaAtiva === 'comercial' && <AbaComercial av={av} />}
                  {abaAtiva === 'produto' && <AbaEngProduto av={av} />}
                  {abaAtiva === 'processo' && <AbaEngProcesso av={av} />}
                  {abaAtiva === 'pcp' && <AbaPcp av={av} />}
                  {abaAtiva === 'custo' && <AbaMapaCusto av={av} />}
                  {abaAtiva === 'resumo' && <AbaResumo av={av} />}
                </>
              )}

              {ehAbaDeArea && (
                <div data-tour="botoes-aba" className="flex flex-wrap items-center justify-end gap-3">
                  {aviso && <p className="text-xs text-texto-secundario">{aviso}</p>}
                  {erroAvanco && <MensagemErro mensagem={erroAvanco} aoFechar={() => setErroAvanco(null)} />}
                  <Botao icone={Save} onClick={() => void salvarAba()} disabled={operando !== null || somenteLeitura}>
                    {operando === 'salvar' ? 'Salvando…' : 'Salvar'}
                  </Botao>
                  <Botao
                    variante="primario"
                    icone={SkipForward}
                    onClick={() => void salvarELiberar()}
                    disabled={operando !== null || !podeLiberar || somenteLeitura}
                    title={
                      podeLiberar
                        ? undefined
                        : 'Só a aba da etapa atual pode liberar a próxima etapa (a partir da Finalização Comercial, use a aba Finalização Comercial).'
                    }
                  >
                    {operando === 'liberar' ? 'Liberando…' : 'Salvar e Liberar Próximo'}
                  </Botao>
                </div>
              )}
            </div>
            </RecarregarAbaContexto.Provider>
          </RegistroDaAbaContexto.Provider>
          <div className="flex flex-col gap-5">
            <div data-tour="equipe-av">
              <EquipePanel av={av} />
            </div>
            <HistoricoPanel
              avId={av.id}
              etapaNumero={etapa.numero}
              aoVerAlertas={() => selecionarAba('resumo')}
            />
          </div>
        </div>
      </div>

      <ModalAlertasAbertos
        key={(alertasAbertos ?? []).map((alerta) => `${alerta.chave}=${alerta.assinatura}`).join('&')}
        alertas={alertasAbertos}
        enviando={operando === 'liberar'}
        erro={erroAlertas}
        aoFechar={() => {
          setAlertasAbertos(null);
          setErroAlertas(null);
        }}
        aoConfirmar={(itens) => void justificarELiberar(itens)}
      />

      <Modal
        aberto={perguntaGrupo !== null}
        aoFechar={() => setPerguntaGrupo(null)}
        titulo="Aplicar ao grupo?"
        descricao={`A AV ${av.numero} faz parte do grupo "${av.grupo?.nome ?? ''}" (${perguntaGrupo ?? 0} outra(s) AV(s) aberta(s)). Deseja levar cliente, contatos comercial e técnico e demais dados comerciais para as outras AVs do grupo? Só campos preenchidos são copiados.`}
        largura="md"
      >
        <RodapeModal>
          <Botao onClick={() => setPerguntaGrupo(null)}>Cancelar</Botao>
          <Botao onClick={() => void decidirGrupo(false)}>Só liberar</Botao>
          <Botao variante="primario" onClick={() => void decidirGrupo(true)}>
            Aplicar ao grupo e liberar
          </Botao>
        </RodapeModal>
      </Modal>

      <Modal
        aberto={abaPendente !== null}
        aoFechar={() => setAbaPendente(null)}
        titulo="Alterações não salvas"
        descricao="Esta aba tem alterações que ainda não foram salvas. O que deseja fazer antes de sair?"
        largura="sm"
      >
        <RodapeModal>
          <Botao onClick={() => setAbaPendente(null)} disabled={operando === 'trocar'}>
            Continuar editando
          </Botao>
          <Botao variante="perigo" onClick={() => void sairDaAba(false)} disabled={operando === 'trocar'}>
            Descartar
          </Botao>
          <Botao variante="primario" onClick={() => void sairDaAba(true)} disabled={operando === 'trocar'}>
            {operando === 'trocar' ? 'Salvando…' : 'Salvar e sair'}
          </Botao>
        </RodapeModal>
      </Modal>

      <DialogoConfirmacao
        aberto={confirmandoMensagem}
        titulo="Sair sem salvar?"
        mensagem="Esta aba tem alterações não salvas. Se abrir as mensagens agora, elas serão perdidas."
        rotuloConfirmar="Sair sem salvar"
        rotuloProcessando="Abrindo…"
        aoConfirmar={async () => irParaMensagens()}
        aoFechar={() => setConfirmandoMensagem(false)}
      />
      <DeclinarModal avId={av.id} aberto={declinando} aoFechar={() => setDeclinando(false)} />
    </div>
  );
}
