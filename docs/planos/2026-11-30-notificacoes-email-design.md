# Notificações por e-mail — especificação

- **Data:** 30/11/2026
- **Versão alvo:** a definir (versão atual do app: 0.11.0).
- **Status:** desenho em discussão. Há perguntas abertas (seção 9) a responder antes do plano de implementação.

## 1. Objetivo

Enviar por e-mail um **relatório de controle** das pendências aos envolvidos. Os segmentos são:

1. **AV:** participantes designados por área e prazos das áreas.
2. **SD:** abertura de SD.
3. **Abertura de projeto (PRO):** cronograma criado no aceite da SD.
4. **Projetos (fases e atividades):** um único bloco com as seções **Atribuição de Atividade**, **Prazo Chegando** e **Atraso**.

Cada segmento tem um **modelo de e-mail independente**. O sistema preenche as pendências e o Administrador edita os textos.

**Critérios de sucesso:**
- Cada gatilho gera **um** relatório por destinatário, com as pendências atuais de **todos** os segmentos empilhadas.
- Nenhum e-mail sai em duplicidade, mesmo com vários PCs com o app aberto.
- O Administrador consegue editar e pré-visualizar cada modelo, ativar ou desativar cada seção, configurar o SMTP e enviar um e-mail de teste.
- Uma falha no envio não interrompe a ação do usuário e o envio é tentado de novo.
- Há histórico de envios, com status e erro.

## 2. Decisões tomadas

| Tema | Decisão |
|---|---|
| Transporte | SMTP (a empresa usa Outlook clássico) |
| Conteúdo | Relatório de controle, **sem links** para o app |
| Composição | A cada gatilho, o relatório empilha **todas** as pendências do destinatário em todos os segmentos |
| Projetos | Um bloco com três seções: Atribuição de Atividade, Prazo Chegando, Atraso |
| Edição dos modelos | Somente o perfil **administrador** |
| Modelos | Um por seção, independentes, mais um modelo geral (assunto, cabeçalho, assinatura) |
| Concorrência | Banco compartilhado e sem líder: fila de saída com reserva atômica |
| Agrupamento (teste) | Gatilhos do mesmo destinatário numa janela de **30 min** viram um único e-mail |
| Resumo fixo | Todos os dias úteis (**segunda a sexta**) às **7h00**, com todas as pendências |
| Destinatários na AV | Só o **responsável da vez** (a área da etapa atual) |
| Cópia aos gestores | Os **gestores de projeto** recebem cópia quando a AV vira SD/PRO; durante a AV, não recebem |

## 3. Contexto técnico (confirmado no código)

- O banco é SQLite compartilhado na pasta de rede (`better-sqlite3`, `journal_mode=DELETE`, `busy_timeout=5000`). A próxima migração livre é a **0059**.
- A gravação otimista usa a tabela `controle_de_versao` e lança `ErroConflitoDeEdicao`.
- As rotinas de prazo rodam a cada hora em **todos** os PCs (`electron/raiz-de-composicao.ts`). O sino evita duplicidade por `notificacoes.chave`, mas isso não impede um e-mail duplicado.
- Não há barramento de eventos. Os módulos usam o `notificador` injetado (`electron/modulos/notificacoes`).
- Dados disponíveis:
  - SD: status `aberta`, aceite, `cronogramaId`.
  - Tarefas: `responsavelId`, período, situação.
  - Responsáveis: `email`, `usuarioId`.
  - AV: `membros` por área.
  - Prazos das áreas: `av_prazos_area`.
  - Usuário: `email` e perfil.
- Os segredos são cifrados com AES-256-GCM e uma chave embutida no app, como em `configuracao-ia-sqlite.ts`. O `safeStorage` foi descartado porque o app é aberto por várias contas do Windows.

## 4. Arquitetura

```
Módulos (avs, sds, cronogramas, tarefas)
   │ gatilho: { tipo, usuarioIds, referencia }
   ▼
notificacoes ── registra gatilho ──► email_gatilhos
   │
   ├─ Compositor: para cada destinatário, consulta as FONTES DE PENDÊNCIAS
   │    de todos os segmentos, aplica os modelos e gera o relatório
   │       └─► email_saida (status 'pendente')
   │
   └─ Despachante (rotina): reserva → envia via SMTP (fora da transação) → marca
```

### 4.1 Gatilhos
- AV: membro designado para uma área; etapa da área iniciada.
- SD aberta.
- Projeto aberto (PRO criado no aceite).
- Atividade atribuída ou responsável alterado.
- Prazo chegando ou atraso: detectados pela rotina horária já existente.
  - Cada um dispara uma única vez por item, com uma chave de idempotência no mesmo padrão do sino.

### 4.2 Fontes de pendências (porta por módulo)
Cada módulo expõe `pendenciasDoUsuario(usuarioId)`, que devolve itens tipados por segmento e seção. O compositor só conhece essa porta e não acessa as tabelas de outros módulos.

### 4.3 Modelos
Tabela `email_modelos`:

| Coluna | Conteúdo |
|---|---|
| `secao` | Chave da seção |
| `titulo` | Título da seção no e-mail |
| `texto_abertura` | Texto livre antes das pendências |
| `ativo` | Liga/desliga |
| `atualizado_por`, `atualizado_em` | Auditoria |

- Seções: `geral`, `av`, `sd`, `projeto_aberto`, `projeto_atribuicao`, `projeto_prazo`, `projeto_atraso`.
- Variáveis permitidas, por lista fechada: `{{destinatario.nome}}`, `{{data}}`, `{{pendencias}}`, entre outras.
- O texto do administrador é escapado e `{{pendencias}}` vira uma tabela HTML gerada pelo sistema. Envio em HTML com alternativa em texto puro.
- Uma seção sem pendências é omitida do e-mail.

### 4.4 Fila de saída e envio
- `email_saida`: destinatário, assunto, corpo HTML e texto, status (`pendente` | `enviando` | `enviado` | `erro`), tentativas, `reservado_por`, `reservado_em`, `ultimo_erro`, `enviado_em`.
- **Reserva:** `UPDATE email_saida SET status='enviando', reservado_por=?, reservado_em=? WHERE id=? AND status='pendente'`. Só segue o PC que alterou a linha.
- O SMTP é chamado **fora** de qualquer transação, para não segurar o lock do arquivo na rede.
- Uma reserva com mais de N minutos volta a `pendente`, cobrindo o caso de um PC fechado no meio do envio.
- As tentativas crescem com espera progressiva. Depois de X tentativas, o status passa a `erro` e o item aparece no histórico.

### 4.5 Configuração
- `email_config` (chave/valor): host, porta, segurança (STARTTLS/TLS), remetente, nome do remetente, usuário e senha (cifrada), além do liga/desliga geral.
- Botão "Enviar e-mail de teste".
- Canais IPC com permissão `administracao`.

### 4.6 Dependências
- `nodemailer`, com a versão exata fixada (sem `^`).
- Aproveitar a mudança para começar a fixar as versões do `package.json`.

## 5. Telas (Administrador)

1. **Configurações → E-mail:** SMTP, teste e liga/desliga geral.
2. **Modelos de e-mail:** lista das seções. O editor mostra a pré-visualização ao lado, preenchida com pendências reais de um usuário escolhido.
3. **Histórico de envios:** filtros por status e período, com reenvio manual.

## 6. Destinatários

- O e-mail vem de `usuarios.email`. Para responsáveis de tarefa, a fonte é `responsaveis.email` (ou o usuário vinculado).
- Uma pessoa sem e-mail é ignorada e o caso fica registrado no histórico.

## 7. Segurança e LGPD

- A senha SMTP fica cifrada no banco, sem sair em logs nem na tela. Recomenda-se um relay interno sem senha ou uma conta exclusiva para envio.
- Os e-mails levam só o necessário (número, título, prazo), sem dados financeiros ou comerciais sensíveis.
- As mensagens de erro do histórico não expõem a configuração.
- Todas as operações de configuração e modelos são restritas ao administrador e auditadas.

## 8. Etapas de implementação

1. **Motor:** migração (`email_config`, `email_modelos`, `email_gatilhos`, `email_saida`), transporte SMTP, despachante, tela de configuração, teste e histórico.
2. **Compositor e modelos:** porta de fontes de pendências, editor e pré-visualização.
3. **AV.**
4. **SD.**
5. **Abertura de projeto.**
6. **Projetos:** Atribuição, Prazo Chegando, Atraso.

Cada etapa é testada (vitest) com um SMTP falso (dublê) antes de seguir.

## 9. Perguntas abertas

1. **Respondida em parte (30/11/2026):** a macro de `Plano_de_Acao_Matriz 1.xlsm` envia por **SMTP próprio da empresa** (servidor do domínio, porta 587, autenticação básica, SSL desligado, remetente genérico da empresa) via CDO. Isso confirma que o SMTP com conta de serviço funciona. Pendente:
   - Testar STARTTLS na porta 587 (a macro envia sem criptografia).
   - Usar uma conta exclusiva para o app, ou trocar a senha da conta atual: ela está gravada em texto puro no VBA da planilha.
   - Histórico anterior desta pergunta: o Exchange é **local** ou **Microsoft 365**? Existe um relay interno liberado?
   - No Microsoft 365, o SMTP AUTH com usuário e senha simples está sendo descontinuado (não verificado; confirmar com a TI).
   - A planilha de referência (`PLANO DE AÇÃO MACRO - WHIRLPOOL.xlsx`) foi verificada e **não contém macro**: o formato `.xlsx` não guarda VBA. Procurar a versão `.xlsm`/`.xlsb` original.
2. Definir quem é "gestor de projeto": o papel especial `gestor_programa` ou o perfil `gestor`?
3. Resumo das 7h00 quando nenhum PC estiver aberto: sai no primeiro acesso do dia (até que horário ainda vale enviar?).
4. Limitação aceita: sem servidor central, os e-mails só saem com algum PC aberto.
