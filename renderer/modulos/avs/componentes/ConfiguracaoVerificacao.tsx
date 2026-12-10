'use client';

import { ListChecks } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import type { ConfigVerificacaoDTO } from '@contratos/avs.contrato';
import { clienteDesktop, mensagemDeErro } from '@/compartilhado/api/cliente-desktop';
import { Botao } from '@/compartilhado/ui/Botao';
import { CampoTexto } from '@/compartilhado/ui/Campos';
import { MensagemErro } from '@/compartilhado/ui/MensagemErro';
import { PainelVidro } from '@/compartilhado/ui/PainelVidro';

type Campo = keyof ConfigVerificacaoDTO;
type Formulario = Record<Campo, string>;

/** Padrões do design (iguais aos do processo principal); "Restaurar padrões" volta a eles. */
const PADRAO: ConfigVerificacaoDTO = {
  toleranciaPecasHoraPct: 40,
  diferencaEficienciaPp: 10,
  toleranciaMaterialPct: 25,
  toleranciaCustoTotalPct: 50,
  minimoReferencias: 3,
  presencaMinimaPct: 60,
};

/** Rótulo, ajuda e faixa aceita de cada tolerância (a mesma faixa que o processo principal valida). */
const CAMPOS: { campo: Campo; rotulo: string; ajuda: string; min: number; max: number; inteiro?: boolean }[] = [
  {
    campo: 'toleranciaPecasHoraPct',
    rotulo: 'Faixa de pç/h (%)',
    ajuda: 'Quanto a pç/h de uma operação pode se afastar da mediana das AVs similares na mesma máquina.',
    min: 1,
    max: 200,
  },
  {
    campo: 'diferencaEficienciaPp',
    rotulo: 'Diferença de eficiência (p.p.)',
    ajuda: 'Diferença aceita entre a eficiência digitada e a eficiência de custo do SAFER.',
    min: 1,
    max: 100,
  },
  {
    campo: 'toleranciaMaterialPct',
    rotulo: 'Faixa do custo de material e taxas (%)',
    ajuda: 'Quanto o custo unitário de um material (ou a taxa MOD/MOI/GGF de uma máquina) pode se afastar das similares.',
    min: 1,
    max: 200,
  },
  {
    campo: 'toleranciaCustoTotalPct',
    rotulo: 'Faixa do custo por peça (%)',
    ajuda: 'Quanto o custo total por peça pode se afastar da mediana das AVs similares.',
    min: 1,
    max: 200,
  },
  {
    campo: 'minimoReferencias',
    rotulo: 'Mínimo de AVs similares',
    ajuda: 'Abaixo disso as comparações com similares não rodam (poucas referências geram alerta falso).',
    min: 1,
    max: 5,
    inteiro: true,
  },
  {
    campo: 'presencaMinimaPct',
    rotulo: 'Presença nas similares (%)',
    ajuda: 'Uma máquina ou item ausente vira alerta quando aparece em pelo menos esta fração das similares.',
    min: 1,
    max: 100,
  },
];

const paraFormulario = (config: ConfigVerificacaoDTO): Formulario =>
  Object.fromEntries(CAMPOS.map(({ campo }) => [campo, String(config[campo])])) as Formulario;

/** Seção "Verificação das AVs" das Configurações (só administrador): tolerâncias das regras. */
export function ConfiguracaoVerificacao() {
  const [salvo, setSalvo] = useState<ConfigVerificacaoDTO | null>(null);
  const [form, setForm] = useState<Formulario | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);

  useEffect(() => {
    clienteDesktop.avs
      .obterConfigVerificacao()
      .then((config) => {
        setSalvo(config);
        setForm(paraFormulario(config));
      })
      .catch((falha: unknown) => setErro(mensagemDeErro(falha)));
  }, []);

  const valores = form
    ? (Object.fromEntries(CAMPOS.map(({ campo }) => [campo, Number(form[campo])])) as unknown as ConfigVerificacaoDTO)
    : null;
  const valido =
    !!valores &&
    CAMPOS.every(({ campo, min, max, inteiro }) => {
      const valor = valores[campo];
      return Number.isFinite(valor) && valor >= min && valor <= max && (!inteiro || Number.isInteger(valor));
    });
  const sujo = !!form && !!salvo && JSON.stringify(form) !== JSON.stringify(paraFormulario(salvo));
  const ehPadrao = !!form && JSON.stringify(form) === JSON.stringify(paraFormulario(PADRAO));

  /** Grava as seis tolerâncias de uma vez. */
  const salvar = async (evento: FormEvent) => {
    evento.preventDefault();
    if (!valido || !valores) return;
    setSalvando(true);
    setErro(null);
    setSucesso(null);
    try {
      const config = await clienteDesktop.avs.salvarConfigVerificacao(valores);
      setSalvo(config);
      setForm(paraFormulario(config));
      setSucesso('Tolerâncias salvas. Valem na próxima verificação de cada AV.');
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <PainelVidro className="p-6">
      <header className="flex items-start gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primaria/10 text-primaria">
          <ListChecks aria-hidden className="size-5" />
        </div>
        <div>
          <h2 className="text-base font-semibold">Verificação das AVs</h2>
          <p className="mt-0.5 text-sm text-texto-secundario">
            Faixas usadas para comparar cada AV com as AVs de produtos parecidos e com o SAFER. Alerta de atenção
            precisa de justificativa para a etapa avançar; faixas mais largas geram menos alertas.
          </p>
        </div>
      </header>

      {erro && <MensagemErro className="mt-4" mensagem={erro} aoFechar={() => setErro(null)} />}

      {form && (
        <form onSubmit={(evento) => void salvar(evento)} className="mt-4 flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {CAMPOS.map(({ campo, rotulo, ajuda, min, max, inteiro }) => (
              <CampoTexto
                key={campo}
                rotulo={rotulo}
                ajuda={`${ajuda} Entre ${min} e ${max}.`}
                type="number"
                inputMode={inteiro ? 'numeric' : 'decimal'}
                min={min}
                max={max}
                step={inteiro ? 1 : 'any'}
                value={form[campo]}
                onChange={(e) => setForm((atual) => (atual ? { ...atual, [campo]: e.target.value } : atual))}
              />
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-end gap-3">
            {sucesso && <p className="text-sm text-texto-secundario">{sucesso}</p>}
            <Botao type="button" variante="secundario" disabled={salvando || ehPadrao} onClick={() => setForm(paraFormulario(PADRAO))}>
              Restaurar padrões
            </Botao>
            <Botao type="submit" variante="primario" disabled={salvando || !valido || !sujo}>
              {salvando ? 'Salvando…' : 'Salvar tolerâncias'}
            </Botao>
          </div>
        </form>
      )}
    </PainelVidro>
  );
}
