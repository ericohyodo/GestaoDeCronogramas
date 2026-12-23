import {
  type CaixaDeMensagensDTO,
  type ContatoDTO,
  type ConteudoDaImagemDTO,
  type ConversaDoChatDTO,
  type EnviarMensagemEntrada,
  LIMITES_MENSAGEM,
  type MarcarConversaLidaEntrada,
  type MensagemDTO,
  type ObterConversaEntrada,
} from '@contratos/mensagens.contrato';
import type { CasoDeUso } from '../../../nucleo/aplicacao/caso-de-uso';
import { ErroNaoEncontrado } from '../../../nucleo/aplicacao/erros';
import type { CodificadorBase64 } from '../../../nucleo/aplicacao/portas/codificador-base64';
import type { GeradorDeId } from '../../../nucleo/aplicacao/portas/gerador-de-id';
import type { Relogio } from '../../../nucleo/aplicacao/portas/relogio';
import { ErroDeDominio, ErroDeValidacao } from '../../../nucleo/dominio/erro-de-dominio';
import { validarImagem } from '../../../nucleo/dominio/imagem';
import {
  type ImagemDaMensagem,
  LIMITE_BYTES_IMAGEM_MENSAGEM,
  LIMITE_IMAGENS_MENSAGEM,
  type Mensagem,
  type NaoLidasDoDestinatario,
  nomeDoPrint,
  type RepositorioMensagens,
  validarTextoDaMensagem,
} from '../dominio/mensagem';
import type { ArmazenamentoDePrints, AvsDoChat, PessoasDoChat } from './portas';

// =====================================================================================================
// Chat um a um. Privacidade: todo caso de uso parte do usuário logado e só alcança as conversas dele.
// Nem o administrador tem canal para ler as dos outros.
// =====================================================================================================

/** Mensagem sem leitura há este tempo entra no aviso por e-mail. */
export const ESPERA_DO_EMAIL_MS = 30 * 60_000;
/** Mais antigas que isto não geram e-mail (ex.: envio de e-mails religado depois de semanas). */
const IDADE_MAXIMA_DO_EMAIL_MS = 7 * 86_400_000;
const LIMITE_MAXIMO_DA_CONVERSA = 500;

export interface DependenciasMensagens {
  repositorio: RepositorioMensagens;
  pessoas: PessoasDoChat;
  avs: AvsDoChat;
  prints: ArmazenamentoDePrints;
  base64: CodificadorBase64;
  relogio: Relogio;
  geradorDeId: GeradorDeId;
}

/** @throws ErroDeDominio sem login */
function exigirUsuario(pessoas: PessoasDoChat): { id: string; nome: string } {
  const usuario = pessoas.usuarioAtual();
  if (!usuario) throw new ErroDeDominio('NAO_AUTENTICADO', 'Faça login para continuar.');
  return usuario;
}

/** Mensagem como a tela mostra (sem o caminho dos arquivos). */
function paraMensagemDTO(mensagem: Mensagem, usuarioId: string): MensagemDTO {
  return {
    id: mensagem.id,
    minha: mensagem.remetenteId === usuarioId,
    texto: mensagem.texto,
    av: mensagem.av,
    imagens: mensagem.imagens.map(({ id, nomeArquivo, tamanhoBytes }) => ({ id, nomeArquivo, tamanhoBytes })),
    criadaEm: mensagem.criadaEm.toISOString(),
    lidaEm: mensagem.lidaEm?.toISOString() ?? null,
  };
}

/** Contatos e conversas do usuário logado, com o total de não lidas (contador do menu). */
export class ObterCaixaDeMensagens implements CasoDeUso<void, CaixaDeMensagensDTO> {
  constructor(private readonly deps: DependenciasMensagens) {}

  async executar(): Promise<CaixaDeMensagensDTO> {
    const eu = exigirUsuario(this.deps.pessoas);
    const [ativos, resumos] = await Promise.all([
      this.deps.pessoas.listarAtivos(),
      this.deps.repositorio.resumirConversas(eu.id),
    ]);
    const nomes = new Map(ativos.map((pessoa) => [pessoa.id, pessoa.nome]));

    const conversas: ContatoDTO[] = [];
    for (const { contatoId, naoLidas, ultima } of resumos) {
      const nome = nomes.get(contatoId) ?? (await this.deps.pessoas.contato(contatoId))?.nome;
      if (!nome) continue;
      conversas.push({
        id: contatoId,
        nome,
        ativo: nomes.has(contatoId),
        naoLidas,
        ultima: {
          id: ultima.id,
          minha: ultima.remetenteId === eu.id,
          texto: ultima.texto,
          temImagem: ultima.temImagem,
          criadaEm: ultima.criadaEm.toISOString(),
        },
      });
    }
    const comConversa = new Set(conversas.map((contato) => contato.id));
    const demais = ativos
      .filter((pessoa) => pessoa.id !== eu.id && !comConversa.has(pessoa.id))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
      .map((pessoa): ContatoDTO => ({ id: pessoa.id, nome: pessoa.nome, ativo: true, naoLidas: 0, ultima: null }));
    return {
      naoLidas: conversas.reduce((total, contato) => total + contato.naoLidas, 0),
      contatos: [...conversas, ...demais],
    };
  }
}

/** Conversa do usuário logado com uma pessoa (as mais recentes). Não marca como lida: a tela decide quando. */
export class ObterConversa implements CasoDeUso<ObterConversaEntrada, ConversaDoChatDTO> {
  constructor(private readonly deps: DependenciasMensagens) {}

  /** @throws ErroNaoEncontrado se a pessoa não existir */
  async executar({ contatoId, limite }: ObterConversaEntrada): Promise<ConversaDoChatDTO> {
    const eu = exigirUsuario(this.deps.pessoas);
    const contato = await this.deps.pessoas.contato(contatoId);
    if (!contato || contatoId === eu.id) throw new ErroNaoEncontrado('Usuário');
    const quantas = Math.min(Math.max(1, limite ?? LIMITES_MENSAGEM.porPagina), LIMITE_MAXIMO_DA_CONVERSA);
    // Uma a mais que o pedido: diz se há mensagens anteriores.
    const lidas = await this.deps.repositorio.listarConversa(eu.id, contatoId, quantas + 1);
    const temAnteriores = lidas.length > quantas;
    return {
      contato: { id: contatoId, nome: contato.nome, ativo: contato.ativo },
      mensagens: (temAnteriores ? lidas.slice(1) : lidas).map((mensagem) => paraMensagemDTO(mensagem, eu.id)),
      temAnteriores,
    };
  }
}

/** Envia uma mensagem, com AV citada e prints opcionais. */
export class EnviarMensagem implements CasoDeUso<EnviarMensagemEntrada, MensagemDTO> {
  constructor(private readonly deps: DependenciasMensagens) {}

  /** @throws ErroDeValidacao para mensagem vazia, destinatário inválido ou imagem recusada */
  async executar(entrada: EnviarMensagemEntrada): Promise<MensagemDTO> {
    const eu = exigirUsuario(this.deps.pessoas);
    if (entrada.destinatarioId === eu.id) throw new ErroDeValidacao('Escolha outra pessoa para receber a mensagem.');
    const destinatario = await this.deps.pessoas.contato(entrada.destinatarioId);
    if (!destinatario?.ativo) throw new ErroDeValidacao('Esta pessoa não está ativa no sistema e não recebe mensagens.');
    const texto = validarTextoDaMensagem(entrada.texto, entrada.imagens.length);
    if (entrada.imagens.length > LIMITE_IMAGENS_MENSAGEM) {
      throw new ErroDeValidacao(`Envie no máximo ${LIMITE_IMAGENS_MENSAGEM} imagens por mensagem.`);
    }
    const avId = entrada.avId ?? null;
    const numero = avId ? await this.deps.avs.numeroDaAv(avId) : null;
    if (avId && !numero) throw new ErroNaoEncontrado('AV');
    // Valida todas antes de gravar a primeira.
    const validadas = entrada.imagens.map(({ nomeArquivo, base64 }) => {
      const bytes = this.deps.base64.decodificar(base64);
      return { nomeArquivo, bytes, ...validarImagem(nomeArquivo, bytes, LIMITE_BYTES_IMAGEM_MENSAGEM) };
    });

    const agora = this.deps.relogio.agora();
    const imagens: ImagemDaMensagem[] = [];
    try {
      const pasta = validadas.length > 0 ? await this.deps.avs.pastaDoChat(avId) : '';
      for (const { nomeArquivo, bytes, tipoMime, nomeSeguro } of validadas) {
        const nomeArmazenado = await this.deps.prints.gravar(pasta, nomeDoPrint(agora, eu.nome, nomeSeguro), bytes);
        imagens.push({
          id: this.deps.geradorDeId.gerar(),
          nomeArquivo,
          pasta,
          nomeArmazenado,
          tipoMime,
          tamanhoBytes: bytes.length,
        });
      }
      const mensagem: Mensagem = {
        id: this.deps.geradorDeId.gerar(),
        remetenteId: eu.id,
        destinatarioId: entrada.destinatarioId,
        texto,
        av: avId && numero ? { id: avId, numero } : null,
        imagens,
        criadaEm: agora,
        lidaEm: null,
      };
      await this.deps.repositorio.inserir(mensagem);
      return paraMensagemDTO(mensagem, eu.id);
    } catch (erro) {
      // Mensagem não gravada: não deixa print solto na pasta.
      for (const imagem of imagens) {
        await this.deps.prints.excluir(imagem.pasta, imagem.nomeArmazenado).catch(() => undefined);
      }
      throw erro;
    }
  }
}

/** Marca como lidas as mensagens recebidas de uma pessoa (só do usuário logado). */
export class MarcarConversaLida implements CasoDeUso<MarcarConversaLidaEntrada, null> {
  constructor(private readonly deps: DependenciasMensagens) {}

  async executar({ contatoId, ate }: MarcarConversaLidaEntrada): Promise<null> {
    const eu = exigirUsuario(this.deps.pessoas);
    await this.deps.repositorio.marcarLidas(eu.id, contatoId, new Date(ate), this.deps.relogio.agora());
    return null;
  }
}

/** Print de uma mensagem, só para quem enviou ou recebeu. */
export class ObterImagemDaMensagem implements CasoDeUso<string, ConteudoDaImagemDTO> {
  constructor(private readonly deps: DependenciasMensagens) {}

  /** @throws ErroNaoEncontrado se não existir ou não for da pessoa (mesmo erro: não revela a dos outros) */
  async executar(imagemId: string): Promise<ConteudoDaImagemDTO> {
    const eu = exigirUsuario(this.deps.pessoas);
    const imagem = await this.deps.repositorio.obterImagem(imagemId, eu.id);
    if (!imagem) throw new ErroNaoEncontrado('Imagem');
    const bytes = await this.deps.prints.ler(imagem.pasta, imagem.nomeArmazenado);
    if (!bytes) throw new ErroDeDominio('ARQUIVO_AUSENTE', 'O arquivo da imagem não está mais na pasta Chat.');
    return { nomeArquivo: imagem.nomeArquivo, tipoMime: imagem.tipoMime, base64: this.deps.base64.codificar(bytes) };
  }
}

/** Rotina: quem tem mensagens sem ler há mais de 30 min (cada mensagem é devolvida uma vez só, entre todos os PCs). */
export class ReservarNaoLidasParaEmail implements CasoDeUso<void, NaoLidasDoDestinatario[]> {
  constructor(private readonly deps: Pick<DependenciasMensagens, 'repositorio' | 'relogio'>) {}

  async executar(): Promise<NaoLidasDoDestinatario[]> {
    const agora = this.deps.relogio.agora();
    return this.deps.repositorio.reservarNaoLidas(
      new Date(agora.getTime() - IDADE_MAXIMA_DO_EMAIL_MS),
      new Date(agora.getTime() - ESPERA_DO_EMAIL_MS),
      agora,
    );
  }
}
