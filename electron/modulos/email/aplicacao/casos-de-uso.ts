// ─── Casos de uso do módulo E-mail (etapa 1: configuração, teste e fila de saída) ─────────────

import {
  type ConteudoDoEmailDTO,
  type EmailDoLogDTO,
  type EnviarEmailDeTesteEntrada,
  type ListarLogDeEmailsEntrada,
  type LogDeEmailsDTO,
  type ObterEmailDoLogEntrada,
  type SegmentoEmailDTO,
  type EstadoEmailDTO,
  type ModeloDeTesteDTO,
  type SalvarConfiguracaoEmailEntrada,
  SEGURANCAS_SMTP,
} from '@contratos/email.contrato';
import type { CasoDeUso } from '../../../nucleo/aplicacao/caso-de-uso';
import type { GeradorDeId } from '../../../nucleo/aplicacao/portas/gerador-de-id';
import type { Relogio } from '../../../nucleo/aplicacao/portas/relogio';
import { limitesDoPeriodo } from '../../../nucleo/dominio/calendario';
import { ErroDeDominio, ErroDeValidacao } from '../../../nucleo/dominio/erro-de-dominio';
import { normalizarTextoOpcional } from '../../../nucleo/dominio/texto';
import {
  type ConfiguracaoSmtp,
  type EmailDoLog,
  ErroNoEnvioDeEmail,
  type FilaDeEmail,
  type MensagemDeEmail,
  type RepositorioConfiguracaoEmail,
  type TransporteDeEmail,
} from './portas';
import { emailDeAvisos, emailResumoDiario, type EmailMontado } from './modelos';

// ─── Regras e validação ───────────────────────────────────────────────────────────────────────

const PADRAO_EMAIL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/;
const PADRAO_SERVIDOR = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$/i;

/** Tentativas por e-mail antes de marcar como erro definitivo. */
export const MAXIMO_DE_TENTATIVAS = 5;
/** Reserva mais antiga que isto é de um PC que fechou no meio do envio. */
export const VALIDADE_DA_RESERVA_MS = 10 * 60 * 1000;
const ESPERA_BASE_MS = 5 * 60 * 1000;
const LOTE_POR_RODADA = 20;

/**
 * Valida um endereço de e-mail.
 * @param endereco texto informado
 * @returns verdadeiro se o formato é aceitável para envio
 */
export function ehEmailValido(endereco: string): boolean {
  return endereco.length <= 254 && PADRAO_EMAIL.test(endereco);
}

/**
 * Espera antes da próxima tentativa: 5, 10, 20, 40 min…
 * @param tentativas tentativas já feitas (≥ 1)
 */
export function esperaAntesDaProximaTentativa(tentativas: number): number {
  return ESPERA_BASE_MS * 2 ** Math.max(0, tentativas - 1);
}

/**
 * Converte a configuração salva no que a tela pode ver (sem a senha).
 * @param config configuração salva, ou nula
 * @param fila contagem da fila de saída
 */
function paraDTO(config: ConfiguracaoSmtp | null, fila: { pendentes: number; comErro: number }): EstadoEmailDTO {
  return {
    configurado: config !== null,
    ativo: config?.ativo ?? false,
    servidor: config?.servidor ?? '',
    porta: config?.porta ?? 587,
    seguranca: config?.seguranca ?? 'starttls',
    remetente: config?.remetente ?? '',
    nomeRemetente: config?.nomeRemetente ?? '',
    usuario: config?.usuario ?? '',
    senhaSalva: Boolean(config?.senha),
    ...fila,
  };
}

// ─── Configuração ─────────────────────────────────────────────────────────────────────────────

export class ObterEstadoEmail implements CasoDeUso<void, EstadoEmailDTO> {
  constructor(
    private readonly configuracao: RepositorioConfiguracaoEmail,
    private readonly fila: Pick<FilaDeEmail, 'contar'>,
  ) {}

  async executar(): Promise<EstadoEmailDTO> {
    return paraDTO(await this.configuracao.obter(), await this.fila.contar());
  }
}

export class SalvarConfiguracaoEmail implements CasoDeUso<SalvarConfiguracaoEmailEntrada, EstadoEmailDTO> {
  constructor(
    private readonly configuracao: RepositorioConfiguracaoEmail,
    private readonly fila: Pick<FilaDeEmail, 'contar'>,
  ) {}

  /**
   * Valida e grava a configuração. Senha em branco mantém a salva; usuário em branco apaga a senha
   * (relay sem autenticação).
   */
  async executar(entrada: SalvarConfiguracaoEmailEntrada): Promise<EstadoEmailDTO> {
    const servidor = entrada.servidor.trim().toLowerCase();
    const remetente = entrada.remetente.trim().toLowerCase();
    const usuario = entrada.usuario.trim();
    const nomeRemetente = entrada.nomeRemetente.trim();

    if (!servidor || servidor.length > 253 || !PADRAO_SERVIDOR.test(servidor)) {
      throw new ErroDeValidacao('Informe o endereço do servidor SMTP (ex.: smtp.empresa.com).');
    }
    if (!Number.isInteger(entrada.porta) || entrada.porta < 1 || entrada.porta > 65535) {
      throw new ErroDeValidacao('A porta deve ser um número entre 1 e 65535 (normalmente 587).');
    }
    if (!(SEGURANCAS_SMTP as readonly string[]).includes(entrada.seguranca)) {
      throw new ErroDeValidacao('Escolha a segurança da conexão.');
    }
    if (!ehEmailValido(remetente)) throw new ErroDeValidacao('Informe um e-mail de remetente válido.');
    if (nomeRemetente.length > 100) throw new ErroDeValidacao('O nome do remetente pode ter até 100 caracteres.');
    if (usuario.length > 254) throw new ErroDeValidacao('Usuário muito longo.');

    const salva = await this.configuracao.obter();
    const senhaNova = entrada.senha ?? '';
    if (senhaNova.length > 512) throw new ErroDeValidacao('Senha muito longa.');
    const senha = !usuario ? null : senhaNova ? senhaNova : (salva?.senha ?? null);
    if (usuario && !senha) throw new ErroDeValidacao('Informe a senha da conta de envio.');

    await this.configuracao.salvar({
      ativo: entrada.ativo,
      servidor,
      porta: entrada.porta,
      seguranca: entrada.seguranca,
      remetente,
      nomeRemetente,
      usuario,
      senha,
    });
    return paraDTO(await this.configuracao.obter(), await this.fila.contar());
  }
}

// ─── Teste ────────────────────────────────────────────────────────────────────────────────────

export class EnviarEmailDeTeste implements CasoDeUso<EnviarEmailDeTesteEntrada, null> {
  constructor(
    private readonly configuracao: RepositorioConfiguracaoEmail,
    private readonly transporte: TransporteDeEmail,
    private readonly relogio: Relogio,
  ) {}

  /** Envia na hora (sem fila), para o administrador ver o resultado na tela. */
  async executar(entrada: EnviarEmailDeTesteEntrada): Promise<null> {
    const para = entrada.para.trim().toLowerCase();
    if (!ehEmailValido(para)) throw new ErroDeValidacao('Informe um e-mail de destino válido.');
    const config = await this.configuracao.obter();
    if (!config) throw new ErroDeValidacao('Salve a configuração do servidor antes de testar.');

    const agora = this.relogio.agora();
    const modelo = entrada.modelo ?? 'conexao';
    if (modelo === 'conexao') {
      const quando = agora.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
      await this.transporte.enviar(config, {
        para: [para],
        copia: [],
        assunto: 'Teste de e-mail — Gestão de Novos Desenvolvimentos',
        texto: `Este é um e-mail de teste enviado pelo aplicativo em ${quando}.\nSe você recebeu, a configuração de e-mail está funcionando.`,
        html: `<p>Este é um e-mail de teste enviado pelo aplicativo em <strong>${quando}</strong>.</p><p>Se você recebeu, a configuração de e-mail está funcionando.</p>`,
      });
      return null;
    }
    const exemplo = exemploDoModelo(modelo, agora);
    await this.transporte.enviar(config, { para: [para], copia: [], ...exemplo, assunto: `[TESTE] ${exemplo.assunto}` });
    return null;
  }
}

/** Soma dias a uma data e devolve AAAA-MM-DD (exemplos dos e-mails de teste). */
function diaRelativo(hoje: Date, dias: number): string {
  const data = new Date(hoje.getTime() + dias * 86_400_000);
  return data.toISOString().slice(0, 10);
}

/**
 * Monta um exemplo do modelo com dados fictícios (AV 9999, cliente "Cliente Exemplo"), para conferir o layout
 * na caixa de entrada sem depender de dados reais nem dos modelos estarem ligados.
 */
export function exemploDoModelo(modelo: Exclude<ModeloDeTesteDTO, 'conexao'>, hoje: Date): EmailMontado {
  const nome = 'Teste';
  if (modelo === 'atribuicao') {
    return emailDeAvisos(
      nome,
      [
        { categoria: 'atribuicao', titulo: 'AV 9999 designada a você', mensagem: 'Você é o responsável de Eng. Produto na AV 9999 (Cliente Exemplo).' },
        { categoria: 'aprovacao', titulo: 'AV 9999 aguarda sua aprovação', mensagem: 'A proposta Ferkoda de design aguarda a aprovação do Comercial.' },
      ],
      hoje,
    );
  }
  if (modelo === 'atraso') {
    return emailDeAvisos(
      nome,
      [
        { categoria: 'prazo', titulo: 'AV 9999: prazo da área atrasado', mensagem: 'A etapa Eng. Processo da AV 9999 está 3 dias atrasada.', situacao: 'atrasada' },
        { categoria: 'prazo', titulo: 'AV 9998: prazo vencendo', mensagem: 'A etapa Custo da AV 9998 vence em 2 dias.', situacao: 'vencendo' },
      ],
      hoje,
    );
  }
  return emailResumoDiario(
    nome,
    {
      aprovacoes: [{ numero: '9999', texto: 'Proposta Ferkoda de design aguardando sua aprovação.' }],
      avs: [
        { numero: '9999', cliente: 'Cliente Exemplo', etapa: 'Eng. Processo', prazo: diaRelativo(hoje, -3), situacao: 'atrasada', dias: 3 },
        { numero: '9998', cliente: 'Cliente Exemplo', etapa: 'Custo', prazo: diaRelativo(hoje, 2), situacao: 'vencendo', dias: 2 },
        { numero: '9997', cliente: null, etapa: 'PCP', prazo: diaRelativo(hoje, 10), situacao: 'no_prazo', dias: 10 },
      ],
      tarefas: [
        { projeto: 'Projeto Exemplo', titulo: 'Validar ferramental', fim: diaRelativo(hoje, 1), percentual: 60, situacao: 'vencendo', dias: 1 },
      ],
    },
    hoje,
  );
}

// ─── Fila de saída ────────────────────────────────────────────────────────────────────────────

export interface EnfileirarEmailEntrada {
  tipo: string;
  mensagem: MensagemDeEmail;
  /** Quem recebe, para o log de enviados. */
  usuarioId?: string | null;
}

/** Porta pública para os relatórios (etapas seguintes) colocarem e-mails na fila. */
export class EnfileirarEmail implements CasoDeUso<EnfileirarEmailEntrada, boolean> {
  constructor(
    private readonly fila: FilaDeEmail,
    private readonly relogio: Relogio,
    private readonly geradorDeId: GeradorDeId,
  ) {}

  /** @returns falso quando não sobra nenhum destinatário válido (nada é enfileirado) */
  async executar({ tipo, mensagem, usuarioId }: EnfileirarEmailEntrada): Promise<boolean> {
    const limpar = (lista: string[]) => [
      ...new Set(lista.map((e) => e.trim().toLowerCase()).filter(ehEmailValido)),
    ];
    const para = limpar(mensagem.para);
    const copia = limpar(mensagem.copia).filter((e) => !para.includes(e));
    if (para.length === 0) return false;
    await this.fila.enfileirar({
      id: this.geradorDeId.gerar(),
      tipo,
      mensagem: { ...mensagem, para, copia },
      criadoEm: this.relogio.agora(),
      usuarioId: usuarioId ?? null,
    });
    return true;
  }
}

export class DespacharFilaDeEmail implements CasoDeUso<void, number> {
  constructor(
    private readonly configuracao: RepositorioConfiguracaoEmail,
    private readonly fila: FilaDeEmail,
    private readonly transporte: TransporteDeEmail,
    private readonly relogio: Relogio,
    private readonly instancia: string,
  ) {}

  /**
   * Uma rodada do despachante (roda em todos os PCs; a reserva garante que cada e-mail sai uma vez).
   * O envio acontece fora de transação, para não segurar o lock do banco na pasta de rede.
   * @returns quantos e-mails foram enviados nesta rodada
   */
  async executar(): Promise<number> {
    const config = await this.configuracao.obter();
    if (!config?.ativo) return 0;

    const agora = this.relogio.agora();
    await this.fila.liberarReservasVencidas(new Date(agora.getTime() - VALIDADE_DA_RESERVA_MS));
    const reservados = await this.fila.reservar(this.instancia, agora, LOTE_POR_RODADA);

    let enviados = 0;
    for (const email of reservados) {
      try {
        await this.transporte.enviar(config, email.mensagem);
        await this.fila.marcarEnviado(email.id, this.relogio.agora());
        enviados++;
      } catch (erro) {
        const mensagem = erro instanceof ErroNoEnvioDeEmail ? erro.message : 'Falha inesperada no envio.';
        if (!(erro instanceof ErroNoEnvioDeEmail)) console.error('[email] falha inesperada no envio:', erro);
        const proxima =
          email.tentativas >= MAXIMO_DE_TENTATIVAS
            ? null
            : new Date(this.relogio.agora().getTime() + esperaAntesDaProximaTentativa(email.tentativas));
        await this.fila.marcarFalha(email.id, mensagem, proxima);
      }
    }
    return enviados;
  }
}

// ─── Log de e-mails enviados (um por segmento) ────────────────────────────────────────────────

/** Quem está logado, para filtrar o log. */
export interface UsuarioDoLog {
  usuarioAtual(): { id: string; administrador: boolean } | null;
}

const LIMITE_PADRAO_DO_LOG = 200;
const LIMITE_MAXIMO_DO_LOG = 500;

/** Linha do log para a tela (datas em ISO, sem o HTML). */
function paraLinhaDoLog(email: EmailDoLog): EmailDoLogDTO {
  return {
    id: email.id,
    tipo: email.tipo,
    assunto: email.assunto,
    para: email.para,
    status: email.status,
    tentativas: email.tentativas,
    ultimoErro: email.ultimoErro,
    criadoEm: email.criadoEm.toISOString(),
    enviadoEm: email.enviadoEm?.toISOString() ?? null,
  };
}

/**
 * Log de e-mails de um segmento. Administrador vê todos; os demais, só os enviados para si.
 * AV e Projetos ficam em tabelas separadas, e cada módulo do menu lê só o seu segmento.
 */
export class ListarLogDeEmails implements CasoDeUso<ListarLogDeEmailsEntrada, LogDeEmailsDTO> {
  constructor(
    private readonly filas: Record<SegmentoEmailDTO, FilaDeEmail>,
    private readonly usuarios: UsuarioDoLog,
  ) {}

  /** @throws ErroDeDominio sem login */
  async executar(entrada: ListarLogDeEmailsEntrada): Promise<LogDeEmailsDTO> {
    const usuario = this.usuarios.usuarioAtual();
    if (!usuario) throw new ErroDeDominio('NAO_AUTENTICADO', 'Faça login para continuar.');
    const fila = this.filas[entrada.segmento];
    const { itens, total } = await fila.listar({
      usuarioId: usuario.administrador ? null : usuario.id,
      ...limitesDoPeriodo(entrada.de, entrada.ate),
      tipo: entrada.tipo,
      status: entrada.status,
      para: normalizarTextoOpcional(entrada.para),
      texto: normalizarTextoOpcional(entrada.texto),
      limite: Math.min(Math.max(1, entrada.limite ?? LIMITE_PADRAO_DO_LOG), LIMITE_MAXIMO_DO_LOG),
    });
    return {
      itens: itens.map(paraLinhaDoLog),
      total,
      destinatarios: usuario.administrador ? await fila.listarDestinatarios() : [],
    };
  }
}

/** Um e-mail do log com o conteúdo, para ver como foi enviado (mesma regra de acesso da lista). */
export class ObterEmailDoLog implements CasoDeUso<ObterEmailDoLogEntrada, ConteudoDoEmailDTO> {
  constructor(
    private readonly filas: Record<SegmentoEmailDTO, FilaDeEmail>,
    private readonly usuarios: UsuarioDoLog,
  ) {}

  /** @throws ErroDeDominio sem login, sem acesso ou e-mail inexistente */
  async executar({ segmento, id }: ObterEmailDoLogEntrada): Promise<ConteudoDoEmailDTO> {
    const usuario = this.usuarios.usuarioAtual();
    if (!usuario) throw new ErroDeDominio('NAO_AUTENTICADO', 'Faça login para continuar.');
    const email = await this.filas[segmento].obter(id);
    // Mesmo erro para "não existe" e "não é seu": não revela e-mails de outras pessoas.
    if (!email || (!usuario.administrador && email.usuarioId !== usuario.id)) {
      throw new ErroDeDominio('NAO_ENCONTRADO', 'E-mail não encontrado.');
    }
    return { ...paraLinhaDoLog(email), html: email.html ?? '' };
  }
}
