import type { ExportacaoPdfDTO } from '@contratos/impressao.contrato';
import type { CasoDeUso } from '../../../nucleo/aplicacao/caso-de-uso';
import { ErroNaoEncontrado } from '../../../nucleo/aplicacao/erros';
import { nomeDeArquivo } from '../../../nucleo/aplicacao/portas/destino-do-arquivo';
import type { ConsultaDeCronogramas, DestinoDoArquivo, GeradorDePdf } from './portas';

/** Pergunta onde salvar antes de gerar: quem cancela não espera o PDF ficar pronto. */
export class ExportarPdf implements CasoDeUso<string, ExportacaoPdfDTO | null> {
  constructor(
    private readonly consultaDeCronogramas: ConsultaDeCronogramas,
    private readonly gerador: GeradorDePdf,
    private readonly destino: DestinoDoArquivo,
  ) {}

  async executar(cronogramaId: string): Promise<ExportacaoPdfDTO | null> {
    const nome = await this.consultaDeCronogramas.obterNome(cronogramaId);
    if (nome === null) throw new ErroNaoEncontrado('Cronograma');

    const caminho = await this.destino.escolher(`${nomeDeArquivo(nome)}.pdf`);
    if (caminho === null) return null;

    const pdf = await this.gerador.gerar(`/impressao/?id=${encodeURIComponent(cronogramaId)}`, nome);
    await this.destino.gravarEAbrir(caminho, pdf);
    return { caminho };
  }
}

/** Nome seguro para o Windows (regra comum do núcleo; reexportada para quem já importava daqui). */
export { nomeDeArquivo };
