import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { abrirConexao, type BancoDeDados } from '../../electron/nucleo/infraestrutura/banco/conexao-sqlite';
import {
  compactarSeNecessario,
  limparDadosOperacionais,
  verificarIntegridade,
} from '../../electron/nucleo/infraestrutura/banco/manutencao';
import { executarMigracoes } from '../../electron/nucleo/infraestrutura/banco/migrador';
import { MIGRACOES } from '../dubles/migracoes-de-teste';

// Manutenção diária: integridade, retenção do log de e-mails/avisos e VACUUM só quando compensa.

describe('manutenção do banco', () => {
  let db: BancoDeDados;
  const agora = new Date('2026-12-03T10:00:00.000Z');

  /** Insere um e-mail no segmento com status e data de criação. */
  const email = (segmento: 'av' | 'projetos', id: string, status: string, criadoEm: string) =>
    db
      .prepare(
        `INSERT INTO email_saida_${segmento} (id, para, assunto, corpo_html, corpo_texto, tipo, status, proxima_tentativa_em, criado_em)
         VALUES (?, 'a@b.com', 'x', 'x', 'x', 'avisos', ?, ?, ?)`,
      )
      .run(id, status, criadoEm, criadoEm);

  /** Insere um aviso (com ou sem lote) no segmento. */
  const evento = (segmento: 'av' | 'projetos', id: string, lote: string | null, criadoEm: string) =>
    db
      .prepare(
        `INSERT INTO email_eventos_${segmento} (id, usuario_id, categoria, tipo, titulo, mensagem, criado_em, lote)
         VALUES (?, 'u1', 'prazo', 't', 't', 'm', ?, ?)`,
      )
      .run(id, criadoEm, lote);

  const ids = (tabela: string) =>
    (db.prepare(`SELECT id FROM ${tabela} ORDER BY id`).all() as { id: string }[]).map((l) => l.id);

  beforeEach(() => {
    db = abrirConexao(':memory:');
    executarMigracoes(db, MIGRACOES);
    db.pragma('foreign_keys = OFF');
  });
  afterEach(() => db.close());

  it('banco novo passa na verificação de integridade', () => {
    expect(verificarIntegridade(db)).toBeNull();
  });

  it('apaga só e-mails enviados há mais de 12 meses e mantém erros e pendentes', () => {
    email('av', 'velho-enviado', 'enviado', '2025-11-01T00:00:00.000Z');
    email('av', 'velho-erro', 'erro', '2025-11-01T00:00:00.000Z');
    email('av', 'recente', 'enviado', '2026-06-01T00:00:00.000Z');
    email('projetos', 'velho-pendente', 'pendente', '2025-01-01T00:00:00.000Z');
    email('projetos', 'velho-enviado-p', 'enviado', '2025-01-01T00:00:00.000Z');

    const r = limparDadosOperacionais(db, agora);

    expect(r.emailsApagados).toBe(2);
    expect(ids('email_saida_av')).toEqual(['recente', 'velho-erro']);
    expect(ids('email_saida_projetos')).toEqual(['velho-pendente']);
  });

  it('apaga avisos já agrupados há mais de 90 dias e mantém os que aguardam envio', () => {
    evento('av', 'agrupado-velho', 'lote1', '2026-08-01T00:00:00.000Z');
    evento('av', 'agrupado-recente', 'lote2', '2026-11-20T00:00:00.000Z');
    evento('projetos', 'sem-lote-velho', null, '2026-01-01T00:00:00.000Z');

    const r = limparDadosOperacionais(db, agora);

    expect(r.eventosApagados).toBe(1);
    expect(ids('email_eventos_av')).toEqual(['agrupado-recente']);
    expect(ids('email_eventos_projetos')).toEqual(['sem-lote-velho']);
  });

  it('não compacta banco pequeno', () => {
    expect(compactarSeNecessario(db)).toBe(false);
  });
});
