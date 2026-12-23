# IA nas AVs: verificação por similares, sugestões e revisão

**Data:** 10/12/2026 · **App:** 0.15.0 (branch `feat/v0-5-0`) · **Abordagem escolhida:** A (regras + IA)

## Contexto

O Érico quer usar IA nas AVs para duas coisas:
- **autocompletar** o preenchimento;
- **apontar inconsistências**, comparando a AV com AVs de produtos parecidos.

Motivos citados por ele: erros no Processo (pç/h, máquina, eficiência), custos destoantes, itens esquecidos e tempo de preenchimento. Isso vale para as quatro seções: Eng. Produto/Estrutura, Eng. Processo, PCP e Mapa de Custo.

O que muda o desenho:
- **RAG vetorial está fora.** São menos de 100 AVs em produção, a Anthropic não oferece embeddings e o SQLite fica numa pasta de rede sem WAL. A "base de consulta" será uma **busca estruturada de similares**: pontuação por campos, palavras em comum e as folhas de processo do SAFER. Tudo o que for relevante cabe inteiro no contexto da IA.
- **Números são verificados por regras (código), não pela IA.** É grátis, reproduzível, funciona sem chave de API e roda ao vivo na tela. A IA entra para **sugerir** conteúdo e para **revisar e explicar**.
- **O módulo `electron/modulos/ia` já existe** e é reaproveitado: chave cifrada, modelo por escopo (`'avs'`), `ModeloClaude.gerar()` com `betaZodOutputFormat`, fallback e tradução de erros. Este design **substitui a Fase 2** de `docs/planos/plano-funcoes-ia.md`.

Decisões do Érico nesta conversa:
1. Caminho A.
2. Um alerta aberto **exige justificativa** ("ignorar com motivo") para avançar a etapa, e fica registrado.
3. Campos novos **Material principal** e **Processo principal**.
4. As quatro seções entram.

## Ajustes após a releitura do projeto (0.15.0, ainda sem commit)

A outra implementação mudou partes que este plano usa. Os ajustes já estão aplicados nas seções abaixo.

| O que mudou | Ajuste no plano |
|---|---|
| Migrações 0067 (eficiência padrão) e 0068 (aceite do desenho) já existem | As nossas passam a ser **0069, 0070 e 0071** |
| SAFER passou a trazer as **pç/h padrão por máquina** (`intProducaoHoraPadrao`, a 100%) em `LeitorSafer.maquinas()` / `ObterEficienciasDasMaquinas` | Nova referência para a regra P1: pç/h da operação **acima** do padrão da máquina gera alerta de atenção. Abaixo não alerta, porque depende da peça |
| **Eficiência padrão de 65%** com origem `padrao` quando o SAFER não tem valor robusto | P2 só compara com o SAFER as origens `manual` e `safer`. Origem `padrao` gera alerta **info** ("sem eficiência robusta no SAFER"). Eficiências `padrao` ficam fora das estatísticas dos similares |
| **Máquina em aquisição** (investimento em "Máquina") e regras puras em `contratos/capacidade-pcp.ts` (`referenciaDoProcesso`, `classificarLinha`, `eficienciaEfetiva`) | As regras do PCP e a P5 **reaproveitam essas funções** e ignoram máquinas em aquisição |
| A eficiência editada no PCP "vale só para o PCP" (é uma diferença proposital) | K2 compara só pç/h. Eficiência do PCP diferente da do Processo vira no máximo **info** |
| **Aviso de estouro de 3 turnos** (sino e e-mail) | **Decisão do Érico:** o estouro vira alerta de **atenção** no painel e **exige justificativa** para sair do PCP, registrando a decisão da avaliação conjunta. O aviso por sino/e-mail continua como está |
| **Layout** passou para a Eng. Processo (anexo ou "sem alterações") | Nova regra P6 (info): layout não declarado |
| "Puxar dados da máquina" na Eng. Processo | "Sugerir com IA" **não inventa eficiência**: depois da sugestão, o app resolve a eficiência pelo mesmo caminho (SAFER ou padrão 65% com o selo PADRÃO) |
| Aceite do desenho na Eng. Produto | Nenhuma regra nova: ele já trava o avanço pela proposta. Os selects de material e processo ficam no bloco de complexidade e itens similares da `AbaEngProduto.tsx` |

**Pré-requisito:** commitar a 0.15.0 inteira antes de começar. Isso inclui as migrações 0066 a 0068, `AceiteDoDesenho.tsx` e os testes novos.

## Ajustes da execução da 0.16.0

- As regras ficaram em `electron/modulos/avs/aplicacao/verificacoes/` (não em `dominio/`): dependem de tipos dos
  contratos (`capacidade-pcp.ts`), que a camada de domínio não pode importar.
- **P6 (layout) e E1 (estrutura sem embalagem) retiradas:** a aba Processo já mostra o progresso do bloco Layout,
  e a embalagem já é pendência obrigatória para liberar o Produto; repetir viraria ruído. A parte "nó com
  quantidade zero" da E1 ficou como E4 (atenção, fora a embalagem).
- **P3** usa a presença mínima configurável (60%) por máquina; **P5** ignora máquina em aquisição; **C4** só roda
  com o mínimo de referências.
- **Trava no servidor sem SAFER:** o avanço roda em transação (`BEGIN IMMEDIATE`) no banco da rede, e o SAFER leva
  segundos. Por isso a trava do servidor não consulta o SAFER: P1b e P2 de atenção são cobradas pela verificação da
  tela antes de liberar. Geradores de exemplo e o declínio não passam pela trava.
- Os similares de cada seção só contam AVs que já passaram da etapa dessa seção **e têm a seção gravada** (AVPs e
  AVs antigas sem a seção não ocupam vaga); a justificativa vale para a chave e a assinatura (valores da própria AV).
- Alertas de ausência (K1, C1, P3) têm assinatura fixa: lançar outra carga, material ou máquina não derruba a
  justificativa. Chaves e assinaturas longas viram um resumo (hash) para caber no canal de justificativa.
- **Migração 0071** passou a ser o registro das justificativas (seção e texto do alerta), lido pelo Resumo e pelo
  Histórico sem rodar as regras. O registro de uso da IA (0.17.0) passa para a **0072**.

## Objetivos, não objetivos e antiobjetivos

- **Objetivos:** pegar erros antes de a AV avançar; reduzir digitação nas operações, estrutura e custos; cada sugestão e cada alerta mostra a origem ("AV 26-012", "SAFER").
- **Não objetivos (por ora):** embeddings e vetores; teto de gasto com bloqueio; sugestão automática sem clique; IA gravando direto no banco.
- **Antiobjetivos** (falharia mesmo funcionando):
  - alertas demais ou falsos, que viram ruído e ensinam a justificar sem ler;
  - a IA sobrescrever um campo preenchido;
  - números inventados pela IA passarem sem verificação.

## Arquitetura (três camadas)

```
[Similares] ──► [Verificações por regra] ──► painel + bloqueio com justificativa
     │                                          ▲
     └──────────► [IA: Sugerir / Revisar] ──────┘ (sugestões passam pelas mesmas regras)
```

### 1. Busca de AVs similares (módulo `avs`, sem IA)

- **Caso de uso novo:** `BuscarAvsSimilares` em `electron/modulos/avs/aplicacao/casos-de-uso/avs-similares.ts`.
- **Pontuação** (função pura em `dominio/similaridade.ts`):

  | Critério | Peso |
  |---|---|
  | código na lista "itens similares" (`av_secao_produto.itens_similares`) ou mesmo `item_portfolio_id` | +5 |
  | mesma família | +3 |
  | mesmo processo principal | +3 |
  | mesmo material | +2 |
  | mesma linha | +1 |
  | mesmo cliente | +1 |
  | mesmo programa | +1 |
  | palavras em comum (descrição e escopo, normalizadas e sem acento, Jaccard) | até +2 |

  Sem FTS5: com menos de 100 AVs, a comparação em memória basta e não exige migração nem tabela virtual no banco da rede.
- **Candidatas:** só AVs que **já passaram da etapa** da seção comparada e têm dados nela. Entram também as declinadas, porque o processo delas continua valendo. Ficam fora a própria AV e as `[Exemplo]`.
- **Resultado:** as 5 melhores, cada uma com `motivos[]` (ex.: "mesma família", "item similar indicado") para o selo de origem.
- **SAFER:** quando a AV tem código Ferkoda/cliente ou itens similares com código, o roteiro vem por `CarregarRoteiroSafer`, que já existe e tem cache (`casos-de-uso/safer.ts:277`). O SAFER é referência de pç/h e de eficiência de custo.

### 2. Verificações por regra (módulo `avs`, sem IA)

- **Onde ficam:** funções puras em `electron/modulos/avs/dominio/verificacoes/` (`processo.ts`, `custo.ts`, `produto.ts`, `pcp.ts`, `tipos.ts`).
- **Entrada:** retrato da AV, similares, roteiro do SAFER e tolerâncias.
- **Saída:** `Alerta { chave, secao, regra, gravidade: 'atencao'|'info', mensagem, alvo, referencias[], assinatura }`.
  - `chave` é estável: regra + alvo, por exemplo `P1:op:<id>`.
  - `assinatura` é a impressão dos valores medidos. Se o valor mudar, a justificativa antiga deixa de valer.

**Regras da primeira entrega:**

| Seção | Regra | Gravidade |
|---|---|---|
| Processo | P1a pç/h fora da faixa da mediana dos similares para a mesma máquina/operação (tolerância padrão ±40%) | atenção |
| | P1b pç/h acima das pç/h padrão da máquina no SAFER (padrão a 100%) | atenção |
| | P2 eficiência `manual` difere da eficiência de custo do SAFER (> 10 p.p.) · eficiência `padrao` (65%) → info | atenção / info |
| | P3 operação presente em ≥ 60% dos similares (com pelo menos 3) e ausente nesta AV | atenção |
| | P4 peça da Estrutura sem bloco de operações · operação sem máquina ou pç/h zero | atenção |
| | P5 máquina nunca usada nessa família no histórico (exceto máquina em aquisição) | info |
| | P6 layout não declarado (nem anexo nem "sem alterações") | info |
| Custo | C1 matéria-prima da Estrutura sem linha de material no custo | atenção |
| | C2 pç/h ou operadores no custo diferente do valor na Eng. Processo para a mesma operação | atenção |
| | C3 custo unitário de material destoa do catálogo ou dos similares (mesmo código/descrição, ±25%) | atenção |
| | C4 taxas MOD/MOI/GGF diferentes das do catálogo de máquinas | info |
| | C5 custo total por peça fora da faixa da família (±50%, com pelo menos 3 similares) | atenção |
| Produto | E1 estrutura sem embalagem · nó com quantidade zero | atenção |
| | E2 componente ou insumo presente na maioria dos similares e ausente aqui | info |
| | E3 campos de riscos ou premissas vazios | info |
| PCP | K1 operação do Processo sem carga no PCP (exceto máquina em aquisição) · K2 pç/h do PCP diferente da do Processo | atenção |
| | K3 eficiência própria do PCP diferente da do Processo (diferença permitida, só informa) | info |
| | K4 estouro de 3 turnos: usa `estourosDaCarga` de `contratos/capacidade-pcp.ts`, sem recalcular. Exige justificativa (decisão do Érico) | atenção |
| | K5 eficiência 0 lançada na Eng. Processo (`eficienciaReferenciaZerada`) | atenção |

- Regras estatísticas (P1, P3, C5, E2) só rodam com pelo menos 3 referências. Com menos, o painel mostra "Comparado com N AV(s): referência insuficiente".
- **Tolerâncias** configuráveis pelo administrador em Configurações das AVs. Ficam na tabela `av_verificacao_config` (chave/valor) com os padrões acima.
- **Caso de uso** `VerificarAv { avId, secao? }`: monta o retrato, chama `BuscarAvsSimilares` e as regras, e marca cada alerta como `justificado` (com motivo) ou aberto.
- **IPC** `avs:verificar` (permissão `leitura`). O renderer chama ao abrir a aba e depois de salvar.

### 3. Justificativa obrigatória para avançar

- **Tabela** `av_alertas_justificados (av_id, chave, assinatura, motivo, usuario_id, data)`.
- **Caso de uso** `JustificarAlertas { avId, itens[{chave, assinatura, motivo}] }`. Exige `exigirEdicaoDaArea` da seção. O motivo tem de 5 a 500 caracteres.
- **`AvancarEtapa`** (`aplicacao/casos-de-uso/avancar-etapa.ts`) ganha a dependência opcional `verificador`.
  - Antes de `moverParaEtapa`, calcula os alertas de gravidade **atenção** da área da etapa atual.
  - Se houver algum sem justificativa válida (mesma chave **e** mesma assinatura), lança `ErroDeDominio('ALERTAS_SEM_JUSTIFICATIVA', ...)` com a lista.
  - Alertas **info** nunca bloqueiam. Vale para AV e AVP.
- **Tela:** ao receber esse erro, o botão de avançar abre o modal "Alertas abertos", com um campo de motivo por alerta e o botão "Justificar e enviar". O modal chama `JustificarAlertas` e depois `AvancarEtapa`.
- **Visibilidade:** a aba Resumo e o Histórico mostram "Alertas justificados" (quem, quando, motivo) para o gestor.
- Sem justificativa em massa ("justificar todos com o mesmo texto") de propósito, para não virar ruído.

### 4. IA: "Sugerir com IA" (módulo `ia`)

- **Caso de uso** `SugerirSecaoAv { avId, secao: 'produto'|'processo'|'custo' }` em `electron/modulos/ia/aplicacao/casos-de-uso-sugestoes-av.ts`.
- **Porta nova** `ConsultaParaSugestoesAv` em `ia/aplicacao/portas.ts`, ligada em `electron/raiz-de-composicao.ts` aos casos de uso do módulo `avs`. Entrega:
  - a seção atual;
  - o Comercial resumido, **sem contatos** (minimização LGPD);
  - as 5 similares com a mesma seção;
  - o roteiro do SAFER;
  - os catálogos (`ObterCatalogoCusto`: máquinas, operações, materiais e taxas).
- **Permissão:** a porta `AutorizacaoDeSecaoAv` usa o `exigirEdicaoDaArea` do módulo `avs`. No IPC a permissão é `leitura`, e a regra é checada por dentro.
- **Saída estruturada** com zod e limites de tamanho, novos esquemas em `ia/infraestrutura/instrucoes-sugestoes-av.ts`. Cada item traz `origem` (número da AV, `safer` ou `ia`) e `justificativa` curta.
  - Processo: `blocos[{peca, operacoes[{descricao, maquina, setor, qtdeOperadores, pecasHora, investimentos?}]}]`. **Sem eficiência:** depois de receber a sugestão, o app a resolve com `ObterEficienciasDasMaquinas` (SAFER ou padrão de 65% com o selo PADRÃO), como faz o botão "Puxar dados da máquina".
  - Produto: textos (escopo, riscos, premissas, recursos, restrições) e nós da estrutura.
  - Custo: materiais e linhas de processo.
  - PCP: **sem IA**. As cargas são derivadas das operações; se ainda não existir, entra um botão determinístico "Gerar cargas a partir das operações". Confirmar no código de `AbaPcp.tsx` e `TabelaDeCargas.tsx`.
- **Chamada:** `ModeloClaude` ganha o método `sugerirSecao()`, que reaproveita o `gerar()` protegido (fallback `'default'` já presente). Usa o modelo do escopo `'avs'` (padrão `claude-opus-5-5`), `effort` explícito `medium` e prompt caching no system.
- **Tela:** a sugestão volta para o renderer, que **só preenche campos e linhas vazios**. A mesclagem é uma função pura nova em `renderer/modulos/avs/sugestoes/mesclar.ts`.
  - Linhas sugeridas ficam com borda tracejada e o selo "baseado na AV 26-012".
  - Cada linha tem Aceitar/Descartar, e há "Aceitar todas".
  - Nada é gravado até "Salvar", como no `ClonarDeAv.tsx`.
  - Depois de aceitar, a verificação roda de novo: um número inventado que fuja da faixa aparece como alerta.
- **Botão** "Sugerir com IA" nas barras das abas Produto, Processo e Custo, ao lado de `BarraDeTemplates`/`ClonarDeAv`. Só aparece se a IA estiver configurada.

### 5. IA: "Revisar com IA" (módulo `ia`)

- **Caso de uso** `RevisarAvComIa { avId, secao }`. Recebe a seção, as similares e **os alertas das regras**, e devolve `observacoes[{alvo, texto, gravidade}]`:
  - explica os alertas;
  - aponta incoerências que regra não pega, como um escopo que cita solda sem nenhuma operação de solda, ou riscos que contradizem premissas.
- Aparece no mesmo painel de verificação, na seção "Observações da IA". **Não bloqueia nem exige justificativa**, porque não é determinística. Também não é gravada: gerar de novo é barato.
- `effort` `high`.

### 6. Registro de uso da IA (mínimo da antiga Fase 0)

- Tabela `ia_uso (id, data, usuario_id, funcao, modelo, tokens_entrada, tokens_cache_leitura, tokens_cache_escrita, tokens_saida, custo_estimado_usd)`. **Sem conteúdo.** É gravada em `ModeloClaude` a partir de `response.usage`, por uma porta `RegistroDeUsoIa`.
- Configurações da IA mostram o gasto do mês por função.
- O teto com bloqueio fica fora, como não objetivo.
- Estimativa: cerca de US$ 0,10 a 0,20 por sugestão no Opus 5.5 ($4/$20 por MTok). Com cerca de 100 chamadas por mês, dá US$ 10 a 20 por mês.

## Campos novos: Material e Processo principal

- **Onde:** colunas `material_principal` e `processo_principal` em `av_secao_produto`, preenchidas pela Eng. Produto, que conhece o material.
- **Listas fixas** em `contratos/avs.contrato.ts`, no mesmo padrão de família e linha, com "Outros".
  - Material: Aço carbono, Aço inox, Alumínio, Latão/Cobre, Ferro fundido, Zamac, Plástico, Outros.
  - Processo: Estampagem, Repuxo/Embutimento, Usinagem, Conformação de tubo, Soldagem, Fundição, Injeção plástica, Montagem, Outros.
- `SalvarSecaoProduto`, o mapeador e o DTO passam a carregar os dois campos. Na tela, são dois selects na `AbaEngProduto.tsx`.

## Migrações (novas, nenhuma existente é alterada)

Ver [[migracoes-nunca-editar]].

| Migração | Conteúdo |
|---|---|
| `0069-av-material-processo-principal` | 2 colunas em `av_secao_produto` |
| `0070-av-verificacoes` | `av_verificacao_config` com os padrões e `av_alertas_justificados` |
| `0071-ia-uso` | `ia_uso` |

Confirmar antes de criar: se outra migração entrar antes, a numeração sobe.

Todas são registradas em `electron/nucleo/infraestrutura/banco/migracoes/index.ts`.

## Entregas e versões (Patch Notes no `CHANGELOG.md`)

**Pré-requisito:** commitar antes a 0.15.0 que está no working tree (migrações 0066 a 0068 e o restante).

| Versão | Conteúdo |
|---|---|
| **0.16.0** | Campos novos · busca de similares · verificações das 4 seções · painel de verificação por aba · justificativa obrigatória no avanço · tolerâncias nas Configurações |
| **0.17.0** | "Sugerir com IA" (Produto, Processo, Custo) · `ia_uso` · botão determinístico de cargas no PCP, se faltar |
| **0.18.0** | "Revisar com IA" |

Cada versão é testada pelo Érico antes da seguinte.

## Arquivos principais

**Módulo `avs`:**
- novos: `dominio/similaridade.ts`, `dominio/verificacoes/*`, `aplicacao/casos-de-uso/avs-similares.ts`, `verificar-av.ts`, `justificar-alertas.ts`, `infraestrutura/repositorio-verificacoes-sqlite.ts`;
- editados: `avancar-etapa.ts`, `salvar-secao-produto.ts`, `index.ts` (composição), `apresentacao/controlador-ipc-avs.ts`.

**Contratos:**
- `contratos/avs.contrato.ts`: `AlertaDTO`, `VerificacaoAvDTO`, listas de material e processo;
- `contratos/ia.contrato.ts`: DTOs de sugestão e revisão;
- `contratos/canais.ts`, `contratos/api-desktop.ts`, `electron/preload.ts`.

**Módulo `ia`:**
- `aplicacao/casos-de-uso-sugestoes-av.ts`, `aplicacao/portas.ts`, `infraestrutura/modelo-claude.ts`, `infraestrutura/instrucoes-sugestoes-av.ts`, `apresentacao/controlador-ipc-ia.ts`, `index.ts`;
- composição em `electron/raiz-de-composicao.ts`.

**Renderer:**
- novos: `componentes/PainelDeVerificacao.tsx`, `ModalAlertasAbertos.tsx`, `BotaoSugerirComIa.tsx`, `sugestoes/mesclar.ts`;
- editados: abas `AbaEngProduto.tsx`, `AbaEngProcesso.tsx`, `AbaMapaCusto.tsx`, `AbaPcp.tsx`, `AbaResumo.tsx`, `HistoricoPanel.tsx`, `TabelaDeOperacoes.tsx` (selo e borda), Configurações das AVs.
- Antes de mexer no renderer: ler `node_modules/next/dist/docs/` (`renderer/AGENTS.md`). Seguir a identidade visual da FERKODA já usada nas abas.

**Reaproveitar:**
- `CarregarRoteiroSafer` e `ObterEficienciasDasMaquinas` (`casos-de-uso/safer.ts`, agora com as pç/h padrão e a eficiência padrão);
- `contratos/capacidade-pcp.ts`: `referenciaDoProcesso`, `classificarLinha`, `eficienciaEfetiva`, `estourosDaCarga`, `normalizarNome`, `EFICIENCIA_PADRAO`;
- `ObterCatalogoCusto`;
- `ModeloClaude.gerar()`, `modeloEChave(deps, 'avs')`, `ErroNaIa`;
- o padrão "preenche o formulário, grava ao salvar" do `ClonarDeAv.tsx`;
- `exigirEdicaoDaArea` (`aplicacao/autorizacao`).

## Segurança

- **IA só propõe;** a gravação passa pelos mesmos casos de uso e validações da tela.
- **Textos das AVs são dados:** ficam delimitados no prompt como JSON; a saída é validada por zod com limites.
- **Contatos fora** do contexto da IA. A chave continua cifrada no banco, como hoje.
- O IPC confere permissão e área no processo principal. O renderer só esconde botões.
- **Não verificado:**
  - se o `@anthropic-ai/sdk` 0.128.0 aceita `effort: 'medium'` com `betaZodOutputFormat` no Opus 5.5. Confirmar no início da 0.17.0;
  - se a rede da FERKODA exige proxy. O `fetch` do Node não usa o proxy do sistema; isso já vale para a IA atual.

## Verificação

**Testes unitários** (`testes/unitarios/avs/`), com `npx vitest run`:
- `similaridade.test.ts`: pesos, motivos, exclusão da própria AV e de `[Exemplo]`;
- `verificacoes-*.test.ts`: cada regra com casos dentro e fora da faixa e com menos de 3 referências;
- `mesclar.test.ts`: nunca sobrescreve campo preenchido.

**Testes de integração** (`testes/integracao/`, SQLite `:memory:`):
- `verificacao-av.test.ts`: `VerificarAv` com similares reais;
- `AvancarEtapa` bloqueia com alerta aberto, libera com justificativa e volta a bloquear quando a assinatura muda; alerta info não bloqueia; sem permissão da área, `JustificarAlertas` é recusado;
- `migracao-0069/0070/0071.test.ts`;
- K4: AV com estouro não sai do PCP sem justificativa; máquina em aquisição não gera K1 nem K4; eficiência `padrao` gera só info;
- IA: `SugerirSecaoAv` e `RevisarAvComIa` com `ModeloDeAnalise` falso. Conferir que o contexto não traz contatos, que só vêm até 5 similares e que `ia_uso` é gravado.

**Checagens gerais:** `npm run lint` (fronteiras entre módulos) e `npm run typecheck`, se houver o script.

**Teste manual no app** (`npm run dev`):
- gerar AVs de exemplo ou de vitrine;
- criar uma AV da mesma família com pç/h distorcido;
- ver o alerta no painel e tentar avançar (deve abrir o modal);
- justificar, avançar e conferir no Resumo e no Histórico;
- com chave configurada: "Sugerir com IA" na aba Processo de uma AV vazia, aceitar as linhas, salvar e ver as verificações de novo.

## Decisões tomadas por mim (para o Érico conferir)

1. Sem FTS5 nem vetores: comparação em memória, por ser menos de 100 AVs.
2. Material e processo principal na Eng. Produto, com as listas acima (ajustáveis).
3. Pesos de similaridade, tolerâncias padrão (±40% pç/h, 10 p.p. eficiência, ±25% material, ±50% custo total) e o mínimo de 3 referências.
4. Só alertas de gravidade "atenção" bloqueiam; "info" e as observações da IA nunca bloqueiam.
5. A justificativa vale para a chave e a assinatura: se o valor muda, é preciso justificar de novo.
6. PCP sem IA (derivado das operações), só com verificações.
7. O registro de uso da IA entra; o teto com bloqueio fica para depois.
8. Modelo: o configurado no escopo AVs (Opus 5.5), com effort `medium` para sugerir e `high` para revisar.
