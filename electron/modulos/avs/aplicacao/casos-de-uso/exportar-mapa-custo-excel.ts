// =====================================================================================================
// Exporta o Mapa de Custo em Excel. A aba manda as tabelas (custos da tela, investimentos e logística
// salvos); aqui se confere a permissão de Custo, se valida a forma das tabelas e se completa o cabeçalho
// com os dados da AV, quem exportou e quando — informações que não vêm da tela.
// =====================================================================================================
import type { ExportacaoExcelDTO, ExportarMapaCustoExcelEntrada, TabelaPlanilhaDTO } from '@contratos/avs.contrato';
import type { CasoDeUso } from '../../../../nucleo/aplicacao/caso-de-uso';
import { ErroNaoEncontrado } from '../../../../nucleo/aplicacao/erros';
import { type DestinoDoArquivo, nomeDeArquivo } from '../../../../nucleo/aplicacao/portas/destino-do-arquivo';
import type { Relogio } from '../../../../nucleo/aplicacao/portas/relogio';
import { ErroDeValidacao } from '../../../../nucleo/dominio/erro-de-dominio';
import type { RepositorioAvs } from '../../dominio/repositorio-avs';
import type { AutorizacaoAv } from '../autorizacao';
import type { GeradorDeExcelMapaCusto, PlanilhaMapaCusto } from '../portas';

/**
 * Confere que cada linha tem uma célula por coluna e que o tipo bate (texto nas colunas de texto, número ou
 * vazio nas numéricas). Protege o gerador de pedidos malformados.
 * @param tabela tabela recebida da tela
 * @throws ErroDeValidacao com a tabela e a linha problemáticas
 */
function validarTabela(tabela: TabelaPlanilhaDTO): void {
  tabela.linhas.forEach((linha, indice) => {
    if (linha.length !== tabela.colunas.length) {
      throw new ErroDeValidacao(`Tabela "${tabela.titulo}", linha ${indice + 1}: número de células diferente do de colunas.`);
    }
    linha.forEach((celula, coluna) => {
      const definicao = tabela.colunas[coluna];
      const ehTexto = definicao?.tipo === 'texto';
      const valido = celula === null || (ehTexto ? typeof celula === 'string' : typeof celula === 'number' && Number.isFinite(celula));
      if (!valido) {
        throw new ErroDeValidacao(`Tabela "${tabela.titulo}", linha ${indice + 1}: valor inválido na coluna "${definicao?.titulo ?? coluna + 1}".`);
      }
    });
  });
}

/**
 * Data e hora locais no formato brasileiro.
 * @param data instante
 * @returns "dd/mm/aaaa hh:mm"
 */
export function dataEHoraBr(data: Date): string {
  const dois = (n: number) => String(n).padStart(2, '0');
  return `${dois(data.getDate())}/${dois(data.getMonth() + 1)}/${data.getFullYear()} ${dois(data.getHours())}:${dois(data.getMinutes())}`;
}

export class ExportarMapaCustoExcel implements CasoDeUso<ExportarMapaCustoExcelEntrada, ExportacaoExcelDTO | null> {
  constructor(
    private readonly repositorioAvs: RepositorioAvs,
    private readonly autorizacao: AutorizacaoAv,
    private readonly relogio: Relogio,
    private readonly gerador: GeradorDeExcelMapaCusto,
    private readonly destino: DestinoDoArquivo,
  ) {}

  /**
   * @param entrada tabelas e resumo montados pela aba
   * @returns caminho gravado, ou `null` se a pessoa cancelar o "Salvar como"
   */
  async executar(entrada: ExportarMapaCustoExcelEntrada): Promise<ExportacaoExcelDTO | null> {
    const av = await this.repositorioAvs.obterPorId(entrada.avId);
    if (!av) throw new ErroNaoEncontrado('AV');
    const usuario = await this.autorizacao.exigirEdicaoDaArea(av, 'custo');
    entrada.tabelas.forEach(validarTabela);

    // Pergunta onde salvar antes de gerar: quem cancela não espera.
    const caminho = await this.destino.escolher(`${nomeDeArquivo(`Mapa de Custo - ${av.numero}`, 'Mapa de Custo')}.xlsx`);
    if (caminho === null) return null;

    const planilha: PlanilhaMapaCusto = {
      titulo: `Mapa de Custo — ${av.numero}`,
      cabecalho: [
        { rotulo: 'Descrição', valor: av.descricao },
        { rotulo: 'Cliente', valor: av.cliente },
        { rotulo: 'Volume anual (pç)', valor: av.volumeAnual },
        { rotulo: 'Incoterm', valor: entrada.incoterm },
        { rotulo: 'Observações', valor: entrada.observacoes },
        { rotulo: 'Exportado por', valor: `${usuario.nome} em ${dataEHoraBr(this.relogio.agora())}` },
      ],
      tabelas: entrada.tabelas,
      resumo: entrada.resumo,
    };
    await this.destino.gravarEAbrir(caminho, await this.gerador.gerar(planilha));
    return { caminho };
  }
}
