import type { TipoDeImagem } from '../../../nucleo/dominio/imagem';
import type { BancoDeDados } from '../../../nucleo/infraestrutura/banco/conexao-sqlite';
import type {
  ImagemDaMensagem,
  Mensagem,
  NaoLidasDoDestinatario,
  RepositorioMensagens,
  ResumoDaConversa,
} from '../dominio/mensagem';

interface LinhaMensagem {
  id: string;
  remetente_id: string;
  destinatario_id: string;
  texto: string;
  av_id: string | null;
  av_numero: string | null;
  criada_em: string;
  lida_em: string | null;
}

interface LinhaImagem {
  id: string;
  mensagem_id: string;
  nome_arquivo: string;
  pasta: string;
  nome_armazenado: string;
  tipo_mime: TipoDeImagem;
  tamanho_bytes: number;
}

interface LinhaResumo {
  contato_id: string;
  id: string;
  remetente_id: string;
  texto: string;
  criada_em: string;
  nao_lidas: number;
  tem_imagem: number;
}

const paraImagem = (linha: LinhaImagem): ImagemDaMensagem => ({
  id: linha.id,
  nomeArquivo: linha.nome_arquivo,
  pasta: linha.pasta,
  nomeArmazenado: linha.nome_armazenado,
  tipoMime: linha.tipo_mime,
  tamanhoBytes: linha.tamanho_bytes,
});

const paraMensagem = (linha: LinhaMensagem, imagens: ImagemDaMensagem[]): Mensagem => ({
  id: linha.id,
  remetenteId: linha.remetente_id,
  destinatarioId: linha.destinatario_id,
  texto: linha.texto,
  av: linha.av_numero ? { id: linha.av_id, numero: linha.av_numero } : null,
  imagens,
  criadaEm: new Date(linha.criada_em),
  lidaEm: linha.lida_em ? new Date(linha.lida_em) : null,
});

export class RepositorioMensagensSqlite implements RepositorioMensagens {
  private readonly sql;

  constructor(private readonly db: BancoDeDados) {
    this.sql = {
      inserir: db.prepare<[Omit<LinhaMensagem, 'lida_em'>]>(`
        INSERT INTO mensagens (id, remetente_id, destinatario_id, texto, av_id, av_numero, criada_em)
        VALUES (@id, @remetente_id, @destinatario_id, @texto, @av_id, @av_numero, @criada_em)
      `),
      inserirImagem: db.prepare<[LinhaImagem & { ordem: number }]>(`
        INSERT INTO mensagem_imagens (id, mensagem_id, ordem, nome_arquivo, pasta, nome_armazenado, tipo_mime, tamanho_bytes)
        VALUES (@id, @mensagem_id, @ordem, @nome_arquivo, @pasta, @nome_armazenado, @tipo_mime, @tamanho_bytes)
      `),
      resumir: db.prepare<[{ eu: string }], LinhaResumo>(`
        WITH minhas AS (
          SELECT rowid AS sequencia, id, destinatario_id AS contato_id, remetente_id, texto, criada_em, 0 AS nao_lida
          FROM mensagens WHERE remetente_id = @eu
          UNION ALL
          SELECT rowid, id, remetente_id, remetente_id, texto, criada_em, lida_em IS NULL
          FROM mensagens WHERE destinatario_id = @eu
        ), ordenadas AS (
          SELECT *, SUM(nao_lida) OVER (PARTITION BY contato_id) AS nao_lidas,
                 ROW_NUMBER() OVER (PARTITION BY contato_id ORDER BY criada_em DESC, sequencia DESC) AS posicao
          FROM minhas
        )
        SELECT contato_id, id, remetente_id, texto, criada_em, nao_lidas,
               EXISTS (SELECT 1 FROM mensagem_imagens i WHERE i.mensagem_id = ordenadas.id) AS tem_imagem
        FROM ordenadas WHERE posicao = 1 ORDER BY criada_em DESC, sequencia DESC
      `),
      conversa: db.prepare<[{ eu: string; contato: string; limite: number }], LinhaMensagem>(`
        SELECT id, remetente_id, destinatario_id, texto, av_id, av_numero, criada_em, lida_em FROM mensagens
        WHERE (remetente_id = @eu AND destinatario_id = @contato) OR (remetente_id = @contato AND destinatario_id = @eu)
        ORDER BY criada_em DESC, rowid DESC LIMIT @limite
      `),
      imagens: db.prepare<[string], LinhaImagem>(`
        SELECT id, mensagem_id, nome_arquivo, pasta, nome_armazenado, tipo_mime, tamanho_bytes FROM mensagem_imagens
        WHERE mensagem_id IN (SELECT value FROM json_each(?)) ORDER BY mensagem_id, ordem
      `),
      haNaoLidas: db
        .prepare<[string, string, string], number>(
          'SELECT 1 FROM mensagens WHERE destinatario_id = ? AND remetente_id = ? AND lida_em IS NULL AND criada_em <= ? LIMIT 1',
        )
        .pluck(),
      marcarLidas: db.prepare<[string, string, string, string]>(
        'UPDATE mensagens SET lida_em = ? WHERE destinatario_id = ? AND remetente_id = ? AND lida_em IS NULL AND criada_em <= ?',
      ),
      imagem: db.prepare<[{ id: string; eu: string }], LinhaImagem>(`
        SELECT i.id, i.mensagem_id, i.nome_arquivo, i.pasta, i.nome_armazenado, i.tipo_mime, i.tamanho_bytes
        FROM mensagem_imagens i JOIN mensagens m ON m.id = i.mensagem_id
        WHERE i.id = @id AND (m.remetente_id = @eu OR m.destinatario_id = @eu)
      `),
      haParaAvisar: db
        .prepare<[string, string], number>(
          'SELECT 1 FROM mensagens WHERE lida_em IS NULL AND email_em IS NULL AND criada_em >= ? AND criada_em <= ? LIMIT 1',
        )
        .pluck(),
      reservar: db.prepare<[string, string, string], { destinatario_id: string; remetente_id: string }>(`
        UPDATE mensagens SET email_em = ?
        WHERE lida_em IS NULL AND email_em IS NULL AND criada_em >= ? AND criada_em <= ?
        RETURNING destinatario_id, remetente_id
      `),
    };
  }

  async inserir(mensagem: Mensagem): Promise<void> {
    this.db.transaction(() => {
      this.sql.inserir.run({
        id: mensagem.id,
        remetente_id: mensagem.remetenteId,
        destinatario_id: mensagem.destinatarioId,
        texto: mensagem.texto,
        av_id: mensagem.av?.id ?? null,
        av_numero: mensagem.av?.numero ?? null,
        criada_em: mensagem.criadaEm.toISOString(),
      });
      mensagem.imagens.forEach((imagem, ordem) =>
        this.sql.inserirImagem.run({
          id: imagem.id,
          mensagem_id: mensagem.id,
          ordem,
          nome_arquivo: imagem.nomeArquivo,
          pasta: imagem.pasta,
          nome_armazenado: imagem.nomeArmazenado,
          tipo_mime: imagem.tipoMime,
          tamanho_bytes: imagem.tamanhoBytes,
        }),
      );
    })();
  }

  async resumirConversas(usuarioId: string): Promise<ResumoDaConversa[]> {
    return this.sql.resumir.all({ eu: usuarioId }).map((linha) => ({
      contatoId: linha.contato_id,
      naoLidas: linha.nao_lidas,
      ultima: {
        id: linha.id,
        remetenteId: linha.remetente_id,
        texto: linha.texto,
        temImagem: linha.tem_imagem === 1,
        criadaEm: new Date(linha.criada_em),
      },
    }));
  }

  async listarConversa(usuarioId: string, contatoId: string, limite: number): Promise<Mensagem[]> {
    const linhas = this.sql.conversa.all({ eu: usuarioId, contato: contatoId, limite }).reverse();
    const imagens = new Map<string, ImagemDaMensagem[]>();
    for (const linha of this.sql.imagens.all(JSON.stringify(linhas.map(({ id }) => id)))) {
      imagens.set(linha.mensagem_id, [...(imagens.get(linha.mensagem_id) ?? []), paraImagem(linha)]);
    }
    return linhas.map((linha) => paraMensagem(linha, imagens.get(linha.id) ?? []));
  }

  async marcarLidas(usuarioId: string, contatoId: string, ate: Date, agora: Date): Promise<void> {
    // Confere antes: um UPDATE sem linhas também trava o banco da rede para escrita.
    if (!this.sql.haNaoLidas.get(usuarioId, contatoId, ate.toISOString())) return;
    this.sql.marcarLidas.run(agora.toISOString(), usuarioId, contatoId, ate.toISOString());
  }

  async obterImagem(imagemId: string, participanteId: string): Promise<ImagemDaMensagem | null> {
    const linha = this.sql.imagem.get({ id: imagemId, eu: participanteId });
    return linha ? paraImagem(linha) : null;
  }

  async reservarNaoLidas(desde: Date, ate: Date, agora: Date): Promise<NaoLidasDoDestinatario[]> {
    const intervalo = [desde.toISOString(), ate.toISOString()] as const;
    if (!this.sql.haParaAvisar.get(...intervalo)) return [];
    // Um único UPDATE … RETURNING: dois PCs nunca recebem a mesma mensagem.
    const porDestinatario = new Map<string, Map<string, number>>();
    for (const linha of this.sql.reservar.all(agora.toISOString(), ...intervalo)) {
      const remetentes = porDestinatario.get(linha.destinatario_id) ?? new Map<string, number>();
      remetentes.set(linha.remetente_id, (remetentes.get(linha.remetente_id) ?? 0) + 1);
      porDestinatario.set(linha.destinatario_id, remetentes);
    }
    return [...porDestinatario].map(([destinatarioId, remetentes]) => ({
      destinatarioId,
      remetentes: [...remetentes].map(([remetenteId, quantas]) => ({ remetenteId, quantas })),
    }));
  }
}
