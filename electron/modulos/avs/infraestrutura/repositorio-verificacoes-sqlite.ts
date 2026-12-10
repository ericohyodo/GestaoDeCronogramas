import type { BancoDeDados } from '../../../nucleo/infraestrutura/banco/conexao-sqlite';
import {
  CHAVES_CONFIG_VERIFICACAO,
  CONFIG_VERIFICACAO_PADRAO,
  type ConfigVerificacao,
} from '../aplicacao/verificacoes/config';
import type { JustificativaSalva, RepositorioVerificacoes } from '../aplicacao/verificacoes/repositorio';

interface LinhaJustificativa {
  chave: string;
  assinatura: string;
  motivo: string;
  secao: string | null;
  mensagem: string | null;
  usuario_id: string | null;
  justificado_em: string;
}

/** Tolerâncias (`av_verificacao_config`) e justificativas (`av_alertas_justificados`) no SQLite. */
export class RepositorioVerificacoesSqlite implements RepositorioVerificacoes {
  private readonly sql;

  constructor(private readonly db: BancoDeDados) {
    this.sql = {
      obterConfig: db.prepare<[], { chave: string; valor: number }>('SELECT chave, valor FROM av_verificacao_config'),
      salvarConfig: db.prepare<[{ chave: string; valor: number }]>(
        'INSERT INTO av_verificacao_config (chave, valor) VALUES (@chave, @valor) ON CONFLICT (chave) DO UPDATE SET valor = excluded.valor',
      ),
      listarJustificativas: db.prepare<[string], LinhaJustificativa>(
        'SELECT chave, assinatura, motivo, secao, mensagem, usuario_id, justificado_em FROM av_alertas_justificados WHERE av_id = ? ORDER BY justificado_em, chave',
      ),
      salvarJustificativa: db.prepare<[LinhaJustificativa & { av_id: string }]>(`
        INSERT INTO av_alertas_justificados (av_id, chave, assinatura, motivo, secao, mensagem, usuario_id, justificado_em)
        VALUES (@av_id, @chave, @assinatura, @motivo, @secao, @mensagem, @usuario_id, @justificado_em)
        ON CONFLICT (av_id, chave) DO UPDATE SET
          assinatura = excluded.assinatura,
          motivo = excluded.motivo,
          secao = excluded.secao,
          mensagem = excluded.mensagem,
          usuario_id = excluded.usuario_id,
          justificado_em = excluded.justificado_em
      `),
    };
  }

  async obterConfig(): Promise<ConfigVerificacao> {
    const config: ConfigVerificacao = { ...CONFIG_VERIFICACAO_PADRAO };
    const chaves = new Set<string>(CHAVES_CONFIG_VERIFICACAO);
    for (const { chave, valor } of this.sql.obterConfig.all()) {
      // Chave desconhecida (de uma versão futura) é ignorada.
      if (chaves.has(chave)) config[chave as keyof ConfigVerificacao] = valor;
    }
    return config;
  }

  async salvarConfig(config: ConfigVerificacao): Promise<void> {
    this.db.transaction(() => {
      for (const chave of CHAVES_CONFIG_VERIFICACAO) this.sql.salvarConfig.run({ chave, valor: config[chave] });
    })();
  }

  async listarJustificativas(avId: string): Promise<JustificativaSalva[]> {
    return this.sql.listarJustificativas.all(avId).map((linha) => ({
      chave: linha.chave,
      assinatura: linha.assinatura,
      motivo: linha.motivo,
      secao: linha.secao,
      mensagem: linha.mensagem,
      usuarioId: linha.usuario_id,
      justificadoEm: new Date(linha.justificado_em),
    }));
  }

  async salvarJustificativas(avId: string, itens: JustificativaSalva[]): Promise<void> {
    this.db.transaction(() => {
      for (const item of itens) {
        this.sql.salvarJustificativa.run({
          av_id: avId,
          chave: item.chave,
          assinatura: item.assinatura,
          motivo: item.motivo,
          secao: item.secao ?? null,
          mensagem: item.mensagem ?? null,
          usuario_id: item.usuarioId,
          justificado_em: item.justificadoEm.toISOString(),
        });
      }
    })();
  }
}
