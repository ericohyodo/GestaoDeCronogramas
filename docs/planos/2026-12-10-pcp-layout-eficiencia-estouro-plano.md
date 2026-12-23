# PCP: layout, eficiência, estouro e máquina nova — plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: superpowers:subagent-driven-development (recomendado) ou
> superpowers:executing-plans. Passos com caixas (`- [ ]`) para acompanhamento.

**Objetivo:** levar o layout para a Eng. Processo, usar a eficiência na conta de turnos do PCP, avisar a equipe
em estouro novo de 3 turnos e desabilitar no PCP as linhas de máquina em aquisição.

**Arquitetura:** um módulo puro compartilhado (`contratos/capacidade-pcp.ts`) faz a ligação linha do PCP ↔
operação da Eng. Processo, a eficiência efetiva e o estouro; o main (caso de uso `SalvarSecaoPcp`) usa-o para
decidir e avisar, e o renderer usa o mesmo módulo para mostrar. Uma migração (0066) cobre colunas novas, a
mudança dos anexos de layout e a categoria `alerta` no e-mail.

**Stack:** TypeScript, Electron (main) + Next.js (renderer), better-sqlite3, zod, Vitest.

**Spec:** `docs/planos/2026-12-10-pcp-layout-eficiencia-estouro-design.md` (ler junto).

## Restrições globais

- Versão: **0.15.0** (`package.json` + `CHANGELOG.md`).
- Migração nova **0066**; nunca editar migração existente (0001–0065).
- Limite de turnos: `TURNOS_MAXIMOS_POR_DIA = 3` (estoura quando `> 3`).
- Eficiência aceita na carga do PCP: `0 < e ≤ 150` (%); vazia = referência da Eng. Processo; referência `null`
  ou `0` = 100%.
- Turnos: `carga ÷ (pç/h × eficiência/100 × horasPorTurno × diasProdutivosMes)`.
- Comparação de nomes (operação, máquina): `trim()` + `toLocaleLowerCase('pt-BR')`.
- Tipo da notificação: `av.capacidade_estourada`; `chave` única por evento: `` `${avId}:${agora.toISOString()}` ``.
- Título: `` `${av.numero}: capacidade estourada no PCP` ``. Mensagem:
  `` `${resumoDaAv(av)} — ${itens.join('; ')}. A AV precisa de avaliação conjunta de como proceder.` `` com
  itens no formato `Centro CNC 2 — 3,4 turnos` (1 casa decimal, pt-BR).
- E-mail: categoria `alerta`, rótulo **"Alertas"**, primeira na ordem; liga/desliga com o modelo `atribuicao`.
- Textos de tela em pt-BR; seguir padrões dos componentes vizinhos (`SecaoAv`, `CaixaSemAlteracoes`, `Ajuda`).
- Comentário de propósito/parâmetros/retorno em cada função nova (padrão do projeto).
- Commits: só com autorização do Érico (pergunta na entrega do plano).

## Ajuste em relação ao spec

- §5.8 previa `ligadaAoProcesso`, `maquinaNova` e `eficienciaReferencia` no `CargaMaquinaDTO`. Como o renderer
  já recebe as operações da Eng. Processo e precisa reclassificar ao vivo (após "Trazer operações"), ele chama
  a mesma função compartilhada; esses três campos **não** entram no DTO (evita duas fontes).

## Foco de revisão (casos que os testes da tarefa dona devem pegar)

1. Máquina nova com nome em caixa/espaços diferentes entre Eng. Processo e PCP ("centro cnc 2 " vs "Centro CNC 2") → continua marcada (Tarefa 1).
2. Salvar o PCP duas vezes seguidas com o mesmo estouro → só o primeiro avisa; resolver e voltar a estourar → avisa de novo (Tarefa 4).
3. AV sem volume anual ou linha sem pç/h → nenhum estouro calculado, nenhum aviso, sem erro (Tarefa 1 e 4).
4. AV com layout "sem alterações" no PCP e sem linha em `av_secao_processo` → após a 0066, a Eng. Processo mostra a declaração (Tarefa 2).
5. Gerar AV vitrine com carga estourada → nenhuma notificação criada (Tarefa 4).

---

### Tarefa 1: módulo compartilhado de capacidade

**Arquivos:**
- Criar: `contratos/capacidade-pcp.ts`
- Modificar: `renderer/modulos/avs/capacidade.ts` (passa a usar o módulo; mantém as exportações atuais)
- Teste: `testes/unitarios/avs/capacidade-pcp.test.ts` (novo) e `testes/unitarios/avs/capacidade.test.ts`

**Interfaces (produz):**
```ts
export const TURNOS_MAXIMOS_POR_DIA = 3;
export interface ParametrosCapacidade { horasPorTurno: number; diasProdutivosMes: number }
export function normalizarNome(texto: string | null | undefined): string;
export interface OperacaoDeReferencia { descricao: string; maquina: string | null; eficiencia: number | null; investimentoMaquina: number | null }
export interface ReferenciaDoProcesso { chaves: Set<string>; maquinasNovas: Set<string>; eficiencias: Map<string, number> }
export function referenciaDoProcesso(operacoes: readonly OperacaoDeReferencia[]): ReferenciaDoProcesso;
export interface ClassificacaoDaLinha { ligadaAoProcesso: boolean; maquinaNova: boolean; eficienciaReferencia: number | null }
export function classificarLinha(linha: { operacao: string; maquina: string | null }, referencia: ReferenciaDoProcesso | null): ClassificacaoDaLinha;
export function eficienciaEfetiva(propria: number | null, referencia: number | null): number;
export function turnosPorDia(cargaMensal: number, pecasHora: number | null, eficienciaPct: number, parametros: ParametrosCapacidade): number | null;
export interface LinhaDeCarga { operacao: string; maquina: string | null; pecasHora: number | null; conversao: number | null; cargaAtual: number | null; eficiencia: number | null }
export interface Estouro { identificador: string; rotulo: string; turnos: number }
export function estourosDaCarga(linhas: readonly LinhaDeCarga[], volumeAnual: number | null, parametros: ParametrosCapacidade, referencia: ReferenciaDoProcesso | null): Estouro[];
export function estourosNovos(atuais: readonly string[], avisados: readonly string[]): string[];
```
Regras: chave da operação = `` `${normalizarNome(descricao)}|${normalizarNome(maquina)}` ``; `maquinasNovas` =
máquinas normalizadas (não vazias) com `investimentoMaquina > 0`; `eficiencias` guarda, por chave, a primeira
eficiência `> 0` na ordem recebida. `estourosDaCarga` ignora linhas de máquina nova e linhas sem dados (mesmo
critério da conta atual), identifica por máquina normalizada (ou operação normalizada sem máquina), agrupa
ficando o maior `turnos`, `rotulo` = máquina como digitada (ou operação). Turnos com item = carga atual +
volumeAnual ÷ 12 ÷ conversão (conversão `null` = 1).

- [ ] **Passo 1: testes que falham** em `capacidade-pcp.test.ts`:
  - `classificarLinha` com `{operacao:'Rosca', maquina:'centro cnc 2 '}` e referência contendo
    `{descricao:'Furação', maquina:'Centro CNC 2', eficiencia:null, investimentoMaquina:250000}` →
    `{ ligadaAoProcesso:false, maquinaNova:true, eficienciaReferencia:null }`.
  - Linha `{operacao:'Corte', maquina:'Serra'}` com referência `{Corte, Serra, eficiencia:0}` e outra `{Corte,
    Serra, eficiencia:72.5}` → `ligadaAoProcesso:true`, `eficienciaReferencia:72.5`.
  - `classificarLinha(linha, null)` → tudo falso/nulo. Linha sem máquina nunca é `maquinaNova`.
  - `eficienciaEfetiva(80, 70)===80`, `(null,70)===70`, `(null,null)===100`, `(null,0)===100`.
  - `turnosPorDia(17_600, 100, 100, {8,22})===1`; `turnosPorDia(8_800, 100, 50, {8,22})===1`; `pecasHora` 0/null → `null`.
  - `estourosDaCarga`: volume 480_000 (40_000/mês), duas linhas na máquina "Prensa" (pç/h 100, ef. 100, carga
    atual 30_000 e 20_000) → um único estouro com `identificador:'prensa'`, `rotulo:'Prensa'` e
    `turnos` `toBeCloseTo(70_000 / 17_600)` (o maior: 3,98 contra 3,41); a mesma linha numa máquina nova não
    aparece; volume `null` → `[]`.
  - `estourosNovos(['a','b'],['b'])` → `['a']`; `estourosNovos(['a'],[])` → `['a']`.
- [ ] **Passo 2:** `npx vitest run testes/unitarios/avs/capacidade-pcp.test.ts` → FAIL (módulo inexistente).
- [ ] **Passo 3:** implementar `contratos/capacidade-pcp.ts`.
- [ ] **Passo 4:** em `renderer/modulos/avs/capacidade.ts`: reexportar `TURNOS_MAXIMOS_POR_DIA` e
  `ParametrosCapacidade` do módulo; `turnosNecessarios(cargaMensal, pecasHora: string, parametros, eficienciaPct = 100)`;
  `capacidadeDaLinha(linha: { pecasHora; conversao; cargaAtual; eficiencia?: string }, volumeAnual, parametros, eficienciaReferencia: number | null = null)`
  usando `eficienciaEfetiva`; `linhaDeCargaCompleta` passa a exigir eficiência própria vazia ou `0 < e ≤ 150`.
  Acrescentar em `capacidade.test.ts`: `capacidadeDaLinha({pecasHora:'100',conversao:'1',cargaAtual:'8800',eficiencia:'50'}, null, P).turnosAtuais === 1`
  e `linhaDeCargaCompleta({..., eficiencia:'0'}) === false`.
- [ ] **Passo 5:** `npx vitest run testes/unitarios/avs` → PASS.

### Tarefa 2: migração 0066

**Arquivos:**
- Criar: `electron/nucleo/infraestrutura/banco/migracoes/0066-pcp-eficiencia-layout-alertas.ts`
- Modificar: `electron/nucleo/infraestrutura/banco/migracoes/index.ts`
- Teste: `testes/integracao/migracao-0066.test.ts`

**Interfaces (produz):** colunas `av_pcp_cargas.eficiencia REAL`, `av_secao_pcp.estouros_avisados TEXT`,
`av_secao_processo.layout_sem_alteracoes INTEGER NOT NULL DEFAULT 0`; `email_eventos_av.categoria` aceita `'alerta'`.

SQL, em ordem: os três `ALTER`; `UPDATE av_anexos SET secao = 'processo' WHERE secao = 'pcp'`;
`INSERT INTO av_secao_processo (av_id, layout_sem_alteracoes, …colunas NOT NULL sem default) SELECT … FROM av_secao_pcp WHERE layout_sem_alteracoes = 1 ON CONFLICT(av_id) DO UPDATE SET layout_sem_alteracoes = 1`
(conferir as colunas obrigatórias de `av_secao_processo` nas migrações anteriores); reconstrução de
`email_eventos_av` (nova tabela idêntica à da 0065 com `CHECK (categoria IN ('atribuicao','prazo','aprovacao','alerta'))`,
`INSERT … SELECT`, `DROP`, `ALTER TABLE … RENAME`, recriar `ux_email_eventos_av_chave` e `idx_email_eventos_av_lote`).

- [ ] **Passo 1: testes que falham** (`executarMigracoes(db, MIGRACOES.filter(m => m.versao <= 65))`, semear, depois aplicar todas):
  - anexo com `secao='pcp'` vira `'processo'`.
  - AV com `av_secao_pcp.layout_sem_alteracoes=1` e **sem** linha em `av_secao_processo` → linha criada com `layout_sem_alteracoes=1`; AV com linha existente (prazo 30) mantém o prazo e ganha a declaração.
  - evento em `email_eventos_av` preservado; inserir evento com `categoria='alerta'` funciona; índice único `(usuario_id,tipo,chave)` continua barrando duplicata.
- [ ] **Passo 2:** `npx vitest run testes/integracao/migracao-0066.test.ts` → FAIL.
- [ ] **Passo 3:** escrever a migração e registrar em `index.ts`.
- [ ] **Passo 4:** rodar o teste → PASS; `npx vitest run testes/integracao` → PASS (nada quebrou).

### Tarefa 3: layout na seção de processo (backend) e fora do PCP

**Arquivos:**
- Modificar: `electron/modulos/avs/dominio/secao-processo.ts`, `infraestrutura/repositorio-secao-processo-sqlite.ts`,
  `aplicacao/casos-de-uso/salvar-secao-processo.ts`, `obter-secao-processo.ts` (ou o mapeador que monta o DTO),
  `contratos/avs.contrato.ts`, `apresentacao/controlador-ipc-avs.ts`
- Modificar (remoção): `dominio/secao-pcp.ts`, `aplicacao/casos-de-uso/secao-pcp.ts`,
  `infraestrutura/repositorio-secao-pcp-sqlite.ts` (para de ler/gravar `layout_sem_alteracoes`; coluna fica),
  `gerar-av-vitrine.ts` (se envia `layoutSemAlteracoes` ao PCP, move para o processo)
- Teste: `testes/integracao/eng-processo-por-blocos.test.ts`, `pcp-e-complexidade.test.ts`

**Interfaces (produz):** `SecaoProcesso.layoutSemAlteracoes: boolean`; `SecaoProcessoDTO.layoutSemAlteracoes: boolean`;
`AtualizarSecaoProcessoEntrada.layoutSemAlteracoes?: boolean` (zod `z.boolean().optional()`, ausente = `false`).
`DeclaracoesPcpDTO` e `AtualizarSecaoPcpEntrada` perdem `layoutSemAlteracoes`.

- [ ] **Passo 1:** teste que falha: salvar processo com `layoutSemAlteracoes:true` e obter → `true`; salvar sem o campo → `false`.
- [ ] **Passo 2:** rodar → FAIL.
- [ ] **Passo 3:** implementar; remover o campo do PCP (domínio, caso de uso, repositório, zod, DTO).
- [ ] **Passo 4:** `npx vitest run testes/integracao` e `npm run typecheck` → PASS (o renderer quebra no
  `AbaPcp.tsx`; se o typecheck acusar só ali, segue para a Tarefa 6, que remove o uso — anotar no relatório).

### Tarefa 4: PCP com eficiência, máquina nova e aviso de estouro (backend)

**Arquivos:**
- Modificar: `electron/modulos/avs/dominio/secao-pcp.ts`, `aplicacao/casos-de-uso/secao-pcp.ts`,
  `infraestrutura/repositorio-secao-pcp-sqlite.ts`, `contratos/avs.contrato.ts`,
  `apresentacao/controlador-ipc-avs.ts`, `electron/modulos/avs/index.ts`
- Teste: `testes/integracao/pcp-e-complexidade.test.ts`, `testes/integracao/gerar-av-vitrine.test.ts`

**Interfaces:**
- Consome: Tarefa 1 (`referenciaDoProcesso`, `estourosDaCarga`, `estourosNovos`, `TURNOS_MAXIMOS_POR_DIA`);
  `RepositorioSecaoProcesso`, `RepositorioConfigCapacidade`, `Notificador`, `equipeDaAv`, `resumoDaAv`, `linkDaAv`.
- Produz:
  - `CargaMaquina.eficiencia: number | null`; `CargaMaquinaDTO.eficiencia: number | null`;
    `CargaMaquinaEntrada.eficiencia?: number | null` (zod `z.number().positive().max(150).nullish()`).
  - `SecaoPcp.estourosAvisados: string[]` (JSON; nulo/ inválido no banco = `[]`).
  - `SecaoPcpDTO.estourosAvisadosAgora: string[]` (rótulos avisados neste salvamento; `[]` no obter).
  - `validarEficienciaDaCarga(valor: number | null | undefined): number | null` em `dominio/secao-pcp.ts`
    (erro: "A eficiência deve ser maior que zero e no máximo 150%.").
  - `SalvarSecaoPcp` ganha 7º parâmetro opcional
    `extras: { processo?: RepositorioSecaoProcesso; capacidade?: RepositorioConfigCapacidade; notificador?: Notificador } = {}`
    (sem `capacidade` usa `CAPACIDADE_PADRAO`; sem `processo`, referência `null`).
  - Em `index.ts`: instância principal com os três extras; instância **sem notificador** passada ao `GerarAvVitrine`.

Fluxo do salvar (depois das validações atuais): lê a seção anterior (`estourosAvisados`), lê operações do
processo → `referenciaDoProcesso` (investimentoMaquina = `investimentos.maquina.valor`), calcula
`estourosDaCarga` com `av.volumeAnual`; `novos = estourosNovos(ids atuais, anteriores)`; grava a seção com
`estourosAvisados = ids atuais`; depois de gravar, se `novos.length > 0`, notifica `equipeDaAv(av)` exceto o
usuário, com tipo/título/mensagem/chave das Restrições globais e `link: linkDaAv(av.id)`.

- [ ] **Passo 1: testes que falham** (notificador falso que acumula chamadas; Eng. Processo salva via
  `SalvarSecaoProcesso`; volume via `AtualizarComercial`; equipe com dois usuários):
  - carga eficiência `72.5` grava e volta no obter; `0` e `151` → `ErroDeValidacao`.
  - linha estourada (ex.: volume 480_000, pç/h 100, carga atual 30_000) → 1 notificação, tipo
    `av.capacidade_estourada`, destinatários sem o autor, mensagem contendo `"Prensa — "` e `"turnos"`;
    `estourosAvisadosAgora` = `['Prensa']`.
  - salvar de novo igual → nenhuma notificação nova; reduzir a carga atual (sem estouro), salvar, voltar a
    estourar, salvar → nova notificação (chaves diferentes).
  - mesma carga, mas a Eng. Processo tem outra operação na "Prensa" com investimento em máquina → sem notificação.
  - eficiência da Eng. Processo 50% na operação ligada faz estourar uma linha que a 100% não estoura.
  - AV sem volume anual → sem notificação, sem erro.
  - `gerar-av-vitrine.test.ts`: após gerar, nenhuma notificação `av.capacidade_estourada`.
- [ ] **Passo 2:** `npx vitest run testes/integracao/pcp-e-complexidade.test.ts` → FAIL.
- [ ] **Passo 3:** implementar domínio, repositório (coluna `eficiencia`, `estouros_avisados`), DTO, zod, caso de uso e montagem.
- [ ] **Passo 4:** `npx vitest run testes/integracao` → PASS.

### Tarefa 5: categoria "Alertas" no e-mail

**Arquivos:**
- Modificar: `electron/modulos/email/aplicacao/modelos.ts`, `notificacoes-por-email.ts`
- Teste: `testes/integracao/email-notificacoes.test.ts`

**Interfaces (produz):** `AvisoDoEmail['categoria']` inclui `'alerta'`; `ROTULO_CATEGORIA.alerta = 'Alertas'`;
`ORDEM_CATEGORIA = ['alerta','aprovacao','prazo','atribuicao']`; `MODELO_DA_CATEGORIA.alerta = 'atribuicao'`;
`CATEGORIA_POR_TIPO['av.capacidade_estourada'] = { categoria: 'alerta' }`.

- [ ] **Passo 1: testes que falham:** `RegistrarEventoDeEmail` com tipo `av.capacidade_estourada` grava evento
  `categoria:'alerta'` na fila de AV; com o modelo `atribuicao` desligado não grava; `emailDeAvisos` com um
  alerta e uma atribuição → HTML/texto com "Alertas" antes de "Novas atribuições".
- [ ] **Passo 2:** rodar → FAIL. **Passo 3:** implementar. **Passo 4:** rodar → PASS.

### Tarefa 6: tela do PCP (AV)

**Arquivos:**
- Modificar: `renderer/modulos/avs/componentes/TabelaDeCargas.tsx`, `renderer/modulos/avs/componentes/AbaPcp.tsx`

**Interfaces:**
- Consome: Tarefa 1 (`referenciaDoProcesso`, `classificarLinha`, `eficienciaEfetiva`), `CargaMaquinaDTO.eficiencia`,
  `SecaoPcpDTO.estourosAvisadosAgora`.
- Produz: `LinhaCargaEditavel.eficiencia: string` (nova linha `''`); prop `referencia?: ReferenciaDoProcesso | null`
  em `TabelaDeCargas`; `TabelaDeCargas` exporta `linhaCompletaOuMaquinaNova(linha, referencia)` para o progresso.

Tela:
- Coluna **Eficiência (%)** após Pçs/hora, `type=number`, `min=0.01`, `max=150`; vazia mostra como placeholder a
  referência (ou `100`) e, abaixo, rótulo pequeno "Eng. Processo" / "100% (sem eficiência)"; referência 0 →
  rótulo de alerta "Eficiência 0 na Eng. Processo — informe aqui".
- Linha ligada: operação e máquina `readOnly` com título "Vem da Eng. Processo".
- Máquina nova: todos os inputs `disabled`, selo "Máquina nova (em aquisição)" com `Ajuda` ("A Eng. Processo
  previu a compra desta máquina para atender o item; ela fica fora da análise de carga."), Turnos "—", sem
  destaque de estouro; remover continua.
- `AbaPcp`: remove o bloco Layout e seu estado; progresso `['Carga de máquina','Custos','Observações']`;
  monta `referencia` a partir de `processo.operacoes` (recalcula a cada render); envia `eficiencia`; após
  salvar com `estourosAvisadosAgora.length > 0`, faixa de alerta: "Capacidade acima de 3 turnos em: X, Y. A
  equipe da AV foi avisada para avaliar em conjunto."

- [ ] **Passo 1:** implementar.
- [ ] **Passo 2:** `npm run typecheck` e `npm run lint` → sem erros.
- [ ] **Passo 3:** verificação no app (`npm run dev`, AV de exemplo): linha de máquina nova desabilitada;
  eficiência vazia mostra a da Eng. Processo; editar eficiência muda os turnos; salvar com estouro mostra a
  faixa e cria notificação no sino de outro membro.

### Tarefa 7: bloco Layout na Eng. Processo

**Arquivos:** Modificar `renderer/modulos/avs/componentes/AbaEngProcesso.tsx`

**Interfaces:** consome `SecaoProcessoDTO.layoutSemAlteracoes` e a entrada da Tarefa 3.

- [ ] **Passo 1:** novo `SecaoAv` entre Operações e Prazo, com `AnexosGaleria secao="processo"`, título "Layout",
  ajuda igual à atual do PCP, `CaixaSemAlteracoes`; estado `layoutSemAlteracoes` e `qtdAnexos` no
  `useAlteracoes`; progresso `['Operações','Layout','Prazo']` com `blocoOuDeclarado(qtdAnexos > 0, layoutSemAlteracoes)`;
  envia `layoutSemAlteracoes` ao salvar; `clonarDe` não copia layout.
- [ ] **Passo 2:** `npm run typecheck`, `npm run lint` → OK.
- [ ] **Passo 3:** no app: AV antiga com layout anexado no PCP mostra o anexo na Eng. Processo; anexar como
  responsável pelo Processo funciona.

### Tarefa 8: AVP (PCP e Resumo)

**Arquivos:** Modificar `renderer/modulos/avs/componentes/portfolio/AbaPcpPortfolio.tsx`, `AbaResumoPortfolio.tsx`

- [ ] **Passo 1:** `AbaPcpPortfolio`: carrega/envia `eficiencia` (referência `null` → 100%); `cargasDoItem` mantém a
  eficiência já digitada; faixa de aviso igual à da Tarefa 6. `AbaResumoPortfolio`: passa `eficiencia` da carga
  para `capacidadeDaLinha`.
- [ ] **Passo 2:** `npm run typecheck`, `npm run lint` → OK; no app, AVP com eficiência 50% dobra os turnos.

### Tarefa 9: versão, changelog e verificação final

**Arquivos:** `package.json`, `CHANGELOG.md`

- [ ] **Passo 1:** versão `0.15.0`; entrada no CHANGELOG no formato das anteriores (Layout na Eng. Processo,
  eficiência no PCP, aviso de estouro por sino/Windows/e-mail, máquina nova, migração 0066).
- [ ] **Passo 2:** `npm run typecheck && npm run lint && npm test` → tudo verde.
- [ ] **Passo 3:** relatório do que foi e do que não foi testado (e-mail real só se SMTP de dev estiver configurado).
- [ ] **Passo 4:** commit (`feat(avs): layout na Eng. Processo, eficiência e aviso de estouro no PCP (0.15.0)`) — só com autorização.
