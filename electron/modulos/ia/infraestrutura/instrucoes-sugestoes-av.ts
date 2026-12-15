import { z } from 'zod';
import {
  CAMPOS_DE_TEXTO_SUGERIVEIS,
  type ContextoDeSugestaoAvDTO,
  SECOES_CUSTO_MATERIAL,
  type SecaoComSugestaoDTO,
  TIPOS_NO_ESTRUTURA,
} from '../aplicacao/portas';

// Formato das sugestões pedido à IA, um por aba. Sem limites de tamanho no esquema (a saída estruturada
// não os aplica): o caso de uso corta e confere tudo depois.

const origem = z.string();
const justificativa = z.string();
const texto = z.string().nullable();
const numero = z.number().nullable();
const observacao = z.string().nullable();

export const EsquemaSugestoesProduto = z.object({
  observacao,
  textos: z.array(z.object({ campo: z.enum(CAMPOS_DE_TEXTO_SUGERIVEIS), valor: z.string(), origem, justificativa })),
  estrutura: z
    .object({
      itens: z.array(
        z.object({
          ref: z.number().int(),
          pai: z.number().int().nullable(),
          tipo: z.enum(TIPOS_NO_ESTRUTURA),
          codigo: texto,
          descricao: z.string(),
          quantidade: numero,
          unidade: texto,
        }),
      ),
      origem,
      justificativa,
    })
    .nullable(),
});

export const EsquemaSugestoesProcesso = z.object({
  observacao,
  operacoes: z.array(
    z.object({
      peca: z.string(),
      descricao: z.string(),
      maquina: texto,
      setor: texto,
      qtdeOperadores: numero,
      pecasHora: numero,
      origem,
      justificativa,
    }),
  ),
});

export const EsquemaSugestoesCusto = z.object({
  observacao,
  materiais: z.array(
    z.object({
      secao: z.enum(SECOES_CUSTO_MATERIAL),
      codigoItem: texto,
      descricao: z.string(),
      qtdeBruta: numero,
      qtdeNet: numero,
      unidadeMedida: texto,
      origem,
      justificativa,
    }),
  ),
  taxas: z.array(
    z.object({ processo: texto, maquina: texto, taxaMod: numero, taxaMoi: numero, taxaGgf: numero, origem, justificativa }),
  ),
});

export const ESQUEMA_DA_SECAO: Record<SecaoComSugestaoDTO, z.ZodType<unknown>> = {
  produto: EsquemaSugestoesProduto,
  processo: EsquemaSugestoesProcesso,
  custo: EsquemaSugestoesCusto,
};

/** Mensagem com os dados (o que muda a cada chamada fica fora das instruções, que vão para o cache). */
export const mensagemDaSugestao = (contexto: ContextoDeSugestaoAvDTO) =>
  `Dados da AV atual, das AVs parecidas e do catálogo (JSON):\n${JSON.stringify(contexto)}`;
