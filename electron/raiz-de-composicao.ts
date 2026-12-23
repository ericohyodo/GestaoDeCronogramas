import os from 'node:os';
import path from 'node:path';
import { app, ipcMain } from 'electron';
import type { AparenciaDTO } from '@contratos/aparencia.contrato';
import { CANAIS } from '@contratos/canais';
import { suportaVidroNativo } from './janela/aparencia';
import { limparPastaDaApresentacao, registrarIpcApresentacao, semearApresentacao } from './apresentacao/modo-apresentacao';
import { ehModoApresentacao } from './nucleo/infraestrutura/banco/caminho-do-banco';
import { montarModuloAtualizacao } from './modulos/atualizacao';
import { montarModuloAvs } from './modulos/avs';
import { montarModuloCronogramas } from './modulos/cronogramas';
import { montarModuloIa } from './modulos/ia';
import { montarModuloImpressao } from './modulos/impressao';
import type { FonteDePendencias, PendenciasDoUsuario } from './modulos/email';
import type { Notificador } from './nucleo/aplicacao/portas/notificador';
import { montarModuloEmail } from './modulos/email';
import { montarModuloMensagens } from './modulos/mensagens';
import { montarModuloNotificacoes } from './modulos/notificacoes';
import { montarModuloPreferencias } from './modulos/preferencias';
import { montarModuloReportes } from './modulos/reportes';
import { montarModuloResponsaveis } from './modulos/responsaveis';
import { montarModuloSds } from './modulos/sds';
import { montarModuloTarefas } from './modulos/tarefas';
import { montarModuloUsuarios } from './modulos/usuarios';
import type { ControleDeAcesso } from './nucleo/aplicacao/portas/controle-de-acesso';
import {
  garantirPastaGravavel,
  NOME_ARQUIVO_BANCO,
  resolverPastaDoBanco,
  resolverPastaDosDadosReais,
} from './nucleo/infraestrutura/banco/caminho-do-banco';
import { abrirConexao } from './nucleo/infraestrutura/banco/conexao-sqlite';
import { fazerBackup } from './nucleo/infraestrutura/banco/backup';
import { compactarSeNecessario, limparDadosOperacionais, verificarIntegridade } from './nucleo/infraestrutura/banco/manutencao';
import { bancoMaisNovoQueOApp, executarMigracoes, haMigracoesPendentes } from './nucleo/infraestrutura/banco/migrador';
import { MIGRACOES } from './nucleo/infraestrutura/banco/migracoes';
import { GeradorUuid } from './nucleo/infraestrutura/gerador-uuid';
import { criarRegistradorIpc } from './nucleo/infraestrutura/ipc/registrador-ipc';
import { RelogioDoSistema } from './nucleo/infraestrutura/relogio-do-sistema';

export interface Aplicacao {
  caminhoDoBanco: string;
  aparencia: AparenciaDTO;
  encerrar(): void;
}

/**
 * Raiz de composição: o único lugar que conhece todas as implementações concretas.
 * Abre o banco, aplica migrações, monta os módulos e liga as portas entre eles.
 */
export async function montarAplicacao(opcoes: {
  ehUrlConfiavel(url: string): boolean;
  /** Origem do renderer, sem barra final (`app://-` ou o servidor de desenvolvimento). */
  urlDoRenderer: string;
  caminhoDoPreload: string;
}): Promise<Aplicacao> {
  const pasta = resolverPastaDoBanco();
  limparPastaDaApresentacao(pasta);
  garantirPastaGravavel(pasta);
  const caminhoDoBanco = path.join(pasta, NOME_ARQUIVO_BANCO);

  const db = abrirConexao(caminhoDoBanco);
  // Backup antes de mexer no esquema (sempre) ou, fora isso, um por dia. Uma falha no backup não
  // impede o uso do app, mas impede aplicar migrações sem cópia de segurança.
  // Versão antiga aberta depois que uma mais nova atualizou o banco: não abre (gravaria num esquema que
  // não conhece). Só o modo apresentação, com banco próprio, nunca cai aqui.
  if (bancoMaisNovoQueOApp(db, MIGRACOES)) {
    db.close();
    throw new Error(
      `Esta versão do aplicativo (${app.getVersion()}) é mais antiga que o banco de dados, que já foi ` +
        'atualizado por uma versão mais nova.\n\nAbra o aplicativo pelo atalho "Gestão de Novos Desenvolvimentos" ' +
        'para usar a versão atual.',
    );
  }
  const pendentes = haMigracoesPendentes(db, MIGRACOES);
  let falhaNoBackup: string | null = null;
  let backupDiarioFeito = false;
  try {
    // Banco corrompido não vira backup: a rotação apagaria as cópias boas mais antigas.
    const problema = verificarIntegridade(db);
    if (problema) throw new Error(`o banco não passou na verificação de integridade (${problema}).`);
    const backup = await fazerBackup(db, pasta, new Date(), pendentes ? 'pre-migracao' : 'diario');
    backupDiarioFeito = backup !== null && !pendentes;
    if (backup) console.info(`[banco] backup: ${backup}`);
  } catch (erro) {
    console.error('[banco] falha ao fazer backup:', erro);
    falhaNoBackup = erro instanceof Error ? erro.message : String(erro);
    if (pendentes) {
      db.close();
      throw new Error(
        'Não foi possível fazer o backup do banco antes de atualizá-lo. Verifique o espaço e a permissão ' +
          `de escrita na pasta:
${pasta}`,
      );
    }
  }
  const aplicadas = executarMigracoes(db, MIGRACOES);
  if (aplicadas.length > 0) console.info(`[banco] migrações aplicadas: ${aplicadas.join(', ')}`);
  // Manutenção diária, logo depois do backup do dia (há cópia antes de apagar qualquer coisa).
  if (backupDiarioFeito) {
    try {
      const limpeza = limparDadosOperacionais(db, new Date());
      const compactou = compactarSeNecessario(db);
      console.info(`[banco] manutenção: ${limpeza.emailsApagados} e-mails e ${limpeza.eventosApagados} avisos antigos apagados${compactou ? '; banco compactado' : ''}`);
    } catch (erro) {
      // Banco ocupado por outro PC, por exemplo: tenta de novo amanhã, sem impedir o uso.
      console.warn('[banco] manutenção adiada:', erro);
    }
  }
  console.info(`[banco] ${caminhoDoBanco}`);

  // O controle de acesso vem do módulo de usuários, que por sua vez precisa do registrador de
  // canais: a indireção abaixo resolve essa dependência circular.
  let controleDeAcesso: ControleDeAcesso = {
    autenticado: () => false,
    possuiPermissao: () => false,
  };
  const ipc = criarRegistradorIpc({
    ehOrigemConfiavel: opcoes.ehUrlConfiavel,
    controleDeAcesso: {
      autenticado: () => controleDeAcesso.autenticado(),
      possuiPermissao: (permissao) => controleDeAcesso.possuiPermissao(permissao),
    },
  });

  const relogio = new RelogioDoSistema();
  const geradorDeId = new GeradorUuid();

  const usuarios = montarModuloUsuarios({ db, ipc, relogio, geradorDeId });
  controleDeAcesso = usuarios.controleDeAcesso;

  const notificacoes = montarModuloNotificacoes({
    db,
    ipc,
    relogio,
    geradorDeId,
    logado: { usuarioAtualId: () => usuarios.consultas.usuarioAtual()?.id ?? null },
  });
  // Pendências do resumo diário: AVs e tarefas são montadas depois do e-mail (ligadas mais abaixo).
  let fonteDePendencias: FonteDePendencias | null = null;
  const email = montarModuloEmail({
    db,
    ipc,
    relogio,
    geradorDeId,
    contatos: { contato: (id) => usuarios.consultas.contato(id) },
    fonteDePendencias: () => fonteDePendencias,
    usuarios: {
      usuarioAtual: () => {
        const usuario = usuarios.consultas.usuarioAtual();
        return usuario ? { id: usuario.id, administrador: usuario.perfil === 'administrador' } : null;
      },
    },
  });
  // Toda notificação vai para o sino; as de atribuição, prazo e aprovação também viram e-mail (agrupado em
  // 30 min por pessoa). Uma falha no e-mail nunca impede a notificação nem a ação de quem a causou.
  const notificador: Notificador = {
    async notificar(nova) {
      await notificacoes.notificador.notificar(nova);
      const destinatarios = [...new Set(nova.usuarioIds.filter((id): id is string => !!id))].filter(
        (id) => id !== nova.excetoUsuarioId,
      );
      await email.comandos.registrarEvento(nova, destinatarios).catch((erro: unknown) => {
        console.error('[email] falha ao registrar aviso por e-mail:', erro);
      });
    },
  };
  // "Esqueci minha senha": o código sai na hora pelo SMTP configurado (sem passar pela fila).
  usuarios.conectarEnvioDeCodigo({
    enviar: (para, nome, codigo) =>
      email.comandos.enviarAgora({
        para: [para],
        copia: [],
        assunto: `Código para redefinir o seu PIN: ${codigo}`,
        texto:
          `Olá, ${nome}.

O seu código para criar um PIN novo no app Gestão de Novos Desenvolvimentos é: ${codigo}

` +
          'Ele vale por 15 minutos. Se não foi você quem pediu, ignore este e-mail.',
        html:
          `<p>Olá, ${escaparHtml(nome)}.</p><p>O seu código para criar um PIN novo no app Gestão de Novos Desenvolvimentos é:</p>` +
          `<p style="font:700 26px Segoe UI,Arial,sans-serif;letter-spacing:6px;color:#1f4e8c;">${codigo}</p>` +
          '<p>Ele vale por 15 minutos. Se não foi você quem pediu, ignore este e-mail.</p>',
      }),
  });
  if (falhaNoBackup) {
    // Administradores ficam sabendo pelo sino: o app abriu, mas sem a cópia de segurança do dia.
    const ativos = await usuarios.consultas.listarAtivos();
    const perfis = await Promise.all(ativos.map((u) => usuarios.consultas.obterPerfilGlobal(u.id)));
    await notificador.notificar({
      usuarioIds: ativos.filter((_, i) => perfis[i] === 'administrador').map((u) => u.id),
      tipo: 'sistema.backup_falhou',
      titulo: 'Falha no backup automático do banco',
      mensagem: `Verifique espaço e permissão na pasta do aplicativo (ou restaure um backup, se for integridade). Detalhe: ${falhaNoBackup}`,
      link: null,
    });
  }

  // Reportar erro / sugestão: qualquer usuário envia; os administradores acompanham e dão baixa.
  montarModuloReportes({
    db,
    ipc,
    relogio,
    geradorDeId,
    notificador,
    versaoDoApp: app.getVersion(),
    acesso: {
      usuarioAtual: () => {
        const usuario = usuarios.consultas.usuarioAtual();
        return usuario ? { id: usuario.id, nome: usuario.nome, administrador: usuario.perfil === 'administrador' } : null;
      },
      listarNomes: () => usuarios.consultas.listarAtivos(),
      listarAdministradores: async () => {
        const ativos = await usuarios.consultas.listarAtivos();
        const perfis = await Promise.all(ativos.map((u) => usuarios.consultas.obterPerfilGlobal(u.id)));
        return ativos.filter((_, i) => perfis[i] === 'administrador').map((u) => u.id);
      },
    },
  });

  const responsaveis = montarModuloResponsaveis({ db, ipc, relogio, geradorDeId });
  const cronogramas = montarModuloCronogramas({ db, ipc, relogio, geradorDeId });
  const tarefas = montarModuloTarefas({
    db,
    ipc,
    relogio,
    geradorDeId,
    consultaDeCronogramas: {
      existe: (id) => cronogramas.consultas.existe(id),
      obterPeriodo: (id) => cronogramas.consultas.obterPeriodo(id),
      listar: () => cronogramas.consultas.listar(),
    },
    consultaDeResponsaveis: {
      obterNomes: (ids) => responsaveis.consultas.obterNomes(ids),
      existe: (id) => responsaveis.consultas.existe(id),
      obterUsuarios: (ids) => responsaveis.consultas.obterUsuarios(ids),
    },
    notificador,
    usuarioAtualId: () => usuarios.consultas.usuarioAtual()?.id ?? null,
  });

  // SDs e AVs dependem um do outro (Pré-SD ↔ aceite): as referências a `avs` só são usadas em tempo de
  // execução, depois de os dois módulos estarem montados.
  const sds = montarModuloSds({
    db,
    ipc,
    relogio,
    geradorDeId,
    acesso: {
      usuarioAtual: () => {
        const usuario = usuarios.consultas.usuarioAtual();
        return usuario ? { id: usuario.id, nome: usuario.nome, administrador: usuario.perfil === 'administrador' } : null;
      },
      podeDarAceite: (usuarioId) => avs.consultas.podeDarAceite(usuarioId),
      listarNomes: () => usuarios.consultas.listarAtivos(),
      listarAprovadores: () => avs.consultas.listarAprovadores(),
    },
    avs: { concluirComProjeto: (entrada) => avs.comandos.concluirComProjeto(entrada) },
    projetos: { criar: (entrada) => cronogramas.comandos.criarProjeto(entrada) },
    notificador,
  });

  const avs = montarModuloAvs({
    db,
    ipc,
    relogio,
    geradorDeId,
    consultaDeUsuarios: {
      usuarioAtual: () => usuarios.consultas.usuarioAtual(),
      listarAtivos: () => usuarios.consultas.listarAtivos(),
      obterPerfilGlobal: (id) => usuarios.consultas.obterPerfilGlobal(id),
    },
    criadorDePreSd: { criar: (entrada) => sds.comandos.criarPreSd(entrada) },
    notificador,
    avancarSdDeExemplo: (avId, ate, usuarioId, textos) => sds.comandos.avancarSdDeExemplo(avId, ate, usuarioId, textos),
  });

  // Chat um a um: os prints vão para a pasta Chat da AV citada (ou da raiz das AVs).
  const mensagens = montarModuloMensagens({
    db,
    ipc,
    relogio,
    geradorDeId,
    pessoas: {
      usuarioAtual: () => usuarios.consultas.usuarioAtual(),
      listarAtivos: () => usuarios.consultas.listarAtivos(),
      contato: (id) => usuarios.consultas.contato(id),
    },
    avs: {
      numeroDaAv: (avId) => avs.consultas.numeroDaAv(avId),
      pastaDoChat: (avId) => avs.comandos.pastaDoChat(avId),
    },
  });

  const ia = montarModuloIa({
    db,
    ipc,
    relogio,
    geradorDeId,
    consultaDeCronograma: {
      obterResumo: (id) => cronogramas.consultas.obterResumo(id),
      listarIdsAtivos: async () =>
        (await cronogramas.consultas.listar()).filter((c) => !c.arquivado).map((c) => c.id),
    },
    consultaDeEstrutura: { obterEstrutura: (id) => tarefas.consultas.obterEstrutura(id) },
    editorDeCronogramas: { aplicarAlteracoes: (entrada) => tarefas.comandos.aplicarAlteracoes(entrada) },
    consultaDeRecursos: { listar: () => responsaveis.consultas.listar() },
    permissoes: { podeEditarTarefas: () => controleDeAcesso.possuiPermissao('tarefas') },
    consultaDeAvs: { relatorio: () => avs.consultas.relatorio() },
    consultaParaSugestoesAv: { contexto: (avId, secao) => avs.consultas.contextoDeSugestao(avId, secao) },
    quemEstaUsando: {
      nomeDoUsuarioAtual: () => usuarios.consultas.nomeDoUsuarioAtual(),
      // Quem conversa com a IA: nome, departamento, papéis e o recurso vinculado (como aparece nas tarefas).
      async perfilDoUsuarioAtual() {
        const usuario = usuarios.consultas.usuarioAtual();
        if (!usuario) return null;
        return {
          id: usuario.id,
          nome: usuario.nome,
          departamento: usuario.departamento,
          perfil: usuario.perfil,
          papeis: await avs.consultas.descreverPapeis(usuario.id),
          nomeDoRecurso: await responsaveis.consultas.obterNomeDoRecursoDoUsuario(usuario.id),
        };
      },
    },
  });

  montarModuloImpressao({
    ipc,
    urlBase: opcoes.urlDoRenderer,
    caminhoDoPreload: opcoes.caminhoDoPreload,
    consultaDeCronogramas: { obterNome: (id) => cronogramas.consultas.obterNome(id) },
    consultaDeAnalises: { obterResumo: (id) => ia.consultas.obterResumoDaAnalise(id) },
  });

  const preferencias = montarModuloPreferencias({ ipc, pastaLocal: app.getPath('userData') });
  // Tema aplicado antes de a janela existir: sem troca de cores visível na abertura.
  await preferencias.aplicarTemaSalvo();

  const aparencia: AparenciaDTO = { vidroNativo: suportaVidroNativo() };
  ipcMain.on(CANAIS.aparencia.obter, (evento) => {
    evento.returnValue = aparencia;
  });

  // Modo apresentação: dados fictícios no banco próprio (pasta recriada a cada entrada).
  const roteiro = ehModoApresentacao()
    ? await semearApresentacao({ usuarios, avs, sds, responsaveis, tarefas, notificador, relogio })
    : null;
  registrarIpcApresentacao(ipc, roteiro);

  // Atualização do sistema: aviso de fechamento e lista de apps abertos, num quadro na pasta de rede dos
  // dados reais (também lido no modo apresentação, que trava o mesmo .exe).
  const atualizacao = montarModuloAtualizacao({
    ipc,
    relogio,
    geradorDeId,
    pastaDosDados: resolverPastaDosDadosReais(),
    esteApp: {
      instanciaId: geradorDeId.gerar(),
      computador: os.hostname(),
      usuarioDoWindows: usuarioDoWindows(),
      versao: app.getVersion(),
      modo: ehModoApresentacao() ? 'apresentacao' : 'normal',
      desde: relogio.agora(),
    },
    logado: {
      nomeDoUsuarioAtual: () => usuarios.consultas.nomeDoUsuarioAtual(),
      ehAdministrador: () => usuarios.consultas.usuarioAtual()?.perfil === 'administrador',
    },
    bancoMaisNovo: () => {
      try {
        return bancoMaisNovoQueOApp(db, MIGRACOES);
      } catch {
        return false;
      }
    },
    fecharApp: () => {
      app.quit();
      // Se algo segurar o fechamento normal, encerra mesmo assim: o .exe precisa ficar livre.
      setTimeout(() => app.exit(0), 5_000).unref();
    },
  });
  atualizacao.iniciar();

  // Rotina de prazos (tarefas vencendo/atrasadas, prazo do cliente e prazos das áreas nas AVs): na abertura
  // e a cada hora.
  // Cada aviso sai uma vez só, mesmo com vários PCs rodando a rotina (deduplicação por chave no banco).
  const verificarPrazos = async () => {
    try {
      const tarefasAvisadas = await tarefas.rotinas.verificarPrazos();
      const avsAvisadas =
        (await avs.rotinas.verificarPrazosDoCliente()) + (await avs.rotinas.verificarPrazosDasAreas());
      const conversasApagadas = await ia.rotinas.limparConversasAntigas();
      if (conversasApagadas > 0) console.info(`[chat] conversas sem uso há 90 dias apagadas: ${conversasApagadas}`);
      if (tarefasAvisadas + avsAvisadas > 0) console.info(`[prazos] avisos verificados: ${tarefasAvisadas} tarefa(s), ${avsAvisadas} AV(s)`);
    } catch (erro) {
      console.error('[prazos] falha na verificação de prazos:', erro);
    }
  };
  // Resumo diário: pendências de AV e de tarefas de cada pessoa, juntas.
  fonteDePendencias = {
    async doDia(dia) {
      const [deAvs, deTarefas] = await Promise.all([avs.consultas.pendenciasDoDia(dia), tarefas.consultas.pendenciasDoDia(dia)]);
      const resultado = new Map<string, PendenciasDoUsuario>();
      for (const id of new Set([...deAvs.keys(), ...deTarefas.keys()])) {
        resultado.set(id, { avs: deAvs.get(id)?.avs ?? [], aprovacoes: deAvs.get(id)?.aprovacoes ?? [], tarefas: deTarefas.get(id) ?? [] });
      }
      return resultado;
    },
  };

  const primeiraVerificacao = setTimeout(() => void verificarPrazos(), 15_000);
  const rotinaDePrazos = setInterval(() => void verificarPrazos(), 60 * 60 * 1000);

  // Despachante da fila de e-mails: a cada minuto, em todos os PCs. A reserva atômica no banco garante
  // que cada e-mail sai uma vez só. `despachando` evita rodadas sobrepostas quando o SMTP demora.
  let despachando = false;
  const despacharEmails = async () => {
    if (despachando) return;
    despachando = true;
    try {
      // Monta os e-mails (avisos de 30 min e resumo das 7h00) e depois despacha a fila.
      const avisos = await email.rotinas.processarAvisos();
      const resumos = await email.rotinas.resumoDiario();
      if (avisos + resumos > 0) console.info(`[email] na fila: ${avisos} aviso(s), ${resumos} resumo(s) diário(s)`);
      // Mensagens do chat sem ler há 30 min: um e-mail por pessoa, sem o texto.
      if (await email.mensagensNaoLidas.ativo()) {
        for (const lote of await mensagens.rotinas.reservarNaoLidasParaEmail()) {
          await email.mensagensNaoLidas.executar(lote.destinatarioId, lote.remetentes);
        }
      }
      const enviados = await email.rotinas.despachar();
      if (enviados > 0) console.info(`[email] e-mails enviados: ${enviados}`);
    } catch (erro) {
      console.error('[email] falha no despachante:', erro);
    } finally {
      despachando = false;
    }
  };
  const rotinaDeEmails = setInterval(() => void despacharEmails(), 60 * 1000);

  return {
    caminhoDoBanco,
    aparencia,
    encerrar: () => {
      clearTimeout(primeiraVerificacao);
      clearInterval(rotinaDePrazos);
      clearInterval(rotinaDeEmails);
      atualizacao.encerrar();
      // Sai da lista de usuários online antes de fechar o banco (falha aqui não deve impedir o fechamento).
      void usuarios.encerrar().catch(() => undefined);
      db.close();
    },
  };
}

/** Login do Windows de quem abriu o app (identifica quem está na tela de login na lista de apps abertos). */
function usuarioDoWindows(): string {
  try {
    return os.userInfo().username;
  } catch {
    return '?';
  }
}

/** Escapa texto para entrar em HTML de e-mail. */
function escaparHtml(texto: string): string {
  return texto.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
}
