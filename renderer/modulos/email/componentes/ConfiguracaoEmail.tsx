'use client';

import { AlertTriangle, CheckCircle2, Mail, Send } from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import type { EstadoEmailDTO, ModeloDeTesteDTO, SegurancaSmtpDTO } from '@contratos/email.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { Botao } from '@/compartilhado/ui/Botao';
import { CampoTexto, Selecao } from '@/compartilhado/ui/Campos';
import { ModelosDeEmail } from './ModelosDeEmail';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { PainelVidro } from '@/compartilhado/ui/PainelVidro';

// ─── Opções ───────────────────────────────────────────────────────────────────────────────────

const OPCOES_MODELO_TESTE: { valor: ModeloDeTesteDTO; rotulo: string }[] = [
  { valor: 'conexao', rotulo: 'Só a conexão (mensagem simples)' },
  { valor: 'atribuicao', rotulo: 'Atribuição e aprovação' },
  { valor: 'atraso', rotulo: 'Prazos (atraso)' },
  { valor: 'workflow', rotulo: 'Workflow diário (resumo das 7h00)' },
];

const OPCOES_SEGURANCA: { valor: SegurancaSmtpDTO; rotulo: string }[] = [
  { valor: 'starttls', rotulo: 'STARTTLS (porta 587) — recomendado' },
  { valor: 'tls', rotulo: 'TLS (porta 465)' },
  { valor: 'nenhuma', rotulo: 'Sem criptografia — usuário e senha trafegam abertos' },
];

const PORTA_PADRAO: Record<SegurancaSmtpDTO, number> = { starttls: 587, tls: 465, nenhuma: 587 };

interface Formulario {
  ativo: boolean;
  servidor: string;
  porta: string;
  seguranca: SegurancaSmtpDTO;
  remetente: string;
  nomeRemetente: string;
  usuario: string;
  senha: string;
}

/**
 * Preenche o formulário com o que está salvo (a senha nunca vem do processo principal).
 * @param estado estado lido do app
 */
function formularioDe(estado: EstadoEmailDTO): Formulario {
  return {
    ativo: estado.ativo,
    servidor: estado.servidor,
    porta: String(estado.porta),
    seguranca: estado.seguranca,
    remetente: estado.remetente,
    nomeRemetente: estado.nomeRemetente || 'Gestão de Novos Desenvolvimentos',
    usuario: estado.usuario,
    senha: '',
  };
}

// ─── Componente ───────────────────────────────────────────────────────────────────────────────

/** Seção "E-mail" da tela de Configurações (só administrador): servidor SMTP, credenciais e teste. */
export function ConfiguracaoEmail() {
  const [estado, setEstado] = useState<EstadoEmailDTO | null>(null);
  const [form, setForm] = useState<Formulario | null>(null);
  const [destinoTeste, setDestinoTeste] = useState('');
  const [modeloTeste, setModeloTeste] = useState<ModeloDeTesteDTO>('conexao');
  const [salvando, setSalvando] = useState(false);
  const [testando, setTestando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);

  const aplicar = useCallback((novo: EstadoEmailDTO) => {
    setEstado(novo);
    setForm(formularioDe(novo));
  }, []);

  useEffect(() => {
    clienteDesktop.email
      .estado()
      .then(aplicar)
      .catch((falha: unknown) => setErro(mensagemDeErro(falha)));
  }, [aplicar]);

  const alterar = <K extends keyof Formulario>(campo: K, valor: Formulario[K]) => {
    setForm((atual) => (atual ? { ...atual, [campo]: valor } : atual));
    setSucesso(null);
  };

  const salvar = async (evento: FormEvent) => {
    evento.preventDefault();
    if (!form) return;
    setSalvando(true);
    setErro(null);
    setSucesso(null);
    try {
      aplicar(
        await clienteDesktop.email.salvar({
          ativo: form.ativo,
          servidor: form.servidor,
          porta: Number(form.porta),
          seguranca: form.seguranca,
          remetente: form.remetente,
          nomeRemetente: form.nomeRemetente,
          usuario: form.usuario,
          senha: form.senha || undefined,
        }),
      );
      setSucesso('Configuração salva. Use "Enviar teste" para conferir.');
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setSalvando(false);
    }
  };

  const testar = async () => {
    setTestando(true);
    setErro(null);
    setSucesso(null);
    try {
      await clienteDesktop.email.enviarTeste({ para: destinoTeste, modelo: modeloTeste });
      setSucesso(`E-mail de teste enviado para ${destinoTeste.trim()}. Confira a caixa de entrada (e o spam).`);
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setTestando(false);
    }
  };

  const ocupado = salvando || testando;

  return (
    <PainelVidro className="p-6">
      <header className="flex items-start gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primaria/10 text-primaria">
          <Mail aria-hidden className="size-5" />
        </div>
        <div>
          <h2 className="text-base font-semibold">E-mail</h2>
          <p className="mt-0.5 text-sm text-texto-secundario">
            Servidor usado para enviar os relatórios de pendências por e-mail (AVs, SDs e projetos).
          </p>
        </div>
      </header>

      <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        {estado?.configurado && estado.ativo ? (
          <span className="flex items-center gap-2">
            <CheckCircle2 aria-hidden className="size-4 text-sucesso" />
            Envio ativo
          </span>
        ) : (
          <span className="text-texto-secundario">
            {estado?.configurado ? 'Configurado, envio desligado' : 'Ainda não configurado'}
          </span>
        )}
        {estado && estado.pendentes > 0 && (
          <span className="text-texto-secundario">{estado.pendentes} na fila</span>
        )}
        {estado && estado.comErro > 0 && (
          <span className="flex items-center gap-1.5 text-perigo">
            <AlertTriangle aria-hidden className="size-4" />
            {estado.comErro} com erro
          </span>
        )}
      </p>

      {form && (
        <form onSubmit={salvar} className="mt-4 grid max-w-xl gap-4">
          <div className="grid gap-4 sm:grid-cols-[1fr_7rem]">
            <CampoTexto
              rotulo="Servidor SMTP"
              value={form.servidor}
              onChange={(e) => alterar('servidor', e.target.value)}
              placeholder="smtp.empresa.com"
              autoComplete="off"
              spellCheck={false}
            />
            <CampoTexto
              rotulo="Porta"
              inputMode="numeric"
              value={form.porta}
              onChange={(e) => alterar('porta', e.target.value.replace(/\D/g, '').slice(0, 5))}
            />
          </div>
          <Selecao
            rotulo="Segurança da conexão"
            value={form.seguranca}
            onChange={(e) => {
              const seguranca = e.target.value as SegurancaSmtpDTO;
              setForm((atual) => (atual ? { ...atual, seguranca, porta: String(PORTA_PADRAO[seguranca]) } : atual));
              setSucesso(null);
            }}
            opcoes={OPCOES_SEGURANCA}
          />
          {form.seguranca === 'nenhuma' && (
            <p className="flex items-start gap-2 text-xs text-perigo">
              <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
              Sem criptografia, a senha pode ser capturada na rede. Use só se o servidor não aceitar STARTTLS.
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <CampoTexto
              rotulo="E-mail do remetente"
              type="email"
              value={form.remetente}
              onChange={(e) => alterar('remetente', e.target.value)}
              placeholder="nao-responda@empresa.com"
              autoComplete="off"
            />
            <CampoTexto
              rotulo="Nome do remetente"
              value={form.nomeRemetente}
              onChange={(e) => alterar('nomeRemetente', e.target.value)}
              maxLength={100}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <CampoTexto
              rotulo="Usuário"
              value={form.usuario}
              onChange={(e) => alterar('usuario', e.target.value)}
              autoComplete="off"
              spellCheck={false}
              dica="Em branco para relay sem autenticação."
            />
            <CampoTexto
              rotulo="Senha"
              type="password"
              value={form.senha}
              onChange={(e) => alterar('senha', e.target.value)}
              autoComplete="new-password"
              disabled={!form.usuario.trim()}
              placeholder={estado?.senhaSalva ? 'Salva; deixe em branco para mantê-la' : ''}
            />
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-primaria"
              checked={form.ativo}
              onChange={(e) => alterar('ativo', e.target.checked)}
            />
            Enviar os e-mails automáticos
          </label>

          {erro && <MensagemErro mensagem={erro} aoFechar={() => setErro(null)} />}
          {sucesso && (
            <p className="flex items-center gap-2 text-sm text-sucesso">
              <CheckCircle2 aria-hidden className="size-4" />
              {sucesso}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <Botao type="submit" variante="primario" disabled={ocupado}>
              {salvando ? 'Salvando…' : 'Salvar'}
            </Botao>
          </div>

          {estado?.configurado && (
            <div className="grid gap-2 border-t border-borda-vidro pt-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <CampoTexto
                rotulo="Enviar e-mail de teste para"
                type="email"
                value={destinoTeste}
                onChange={(e) => setDestinoTeste(e.target.value)}
                placeholder="seu.email@empresa.com"
              />
              <Selecao
                rotulo="Modelo"
                value={modeloTeste}
                onChange={(e) => setModeloTeste(e.target.value as ModeloDeTesteDTO)}
                opcoes={OPCOES_MODELO_TESTE}
              />
              <Botao icone={Send} onClick={testar} disabled={ocupado || !destinoTeste.trim()}>
                {testando ? 'Enviando…' : 'Enviar teste'}
              </Botao>
            </div>
          )}
        </form>
      )}

      <ModelosDeEmail />

      <div className="mt-6 max-w-xl rounded-xl border border-borda-vidro bg-texto/3 px-4 py-3 text-xs leading-relaxed text-texto-secundario">
        <p className="font-medium text-texto">Segurança</p>
        <ul className="mt-1 list-disc space-y-1 pl-4">
          <li>Usuário e senha ficam só aqui: não estão no código do app. A senha é guardada cifrada no banco.</li>
          <li>
            Como o app roda numa pasta compartilhada, quem tem o app pode, com esforço, extrair a senha. Use uma
            conta exclusiva para o envio, não uma caixa pessoal.
          </li>
        </ul>
      </div>
    </PainelVidro>
  );
}
