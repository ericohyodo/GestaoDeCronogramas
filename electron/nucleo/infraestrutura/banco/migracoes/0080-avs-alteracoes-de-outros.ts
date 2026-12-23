import type { Migracao } from '../migrador';

// Edição por colegas da área (0.25.0): quem não é o responsável, mas tem a atribuição da área, também edita a aba.
// Guarda a última alteração de cada pessoa por área ("Alterado por Fulano, em…"); o salvamento seguinte do
// responsável não apaga o registro.
export const migracao0080: Migracao = {
  versao: 80,
  nome: '0080-avs-alteracoes-de-outros',
  sql: `
    CREATE TABLE av_alteracoes_de_outros (
      av_id       TEXT NOT NULL REFERENCES av(id) ON DELETE CASCADE,
      area        TEXT NOT NULL CHECK (area IN ('comercial', 'produto', 'processo', 'pcp', 'custo', 'embalagem')),
      usuario_id  TEXT NOT NULL REFERENCES usuarios(id),
      alterado_em TEXT NOT NULL,
      PRIMARY KEY (av_id, area, usuario_id)
    );
  `,
};
