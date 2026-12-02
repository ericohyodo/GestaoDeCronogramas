/**
 * Motor de e-mail: configuração (senha cifrada), fila de saída com reserva entre PCs e despachante.
 * O SMTP é um dublê; nenhum e-mail real é enviado.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  DespacharFilaDeEmail,
  EnfileirarEmail,
  EnviarEmailDeTeste,
  MAXIMO_DE_TENTATIVAS,
  ObterEstadoEmail,
  SalvarConfiguracaoEmail,
} from '../../electron/modulos/email/aplicacao/casos-de-uso';
import {
  type ConfiguracaoSmtp,
  ErroNoEnvioDeEmail,
  type MensagemDeEmail,
  type TransporteDeEmail,
} from '../../electron/modulos/email/aplicacao/portas';
import { ConfiguracaoEmailSqlite } from '../../electron/modulos/email/infraestrutura/configuracao-email-sqlite';
import { FilaEmailSqlite } from '../../electron/modulos/email/infraestrutura/fila-email-sqlite';
import { abrirConexao, type BancoDeDados } from '../../electron/nucleo/infraestrutura/banco/conexao-sqlite';
import { executarMigracoes } from '../../electron/nucleo/infraestrutura/banco/migrador';
import { GeradorDeIdSequencial, RelogioFixo } from '../dubles/dubles';
import { MIGRACOES } from '../dubles/migracoes-de-teste';

// ─── Dublê do SMTP ────────────────────────────────────────────────────────────────────────────

class TransporteFalso implements TransporteDeEmail {
  enviados: { config: ConfiguracaoSmtp; mensagem: MensagemDeEmail }[] = [];
  falhar: Error | null = null;
  async enviar(config: ConfiguracaoSmtp, mensagem: MensagemDeEmail): Promise<void> {
    if (this.falhar) throw this.falhar;
    this.enviados.push({ config, mensagem });
  }
}

const ENTRADA = {
  ativo: true,
  servidor: 'SMTP.Exemplo.com',
  porta: 587,
  seguranca: 'starttls' as const,
  remetente: 'App@Exemplo.com',
  nomeRemetente: 'Gestão',
  usuario: 'conta-app',
  senha: 'segredo-de-teste',
};

const mensagem = (para: string[]): MensagemDeEmail => ({ para, copia: [], assunto: 'A', html: '<p>A</p>', texto: 'A' });

describe('Motor de e-mail', () => {
  let db: BancoDeDados;
  let relogio: RelogioFixo;
  let configuracao: ConfiguracaoEmailSqlite;
  let fila: FilaEmailSqlite;
  let transporte: TransporteFalso;

  beforeEach(() => {
    db = abrirConexao(':memory:');
    executarMigracoes(db, MIGRACOES);
    relogio = new RelogioFixo(new Date('2026-12-01T10:00:00.000Z'));
    configuracao = new ConfiguracaoEmailSqlite(db);
    fila = new FilaEmailSqlite(db, 'av');
    transporte = new TransporteFalso();
  });

  afterEach(() => db.close());

  it('grava a senha cifrada e nunca a devolve para a tela', async () => {
    const estado = await new SalvarConfiguracaoEmail(configuracao, fila).executar(ENTRADA);
    expect(estado).toMatchObject({ configurado: true, servidor: 'smtp.exemplo.com', remetente: 'app@exemplo.com', senhaSalva: true });
    expect(JSON.stringify(estado)).not.toContain('segredo-de-teste');

    const bruto = db.prepare('SELECT group_concat(valor) FROM email_configuracao').pluck().get() as string;
    expect(bruto).not.toContain('segredo-de-teste');
    expect((await configuracao.obter())?.senha).toBe('segredo-de-teste');
  });

  it('senha em branco mantém a salva; usuário em branco apaga a senha (relay)', async () => {
    const salvar = new SalvarConfiguracaoEmail(configuracao, fila);
    await salvar.executar(ENTRADA);
    await salvar.executar({ ...ENTRADA, senha: undefined, porta: 25 });
    expect((await configuracao.obter())?.senha).toBe('segredo-de-teste');

    const estado = await salvar.executar({ ...ENTRADA, usuario: '', senha: undefined });
    expect(estado.senhaSalva).toBe(false);
  });

  it('valida servidor, porta, remetente e exige senha quando há usuário', async () => {
    const salvar = new SalvarConfiguracaoEmail(configuracao, fila);
    await expect(salvar.executar({ ...ENTRADA, servidor: 'smtp exemplo' })).rejects.toThrow(/servidor/);
    await expect(salvar.executar({ ...ENTRADA, porta: 70000 })).rejects.toThrow(/porta/);
    await expect(salvar.executar({ ...ENTRADA, remetente: 'sem-arroba' })).rejects.toThrow(/remetente/);
    await expect(salvar.executar({ ...ENTRADA, senha: undefined })).rejects.toThrow(/senha/);
  });

  it('envia o e-mail de teste na hora, sem passar pela fila', async () => {
    const teste = new EnviarEmailDeTeste(configuracao, transporte, relogio);
    await expect(teste.executar({ para: 'eu@exemplo.com' })).rejects.toThrow(/Salve a configuração/);
    await new SalvarConfiguracaoEmail(configuracao, fila).executar(ENTRADA);
    await teste.executar({ para: 'Eu@Exemplo.com' });
    expect(transporte.enviados).toHaveLength(1);
    expect(transporte.enviados[0]!.mensagem.para).toEqual(['eu@exemplo.com']);
    expect(transporte.enviados[0]!.config.senha).toBe('segredo-de-teste');
  });

  it('envia exemplos dos modelos com dados fictícios e assunto [TESTE]', async () => {
    await new SalvarConfiguracaoEmail(configuracao, fila).executar(ENTRADA);
    const teste = new EnviarEmailDeTeste(configuracao, transporte, relogio);
    for (const modelo of ['atribuicao', 'atraso', 'workflow'] as const) {
      await teste.executar({ para: 'eu@exemplo.com', modelo });
    }
    const [atribuicao, atraso, workflow] = transporte.enviados.map((e) => e.mensagem);
    expect(atribuicao!.assunto).toBe('[TESTE] 2 avisos — Gestão de Novos Desenvolvimentos');
    expect(atribuicao!.html).toContain('AV 9999 designada a você');
    expect(atraso!.html).toContain('Prazo em atraso');
    expect(workflow!.html).toContain('Suas pendências do dia');
    expect(workflow!.texto).toContain('Cliente Exemplo');
  });

  it('cada e-mail é reservado por um só PC', async () => {
    const enfileirar = new EnfileirarEmail(fila, relogio, new GeradorDeIdSequencial());
    await enfileirar.executar({ tipo: 'teste', mensagem: mensagem(['a@exemplo.com']) });
    await enfileirar.executar({ tipo: 'teste', mensagem: mensagem(['b@exemplo.com']) });

    const pc1 = await fila.reservar('pc1', relogio.agora(), 10);
    const pc2 = await fila.reservar('pc2', relogio.agora(), 10);
    expect(pc1).toHaveLength(2);
    expect(pc2).toHaveLength(0);
  });

  it('não enfileira sem destinatário válido e tira repetidos e cópias duplicadas', async () => {
    const enfileirar = new EnfileirarEmail(fila, relogio, new GeradorDeIdSequencial());
    expect(await enfileirar.executar({ tipo: 't', mensagem: mensagem(['invalido']) })).toBe(false);
    await enfileirar.executar({
      tipo: 't',
      mensagem: { ...mensagem(['A@exemplo.com', 'a@exemplo.com']), copia: ['a@exemplo.com', 'g@exemplo.com'] },
    });
    const [email] = await fila.reservar('pc', relogio.agora(), 10);
    expect(email!.mensagem.para).toEqual(['a@exemplo.com']);
    expect(email!.mensagem.copia).toEqual(['g@exemplo.com']);
  });

  it('despachante envia, e com falha tenta de novo até virar erro definitivo', async () => {
    const despachar = new DespacharFilaDeEmail(configuracao, fila, transporte, relogio, 'pc1');
    const enfileirar = new EnfileirarEmail(fila, relogio, new GeradorDeIdSequencial());
    await enfileirar.executar({ tipo: 't', mensagem: mensagem(['a@exemplo.com']) });

    expect(await despachar.executar()).toBe(0); // sem configuração: não envia
    await new SalvarConfiguracaoEmail(configuracao, fila).executar(ENTRADA);

    transporte.falhar = new ErroNoEnvioDeEmail('O servidor recusou o usuário ou a senha da conta de envio.');
    for (let i = 0; i < MAXIMO_DE_TENTATIVAS; i++) {
      await despachar.executar();
      relogio.instante = new Date(relogio.instante.getTime() + 24 * 60 * 60 * 1000);
    }
    let estado = await new ObterEstadoEmail(configuracao, fila).executar();
    expect(estado).toMatchObject({ pendentes: 0, comErro: 1 });

    transporte.falhar = null;
    await enfileirar.executar({ tipo: 't', mensagem: mensagem(['b@exemplo.com']) });
    expect(await despachar.executar()).toBe(1);
    estado = await new ObterEstadoEmail(configuracao, fila).executar();
    expect(estado).toMatchObject({ pendentes: 0, comErro: 1 });
  });

  it('respeita a espera entre tentativas e libera reservas de PC que fechou', async () => {
    await new SalvarConfiguracaoEmail(configuracao, fila).executar(ENTRADA);
    const enfileirar = new EnfileirarEmail(fila, relogio, new GeradorDeIdSequencial());
    await enfileirar.executar({ tipo: 't', mensagem: mensagem(['a@exemplo.com']) });

    // PC que reservou e fechou: após 10 min a reserva volta à fila.
    expect(await fila.reservar('pc-fechado', relogio.agora(), 10)).toHaveLength(1);
    const despachar = new DespacharFilaDeEmail(configuracao, fila, transporte, relogio, 'pc2');
    expect(await despachar.executar()).toBe(0);
    relogio.instante = new Date(relogio.instante.getTime() + 11 * 60 * 1000);
    expect(await despachar.executar()).toBe(1);
  });

  it('desligado nas configurações, não envia', async () => {
    await new SalvarConfiguracaoEmail(configuracao, fila).executar({ ...ENTRADA, ativo: false });
    await new EnfileirarEmail(fila, relogio, new GeradorDeIdSequencial()).executar({
      tipo: 't',
      mensagem: mensagem(['a@exemplo.com']),
    });
    expect(await new DespacharFilaDeEmail(configuracao, fila, transporte, relogio, 'pc').executar()).toBe(0);
    expect(transporte.enviados).toHaveLength(0);
  });
});
