import type { Migracao } from '../migrador';

// Equipe padrão configurável e responsável pela embalagem (pacote de 01/12/2026):
// - av.membro_embalagem: quem monta o bloco Embalagem da estrutura do produto (competência "produto").
// - av_equipe_padrao: padrão por área, configurável pelo administrador; linha '' vale para todas as linhas
//   e a linha específica (ex.: "Fogões") vence a geral. Semeada pelo login: quem não existir fica sem padrão.
// - Competência "produto" para Gleidson, Érico e Anderson (até aqui ninguém a tinha).
export const migracao0061: Migracao = {
  versao: 61,
  nome: '0061-equipe-padrao-e-embalagem',
  sql: `
    ALTER TABLE av ADD COLUMN membro_embalagem TEXT REFERENCES usuarios(id);

    CREATE TABLE av_equipe_padrao (
      area       TEXT NOT NULL CHECK (area IN ('produto', 'processo', 'pcp', 'custo', 'embalagem')),
      linha      TEXT NOT NULL DEFAULT '',
      usuario_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
      PRIMARY KEY (area, linha)
    );

    INSERT INTO av_equipe_padrao (area, linha, usuario_id)
      SELECT p.area, p.linha, u.id
      FROM (
        SELECT 'produto' AS area, 'Fogões' AS linha, 'gleidson' AS login
        UNION ALL SELECT 'produto', '', 'erico'
        UNION ALL SELECT 'processo', '', 'leandro.cruz'
        UNION ALL SELECT 'pcp', '', 'thiago'
        UNION ALL SELECT 'custo', '', 'andre.navarro'
        UNION ALL SELECT 'embalagem', '', 'anderson'
      ) p
      JOIN usuarios u ON u.login = p.login AND u.ativo = 1;

    INSERT OR IGNORE INTO av_competencias_usuario (usuario_id, area)
      SELECT id, 'produto' FROM usuarios WHERE login IN ('gleidson', 'erico', 'anderson');
  `,
};
