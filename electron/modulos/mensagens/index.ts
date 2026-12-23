/**
 * API pública do módulo Mensagens (chat um a um entre usuários).
 * Outros módulos e a raiz de composição só podem importar deste arquivo.
 */
import type { GeradorDeId } from '../../nucleo/aplicacao/portas/gerador-de-id';
import type { Relogio } from '../../nucleo/aplicacao/portas/relogio';
import type { BancoDeDados } from '../../nucleo/infraestrutura/banco/conexao-sqlite';
import { codificadorBase64Node } from '../../nucleo/infraestrutura/codificador-base64-node';
import type { RegistradorIpc } from '../../nucleo/infraestrutura/ipc/registrador-ipc';
import {
  type DependenciasMensagens,
  EnviarMensagem,
  MarcarConversaLida,
  ObterCaixaDeMensagens,
  ObterConversa,
  ObterImagemDaMensagem,
  ReservarNaoLidasParaEmail,
} from './aplicacao/casos-de-uso';
import type { AvsDoChat, PessoasDoChat } from './aplicacao/portas';
import { registrarIpcMensagens } from './apresentacao/controlador-ipc-mensagens';
import type { NaoLidasDoDestinatario } from './dominio/mensagem';
import { ArmazenamentoDePrintsFs } from './infraestrutura/prints-fs';
import { RepositorioMensagensSqlite } from './infraestrutura/repositorio-mensagens-sqlite';

export interface DependenciasModuloMensagens {
  db: BancoDeDados;
  ipc: RegistradorIpc;
  relogio: Relogio;
  geradorDeId: GeradorDeId;
  pessoas: PessoasDoChat;
  avs: AvsDoChat;
}

export interface ModuloMensagens {
  rotinas: {
    /** Quem tem mensagem sem ler há mais de 30 min; cada mensagem é devolvida uma vez só. */
    reservarNaoLidasParaEmail(): Promise<NaoLidasDoDestinatario[]>;
  };
}

/**
 * Monta o módulo e registra os canais IPC.
 * @param deps banco, IPC, relógio, ids e acesso às pessoas e às AVs
 */
export function montarModuloMensagens(deps: DependenciasModuloMensagens): ModuloMensagens {
  const dependencias: DependenciasMensagens = {
    repositorio: new RepositorioMensagensSqlite(deps.db),
    pessoas: deps.pessoas,
    avs: deps.avs,
    prints: new ArmazenamentoDePrintsFs(),
    base64: codificadorBase64Node,
    relogio: deps.relogio,
    geradorDeId: deps.geradorDeId,
  };
  registrarIpcMensagens(deps.ipc, {
    obterCaixa: new ObterCaixaDeMensagens(dependencias),
    obterConversa: new ObterConversa(dependencias),
    enviar: new EnviarMensagem(dependencias),
    marcarLida: new MarcarConversaLida(dependencias),
    obterImagem: new ObterImagemDaMensagem(dependencias),
  });
  const reservar = new ReservarNaoLidasParaEmail(dependencias);
  return { rotinas: { reservarNaoLidasParaEmail: () => reservar.executar() } };
}
