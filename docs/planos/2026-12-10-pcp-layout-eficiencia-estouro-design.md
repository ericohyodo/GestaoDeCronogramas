# PCP: layout na Eng. Processo, eficiência, estouro de turnos e máquina nova — desenho

Data: 10/12/2026 · Versão alvo: 0.15.0 · Branch: `feat/v0-5-0`

## 1. Intenção e porquê

Quatro ajustes na análise de capacidade das AVs, todos para que cada área faça o que tem condição de fazer
e para que problemas de capacidade não passem em silêncio:

1. **Layout vai para a Eng. Processo.** Hoje o bloco "Layout da fábrica" está na aba PCP, mas o PCP não faz
   essa análise; quem tem os recursos é a Eng. Processo.
2. **Eficiência real no PCP.** A conta de turnos usa pç/h a 100%, o que subestima a ocupação. A eficiência que
   a Eng. Processo já registra (SAFER ou manual) passa a entrar na conta, com possibilidade de edição no PCP.
3. **Aviso de estouro de 3 turnos.** Se, ao salvar o PCP, uma máquina passar de 3 turnos com o item novo, a
   equipe da AV recebe aviso (sino + notificação do Windows + e-mail) de que a AV precisa de avaliação conjunta.
4. **Máquina nova não entra na análise do PCP.** Se a Eng. Processo previu compra de máquina para a operação,
   a linha fica desabilitada no PCP: a máquina está sendo comprada justamente para essa demanda.

## 2. Objetivos, não-objetivos, anti-objetivos

**Objetivos**
- Bloco **Layout** na aba Eng. Processo, com as mesmas regras de hoje (anexo OU "Sem alterações significativas").
- Coluna **Eficiência (%)** na tabela de cargas, editável, usada no cálculo de turnos.
- Aviso automático de estouro, só quando surge estouro **novo**.
- Linhas de máquina nova desabilitadas e fora da conta de estouro.
- Vale para AV e AVP (AV de Item de Portfólio), no que se aplica a cada uma (ver §5.6).

**Não-objetivos**
- Bloquear o avanço da AV quando há estouro (o aviso pede avaliação; não trava o fluxo).
- Tornar estáveis os ids das operações da Eng. Processo (caminho C, descartado).
- Mudar a conta de capacidade fora da eficiência (8 h × 22 dias continua configurável como hoje).

**Anti-objetivos** (seria falha mesmo "funcionando")
- Avisar a equipe a cada salvamento do PCP com o mesmo estouro (vira ruído e as pessoas passam a ignorar).
- A edição da eficiência no PCP alterar a Eng. Processo ou o Mapa de Custos.
- Perder anexos de layout já gravados nas AVs em andamento.

## 3. Restrições

- Migração nova para qualquer mudança de banco; nunca editar migração salva (`npm run dev` aplica na hora).
  Próxima: **0066**.
- Banco compartilhado (vários PCs, sem líder): o cálculo do estouro e o aviso ficam no **servidor (main)**,
  dentro do caso de uso de salvar, depois da gravação com controle de versão.
- Regras do PCP já fechadas com o Érico continuam: carga em peças/mês na unidade da operação; futura = volume
  anual ÷ 12 ÷ conversão; turnos com horas/turno × dias produtivos (configuráveis); limite de 3 turnos.
- E-mails de AV saem pela fila do segmento `av`, em lote de 30 min por pessoa (motor da 0.13.x).

## 4. Abordagens consideradas (escolhida: A)

| | Como o PCP reconhece a operação de máquina nova | Troca |
|---|---|---|
| **A (escolhida)** | O servidor compara cada linha do PCP (operação + máquina) com as operações **atuais** da Eng. Processo, ao abrir e ao salvar. | Sempre atual e à prova de tela; se o texto da operação/máquina mudar, a ligação se perde (mitigado: operação e máquina ficam somente leitura nas linhas ligadas). |
| B | Marca gravada na linha quando o PCP clica "Trazer operações". | Simples, mas a marca envelhece se a Eng. Processo mudar depois. |
| C | Ids estáveis nas operações da Eng. Processo e PCP apontando para eles. | Mais firme, mas reescreve o salvamento da Eng. Processo, Mapa de Custos e templates. Desproporcional. |

Escolha do Érico em 10/12/2026: **A**.

## 5. Desenho

### 5.1 Ligação linha do PCP ↔ operação da Eng. Processo (base de tudo)

- Chave de ligação: `descrição da operação` + `máquina`, comparadas sem espaços nas pontas e sem diferenciar
  maiúsculas/minúsculas. Função pura de domínio, usada no main; o renderer recebe o resultado pronto no DTO.
- Uma linha do PCP está **ligada** se existe ao menos uma operação da Eng. Processo com a mesma chave (em
  qualquer bloco/peça).
- **Máquina nova**: a máquina (nome normalizado) que tem investimento na categoria `maquina` com valor > 0 em
  **qualquer** operação da Eng. Processo. **Todas** as linhas do PCP com essa máquina ficam marcadas, mesmo as
  de outras operações sem investimento (decisão do Érico: a máquina toda está sendo comprada). Risco aceito:
  uma máquina existente com o mesmo nome também seria desabilitada. Linha sem máquina nunca é máquina nova.
- **Eficiência de referência**: a eficiência da operação correspondente na Eng. Processo (a primeira com
  valor > 0, na ordem dos blocos); `null` se não houver. A Eng. Processo e o SAFER aceitam 0: eficiência 0 é
  tratada como **sem referência** (vale 100%) e a célula mostra o alerta "Eficiência 0 na Eng. Processo —
  informe aqui".
- Linhas ligadas: **operação e máquina somente leitura** no PCP (para a ligação não se perder). Pç/h,
  conversão, carga atual e eficiência continuam editáveis. Linhas incluídas à mão pelo PCP seguem livres.

### 5.2 Eficiência no PCP (item 02)

- Nova coluna `eficiencia` (REAL, nulo) em `av_pcp_cargas` — valor **próprio do PCP**.
- **Eficiência usada na conta** = valor próprio do PCP, se preenchido; senão a de referência da Eng.
  Processo; senão 100%.
- Na tela: a célula mostra o valor próprio; vazia, mostra a referência como texto de apoio (placeholder) e um
  rótulo de origem ("Eng. Processo" / "100% — sem eficiência"). Apagar o valor próprio volta para a referência.
- Assim a eficiência acompanha automaticamente as atualizações do SAFER feitas na Eng. Processo, e a edição
  no PCP não toca a Eng. Processo nem o Mapa de Custos.
- Validação: mesma da Eng. Processo (0 < eficiência ≤ 150%). Zero não é aceito na carga (dividiria por zero).
- Conta: `turnos = carga ÷ (pç/h × eficiência/100 × horas por turno × dias produtivos)`.
- Eficiência **não** é obrigatória para a linha estar completa (sempre há valor efetivo).

### 5.3 Estouro de 3 turnos e aviso (item 03)

- No `SalvarSecaoPcp`, depois de gravar: calcula, para cada linha **não** marcada como máquina nova, os
  turnos com o item (carga atual + futura) com a eficiência efetiva. Estoura se `> 3`.
- A conta continua **por linha**, como hoje (não soma linhas da mesma máquina: a carga atual é da máquina e
  seria contada duas vezes).
- Identificador do estouro: a máquina normalizada (ou a operação, quando a linha não tem máquina). Várias
  linhas da mesma máquina estourando viram um só item, com o **maior** número de turnos na mensagem.
- AVs em andamento: `estouros_avisados` nulo vale lista vazia; o primeiro salvamento depois da atualização
  **avisa normalmente** se houver estouro (decisão do Érico). Só AVs cujo PCP for salvo de novo são afetadas.
- Nova coluna `estouros_avisados` (TEXT com JSON de identificadores) em `av_secao_pcp`.
  - **Novos** = estouros atuais que não estão em `estouros_avisados`.
  - Se houver novos: notifica e grava em `estouros_avisados` o conjunto **atual** (assim, um estouro resolvido
    sai da lista e, se voltar, avisa de novo).
  - Sem novos: só atualiza a lista com o conjunto atual, sem aviso.
- Destinatários: toda a equipe da AV (`equipeDaAv`), exceto quem salvou (padrão do app).
- `chave` da notificação **única por evento** (ex.: `{avId}:{instante ISO}`): o sino e a fila de e-mail
  descartam repetições de mesmo tipo + chave, e um estouro que volta precisa avisar de novo.
- `GerarAvVitrine` (AV de demonstração) também chama `SalvarSecaoPcp`: nesse caminho o aviso **não** é
  disparado (opção na entrada do caso de uso ou notificador nulo na montagem).
- Notificação: tipo `av.capacidade_estourada`; título `AV {número}: capacidade estourada no PCP`; mensagem com
  cliente · descrição e a lista "máquina — X,X turnos" e o pedido de avaliação conjunta; link para a AV.
  O sino já dispara a notificação do Windows (push) para qualquer notificação.
- E-mail: `av.capacidade_estourada` entra em `CATEGORIA_POR_TIPO` com uma categoria nova **`alerta`**; o e-mail
  de avisos ganha a seção **"Alertas"**, primeira na ordem (antes de Aprovação). Liga/desliga junto com o
  modelo "atribuição" (como a aprovação). Sai no lote de 30 min do segmento AV.
- A tela do PCP continua destacando o estouro como hoje; ao salvar com estouro novo, mostra uma faixa
  informando que a equipe foi avisada.

### 5.4 Máquina nova (item 04)

- Linha marcada como máquina nova: todos os campos desabilitados (o botão remover continua, como em qualquer
  linha), selo "Máquina nova (em aquisição)" com ajuda explicando que a Eng. Processo previu compra, coluna
  Turnos mostra "—".
- AVs antigas com investimentos só no "formato anterior" (por categoria, sem ligação com operação) não geram
  marca de máquina nova; o PCP pode remover a linha à mão se for o caso.
- Conta como **completa** para o progresso do bloco Carga de máquina (não exige carga atual).
- Fica fora do cálculo de estouro (§5.3). O servidor reaplica a marca no salvamento; valores enviados para
  essas linhas são gravados como vieram (não há razão para apagá-los), mas não entram em nenhuma conta.

### 5.5 Layout na Eng. Processo (item 01)

- Aba Eng. Processo: novo bloco **Layout** entre "Sequência de operações" e "Prazo". Progresso:
  `['Operações', 'Layout', 'Prazo']`. Mesmo componente de hoje (`AnexosGaleria` + `CaixaSemAlteracoes`), agora
  com `secao="processo"`; texto de ajuda igual.
- Nova coluna `layout_sem_alteracoes` em `av_secao_processo`; entra no DTO/entrada da seção de processo.
- Aba PCP: sai o bloco de layout. Progresso: `['Carga de máquina', 'Custos', 'Observações']`.
  `layoutSemAlteracoes` sai do contrato do PCP (a coluna antiga em `av_secao_pcp` fica no banco, sem uso).
- **Migração 0066** (dados): `UPDATE av_anexos SET secao = 'processo' WHERE secao = 'pcp'` e copia
  `av_secao_pcp.layout_sem_alteracoes` para `av_secao_processo` (criando a linha da seção de processo quando
  não existir). Hoje o único uso de anexos com `secao = 'pcp'` é o layout.
- Permissão de anexar passa a ser de quem responde pela Eng. Processo (já é o que `exigirEdicaoDaArea` faz com
  `secao = 'processo'`).

### 5.6 AVP (AV de Item de Portfólio)

- A AVP não tem bloco de layout nem investimentos por operação (as operações vêm do item de portfólio).
- Aplica-se: coluna Eficiência (sem referência — vazia vale 100%), cálculo de turnos com eficiência e aviso de
  estouro novo.
- Não se aplica: layout e máquina nova.
- `AbaResumoPortfolio.tsx` também calcula turnos e destaca estouro: passa a usar a eficiência, para não
  divergir da aba PCP.

### 5.7 Banco — migração 0066 (uma só)

- `ALTER TABLE av_pcp_cargas ADD COLUMN eficiencia REAL`
- `ALTER TABLE av_secao_pcp ADD COLUMN estouros_avisados TEXT`
- `ALTER TABLE av_secao_processo ADD COLUMN layout_sem_alteracoes INTEGER NOT NULL DEFAULT 0`
- Movimentação de dados do layout (§5.5).
- **Reconstrução de `email_eventos_av`**: a tabela tem `CHECK (categoria IN ('atribuicao','prazo','aprovacao'))`
  (0065) e o SQLite não altera CHECK. Criar a nova com `'alerta'` incluído, copiar os dados, apagar a antiga,
  renomear e recriar `ux_email_eventos_av_chave` e `idx_email_eventos_av_lote`. `email_eventos_projetos` fica
  como está (alerta é só de AV).

### 5.8 Contratos

- `CargaMaquinaDTO` / `CargaMaquinaEntrada`: `eficiencia: number | null`.
- `CargaMaquinaDTO` (só saída): `ligadaAoProcesso: boolean`, `maquinaNova: boolean`,
  `eficienciaReferencia: number | null`.
- `SecaoPcpDTO`: sai `layoutSemAlteracoes`; entra `estourosAvisadosAgora: string[]` (preenchido só na resposta
  do salvamento que gerou aviso, para a faixa da tela).
- Seção de processo (DTO e entrada): `layoutSemAlteracoes: boolean`.
- Como a tela precisa marcar linhas antes de salvar (ex.: logo após "Trazer operações"), o renderer também
  recebe as operações da Eng. Processo (já recebe hoje) e usa **a mesma função de ligação** — ela fica em
  local compartilhado entre main e renderer (definir no plano: `contratos/` ou módulo puro equivalente).

## 6. Decisões do Érico (10/12/2026)

- Eficiência entra no cálculo de turnos; edição no PCP vale só para o PCP.
- Aviso só em estouro novo.
- Vale para AV e AVP.
- Migrar os anexos e a declaração de layout de todas as AVs existentes para a Eng. Processo.
- Caminho A para a ligação PCP ↔ Eng. Processo.
- Máquina nova vale para a máquina toda (todas as linhas com aquela máquina).
- Primeiro salvamento do PCP após a atualização avisa normalmente se houver estouro.

## 7. Decisões minhas (para conferência)

- Chave de ligação operação + máquina, sem diferenciar maiúsculas e sem espaços nas pontas.
- Operação e máquina somente leitura nas linhas ligadas.
- Eficiência vazia no PCP = referência da Eng. Processo; sem referência = 100%. Zero não aceito.
- Destinatários do aviso: equipe da AV menos quem salvou.
- Categoria de e-mail nova "Alertas", primeira seção, ligada ao modelo de atribuição.
- Estouro resolvido sai da lista de avisados; se voltar, avisa de novo (chave de notificação única por evento).
- Conta de turnos continua por linha; na mensagem, o maior valor por máquina.
- Eficiência de referência 0 = sem referência (100%) com alerta na célula.
- AV vitrine não dispara aviso de estouro.
- Investimentos do formato anterior não marcam máquina nova.
- Resumo da AVP usa a mesma conta com eficiência.

## 8. Fica para quem implementar

- Onde colocar a função pura compartilhada (ligação, eficiência efetiva, turnos) sem duplicar
  `renderer/modulos/avs/capacidade.ts`.
- Textos finais de ajuda e da faixa de aviso.
- Testes: domínio (ligação, eficiência efetiva, estouro novo vs. repetido), caso de uso de salvar PCP com
  notificador falso, migração 0066 com dados de layout, e e-mail com a seção Alertas.
- Patch notes / CHANGELOG da 0.15.0.
