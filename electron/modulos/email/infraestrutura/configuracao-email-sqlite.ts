// ─── Configuração do e-mail no banco (tabela email_configuracao, chave/valor) ─────────────────

import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';
import type { BancoDeDados } from '../../../nucleo/infraestrutura/banco/conexao-sqlite';
import {
  type ConfiguracaoSmtp,
  type RepositorioConfiguracaoEmail,
  SEGURANCAS_SMTP,
  type SegurancaSmtpDTO,
} from '../aplicacao/portas';

/*
 * Usuário e senha NÃO ficam no código: o administrador informa na tela de Configurações.
 * A senha é gravada cifrada (AES-256-GCM), como as chaves de API da IA. O app roda de uma pasta de
 * rede aberta por várias contas do Windows, por isso não dá para usar DPAPI/safeStorage (é por
 * usuário). A cifra impede ler a senha abrindo o .db, mas não protege de quem extrair o segredo do
 * aplicativo: use uma conta exclusiva para o envio, sem caixa de entrada sensível.
 */
const SEGREDO_DO_APP = 'gestao-cronogramas/email/v1';
const ALGORITMO = 'aes-256-gcm';
const TAMANHO_IV = 12;
const TAMANHO_TAG = 16;

const CAMPOS = {
  ativo: 'ativo',
  servidor: 'servidor',
  porta: 'porta',
  seguranca: 'seguranca',
  remetente: 'remetente',
  nomeRemetente: 'nome_remetente',
  usuario: 'usuario',
  senha: 'senha_cifrada',
  salt: 'salt',
} as const;

export class ConfiguracaoEmailSqlite implements RepositorioConfiguracaoEmail {
  private readonly sql;
  private readonly gravar;

  constructor(db: BancoDeDados) {
    this.sql = {
      obter: db.prepare<[string], string>('SELECT valor FROM email_configuracao WHERE chave = ?').pluck(),
      salvar: db.prepare<[string, string]>(`
        INSERT INTO email_configuracao (chave, valor) VALUES (?, ?)
        ON CONFLICT (chave) DO UPDATE SET valor = excluded.valor
      `),
      remover: db.prepare<[string]>('DELETE FROM email_configuracao WHERE chave = ?'),
    };
    this.gravar = db.transaction((pares: [string, string | null][]) => {
      for (const [chave, valor] of pares) {
        if (valor === null) this.sql.remover.run(chave);
        else this.sql.salvar.run(chave, valor);
      }
    });
  }

  async obter(): Promise<ConfiguracaoSmtp | null> {
    const servidor = this.sql.obter.get(CAMPOS.servidor);
    if (!servidor) return null;
    const seguranca = this.sql.obter.get(CAMPOS.seguranca) ?? 'starttls';
    const cifrada = this.sql.obter.get(CAMPOS.senha);
    return {
      ativo: this.sql.obter.get(CAMPOS.ativo) === '1',
      servidor,
      porta: Number(this.sql.obter.get(CAMPOS.porta) ?? 587),
      seguranca: (SEGURANCAS_SMTP as readonly string[]).includes(seguranca)
        ? (seguranca as SegurancaSmtpDTO)
        : 'starttls',
      remetente: this.sql.obter.get(CAMPOS.remetente) ?? '',
      nomeRemetente: this.sql.obter.get(CAMPOS.nomeRemetente) ?? '',
      usuario: this.sql.obter.get(CAMPOS.usuario) ?? '',
      senha: cifrada ? this.decifrar(cifrada) : null,
    };
  }

  async salvar(c: ConfiguracaoSmtp): Promise<void> {
    this.gravar([
      [CAMPOS.ativo, c.ativo ? '1' : '0'],
      [CAMPOS.servidor, c.servidor],
      [CAMPOS.porta, String(c.porta)],
      [CAMPOS.seguranca, c.seguranca],
      [CAMPOS.remetente, c.remetente],
      [CAMPOS.nomeRemetente, c.nomeRemetente],
      [CAMPOS.usuario, c.usuario],
      [CAMPOS.senha, c.senha ? this.cifrar(c.senha) : null],
    ]);
  }

  /**
   * Cifra um texto com AES-256-GCM.
   * @returns base64 de IV + tag + conteúdo
   */
  private cifrar(texto: string): string {
    const iv = randomBytes(TAMANHO_IV);
    const cifrador = createCipheriv(ALGORITMO, this.chaveDeCifra(), iv);
    const conteudo = Buffer.concat([cifrador.update(texto, 'utf8'), cifrador.final()]);
    return Buffer.concat([iv, cifrador.getAuthTag(), conteudo]).toString('base64');
  }

  /** @returns o texto, ou nulo se a senha estiver corrompida (vale como "não salva") */
  private decifrar(cifrada: string): string | null {
    try {
      const bytes = Buffer.from(cifrada, 'base64');
      const decifrador = createDecipheriv(ALGORITMO, this.chaveDeCifra(), bytes.subarray(0, TAMANHO_IV));
      decifrador.setAuthTag(bytes.subarray(TAMANHO_IV, TAMANHO_IV + TAMANHO_TAG));
      return Buffer.concat([
        decifrador.update(bytes.subarray(TAMANHO_IV + TAMANHO_TAG)),
        decifrador.final(),
      ]).toString('utf8');
    } catch {
      console.warn('[email] não foi possível ler a senha salva; informe-a de novo em Configurações.');
      return null;
    }
  }

  /** Salt aleatório por banco, criado na primeira vez. */
  private chaveDeCifra(): Buffer {
    let salt = this.sql.obter.get(CAMPOS.salt);
    if (!salt) {
      salt = randomBytes(16).toString('base64');
      this.sql.salvar.run(CAMPOS.salt, salt);
    }
    return scryptSync(SEGREDO_DO_APP, Buffer.from(salt, 'base64'), 32);
  }
}
