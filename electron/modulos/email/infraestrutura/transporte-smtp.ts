// ─── Transporte SMTP (nodemailer) ─────────────────────────────────────────────────────────────

import { createTransport } from 'nodemailer';
import {
  type ConfiguracaoSmtp,
  ErroNoEnvioDeEmail,
  type MensagemDeEmail,
  type TransporteDeEmail,
} from '../aplicacao/portas';

const TEMPO_LIMITE_MS = 20_000;

/**
 * Traduz o erro do servidor numa mensagem para o usuário, sem expor detalhes internos.
 * @param erro erro lançado pelo nodemailer
 */
function traduzirErro(erro: unknown): ErroNoEnvioDeEmail {
  const codigo = (erro as { code?: string } | null)?.code ?? '';
  const texto = String((erro as { message?: string } | null)?.message ?? '');
  // Certificado emitido para outro nome (comum quando o servidor é um apelido/CNAME do provedor).
  const nomes = /cert's altnames: (.*)$/.exec(texto)?.[1];
  if (nomes) {
    const sugestao = /DNS:([^,\s]+)/.exec(nomes)?.[1];
    return new ErroNoEnvioDeEmail(
      `O certificado do servidor não corresponde ao endereço informado.${sugestao ? ` Use o nome real do servidor: ${sugestao}.` : ''}`,
    );
  }
  switch (codigo) {
    case 'EAUTH':
      return new ErroNoEnvioDeEmail('O servidor recusou o usuário ou a senha da conta de envio.');
    case 'ETLS':
      return new ErroNoEnvioDeEmail(
        'Não foi possível estabelecer a conexão segura. Confira a porta e a segurança (587 + STARTTLS ou 465 + TLS).',
      );
    case 'ECONNECTION':
    case 'EDNS':
    case 'ESOCKET':
      return new ErroNoEnvioDeEmail('Não foi possível conectar ao servidor de e-mail. Confira o endereço e a porta.');
    case 'ETIMEDOUT':
      return new ErroNoEnvioDeEmail('O servidor de e-mail não respondeu a tempo.');
    case 'EENVELOPE':
      return new ErroNoEnvioDeEmail('O servidor recusou o remetente ou um dos destinatários.');
    case 'EMESSAGE':
      return new ErroNoEnvioDeEmail('O servidor recusou a mensagem.');
    default:
      console.error('[email] erro de envio não mapeado:', codigo || erro);
      return new ErroNoEnvioDeEmail('Falha ao enviar o e-mail. Confira a configuração do servidor.');
  }
}

export class TransporteSmtp implements TransporteDeEmail {
  async enviar(config: ConfiguracaoSmtp, mensagem: MensagemDeEmail): Promise<void> {
    const transporte = createTransport({
      host: config.servidor,
      port: config.porta,
      secure: config.seguranca === 'tls',
      requireTLS: config.seguranca === 'starttls',
      ignoreTLS: config.seguranca === 'nenhuma',
      auth: config.usuario && config.senha ? { user: config.usuario, pass: config.senha } : undefined,
      connectionTimeout: TEMPO_LIMITE_MS,
      greetingTimeout: TEMPO_LIMITE_MS,
      socketTimeout: TEMPO_LIMITE_MS,
    });
    try {
      await transporte.sendMail({
        from: config.nomeRemetente ? { name: config.nomeRemetente, address: config.remetente } : config.remetente,
        to: mensagem.para,
        cc: mensagem.copia.length > 0 ? mensagem.copia : undefined,
        subject: mensagem.assunto,
        text: mensagem.texto,
        html: mensagem.html,
      });
    } catch (erro) {
      throw traduzirErro(erro);
    } finally {
      transporte.close();
    }
  }
}
