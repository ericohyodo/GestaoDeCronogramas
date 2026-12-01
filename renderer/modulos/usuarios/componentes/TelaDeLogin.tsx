'use client';

import { ArrowLeft, KeyRound, LogIn, Mail, ShieldCheck, UserPlus } from 'lucide-react';
import { IconeDoApp } from '@/compartilhado/ui/IconeDoApp';
import { type FormEvent, useState } from 'react';
import { ErroDaApi, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { Botao } from '@/compartilhado/ui/Botao';
import { CampoTexto } from '@/compartilhado/ui/Campos';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { PainelVidro } from '@/compartilhado/ui/PainelVidro';
import { useSessaoStore } from '../store/use-sessao-store';

// =====================================================================================================
// Tela de login. Modos:
//   entrar          usuário + PIN (ou senha, alternando no link)
//   primeiroAcesso  só o usuário; o servidor responde se há primeiro acesso pendente
//   definirPin      primeiro acesso ou PIN redefinido pelo administrador: cria o PIN (e o e-mail, se faltar)
//   esqueci         código enviado ao e-mail cadastrado + PIN novo
// Todo modo diferente de "entrar" tem o botão "Voltar ao login".
// =====================================================================================================

type Modo = 'entrar' | 'primeiroAcesso' | 'definirPin' | 'esqueci';

/** Mantém só dígitos (campos de PIN e de código). */
const soDigitos = (valor: string, maximo: number) => valor.replace(/\D/g, '').slice(0, maximo);

export function TelaDeLogin() {
  const sessao = useSessaoStore((estado) => estado.sessao);
  const entrar = useSessaoStore((estado) => estado.entrar);
  const primeiroAcesso = useSessaoStore((estado) => estado.primeiroAcesso);
  const concluirPrimeiroAcesso = useSessaoStore((estado) => estado.concluirPrimeiroAcesso);
  const solicitarCodigo = useSessaoStore((estado) => estado.solicitarCodigo);
  const redefinirPorCodigo = useSessaoStore((estado) => estado.redefinirPorCodigo);

  const configurando = sessao?.precisaConfigurar ?? false;
  const [modo, setModo] = useState<Modo>('entrar');
  const [usarSenha, setUsarSenha] = useState(false);
  const [nome, setNome] = useState('');
  const [login, setLogin] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [email, setEmail] = useState('');
  const [codigo, setCodigo] = useState('');
  // Mensagem do servidor no primeiro acesso / PIN redefinido.
  const [boasVindas, setBoasVindas] = useState<string | null>(null);
  const [pedeEmail, setPedeEmail] = useState(true);
  // "Esqueci": e-mail (mascarado) para onde o código foi; null enquanto o código não foi pedido.
  const [codigoEnviadoPara, setCodigoEnviadoPara] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Espelha LOGIN_DE_ACESSO_RAPIDO do processo principal; quem decide de fato é lá.
  const semSenha = !configurando && modo === 'entrar' && login.trim().toLowerCase() === 'erico';
  const criandoPin = configurando || modo === 'definirPin' || (modo === 'esqueci' && codigoEnviadoPara !== null);

  /** Volta ao login completo, com tudo limpo. */
  const voltarAoLogin = () => {
    setModo('entrar');
    setBoasVindas(null);
    setPedeEmail(true);
    setCodigoEnviadoPara(null);
    setSenha('');
    setConfirmacao('');
    setCodigo('');
    setEmail('');
    setErro(null);
  };

  /** Troca de modo mantendo o usuário digitado. */
  const irPara = (proximo: Modo) => {
    voltarAoLogin();
    setModo(proximo);
  };

  /** Erro do servidor que pede para criar o PIN (primeiro acesso ou PIN redefinido)? Muda de modo e devolve true. */
  const tratarPedidoDePin = (falha: unknown): boolean => {
    if (falha instanceof ErroDaApi && (falha.codigo === 'PRIMEIRO_ACESSO' || falha.codigo === 'REDEFINIR_SENHA')) {
      // PIN redefinido: o e-mail já está cadastrado, só falta o PIN novo.
      setPedeEmail(falha.codigo === 'PRIMEIRO_ACESSO');
      setBoasVindas(falha.message);
      setSenha('');
      setConfirmacao('');
      setModo('definirPin');
      return true;
    }
    return false;
  };

  const enviar = async (evento: FormEvent) => {
    evento.preventDefault();
    setErro(null);
    if (criandoPin && senha !== confirmacao) {
      setErro('A confirmação não confere com o PIN.');
      return;
    }

    setEnviando(true);
    try {
      if (configurando) await primeiroAcesso({ nome, login, senha });
      else if (modo === 'definirPin') await concluirPrimeiroAcesso({ login, senha, ...(pedeEmail ? { email } : {}) });
      else if (modo === 'esqueci' && codigoEnviadoPara === null) {
        setCodigoEnviadoPara((await solicitarCodigo({ login })).emailMascarado);
      } else if (modo === 'esqueci') await redefinirPorCodigo({ login, codigo, senha });
      else if (modo === 'primeiroAcesso') {
        // Sem PIN: o servidor responde com o pedido de primeiro acesso, se houver.
        await entrar({ login, senha: '' });
      } else await entrar({ login, senha });
    } catch (falha) {
      if (tratarPedidoDePin(falha)) return;
      if (modo === 'primeiroAcesso' && falha instanceof ErroDaApi && falha.codigo === 'CREDENCIAIS_INVALIDAS') {
        setErro('Este usuário já fez o primeiro acesso ou não existe. Entre com o PIN ou use "Esqueci minha senha".');
        return;
      }
      setErro(mensagemDeErro(falha));
    } finally {
      setEnviando(false);
    }
  };

  // ── Textos de cada modo ────────────────────────────────────────────────────────────────────────
  const subtitulo = configurando
    ? 'Primeiro acesso: crie o usuário administrador deste computador.'
    : modo === 'definirPin'
      ? boasVindas
      : modo === 'primeiroAcesso'
        ? 'Primeiro acesso: informe o usuário que o administrador cadastrou para você.'
        : modo === 'esqueci'
          ? codigoEnviadoPara
            ? `Enviamos um código de 6 dígitos para ${codigoEnviadoPara}. Ele vale por 15 minutos.`
            : 'Informe o seu usuário: enviaremos um código para o e-mail cadastrado.'
          : `Entre com o seu usuário e ${usarSenha ? 'senha' : 'PIN'}.`;

  const rotuloDoBotao = enviando
    ? 'Aguarde…'
    : configurando
      ? 'Criar administrador'
      : modo === 'definirPin'
        ? 'Salvar e entrar'
        : modo === 'primeiroAcesso'
          ? 'Continuar'
          : modo === 'esqueci'
            ? codigoEnviadoPara
              ? 'Criar PIN e entrar'
              : 'Enviar código'
            : 'Entrar';

  const iconeDoBotao = configurando
    ? ShieldCheck
    : modo === 'definirPin' || (modo === 'esqueci' && codigoEnviadoPara)
      ? KeyRound
      : modo === 'esqueci'
        ? Mail
        : modo === 'primeiroAcesso'
          ? UserPlus
          : LogIn;

  const mostraCampoDeSenha = configurando || modo === 'entrar' || modo === 'definirPin' || (modo === 'esqueci' && codigoEnviadoPara !== null);

  return (
    <div className="flex min-h-full items-center justify-center p-6">
      <PainelVidro className="w-full max-w-sm p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <IconeDoApp className="mb-4 size-12" />
          <h1 className="text-lg font-semibold">Gestão de Novos Desenvolvimentos</h1>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-titulo-secao">AV · SD · PRO</p>
          <p className="mt-1 text-sm text-texto-secundario">{subtitulo}</p>
        </div>

        <form onSubmit={enviar} className="flex flex-col gap-4">
          {configurando && (
            <CampoTexto
              rotulo="Seu nome"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: Maria Silva"
              maxLength={120}
              required
            />
          )}
          <CampoTexto
            rotulo="Usuário"
            value={login}
            onChange={(e) => setLogin(e.target.value)}
            placeholder="ex.: maria.silva"
            autoComplete="username"
            readOnly={modo === 'definirPin' || (modo === 'esqueci' && codigoEnviadoPara !== null)}
            required
          />
          {modo === 'definirPin' && pedeEmail && (
            <CampoTexto
              rotulo="Seu e-mail"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nome@ferkoda.com.br"
              autoComplete="email"
              maxLength={254}
              required
            />
          )}
          {modo === 'esqueci' && codigoEnviadoPara !== null && (
            <CampoTexto
              rotulo="Código recebido por e-mail"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              value={codigo}
              onChange={(e) => setCodigo(soDigitos(e.target.value, 6))}
              autoComplete="one-time-code"
              required
            />
          )}
          {mostraCampoDeSenha && (
            <CampoTexto
              rotulo={criandoPin && !configurando ? 'Crie um PIN' : usarSenha && !criandoPin ? 'Senha' : 'PIN'}
              type="password"
              value={senha}
              onChange={(e) => setSenha(criandoPin ? soDigitos(e.target.value, 4) : e.target.value)}
              {...(criandoPin
                ? { inputMode: 'numeric' as const, pattern: '[0-9]{4}', maxLength: 4 }
                : usarSenha
                  ? { maxLength: 200 }
                  : { inputMode: 'numeric' as const })}
              autoComplete={criandoPin ? 'new-password' : 'current-password'}
              dica={criandoPin ? '4 dígitos numéricos.' : semSenha ? 'Este usuário tem acesso rápido: o PIN é opcional.' : undefined}
              required={criandoPin}
            />
          )}
          {criandoPin && (
            <CampoTexto
              rotulo="Confirme o PIN"
              type="password"
              inputMode="numeric"
              pattern="[0-9]{4}"
              maxLength={4}
              value={confirmacao}
              onChange={(e) => setConfirmacao(soDigitos(e.target.value, 4))}
              autoComplete="new-password"
              required
            />
          )}

          {erro && <MensagemErro mensagem={erro} />}

          <Botao type="submit" variante="primario" icone={iconeDoBotao} disabled={enviando} className="mt-1 w-full">
            {rotuloDoBotao}
          </Botao>

          {!configurando && modo !== 'entrar' && (
            <Botao type="button" variante="secundario" icone={ArrowLeft} disabled={enviando} className="w-full" onClick={voltarAoLogin}>
              Voltar ao login
            </Botao>
          )}
        </form>

        {/* Caminhos alternativos, só no login completo. */}
        {!configurando && modo === 'entrar' && (
          <div className="mt-5 flex flex-col items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                setUsarSenha((atual) => !atual);
                setSenha('');
                setErro(null);
              }}
              className="text-texto-secundario underline-offset-2 hover:text-texto hover:underline"
            >
              {usarSenha ? 'Entrar com PIN' : 'Entrar com senha'}
            </button>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => irPara('esqueci')}
                className="text-texto-secundario underline-offset-2 hover:text-texto hover:underline"
              >
                Esqueci minha senha
              </button>
              <span className="text-texto-sutil" aria-hidden>
                ·
              </span>
              <button
                type="button"
                onClick={() => irPara('primeiroAcesso')}
                className="text-texto-secundario underline-offset-2 hover:text-texto hover:underline"
              >
                Primeiro acesso
              </button>
            </div>
          </div>
        )}

        {configurando && (
          <p className="mt-5 text-xs leading-relaxed text-texto-sutil">
            O PIN protege o acesso pelo aplicativo. O arquivo de dados em si não é criptografado:
            quem tiver acesso ao arquivo .db consegue lê-lo por fora.
          </p>
        )}
      </PainelVidro>
    </div>
  );
}
