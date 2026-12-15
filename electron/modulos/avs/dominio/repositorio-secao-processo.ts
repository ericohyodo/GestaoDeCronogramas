import type { BlocoProcesso } from './bloco-processo';
import type { Investimento } from './investimento';
import type { Operacao } from './operacao';
import type { SecaoProcesso } from './secao-processo';

export interface DadosSecaoProcesso {
  secao: SecaoProcesso;
  /** Blocos (peças) com código do cliente, croqui e origem; só os que têm algo gravado. */
  blocos: BlocoProcesso[];
  operacoes: Operacao[];
  /** Investimentos por categoria do formato anterior (antes dos investimentos por operação). */
  investimentos: Investimento[];
}

export interface RepositorioSecaoProcesso {
  obter(avId: string): Promise<DadosSecaoProcesso | null>;
  /** Substitui blocos, operações e investimentos inteiros — mesmo padrão do Mapa de Custo. */
  salvar(dados: DadosSecaoProcesso): Promise<void>;
}
