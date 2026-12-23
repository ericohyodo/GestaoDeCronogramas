// =====================================================================================================
// Modelos dos e-mails de notificação (aprovados em 01/12/2026, docs/planos/modelos-email-v1.html).
// Layout só com tabelas e estilos inline: o Outlook clássico desenha e-mails com o motor do Word, que não
// entende flexbox, grid nem CSS externo. Cada e-mail sai também em texto puro. Sem links para o app.
// Funções puras: recebem os dados já prontos e devolvem assunto, HTML e texto.
// =====================================================================================================

export const COR_PRIMARIA = '#1f4e8c';
const COR_PERIGO = '#b3261e';
const FONTE = 'Segoe UI,Arial,sans-serif';

export type Situacao = 'atrasada' | 'vencendo' | 'no_prazo';

/** Aviso de um evento (designação, prazo, aprovação), agrupado no e-mail da janela de 30 min. */
export interface AvisoDoEmail {
  /** `alerta`: estouro de capacidade no PCP (avaliação conjunta da equipe). */
  categoria: 'atribuicao' | 'prazo' | 'aprovacao' | 'alerta';
  titulo: string;
  mensagem: string;
  /** Prazos: atrasado pinta o cabeçalho de vermelho. */
  situacao?: Situacao;
}

/** Linha da tabela de AVs do resumo diário. */
export interface PendenciaAv {
  numero: string;
  cliente: string | null;
  etapa: string;
  /** AAAA-MM-DD, ou `null` sem prazo de área. */
  prazo: string | null;
  situacao: Situacao;
  /** Dias de atraso (atrasada) ou até o vencimento (vencendo). */
  dias: number;
}

export interface PendenciaTarefa {
  projeto: string;
  titulo: string;
  /** AAAA-MM-DD */
  fim: string;
  percentual: number;
  situacao: Situacao;
  dias: number;
}

export interface PendenciaAprovacao {
  numero: string;
  texto: string;
}

export interface PendenciasDoUsuario {
  avs: PendenciaAv[];
  tarefas: PendenciaTarefa[];
  aprovacoes: PendenciaAprovacao[];
}

export interface EmailMontado {
  assunto: string;
  html: string;
  texto: string;
}

// ─── Utilidades ───────────────────────────────────────────────────────────────────────────────

/** Escapa texto para HTML (todo dado vem do banco: nunca entra cru no e-mail). */
export function escapar(texto: string): string {
  return texto.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
}

/** AAAA-MM-DD → DD/MM. */
const diaMes = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/** Data por extenso curta ("terça, 01/12/2026"). */
export function dataPorExtenso(hoje: Date): string {
  const semana = hoje.toLocaleDateString('pt-BR', { weekday: 'long' }).split('-')[0];
  return `${semana}, ${hoje.toLocaleDateString('pt-BR')}`;
}

function textoDaSituacao(situacao: Situacao, dias: number): string {
  if (situacao === 'atrasada') return `${dias} dia${dias === 1 ? '' : 's'} de atraso`;
  if (situacao === 'vencendo') return dias <= 0 ? 'vence hoje' : `vence em ${dias} dia${dias === 1 ? '' : 's'}`;
  return 'no prazo';
}

function selo(situacao: Situacao, dias: number): string {
  const estilo =
    situacao === 'atrasada'
      ? 'background:#fdf1f0;color:#b3261e;font-weight:600;'
      : situacao === 'vencendo'
        ? 'background:#fdf7e8;color:#8a5a00;font-weight:600;'
        : 'background:#eef3fa;color:#1f4e8c;';
  return `<span style="${estilo}padding:2px 8px;">${textoDaSituacao(situacao, dias)}</span>`;
}

/** Moldura comum: faixa colorida, saudação, conteúdo e rodapé. */
function moldura(opcoes: { titulo: string; data: string; cor: string; saudacao: string; corpo: string; rodape: string }): string {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"></head><body style="margin:0;background:#e9ecf1;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#e9ecf1;"><tr><td align="center" style="padding:16px;">
<table role="presentation" width="640" cellpadding="0" cellspacing="0" style="max-width:640px;width:100%;background:#ffffff;border:1px solid #d5dbe4;">
<tr><td style="background:${opcoes.cor};padding:18px 24px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td style="color:#ffffff;font:600 16px ${FONTE};">${escapar(opcoes.titulo)}</td>
<td align="right" style="color:#e3e9f3;font:12px ${FONTE};">${escapar(opcoes.data)}</td></tr></table></td></tr>
<tr><td style="padding:22px 24px 6px;font:15px/1.5 ${FONTE};color:#1c2430;">${opcoes.saudacao}</td></tr>
${opcoes.corpo}
<tr><td style="background:#f3f5f8;border-top:1px solid #d5dbe4;padding:12px 24px;font:11px ${FONTE};color:#7a8596;">${escapar(opcoes.rodape)}</td></tr>
</table></td></tr></table></body></html>`;
}

const tituloDeSecao = (texto: string) =>
  `<tr><td style="padding:14px 24px 4px;font:600 13px ${FONTE};color:${COR_PRIMARIA};letter-spacing:.06em;text-transform:uppercase;">${escapar(texto)}</td></tr>`;

function cartao(titulo: string, mensagem: string, corBorda: string): string {
  return `<tr><td style="padding:6px 24px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #d5dbe4;border-left:4px solid ${corBorda};">
<tr><td style="padding:10px 14px;font:13px/1.55 ${FONTE};color:#1c2430;"><b>${escapar(titulo)}</b><br>${escapar(mensagem)}</td></tr></table></td></tr>`;
}

function tabela(cabecalho: string[], linhas: string[][]): string {
  const th = cabecalho.map((c) => `<td style="padding:8px;border-bottom:1px solid #d5dbe4;">${escapar(c)}</td>`).join('');
  const tr = linhas
    .map((linha) => `<tr>${linha.map((c) => `<td style="padding:8px;border-bottom:1px solid #eceff3;">${c}</td>`).join('')}</tr>`)
    .join('');
  return `<tr><td style="padding:0 24px 8px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font:13px ${FONTE};">
<tr style="background:#f3f5f8;color:#5b6779;">${th}</tr>${tr}</table></td></tr>`;
}

const ROTULO_CATEGORIA: Record<AvisoDoEmail['categoria'], string> = {
  atribuicao: 'Novas atribuições',
  prazo: 'Prazos',
  aprovacao: 'Aguardando sua aprovação',
  alerta: 'Alertas',
};
const ORDEM_CATEGORIA: AvisoDoEmail['categoria'][] = ['alerta', 'aprovacao', 'prazo', 'atribuicao'];

// ─── Modelos ──────────────────────────────────────────────────────────────────────────────────

/**
 * E-mail dos avisos acumulados na janela de 30 min (atribuições, prazos e aprovações), empilhados por seção.
 * @param nome primeiro nome de quem recebe
 */
export function emailDeAvisos(nome: string, avisos: AvisoDoEmail[], hoje: Date): EmailMontado {
  const atraso = avisos.some((aviso) => aviso.situacao === 'atrasada');
  const so = avisos.length === 1 ? avisos[0] : null;
  const assunto = so ? so.titulo : `${avisos.length} avisos — Gestão de Novos Desenvolvimentos`;
  const secoes = ORDEM_CATEGORIA.map((categoria) => ({ categoria, itens: avisos.filter((a) => a.categoria === categoria) })).filter(
    (secao) => secao.itens.length > 0,
  );

  const corpo = secoes
    .map(
      (secao) =>
        tituloDeSecao(ROTULO_CATEGORIA[secao.categoria]) +
        secao.itens
          .map((aviso) =>
            cartao(
              aviso.titulo,
              aviso.mensagem,
              aviso.situacao === 'atrasada' ? COR_PERIGO : aviso.situacao === 'vencendo' ? '#8a5a00' : COR_PRIMARIA,
            ),
          )
          .join(''),
    )
    .join('');
  const html = moldura({
    titulo: atraso ? 'FERKODA · Prazo em atraso' : 'FERKODA · Novos Desenvolvimentos',
    data: hoje.toLocaleDateString('pt-BR'),
    cor: atraso ? COR_PERIGO : COR_PRIMARIA,
    saudacao: `Olá, <b>${escapar(nome)}</b>.<br>${avisos.length === 1 ? 'Há um aviso para você.' : `Há ${avisos.length} avisos para você.`}`,
    corpo: `${corpo}<tr><td style="padding:10px 24px 20px;font:13px ${FONTE};color:#4a5566;">Abra o app Gestão de Novos Desenvolvimentos para tratar os itens.</td></tr>`,
    rodape: 'E-mail automático do app Gestão de Novos Desenvolvimentos (AV-SD-PRO). Não responda.',
  });
  const texto = [
    `Olá, ${nome}.`,
    '',
    ...secoes.flatMap((secao) => [
      ROTULO_CATEGORIA[secao.categoria].toUpperCase(),
      ...secao.itens.map((aviso) => `- ${aviso.titulo}\n  ${aviso.mensagem}`),
      '',
    ]),
    'Abra o app Gestão de Novos Desenvolvimentos para tratar os itens.',
    'E-mail automático. Não responda.',
  ].join('\n');
  return { assunto, html, texto };
}

/** Resumo diário (seg–sex, 7h00): todas as pendências do destinatário. Seções vazias não aparecem. */
export function emailResumoDiario(nome: string, pendencias: PendenciasDoUsuario, hoje: Date): EmailMontado {
  const todas = [...pendencias.avs, ...pendencias.tarefas];
  const atrasadas = todas.filter((p) => p.situacao === 'atrasada').length;
  const vencendo = todas.filter((p) => p.situacao === 'vencendo').length;
  const andamento = todas.length - atrasadas - vencendo;

  const contador = (valor: number, rotulo: string, fundo: string, borda: string, cor: string) =>
    `<td width="33%" style="border:1px solid ${borda};background:${fundo};padding:10px 12px;"><span style="font:700 22px ${FONTE};color:${cor};">${valor}</span><br><span style="font:12px ${FONTE};color:#4a5566;">${rotulo}</span></td>`;
  let corpo = `<tr><td style="padding:12px 24px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
${contador(atrasadas, 'atrasadas', '#fdf1f0', '#f0c4c0', COR_PERIGO)}<td width="8"></td>
${contador(vencendo, 'vencendo em breve', '#fdf7e8', '#f1dcaa', '#8a5a00')}<td width="8"></td>
${contador(andamento, 'em andamento', '#f3f5f8', '#d5dbe4', COR_PRIMARIA)}</tr></table></td></tr>`;

  if (pendencias.aprovacoes.length > 0) {
    corpo += tituloDeSecao('Aguardando sua aprovação');
    corpo += pendencias.aprovacoes.map((a) => cartao(`AV ${a.numero}`, a.texto, '#8a5a00')).join('');
  }
  if (pendencias.avs.length > 0) {
    corpo += tituloDeSecao('AVs');
    corpo += tabela(
      ['AV', 'Etapa', 'Prazo', 'Situação'],
      pendencias.avs.map((av) => [
        `<b>${escapar(av.numero)}</b>${av.cliente ? ` · ${escapar(av.cliente)}` : ''}`,
        escapar(av.etapa),
        av.prazo ? diaMes(av.prazo) : '—',
        selo(av.situacao, av.dias),
      ]),
    );
  }
  if (pendencias.tarefas.length > 0) {
    corpo += tituloDeSecao('Projetos — atividades');
    corpo += tabela(
      ['Projeto / atividade', 'Término', 'Situação'],
      pendencias.tarefas.map((t) => [
        `<b>${escapar(t.projeto)}</b> · ${escapar(t.titulo)} <span style="color:#5b6779;">(${t.percentual}%)</span>`,
        diaMes(t.fim),
        selo(t.situacao, t.dias),
      ]),
    );
  }

  const html = moldura({
    titulo: 'FERKODA · Suas pendências do dia',
    data: dataPorExtenso(hoje),
    cor: COR_PRIMARIA,
    saudacao: `Bom dia, <b>${escapar(nome)}</b>. Este é o resumo das suas pendências.`,
    corpo: `${corpo}<tr><td style="padding:4px 24px 16px;"></td></tr>`,
    rodape: 'Resumo automático enviado de segunda a sexta às 7h00. Seções sem pendências não aparecem. Não responda.',
  });

  const linha = (s: Situacao, d: number) => textoDaSituacao(s, d);
  const texto = [
    `Bom dia, ${nome}. Este é o resumo das suas pendências (${hoje.toLocaleDateString('pt-BR')}).`,
    `${atrasadas} atrasadas · ${vencendo} vencendo em breve · ${andamento} em andamento`,
    '',
    ...(pendencias.aprovacoes.length ? ['AGUARDANDO SUA APROVAÇÃO', ...pendencias.aprovacoes.map((a) => `- AV ${a.numero}: ${a.texto}`), ''] : []),
    ...(pendencias.avs.length
      ? ['AVS', ...pendencias.avs.map((a) => `- ${a.numero}${a.cliente ? ` · ${a.cliente}` : ''} — ${a.etapa} — ${a.prazo ? diaMes(a.prazo) : 'sem prazo'} — ${linha(a.situacao, a.dias)}`), '']
      : []),
    ...(pendencias.tarefas.length
      ? ['PROJETOS — ATIVIDADES', ...pendencias.tarefas.map((t) => `- ${t.projeto} · ${t.titulo} (${t.percentual}%) — ${diaMes(t.fim)} — ${linha(t.situacao, t.dias)}`), '']
      : []),
    'Resumo automático de segunda a sexta às 7h00. Não responda.',
  ].join('\n');

  const assunto = `Suas pendências de ${hoje.toLocaleDateString('pt-BR')}${atrasadas ? ` — ${atrasadas} atrasada${atrasadas === 1 ? '' : 's'}` : ''}`;
  return { assunto, html, texto };
}

/**
 * E-mail de mensagens não lidas do chat: só quem escreveu e quantas. O texto nunca vai no e-mail (a conversa é
 * visível apenas para os dois participantes).
 * @param nome primeiro nome de quem recebe
 * @param remetentes quem escreveu e quantas mensagens estão sem ler
 */
export function emailDeMensagensNaoLidas(nome: string, remetentes: { nome: string; quantas: number }[], hoje: Date): EmailMontado {
  const total = remetentes.reduce((soma, remetente) => soma + remetente.quantas, 0);
  const contar = (n: number) => (n === 1 ? '1 mensagem não lida' : `${n} mensagens não lidas`);
  const so = remetentes.length === 1 ? remetentes[0] : null;
  const instrucao = 'Abra o app, menu Mensagens, para ler e responder.';
  return {
    assunto: so ? `${contar(total)} de ${so.nome}` : `${contar(total)} de ${remetentes.length} pessoas`,
    html: moldura({
      titulo: 'Mensagens não lidas',
      data: dataPorExtenso(hoje),
      cor: COR_PRIMARIA,
      saudacao: `Olá, ${escapar(nome)}. ${instrucao}`,
      corpo: remetentes.map((remetente) => cartao(remetente.nome, contar(remetente.quantas), COR_PRIMARIA)).join(''),
      rodape: 'E-mail automático do app Gestão de Novos Desenvolvimentos. O conteúdo das mensagens só aparece no app.',
    }),
    texto: [`Olá, ${nome}. ${instrucao}`, '', ...remetentes.map((r) => `- ${r.nome}: ${contar(r.quantas)}`)].join('\n'),
  };
}
