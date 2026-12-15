import type { Migracao } from '../migrador';

// Croqui por operação (Eng. Processo): cada operação ganha a própria imagem (data URL), no lugar do croqui
// único do bloco (peça). O croqui que já existia no bloco passa para a primeira operação do bloco; blocos
// sem operação mantêm o croqui antigo gravado (não aparece mais na tela, mas não se perde).
export const migracao0057: Migracao = {
  versao: 57,
  nome: '0057-croqui-por-operacao',
  sql: `
    ALTER TABLE av_operacoes ADD COLUMN croqui TEXT;

    UPDATE av_operacoes
       SET croqui = (
         SELECT b.croqui FROM av_processo_blocos b
          WHERE b.av_id = av_operacoes.av_id AND b.chave = av_operacoes.bloco
       )
     WHERE id IN (
       SELECT o.id FROM av_operacoes o
        WHERE o.ordem = (SELECT MIN(o2.ordem) FROM av_operacoes o2 WHERE o2.av_id = o.av_id AND o2.bloco = o.bloco)
     );

    UPDATE av_processo_blocos
       SET croqui = NULL
     WHERE EXISTS (SELECT 1 FROM av_operacoes o WHERE o.av_id = av_processo_blocos.av_id AND o.bloco = av_processo_blocos.chave);
  `,
};
