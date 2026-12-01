import type { Migracao } from '../migrador';

// Eng. Processo no formato do "Descritivo de Processo" das AVs em Excel:
// - cada operação pertence a um bloco (peça): `bloco` = 'raiz' (peça/montagem final) ou a chave do conjunto/componente
//   da Estrutura de Produto ("cod:<código>" ou "desc:<descrição>"). A chave é texto porque os ids da estrutura são
//   regerados a cada gravação da Eng. Produto.
// - a operação ganha setor, operadores, eficiência (% — lida do SAFER ou digitada) e os investimentos da própria
//   operação em JSON: { acessorios | ferramental | maquina | dispositivo: { valor, descricao, pagoPor } }.
// - `av_processo_blocos` guarda o que é do bloco: código Ferkoda, croqui (data URL da imagem) e a origem da
//   sequência ("Item 27651 (SAFER, 18/11/2026)").
// - `av_safer_config` (linha única): onde ficam os bancos do SAFER (Access) lidos só para consulta.
// Os investimentos por categoria antigos (av_investimentos, área 'processo') continuam gravados e visíveis como
// "formato anterior" até alguém descartá-los na aba.
export const migracao0054: Migracao = {
  versao: 54,
  nome: '0054-eng-processo-por-blocos',
  sql: `
    ALTER TABLE av_operacoes ADD COLUMN bloco TEXT NOT NULL DEFAULT 'raiz';
    ALTER TABLE av_operacoes ADD COLUMN setor TEXT;
    ALTER TABLE av_operacoes ADD COLUMN qtde_operadores REAL;
    ALTER TABLE av_operacoes ADD COLUMN eficiencia REAL;
    ALTER TABLE av_operacoes ADD COLUMN eficiencia_origem TEXT CHECK (eficiencia_origem IN ('safer', 'manual'));
    ALTER TABLE av_operacoes ADD COLUMN eficiencia_lida_em TEXT;
    ALTER TABLE av_operacoes ADD COLUMN investimentos TEXT;

    CREATE TABLE av_processo_blocos (
      av_id          TEXT NOT NULL REFERENCES av(id) ON DELETE CASCADE,
      chave          TEXT NOT NULL,
      codigo_ferkoda TEXT,
      croqui         TEXT,
      base_origem    TEXT,
      PRIMARY KEY (av_id, chave)
    );

    CREATE TABLE av_safer_config (
      id                     INTEGER PRIMARY KEY CHECK (id = 1),
      arquivo_folha_processo TEXT,
      arquivo_produtos       TEXT,
      atualizado_em          TEXT NOT NULL,
      atualizado_por         TEXT REFERENCES usuarios(id)
    );

    INSERT INTO av_safer_config (id, arquivo_folha_processo, arquivo_produtos, atualizado_em) VALUES (
      1,
      '\\\\servferkoda3\\E\\GESTAO\\ENGENHARIA\\bdFolhaProcesso.mdb',
      '\\\\servferkoda3\\E\\GESTAO\\VENDAS\\bdProduto.mdb',
      strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    );
  `,
};
