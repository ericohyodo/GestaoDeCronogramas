# Patch Notes — Gestão de Novos Desenvolvimentos (AV-SD-PRO)

## 0.25.0 — 23/12/2026

### Novidades
- **Colegas da área também editam a AV:** quem tem a atribuição da área (Eng. Produto, Eng. Processo, PCP ou Mapa de
  Custo, definida em Usuários) edita a aba mesmo quando o responsável é outra pessoa. Antes, só no Comercial.
  - O bloco Embalagem segue a atribuição de Eng. Produto.
  - Quem não tem a atribuição e o papel Visualizador continuam em somente leitura.
- **Alteração assinalada:** no topo da aba (e no bloco Embalagem) aparece "Alterado por Fulano, em 12/12/26 13:40h", com
  a última alteração de cada pessoa que não é o responsável, inclusive o administrador.
  - A marca continua depois que o responsável salva. Salvar sem mudar nada não assinala.
  - Vale para as alterações feitas a partir desta versão.
- **Liberar a próxima etapa:** quem edita a aba também libera. O histórico de etapas mostra quem liberou.

### Técnico
- Migração 0080: tabela `av_alteracoes_de_outros`.

## 0.24.0 — 23/12/2026

### Novidades
- **Tipo da AV, obrigatório na abertura:** item único, múltiplos itens ou conjunto. O formulário muda conforme a
  escolha.
- **Múltiplos itens:** cada desenho é um produto da mesma AV.
  - Abertura com uma linha por item (código, descrição e volume); dá para colar do Excel.
  - Uma árvore de estrutura e uma lista de embalagens por item, com **Copiar para os outros itens**.
  - As operações e as taxas são as mesmas para todos: uma linha por operação no Mapa de Custo.
  - Mapa de Custo, Excel e Finalização mostram o custo de cada item. O markup é um só, com um preço por código.
  - O PCP usa a soma dos volumes.
- **Conjunto:** código, descrição e volume do conjunto, mais os componentes de 2º nível.
  - Os componentes já entram na estrutura do produto, com quantidade 1. Matérias-primas e insumos são incluídos lá.
  - Cada componente tem o seu roteiro, além da montagem.
  - O Mapa de Custo separa materiais e operações por componente, multiplica pela quantidade por conjunto e mostra a
    **Soma do conjunto** numa linha abaixo da listagem.
- **Desenhos por código:** cada item (múltiplos itens), ou o conjunto e cada componente (conjunto), tem os seus.
  - Comercial: um campo de anexo por código. O bloco só fica completo quando todos têm desenho.
  - Eng. Produto: aceite do desenho do cliente, desenho Ferkoda e proposta ao Comercial separados por código.
  - Desenho anexado antes da separação aparece em **sem código definido**, para indicar a qual código pertence.
  - "Salvar anexos na pasta" cria uma subpasta por código.
- **Item similar:** cada um indica a qual desenho da AV se refere, e a Eng. Processo vê essa indicação.
- **Separar em itens**, na aba Comercial: transforma uma AV de item único com vários códigos no mesmo campo em
  múltiplos itens, com revisão antes de salvar. Não pode ser desfeito.
- Lista de AVs: botões à esquerda, abaixo do título; o tipo aparece na linha, e a busca também acha pelo código.

### Alterações na Eng. Produto
- **Dados de Entrada Técnica:** ficam Desenho 3D, Normas Técnicas, Requisitos do Cliente e o escopo técnico, só com as
  caixas de marcação. O caminho das evidências saiu e não é mais exigido.
- **Riscos, premissas e restrições:** saíram Recursos do Projeto, Prazo do protótipo, Complexidade, Material principal e
  Processo principal.
- O que já estava preenchido nos campos retirados continua guardado no banco.

### Investimentos da Eng. Produto
- Ao salvar com algum valor informado, as **linhas sem valor saem sozinhas**. Zero digitado fica.
- Em AVs já gravadas, essas linhas deixam de aparecer ao abrir a aba.
- Para recolocar um item, use "+": a descrição sugere a lista padrão e já traz a classificação.

### Alterações na Eng. Processo
- **Copiar de item existente** passa a ser o primeiro botão. **Guardar como modelo** e **Carregar Modelo Salvo** (antes
  "Usar modelo da família") ficam abaixo das operações.
- O **Resumo de investimentos** virou um bloco próprio, o último da aba, ao lado do Layout e em tamanho menor.
- O bloco **Prazo** saiu e não é mais exigido. O que já estava preenchido continua guardado no banco.

### Verificação da Eng. Processo
- **Ausência:** compara operações, não máquinas. Só pede justificativa quando uma operação da maioria das AVs similares não
  existe na sequência; a mesma operação em outra máquina, ou com nome parecido, não gera alerta.
- O aviso de máquina que nenhuma similar usa saiu.
- **Produtividade:** um aviso só por operação, sem justificativa, quando a pç/h ou a eficiência digitada está acima do SAFER.
  Abaixo não avisa. A tolerância de eficiência saiu das Configurações.

### Observações
- As AVs existentes continuam como item único.
- Remover um item salvo apaga a estrutura, a embalagem e os materiais dele (o app pede confirmação).

### Técnico
- Migração 0078: `av.composicao`, tabela `av_itens`, item na estrutura e item/peça nas linhas de custo.
- Migração 0079: código do desenho em `av_anexos` e em `av_proposta_design` (uma proposta por AV e desenho).

## 0.23.1 — 23/12/2026

### Novidades
- **Mensagens → Voltar para a AV:** quem abre as mensagens pelo botão **Enviar mensagem** da AV tem um botão que
  volta para ela, na mesma aba. Continua disponível ao trocar de conversa.

### Correções
- O número da AV citada no chat aparecia com "AV" repetido ("AV AV 26-041").

## 0.23.0 — 23/12/2026

### Novidades
- **Mensagens entre usuários:** menu novo **Mensagens**, um chat com uma pessoa de cada vez.
  - A mensagem pode **citar uma AV**: o botão **Enviar mensagem**, no topo da AV, já leva ela citada, e quem
    recebe abre a AV com um clique.
  - Até 3 prints por mensagem (PNG, JPG ou BMP de até 10 MB), colados com Ctrl + V. Ficam na pasta **Chat**,
    dentro da pasta da AV citada; sem AV citada, na pasta Chat da pasta geral das AVs.
  - Contador no menu, ponto vermelho na barra superior e aviso do Windows com o nome de quem escreveu.
  - Quem não ler em 30 minutos recebe **um e-mail dizendo quem escreveu, sem o texto**.
  - **No app, só os dois participantes veem a conversa**, nem o administrador. As mensagens ficam sem
    criptografia no banco da rede e os prints na pasta Chat: quem acessa essas pastas consegue abri-los.
- **Notificações separadas por data**, com filtros por período, situação, assunto e texto. A busca vale para todo
  o histórico, não só para as 50 mais recentes.
- **E-mails enviados separados por data**, com filtros por período, destinatário (administrador), tipo, situação
  e assunto.
- **Identificação da AV no topo:** número, cliente e descrição, mais código, linha, família, programa, volume
  anual e prazo para AV quando preenchidos. Aparece em todas as abas.

### Técnico
- Migração 0077: tabelas `mensagens` e `mensagem_imagens`.
- Módulo novo `mensagens`; validação de imagens e base64 passaram dos reportes para o núcleo.

## 0.22.0 — 22/12/2026

### Novidades
- **Finalização Comercial → Cenários de markup:** até 10 cenários por AV, cada um com nome e percentual. O app
  mostra preço por peça, lucro bruto, margem equivalente sobre o preço e faturamento anual (pelo volume da AV).
  - Preço = custo por peça × (1 + markup). Investimentos não entram na conta.
  - Os cenários ficam gravados na AV e um deles pode ser marcado como o escolhido para a proposta.
  - **Só o Comercial da AV e o administrador veem** os cenários. Eles não vão para os relatórios nem para a IA.
  - O preço acompanha o custo salvo: se o Mapa de Custo mudar, os preços mudam junto.
  - Vale também na AV de portfólio, sobre o custo vigente para a cotação.
- **Excluir AV, com justificativa:** botão na lista de AVs (e na de portfólio), para o Comercial ou o
  administrador. Nenhum dado é apagado: a AV vai para a aba nova **Excluídas**, que mostra a justificativa, quem
  excluiu, quando e em que etapa ela estava. Para AV inviável, continue usando **Declinar AV**.
  - AV com SD aberta, projeto criado ou portfólio concluído não pode ser excluída.
  - **Só o administrador restaura**, também com justificativa. A AV volta para a etapa em que estava e o prazo
    da área recomeça a contar do dia da restauração.
  - As excluídas contam à parte no painel e nos relatórios. Diferente das declinadas, elas não servem de
    referência para AVs similares nem aparecem em "Copiar de item existente".

### Técnico
- Migração 0076: etapa 12 "Excluída" e tabelas `av_exclusoes` e `av_cenarios_markup`.

## 0.21.0 — 21/12/2026

### Mudanças no fluxo da AV
- **A aba Resumo virou "Finalização Comercial".** Ela continua com a liberação das abas, os alertas
  justificados e os valores consolidados (investimento e custo por peça), que o Comercial usa na proposta.
  Ganhou o bloco **Envio da proposta**, e é nela que fica o botão **Finalizar AV e Criar Pré SD**. Vale também
  na AV de portfólio, onde o botão é **Concluir AV de portfólio**.
- **A etapa 6 deixou de se chamar "Proposta Enviada"** e passou a ser **"Finalização Comercial"**, na lista de
  AVs, nos filtros e nos relatórios. Antes, ao liberar o Mapa de Custo, a AV aparecia como "Proposta Enviada"
  e o app gravava a proposta como enviada naquele dia, mesmo sem ela ter sido enviada.
- **Data de envio da proposta:** o Comercial da AV (ou o administrador) informa na Finalização Comercial o dia
  em que enviou a proposta ao cliente. Não aceita data futura. Pode ser corrigida ou apagada enquanto a AV
  estiver nessa etapa.
- **Finalizar AV e Criar Pré SD só na Finalização Comercial e com a data informada.** Antes, o botão já
  funcionava com a AV no Mapa de Custo, sem liberar o Custo e sem justificar os alertas dele. Concluir a AV de
  portfólio também passa a exigir a data.
- **A Pré-SD nasce com a data de envio da cotação preenchida**, usando a data de envio da proposta. O
  Comercial ainda pode corrigi-la na SD. O resto da SD não muda: o Comercial informa a PO, o prazo acordado e a
  evidência do cliente, e depois abre a SD para a Engenharia.

### Observações
- As AVs que já estão na etapa 6 só mudam de nome. Elas mantêm a data que o app gravou ao liberar o Mapa de
  Custo. Confira essa data na Finalização Comercial antes de finalizar.
- O modo Apresentação (AVs de exemplo e AV vitrine) segue o fluxo novo e informa a data antes de finalizar.

### Técnico
- Migração 0075: nome da etapa 6 em `etapas_av` (a chave `proposta_enviada` continua a mesma).
- Canal novo `avs:informar-envio-da-proposta` (caso de uso `InformarEnvioDaProposta`).

## 0.20.0 — 15/12/2026

### Correções
- **Embalagem que "Entra em" um componente não era salva:** o bloco Embalagem da Eng. Produto descartava, antes
  de enviar, a embalagem ligada a um conjunto/componente da estrutura (só ia a do conjunto principal). A tela
  dizia "Embalagem salva." e a linha sumia. Agora toda embalagem vai com o item em que entra; se o item não
  existir mais, ela vai para o conjunto principal.
- O bloco Embalagem passa a dizer por que o botão **Salvar embalagem** está desabilitado (falta descrição ou o
  número de peças, inteiro, em alguma linha).
- O "Entra em" da embalagem passa a mostrar o item recém-incluído na estrutura logo depois de salvar a aba
  (antes só aparecia ao reabrir a AV).

### Mudanças nas regras da Eng. Processo
- **Máquina opcional:** operações manuais (embalar, receber) ficam sem máquina. Some o alerta
  "Operação … sem máquina"; o bloco Operações fica completo com descrição e pç/h.
- **Operação "Indireta (rateio)":** caixinha nova em cada operação (abaixo do setor). Mão de obra indireta, como
  o Recebimento, vai para o rateio: a operação só precisa da descrição, não gera alertas, não vai para a Carga
  Máquina do PCP nem para o Mapa de Custo ("Trazer operações" a deixa de fora) e não conta como gargalo. A
  máquina dela também não entra nas comparações com as similares (máquina faltando / máquina nova). A marca vai
  junto ao copiar o item de outra AV e ao salvar/aplicar um modelo de operações; a sugestão com IA a recebe.
- **"Trazer operações" (PCP e Mapa de Custo) casa pela operação + máquina:** cada operação atualiza a linha de
  mesmo nome e máquina (depois, a próxima livre), sem desalinhar as cargas, taxas e custos já digitados quando
  uma operação vira indireta ou muda de lugar. A linha de uma operação indireta sai.
- **Saiu a comparação de pç/h com as AVs similares** (alerta "similares: mediana …"): o tamanho da peça muda a
  pç/h e a AV não tem como saber isso. Fica a comparação com o padrão da máquina no SAFER. A "Faixa de pç/h"
  saiu das Configurações da verificação.

### PCP
- **Carga Máquina com o OEE vigente:** ao abrir a aba, o app lê no SAFER o OEE mais recente de cada máquina e
  a conta de turnos passa a usá-lo no lugar da eficiência gravada na Eng. Processo (a eficiência própria do PCP,
  quando digitada, continua valendo antes). A linha mostra "OEE vigente mm/aaaa". O valor é gravado com a carga
  ao salvar, e a verificação e a trava do avanço usam esse valor gravado. Se o OEE mudou no SAFER desde o
  último salvamento, a aba fica marcada como alterada para gravar o novo. Sem SAFER, vale o último gravado.
- O OEE só é levado às linhas para quem edita o PCP (quem só lê vê o gravado, sem a aba ficar alterada). Máquina
  digitada ou trocada depois de abrir a aba tem o OEE lido ao parar de digitar. Leitura fora de 0–150% é
  ignorada (e descartada no salvamento, sem recusar a aba). Vale também no PCP da AV de Portfólio.

### Técnico
- Migração 0074: `av_operacoes.indireta` (0/1) e `av_pcp_cargas.oee_vigente` / `oee_vigente_referencia`.

## 0.19.0 — 14/12/2026

### Novidades
- **Mapa de Custo → "Exportar Excel":** gera um `.xlsx` com tudo que tem valor, numa aba só, cada bloco como uma
  tabela com subtotal: Matéria-prima, Outros insumos, Embalagem, Mão de obra por processo, Investimentos da
  Eng. Produto, Investimentos da Eng. Processo (por peça, operação e categoria, com quem paga) e Custos
  logísticos do PCP. No fim, o resumo: custo por peça, investimentos (Produto, Processo e total) e logística —
  sem somar R$/peça com R$ totais.
  - Os blocos do Mapa de Custo saem **como estão na tela** (mesmo sem salvar); investimentos e logística saem
    como estão **salvos** nas outras abas.
  - Cabeçalho com nº da AV, descrição, cliente, volume anual, Incoterm, observações, quem exportou e quando.
  - Valores fixos (sem fórmulas), em R$ no padrão do Windows (4 casas no custo por peça, 2 nos investimentos).
  - Botão só para quem edita o Mapa de Custo (o app confere de novo ao exportar). O arquivo abre sozinho
    depois de salvo.
- **Valores em R$ sempre com ao menos 2 casas** (taxas MOD/MOI/GGF, custos unitários e totais, investimentos,
  custos logísticos e custos do portfólio): "1,50", "0,00". Custos por peça e unitários continuam aceitando até
  4 casas e as mostram quando existem ("0,0234"), para não perder precisão. Vale também no Excel exportado.
- **Mapa de Custo → custo unitário replicado:** ao digitar o custo unitário de um item e sair do campo, o app
  procura o mesmo material nas tabelas Matéria-prima, Outros insumos e Embalagem (ex.: o AL 1070 repetido em
  cada componente) e pergunta, num modal com a lista do que vai mudar, se aplica o custo a todos ("Aplicar a
  todas" / "Não aplicar"). O custo total de cada linha é recalculado pela sua quantidade bruta; nada é gravado
  antes do "Salvar".
  - Mesmo material = mesmo código (sem diferença de caixa, espaço ou hífen); sem código numa das linhas, a
    descrição, aceitando pequenos erros de digitação e acentos nas letras, mas **nunca nos números**
    ("AL 1070" não casa com "AL 1050"; "2mm" não casa com "3mm").

### Técnico
- Nova dependência `write-excel-file` 4.1.17 (versão fixa) para gerar o Excel; `fflate` fixa para os testes.
- O "Salvar como" e a gravação do arquivo passaram a ser comuns ao PDF e ao Excel.

## 0.18.1 — 11/12/2026

### Correções
- **Mapa de Custo → "Trazer da Estrutura do produto":** cada item da estrutura vira uma linha, na ordem da árvore — o
  componente e, logo abaixo, a matéria-prima dele —, cada um com a sua quantidade (vezes a dos itens em que está
  dentro). Antes, a mesma matéria-prima usada em vários componentes (ex.: AL 1070 em cada tubo) ficava numa linha só,
  com a quantidade do último componente. Assim o custo por kg informado compõe o custo item a item.
- Trazer da estrutura de novo casa as linhas repetidas uma a uma (o 2º AL 1070 da estrutura cai no 2º AL 1070 da
  tabela): a quantidade é atualizada e o custo digitado em cada linha fica.

### Melhorias
- **Modo DEV bem visível** (só ao rodar com `npm run dev`): barra de título tingida de vermelho com a etiqueta "Modo
  DEV · banco de teste", "DEV" sobre o ícone do app (barra de título e login) e "[DEV]" no título da janela e da barra
  de tarefas. O app instalado não muda.

### Atenção
- AVs com o Mapa de Custo já salvo não mudam sozinhas: use "Limpar Campos" e clique em "Trazer da Estrutura do
  produto".

## 0.18.0 — 11/12/2026

### Novidades
- **Números em pt-BR em todos os campos:** milhar com ponto e decimal com vírgula (500.000; 1,5; 1.234,56) nas abas
  Comercial, Eng. Produto, Eng. Processo, PCP e Mapa de Custo, no portfólio, nas Configurações, na SD e nas tarefas.
  Aceita digitar com ou sem o ponto do milhar; as setas e a roda do mouse não mudam mais o valor sem querer.
  A quantidade da estrutura não trava mais a digitação a partir de 1.000.
- **Origem da pç/h na Eng. Processo:** cada operação guarda de onde veio a pç/h e mostra um selo — SAFER (padrão
  da máquina, com o mês do OEE), FOLHA (folha de processo de um item do SAFER), TEMPLATE, OUTRA AV ou IA; passe o
  mouse para ver a referência. Pç/h digitada não tem selo. A pç/h aceita até 2 casas na Eng. Processo e no PCP.
- **Alertas do SAFER com o mês:** "acima do padrão da máquina no SAFER (13.223 a 100%, OEE vigente 07/2026)" e a
  eficiência comparada também mostram o mês do OEE. Se o SAFER tiver mais de um mês para a mesma máquina, vale o
  mais recente.

### Alterações
- **Comercial → Identificação:** saíram os campos Origem, Programa e Ano SOP/EOP. Os valores já gravados ficam
  guardados (o Programa vindo do portfólio continua na SD) e o bloco fica completo sem eles. No grupo de AVs, o
  Programa não fica mais "pendente" e Origem/SOP deixam de ser copiados.

### Banco de dados
- Migração **0073**: origem e referência da pç/h nas operações da Eng. Processo (operações antigas ficam sem origem).

## 0.17.2 — 11/12/2026

### Correções
- **Página da AV com textos longos (todas as abas):** um código do cliente ou uma descrição muito longa (sem espaços)
  não alarga mais a página. Na Eng. Processo, o cabeçalho de cada peça quebra a linha e a tabela de operações,
  os indicadores e a coluna da equipe voltam a caber na tela. A estrutura do item de portfólio e as mensagens de
  verificação, alertas abertos, alertas justificados, sugestões da IA e item similar também quebram a linha.

## 0.17.1 — 11/12/2026

### Correções
- **Estrutura do produto (Eng. Produto):** código e descrição muito longos (ex.: vários códigos do cliente
  separados por "/") quebram a linha dentro do cartão, em vez de alargar a página e esconder a quantidade.

## 0.17.0 — 10/12/2026

### Novidades
- **"Sugerir com IA" nas abas Eng. Produto, Eng. Processo e Mapa de Custo:** o botão consulta a IA com a AV
  aberta e até 5 AVs parecidas que já têm a seção salva, e abre um painel com as sugestões. Cada item mostra
  onde entra, o valor, a origem ("Baseado na AV 26-012", "Catálogo" ou "Sugestão da IA") e o porquê, com
  **Aceitar**, **Descartar** e **Aceitar todas**. Aceitar só preenche o que está vazio e **nada é gravado
  antes do "Salvar"**; o que foi aceito fica marcado até salvar. Só aparece com a IA das AVs configurada e
  para quem edita a área (o servidor também confere a permissão).
  - **Produto:** escopo técnico, riscos, premissas e restrições (só campos vazios) e a estrutura do produto,
    só quando ainda não há nenhum item (embalagens ficam com o bloco Embalagem). "Recursos do projeto" não é
    sugerido nem enviado, porque costuma citar pessoas pelo nome.
  - **Processo:** operações por peça (descrição, máquina, setor, operadores e pç/h), no fim de cada bloco,
    sem repetir operação que já existe. A **eficiência nunca vem da IA**: vem do SAFER ou do PADRÃO 65%.
  - **Custo:** linhas de matéria-prima, outros insumos e embalagem (código, descrição, quantidades e unidade,
    sem custo) e as taxas MOD/MOI/GGF ainda vazias das linhas de processo.
  - Nunca sugere investimentos, prazos, eficiência nem valores em R$.
- **O que vai para a IA:** a AV aberta e as parecidas (descrição, família, linha, material e processo
  principal, escopo, riscos, premissas e restrições, estrutura, operações, materiais e taxas) e o catálogo de
  custo. **Não vão** cliente, contatos, responsáveis, pastas, links, croquis, preços de compra nem "Recursos do
  projeto". Os textos livres vão como foram escritos: evite nomes de pessoas neles.
- **Gasto do mês** (Configurações › IA das AVs, só administrador): chamadas, tokens e custo estimado em US$ de
  todas as funções de IA do app no mês, por função. É uma estimativa pela tabela de preços do app; a cobrança
  real é a da fatura do provedor. O registro guarda só metadados (função, modelo, tokens), nunca o conteúdo.
  Migração 0072.

### Melhorias
- Chamadas à IA reaproveitam as instruções fixas em cache (custo menor em chamadas repetidas), e as sugestões
  usam esforço médio (mais rápidas e baratas que a análise).

## 0.16.1 — 10/12/2026

### Correções
- **Modo apresentação:** as AVs de exemplo agora escolhem o responsável de cada área entre quem tem a
  atribuição dela (antes o rodízio ignorava as atribuições e a criação das AVs de exemplo falhava).

## 0.16.0 — 10/12/2026

### Novidades
- **Material e processo principal (Eng. Produto):** dois campos novos, com listas fixas (aço carbono, inox,
  alumínio...; estampagem, usinagem, soldagem...). São usados para achar AVs de produtos parecidos.
  Migração 0069.
- **Painel "Verificação" nas abas Produto, Processo, PCP e Custo** (e no PCP das AVPs): compara a seção com
  até 5 AVs de produtos parecidos que já passaram daquela etapa (mesmo item similar, família, processo,
  material, linha, cliente, programa e palavras da descrição) e com o SAFER. Mostra com quais AVs comparou
  e por quê. Roda ao abrir a aba, depois de salvar e no botão "Verificar de novo". O que ele confere:
  - **Processo:** pç/h muito longe das AVs parecidas na mesma máquina ou acima do padrão da máquina no SAFER;
    eficiência digitada diferente da eficiência de custo do SAFER; operação que as AVs parecidas costumam ter
    e esta não tem; peça da estrutura sem operações; operação sem máquina ou com pç/h zero; máquina que a
    família nunca usou (só informa).
  - **PCP:** operação do Processo sem carga no PCP; pç/h diferente da do Processo; eficiência do PCP
    diferente da do Processo (só informa); **máquina acima de 3 turnos**; eficiência zerada no Processo.
  - **Custo:** matéria-prima da estrutura sem linha no custo; pç/h ou operadores diferentes do Processo;
    custo de material longe das AVs parecidas; taxas MOD/MOI/GGF diferentes do catálogo (só informa);
    custo por peça muito longe das AVs parecidas.
  - **Produto:** componente que as AVs parecidas costumam ter e esta não (só informa); riscos ou premissas
    vazios (só informa); peça com quantidade zero.
  Comparações com AVs parecidas só rodam com pelo menos 3 referências; com menos, o painel avisa
  "referência insuficiente". Sem SAFER, o painel avisa e segue com o resto.
- **Justificativa obrigatória:** "Salvar e Liberar" com alerta de **atenção** aberto abre a janela "Alertas
  abertos", com um motivo por alerta (5 a 500 caracteres). Só quem edita a área justifica. Se o valor mudar
  depois, a justificativa deixa de valer e o alerta volta. Alertas informativos nunca travam. O servidor
  também trava o avanço (o que depende do SAFER é cobrado na tela, antes de liberar).
- **Resumo e Histórico:** o Resumo ganha o bloco "Alertas justificados" (seção, alerta, motivo, quem e
  quando); o Histórico mostra quantos são, com atalho para o Resumo. É um registro: a justificativa continua
  listada mesmo que o alerta deixe de aparecer depois (valor corrigido, tolerância alterada). Migração 0071.
- **Tolerâncias nas Configurações** (só administrador): faixa de pç/h (40%), diferença de eficiência
  (10 p.p.), faixa de material e taxas (25%), faixa do custo por peça (50%), mínimo de AVs parecidas (3) e
  presença nas parecidas (60%), com "Restaurar padrões". Migração 0070 (tolerâncias e justificativas).

## 0.15.0 — 10/12/2026

### Novidades
- **Layout da fábrica na Eng. Processo:** o bloco "Layout" (anexo ou "Sem alterações significativas") saiu da
  aba PCP e passou para a aba Eng. Processo, entre "Sequência de operações" e "Prazo"; quem anexa é o
  responsável pelo Processo. A migração 0066 leva os anexos e a declaração de todas as AVs existentes.
- **Eficiência no PCP:** nova coluna "Eficiência (%)" na carga de máquina (AV e AVP). Vazia, vale a da
  Eng. Processo (SAFER, manual ou padrão); sem ela, o padrão de 65%. A edição no PCP vale só para o PCP. Os turnos passam a ser
  carga ÷ (pç/h × eficiência × horas por turno × dias produtivos) — inclusive no Resumo da AVP.
- **Aviso de estouro de 3 turnos:** ao salvar o PCP, se uma máquina passar de 3 turnos com o item, a equipe
  da AV (menos quem salvou) recebe aviso no sino, notificação do Windows e e-mail, pedindo avaliação conjunta.
  Só estouro novo avisa: salvar de novo com o mesmo estouro não repete; resolvido e de volta, avisa outra vez.
  A AV vitrine não avisa.
- **E-mail "Alertas":** nova seção, primeira do e-mail de avisos de AV (liga/desliga com o modelo de
  atribuição). A tabela de eventos de e-mail de AV foi recriada para aceitar a categoria.
- **Máquina em aquisição:** se a Eng. Processo lançou investimento em "Máquina" em alguma operação, todas as
  linhas do PCP com essa máquina ficam desabilitadas ("Máquina nova (em aquisição)"), fora da conta de
  turnos e do aviso, e contam como completas. Linhas trazidas da Eng. Processo têm operação e máquina só
  leitura (é por elas que o app liga as duas abas).
- **Puxar dados da máquina:** novo botão em cada operação da Eng. Processo (coluna das setas e da lixeira)
  que busca no SAFER as pçs/h padrão e a eficiência de custo da máquina digitada, mesmo sobre valores já
  digitados. Sem pçs/h padrão no SAFER, a da linha é mantida.
- **Eficiência padrão de 65%:** quando o SAFER não tem eficiência de custo robusta para a máquina (sem valor,
  zero ou máquina que ele não conhece), a operação recebe 65% com o selo "PADRÃO" — no botão da linha, ao
  carregar um item similar do SAFER e em "Atualizar eficiências" (que não passa por cima de valor digitado).
  No PCP, operação sem eficiência nenhuma também usa 65% (antes, 100%). A migração 0067 recria a tabela de
  operações para aceitar a origem "padrão".
- **Aceite do desenho do cliente (Eng. Produto):** nova caixa no bloco Desenhos. A Eng. Produto aceita o
  desenho enviado pelo Comercial como veio, e o aceite libera o bloco seguinte sem o desenho Ferkoda
  (anexar o desenho Ferkoda continua liberando também). O app registra quem aceitou e quando. Aceite e
  proposta Ferkoda de design são exclusivos: marcar um desmarca o outro. Só marca quem edita a área de
  Produto, e só depois que o Comercial anexar o desenho do cliente. Migração 0068.

## 0.14.0 — 03/12/2026

### Longevidade
- **Verificação de integridade diária:** antes do backup, o app roda `PRAGMA quick_check`. Banco com problema
  não vira backup (a rotação apagaria as cópias boas) e os administradores são avisados pelo sino; com
  migração pendente, o app não atualiza um banco corrompido.
- **Limpeza diária de dados operacionais** (logo após o backup do dia): e-mails `enviado` com mais de 12 meses
  e avisos já agrupados com mais de 90 dias, nos dois segmentos. E-mails com erro e na fila nunca são apagados;
  dados de AVs e projetos não são tocados.
- **VACUUM controlado:** só quando mais de 20% do arquivo está livre (e o banco tem tamanho relevante).
- **Publicação:** `publicar-producao.ps1` mantém só as 5 versões mais novas em "Versões anteriores"
  (`-VersoesMantidas` muda o número); as demais são apagadas depois que a nova é copiada e conferida.

## 0.13.4 — 02/12/2026

### Novidades
- **E-mails de AV e de Projetos separados:** cada segmento tem fila de saída, avisos e controle do resumo
  diário em tabelas próprias no banco (migração 0065: `email_saida_av`/`_projetos`, `email_eventos_av`/
  `_projetos`, `email_resumo_diario_av`/`_projetos`). A pessoa passa a receber um e-mail de AVs (AVs, SDs e
  propostas) e outro de Projetos (atividades), com assunto iniciado por "[AVs]" ou "[Projetos]"; o resumo das
  7h00 também sai separado e só quando há pendência daquele segmento. Liga/desliga dos modelos continua único.
  Avisos e e-mails ainda na fila no momento da atualização são movidos para o segmento certo; o histórico
  antigo fica nas tabelas `email_saida`/`email_eventos`.
- **Menu lateral → "E-mails enviados":** no módulo Gestão AVs (`/avs/emails`) só os e-mails de AV; no módulo
  Gestão de Projetos (`/emails`) só os de atividades de projeto. O administrador vê todos, com destinatário;
  os demais veem só os enviados para si. Mostra situação (enviado, na fila, erro com o motivo) e abre o e-mail
  como foi enviado.

- **Mapa de Custos → "Trazer operações da Eng. Processo" preenche Colab.:** a quantidade de operadores de
  cada operação definida na Eng. Processo vira a quantidade de colaboradores da linha (sem número lá, mantém
  o que já estava digitado).

### Correções
- **Estrutura do produto → quantidade com 3 casas:** o campo Quantidade do modal "Editar item"/"Adicionar item"
  e o da árvore aceitam vírgula ou ponto, até 3 casas, e mostram sempre 3 casas ("0,065 kg", "1,000 un"). O
  campo numérico antigo dependia do idioma do navegador para entender a vírgula, e os gramas podiam sumir.
  Embalagens calculadas (1/30) continuam guardadas com o valor exato; só a exibição usa 3 casas.

## 0.13.3 — 02/12/2026

### Novidades
- **Arquivos da AV → "Salvar anexos na pasta":** copia todos os anexos guardados no app (desenhos, prints,
  PDFs) para a pasta da AV, na subpasta `Anexos`, separados por área (`Comercial`, `Eng. Produto`,
  `Eng. Processo`, `PCP`, `Custo`) e, na AV de Portfólio, `Portfólio`. O formato original é mantido. Nunca
  sobrescreve: clicar de novo grava cópia numerada ("nome (2).pdf"). Anexo cujo arquivo sumiu do servidor não
  interrompe os demais e aparece na lista de falhas. Qualquer pessoa que edite alguma área da AV pode usar; sem
  pasta (ou com a pasta apagada), ela é criada antes.

## 0.13.2 — publicada em 01/12/2026

### Novidades
- **Lista de AVs → filtro por etapa:** clicar numa etapa do card "AVs por etapa" mostra só as AVs paradas nela
  (em qualquer aba). A etapa fica destacada; clicar nela de novo, ou no "×" do chip acima da lista, volta a
  mostrar todas.

## 0.13.1 — em desenvolvimento

### Novidades
- **Mapa de Custo → mão de obra por processo:** nova coluna "Pç/h OEE" ao lado de "Peças/hora", com as peças por
  hora × a eficiência (OEE) informada na Eng. Processo (a mesma conta da Eng. Processo). A eficiência vem com
  "Trazer operações"; linhas antigas mostram "—" até as operações serem trazidas de novo (migração 0064).
- **Configurações → E-mail → teste por modelo:** ao lado do destinatário, um seletor escolhe o que enviar: só a
  conexão, ou um exemplo de Atribuição e aprovação, Prazos (atraso) ou Workflow diário, com dados fictícios
  (AV 9999, "Cliente Exemplo") e assunto iniciado por "[TESTE]". Envia na hora, mesmo com os avisos
  automáticos desligados.

## 0.13.0 — em desenvolvimento

### Fase A — publicação sem travar e login
- **App roda de uma cópia local:** aberto pelo atalho da rede, o app copia o próprio .exe para
  `%LOCALAPPDATA%\GestaoNovosDesenvolvimentos\versoes` e reabre por ela (mantém as 2 últimas versões). O .exe da
  rede fica preso só durante a abertura, e a publicação de uma versão nova não depende mais de todos fecharem.
  Banco, anexos e controle de atualização continuam na pasta da rede.
- **Apps desatualizados fecham sozinhos:** o script de publicação grava `versao-publicada.json`; apps de versão
  anterior mostram a contagem regressiva e fecham 5 minutos depois da publicação.
- **Trava do banco:** uma versão antiga não abre (nem continua gravando) num banco já atualizado por uma versão
  mais nova. Antes, a versão antiga seguia gravando normalmente.
- **Tela de login parada:** sem ninguém logado por 30 minutos, o app fecha.
- **Script de publicação:** executável preso não cancela mais a publicação (fica na pasta e sai na próxima);
  apps 0.13.0+ abertos só geram aviso. Nova opção `-IgnorarAppsAbertos`.
- **Login:** alternância "Entrar com senha" / "Entrar com PIN", "Esqueci minha senha" (código de 6 dígitos no
  e-mail cadastrado, válido por 15 min, 5 tentativas, só o hash fica no banco — migração 0060) e "Primeiro
  acesso" como botão próprio. Toda tela secundária tem "Voltar ao login".

### Fase B — equipe da AV, embalagem e farol
- **Equipe padrão configurável** (Configurações das AVs → Equipe padrão, só administrador): Eng. Produto Gleidson
  (linha Fogões) / Érico (demais), Eng. Processo Leandro Cruz, PCP Thiago, Mapa de Custo André Navarro e
  Embalagem Anderson. Um padrão por linha de produto vence o geral. Antes ficava fixo no código e o Processo não
  tinha padrão (migração 0061).
- **Nova AV:** o Comercial é quem abre a AV (campo travado); as demais áreas já vêm com o padrão e cada seletor
  lista só quem tem a atribuição da área. O servidor recusa designar alguém sem a atribuição (vale também ao
  trocar a equipe; quem já estava designado continua).
- **Atribuição de Produto** dada a Gleidson, Érico e Anderson (até aqui ninguém a tinha).
- **Responsável pela Embalagem** na equipe da AV (escolhido entre quem tem a atribuição de Produto); recebe aviso
  ao ser designado.
- **Bloco Embalagem** na aba Produto, abaixo da estrutura: as embalagens continuam na estrutura do produto (o Mapa
  de Custo lê a mesma), mas com tabela e botão "Salvar embalagem" próprios, editados pelo responsável pela
  Embalagem (ou pelo Eng. Produto nas AVs sem esse responsável). Cada embalagem indica em que item da estrutura
  entra. Salvar a aba não apaga nem altera as embalagens, e salvar a embalagem não mexe nos materiais. Os itens
  da estrutura mantêm o id ao salvar de novo.
- **Embalagem obrigatória:** "Salvar e liberar" na aba Produto avisa quando falta a embalagem e quem é o
  responsável.
- **Farol lateral** em todas as abas da AV: uma luz por bloco, cinza até o bloco ser preenchido e verde depois;
  passar o mouse mostra o nome e clicar leva ao bloco.

### Fase C — documentos do cliente e proposta Ferkoda de design
- **Documentos do cliente** (aba Comercial, abaixo do desenho do item): e-mails, cotações e outros documentos
  gravados na subpasta `Comercial` da pasta da AV. Arraste os arquivos para o bloco, use "Anexar" ou salve direto
  na pasta pelo ícone da pasta — a lista é lida da própria pasta. Aceita MSG, EML, PDF, Excel, Word, TXT e
  imagens, até 25 MB cada; nunca sobrescreve (acrescenta " (2)"). Cria a pasta da AV se ela ainda não existir.
- **Proposta Ferkoda de design** (aba Produto): em cima o desenho do cliente (aba Comercial, só leitura), depois
  o "Desenho Ferkoda" e a marcação "O desenho do cliente foi alterado" com as alterações e a justificativa. O
  Eng. Produto envia ao Comercial, que é avisado e aprova ou reprova com motivo (o Eng. Produto é avisado da
  decisão). Com proposta sem aprovação, a AV não sai do Eng. Produto — conferido no servidor (migração 0062).

### Fase D — notificações por e-mail
- **Avisos por e-mail**, no layout aprovado (HTML em tabelas para o Outlook clássico + versão em texto puro, sem
  links para o app): atribuições (AV designada, etapa que chegou à área, tarefa atribuída), propostas Ferkoda
  aguardando aprovação e prazos (área vencendo/atrasada, prazo do cliente, tarefas vencendo/atrasadas). Os
  avisos de uma pessoa saem juntos num e-mail 30 minutos depois do primeiro; prazo atrasado deixa o cabeçalho
  vermelho. Avisos de rotina repetidos entram uma vez só (migração 0063).
- **Resumo diário** de segunda a sexta a partir das 7h00 (até o meio-dia, se nenhum app estiver aberto antes):
  contadores, aprovações pendentes, AVs na etapa da pessoa com o prazo da área e atividades de projeto abertas.
  Só recebe quem tem pendência; um único PC gera o resumo do dia.
- **Configurações → E-mail → Avisos automáticos:** liga ou desliga cada modelo (administrador). Nada sai com os
  envios automáticos desligados ou para quem não tem e-mail cadastrado.

## 0.12.0 — 30/11/2026

### Novidades
- **E-mail nas Configurações (administrador):** nova seção, abaixo da IA, para informar o servidor SMTP, a porta,
  a segurança (STARTTLS recomendado), o remetente, o usuário e a senha da conta de envio, além de ligar ou
  desligar os envios automáticos e mandar um e-mail de teste. Usuário e senha não ficam no código do app; a
  senha é guardada cifrada no banco e nunca volta para a tela (migração 0059).
- **Motor de envio de e-mails:** fila de saída compartilhada entre os PCs. Cada e-mail é reservado por um só
  PC antes do envio (sem duplicidade), uma falha é tentada de novo com espera crescente (5, 10, 20, 40 min) e,
  depois de 5 tentativas, o e-mail fica marcado com erro. Os relatórios de pendências (AVs, SDs e projetos)
  chegam nas próximas versões.
- **Tela de login:** a tela de criar PIN ganhou o botão "Voltar ao login", que volta ao formulário completo.

## 0.11.0 — 30/11/2026

### Novidades
- **Investimentos (Eng. Produto):** botão "Remover não utilizados" tira os itens sem valor (vazio ou zero).
- **Embalagem na estrutura:** informe a quantidade de embalagens, a quantidade de peças e a unidade da embalagem;
  a estrutura recebe embalagens ÷ peças (2 cx para 100 peças = 0,02 cx por peça). Embalagens antigas valem 1
  (migração 0058, também na estrutura do Portfólio).

## 0.10.0 — 30/11/2026

### Novidades
- **Croqui por operação (Eng. Processo):** cada operação tem a própria imagem, à esquerda da linha (colar com
  Ctrl+V, arrastar ou escolher arquivo). O croqui único da peça foi substituído: o que já existia passa para a
  primeira operação do bloco (migração 0057).
- **Clonar de AV (abas Produto e Processo):** botão que abre a lista de AVs ("26-002 - Cliente - PN - Descrição",
  com busca) e substitui o conteúdo da aba pelo da AV escolhida; só grava ao salvar a aba.
  - Produto: estrutura, textos e checklist, item similar, investimentos e desenhos anexados (os anexos são
    copiados na hora e os que a AV já tinha continuam).
  - Processo: prazo de produção, operações de cada peça com investimentos e croquis. As peças casam pela
    Estrutura de Produto (clone o Produto antes, se as peças forem as mesmas).
- **Barra da sequência de operações (Eng. Processo):** botões com nomes mais claros e um texto curto de apoio
  embaixo de cada um — "Guardar como modelo", "Usar modelo da família", "Copiar de item existente" (antes
  "Template item similar") e "Atualizar eficiências". O seletor passa a se chamar "Peça de destino".

## 0.9.1 — 27/11/2026

### Novidades
- **Famílias na aba Comercial:** novas opções Espalhador e Tubo Sede; "Base" passa a se chamar "Base de
  Queimador" (AVs e itens de portfólio já gravados com "Base" são renomeados na primeira abertura).

## 0.9.0 — 27/11/2026

### Novidades
- **Equipe padrão ao abrir AV:** áreas deixadas em branco recebem o padrão — Comercial = quem abriu a AV;
  PCP = Thiago; Mapa de Custo = André Navarro; Eng. Produto = Gleidson se a linha for Fogões, Érico nas demais
  (aplicado quando a linha é escolhida, sem sobrescrever escolha manual). Pessoa não encontrada pelo nome
  (ou nome ambíguo) deixa a área em branco.
- **Item similar (aba Produto):** no bloco de anexos, checkbox "Item similar" com uma ou mais linhas para
  indicar os itens parecidos. A aba Eng. Processo mostra o aviso com a lista para puxar as operações deles.

### Correções
- **Atualização do sistema sem saída:** depois do prazo (fase bloqueada) o administrador logado não tem mais o
  app fechado sozinho e ganha o botão "Cancelar atualização" (no aviso e no painel da tela inicial), que libera
  todos os apps. Os demais usuários continuam sendo fechados.
- **Equipe por área:** o painel passa a mostrar na hora a pessoa designada pelo servidor (ex.: Eng. Produto ao
  salvar a linha), sem precisar reabrir a AV.

## 0.8.2 — 25/11/2026

### Correções
- **Aba Comercial da AV:** todos os usuários com a competência Comercial passam a editar a aba inteira
  (inclusive anexar desenhos), e não só a pessoa designada na AV. As demais abas seguem só para o responsável.

## 0.8.1 — 25/11/2026

### Novidades
- **Login com usuário e PIN de 4 dígitos:** o PIN numérico substitui a senha na tela de login, no cadastro de
  usuários e em Meu perfil. Quem ainda tem uma senha antiga entra normalmente com ela e pode trocá-la por um PIN
  em Meu perfil. O acesso rápido (sem PIN) continua só para o usuário `erico`.
- **Resetar PIN (Usuários):** novo botão na linha do usuário. O PIN atual deixa de valer e, no próximo login,
  a pessoa só cria um PIN novo (o e-mail é mantido). Substitui o checkbox "Exigir novo primeiro acesso" do
  modal de edição. Não vale para a própria conta (use "Trocar meu PIN").
- **Versão na barra de título:** o número da versão (ex.: v0.8.0) aparece ao lado do nome do aplicativo, inclusive na tela de login.
- **Atalho na publicação:** o `npm run publicar` cria/atualiza `Gestão de Novos Desenvolvimentos.lnk` em `E:\COMERCIAL - AV`, apontando para a versão recém-publicada.
- **Publicação com a versão no nome:** o executável de produção passa a se chamar `APP Gestao Novos Desenvolvimentos - X.Y.Z.exe`.
  O `npm run publicar` move o anterior para `Versões anteriores` e não apaga mais nenhuma versão guardada.
- **Script de limpeza `scripts/limpar-avs-e-sds.mjs`:** apaga todas as AVs e SDs (inclusive as de histórico) e
  preserva os Projetos. Simula por padrão; com `--executar` faz backup do banco e move os anexos para `backups/`.

## 0.8.0 — 18/11/2026

### Novidades
- **Eng. Processo no formato do "Descritivo de Processo":** a aba ganhou um **bloco por peça**.
  - Os componentes e subconjuntos vêm da **Estrutura de Produto** (Eng. Produto); a **montagem final** fica por último.
    Sem estrutura, há um bloco só (a peça da AV).
  - Cabeçalho do bloco: código do cliente, **código Ferkoda** (editável) e indicadores: operações, operadores,
    **gargalo** (menor pç/h OEE e a máquina) e investimento da peça. O bloco pode ser recolhido.
  - **Croqui** à esquerda: clique na área e cole o print do desenho (Ctrl+V), arraste ou escolha a imagem. Clique
    para ampliar.
  - A sequência é uma **tabela no estilo do Excel**: cabeçalho azul, colunas fixas (OP, operação, máquina, setor,
    operadores, pç/h a 100%, eficiência % e **pç/h OEE** = pç/h × eficiência), faixas alternadas por operação e
    grade em cinza claro. Embaixo de cada operação, na mesma faixa, ficam os investimentos dela. Enter desce para
    a mesma coluna da operação seguinte; setas sobem e descem a operação. O gargalo ganha uma barra vermelha.
  - **Investimentos por operação:** acessórios/layout (inclui embalagens e adequação de fábrica), ferramental,
    máquina/equipamento e dispositivo de controle, cada um com valor, descrição e **pago pela Ferkoda ou pelo
    cliente**. Sem valor = existente.
  - **Resumo de investimentos da AV:** categoria × Ferkoda/Cliente e total de operadores. Entra no Resumo da AV e
    nos relatórios (Ferkoda = capex, Cliente = cliente).
- **Barra de templates:** **Salvar template**, **Templates por família** e **Template item similar**, aplicados à
  peça escolhida em "Peça para templates e item similar".
  - **Template item similar:** busca pelo código Ferkoda ou do cliente a **folha de processo no SAFER** e as **AVs
    anteriores** do app; mostra as operações e carrega na peça (substituir ou acrescentar). Os investimentos não vêm
    junto.
  - **Auto-sugestão** enquanto digita: lista "CÓDIGO - Descrição" (ex.: D23295 - VENTURI XYZ), com a origem (SAFER
    ou AV anterior), e completa o final do código no próprio campo. Setas escolhem, Enter ou Tab aceitam e já
    mostram as operações; Esc fecha. A lista do SAFER é lida uma vez e fica guardada por 10 minutos.
- **Atualizar eficiências:** busca no SAFER a **eficiência de custo vigente** de cada máquina (selo "SAFER" na
  operação; digitar outro valor troca para manual).
- **Configurações (menu das AVs) → SAFER (administrador):** caminhos dos bancos `bdFolhaProcesso.mdb` e
  `bdProduto.mdb`. Já vem com os caminhos de rede do servidor. O app **só lê** o SAFER (conexão somente leitura,
  compartilhada).

### Observações
- Cada computador precisa do driver do Access de 64 bits (Microsoft Access Database Engine) para consultar o SAFER.
  Sem ele, a busca mostra o aviso e continua trazendo as AVs anteriores.
- AVs com investimentos no formato anterior (por categoria) continuam somando no Resumo e mostram a lista no fim da
  aba, com o botão para descartá-la depois de lançar os valores nas operações.
- O Mapa de Custo e o PCP continuam trazendo as operações da Eng. Processo (todas as peças, na ordem dos blocos) com
  a pç/h a 100%.

## 0.7.2 — 18/11/2026

### Novidades
- **Ícone novo ("Etapas"):** três avanços em sequência, AV → SD → PRO, o último em verde-água. Vale para o
  executável, a barra de tarefas, a barra de título e a tela de login.
- **Enter nas tabelas:** numa tabela de preenchimento (cargas de máquina, operações, materiais, custos, contatos,
  investimentos…), Enter leva ao campo da mesma coluna na linha de baixo; Shift+Enter, à linha de cima. O Enter não
  envia mais a aba sem querer.

### Correções
- A barra de tarefas mostrava o ícone padrão do Electron no computador de quem também roda a versão de
  desenvolvimento: as duas usavam a mesma identidade no Windows. A versão de desenvolvimento agora tem identidade
  própria. Se o ícone antigo continuar aparecendo, rode `ie4uinit.exe -show` e abra o app de novo.

## 0.7.1 — 18/11/2026

### Novidades
- **Página de AVs mais compacta:** a lista fica no centro e o painel (indicadores, Prazos das áreas e AVs por etapa)
  fica à direita, acompanhando a rolagem. O botão no topo do painel o **recolhe para a direita**, deixando só a lista;
  o app lembra a escolha neste computador. Em telas estreitas, o painel continua acima da lista.
- **Pasta das AVs** mudou de lugar: agora fica em **Configurações do menu das AVs**, logo abaixo da chave da API da IA
  (antes estava na tela de Configurações de Projetos).
- O painel das AVs não mostra mais a etapa "Concluída (portfólio)", que é do módulo de portfólio.

## 0.7.0 — 18/11/2026

### Novidades
- **Meu perfil:** clique na sua foto ou no seu nome, na barra de título.
  - Inclua uma foto (o app recorta e reduz) e preencha cargo, departamento, e-mail, ramal, celular e "sobre mim".
  - **Redefinir senha:** informe a senha atual e a nova (mínimo de 8 caracteres).
  - Nome, usuário e perfil de acesso continuam sendo alterados pelo administrador.
- **Pasta da AV no Windows:** ao criar uma AV, o app cria a pasta "AV 26-036 - Cliente - Descrição" dentro da pasta
  raiz, para guardar as entradas do Comercial (e-mails, desenhos, orçamentos).
  - **Configurações (menu das AVs) → Pasta das AVs (administrador):** define a pasta raiz (de preferência uma pasta de rede que
    todos acessem). Sem raiz definida, nenhuma pasta é criada.
  - **Arquivos da AV** (cabeçalho da AV): lista o que há na pasta, com subpastas. Clique num item para abrir no
    programa padrão; "Abrir no Explorer" abre a pasta. Pasta vazia mostra "A pasta está vazia.".
  - AV sem pasta (criada antes desta versão ou com a rede fora do ar) mostra **Criar pasta da AV**.
  - O nome da pasta não muda depois, mesmo que cliente ou descrição mudem.

### Técnico
- Migrações:
  - 0052: `usuarios_perfil` (cargo, ramal, celular, sobre, foto em base64);
  - 0053: `av.pasta` e `av_pasta_config`.
- A foto é conferida pela assinatura binária (JPG/PNG) no IPC e limitada a ~300 KB.
- O visualizador lista até 3 níveis e 500 itens; caminhos relativos vindos da tela não saem da pasta da AV.
- Canais IPC novos:
  - `usuarios:obter-meu-perfil` e `usuarios:salvar-meu-perfil` (leitura);
  - `avs:obter-pasta-config`, `avs:listar-arquivos-da-pasta` e `avs:abrir-da-pasta` (leitura);
  - `avs:salvar-pasta-config` e `avs:selecionar-pasta-raiz` (administração);
  - `avs:criar-pasta` (tarefas).

## 0.6.1 — 18/11/2026

### Novidades
- **Templates de operações de referência (Eng. Processo):** 15 sequências prontas, condensadas das folhas de
  processo do estudo de capacidade (bdFolhaProcesso de 10/11/2026). Aparecem na barra de templates da aba
  Eng. Processo com "(referência)" no nome:
  - Bases: forjada simples; forjada jateada e usinada; grande forjada (simples e jateada/usinada); com tubo
    cravado; com tubo forjado.
  - Venturi: com janela e rasgo; com janela; horizontal.
  - Estamparia: capa esmaltada; capa esmaltada fosca; capa com pinos soldados; arremate esmaltado; espalhador
    estampado; espalhador dobrado.
  - Cada template traz o processo completo da família (preparação, operações externas e embalagem), com a máquina
    mais usada e a mediana de pç/h das folhas como ponto de partida. Apague as etapas que não se aplicam e ajuste
    o pç/h do item.

### Técnico
- Migração 0051: `INSERT OR IGNORE` dos templates em `av_templates` (tipo `operacoes`); um template de mesmo nome
  criado antes por um usuário é mantido.

## 0.6.0 — 18/11/2026

### Novidades
- **AV de Item de Portfólio (novo módulo, 4º card da tela inicial):** versão light da AV para itens já
  desenvolvidos (correntes de produção), para responder rápido à cotação.
  - **Itens de portfólio:** cadastro dos itens-modelo, feito por gestores e administradores. Cada item tem
    código (único), descrição, cliente, linha, família, programa, **desenho de referência** com a revisão,
    estrutura do produto, operações com peças por hora e **custos de referência por peça** com a data da última
    atualização. Na lista, custos com mais de 6 meses aparecem em destaque. Itens podem ser desativados.
  - **Nova AV de Portfólio:** escolhe o item ativo, o cliente da cotação e a equipe. Usa a **mesma numeração da
    AV** e herda código, descrição, linha, família e programa do item.
  - **Fluxo sequencial**, como a AV: Comercial → Eng. Produto → Eng. Processo → PCP → Mapa de Custo.
    - Comercial: cliente, solicitante, volume anual, prazo e o **desenho da cotação**.
    - Eng. Produto: desenho de referência ao lado do desenho da cotação e a estrutura do item; responde se o
      desenho confere.
    - Eng. Processo: operações do item; responde se o processo atual atende.
    - PCP: carga de máquina em peças com as operações do item e o volume da cotação; responde se há capacidade.
    - Custo: custos de referência e, se preciso, os valores atualizados; responde se a referência vale.
    - Cada área marca **Confere**, **Com ressalvas** ou **Não confere** (os dois últimos pedem observação).
  - **Resumo:** item, cotação, conclusões das áreas (quem e quando), turnos por operação e custo por peça
    (referência × vigente). Depois do Custo, o Comercial usa **"Concluir AV de portfólio"**: não há SD.
  - Faixa de módulos passa a **AV | AVP | SD | PRO**.
- A lista, o painel, o relatório e a IA das AVs continuam só com as AVs completas.

### Técnico
- Migração 0050: `portfolio_itens`, `portfolio_estrutura`, `portfolio_operacoes`, `portfolio_anexos`;
  `av.tipo` ('completa' | 'portfolio') e `av.item_portfolio_id`; etapa 11 `portfolio_concluida` (terminal);
  `av_portfolio_checagens` e `av_portfolio_custos` (foto dos custos de referência na checagem do Custo).
- Desenhos de referência em `<pasta do banco>/anexos-portfolio/<itemId>/`, com as mesmas regras dos anexos da AV.
- Canais IPC `portfolio:*`: consulta (leitura), cadastro de itens (planejamento) e checagens/conclusão (tarefas,
  com a permissão por área da AV). `avs:finalizar-e-criar-pre-sd` recusa AV de portfólio.
- `/avs/detalhe/` redireciona a AV de portfólio para `/portfolio/detalhe/` (avisos e links antigos).

## 0.5.1 — 18/11/2026

### Novidades
- **Carga de máquina (PCP) em peças por mês:** as colunas em % deram lugar a peças.
  - O PCP informa **Pçs/hora** e **Carga atual (pç/mês)** na unidade da operação, e a **Conversão**: quantas
    peças do produto final saem de uma unidade da operação (ex.: uma placa da fundição vira 8 peças → 8).
  - **Carga futura (pç/mês)** é calculada: volume anual da aba Comercial ÷ 12 ÷ conversão (só o item novo).
  - **Turnos** por dia, de hoje → com o item: carga ÷ (pçs/hora × horas por turno × dias produtivos). Acima de
    3 turnos o valor fica em vermelho.
  - O bloco só fica completo com o volume anual informado no Comercial.
  - **Configurações → Capacidade do PCP (administrador):** horas por turno (padrão 8) e dias produtivos por mês
    (padrão 22).
  - Cargas em % gravadas antes desta versão não são convertidas: o PCP preenche de novo em peças.
- **Pré-visualização de anexos:** abre num modal grande, com o X para fechar, e mostra PDFs de qualquer tamanho.
- **Menu:** o item de reportes passa a se chamar "Erros e sugestões" e fica alinhado aos demais.

### Correções
- PDF do anexo abria em branco: o quadro era trocado para `about:blank` a cada atualização da tela e PDFs acima de
  ~1,5 MB passavam do limite de URL do Chromium. Agora o arquivo é exibido por URL `blob:`.
- O botão de fechar do modal às vezes travava ao sair de um PDF: o fechamento rodava duas vezes.

### Técnico
- Migração 0049: `carga_atual_pecas` e `conversao` em `av_pcp_cargas`; `av_capacidade_config` (linha única).
- Canais IPC novos: `avs:obter-capacidade-config` (leitura) e `avs:salvar-capacidade-config` (administração).
- CSP: `blob:` em `img-src` e `frame-src`; `data:` saiu do `frame-src`.

## 0.5.0 — 18/11/2026

### Novidades
- **Faixa de módulos:** nas listas de AVs, SDs e Projetos aparece, no topo, a faixa **AV | SD | PRO** para trocar
  de módulo sem voltar à tela inicial. Dentro do formulário de uma AV, SD ou PRO ela não aparece.
- **Desenho do item (aba Comercial):** novo bloco logo após "Identificação" para anexar o desenho recebido na
  cotação. É obrigatório para a aba Comercial ficar completa.
- **Anexos da AV:** aceitam apenas PDF, JPG, JPEG, **TIFF**, PNG e BMP, com até 25 MB por arquivo, em todos os
  blocos (a opção "Todos os arquivos" saiu do seletor). TIFF não tem pré-visualização no app: o botão abre o
  arquivo no visualizador do Windows.
- **Embalagem na estrutura do produto (Eng. Produto):** ao inserir uma embalagem, informe as **peças por
  embalagem**; a estrutura recebe a fração por peça (50 peças por caixa = 0,02). Na árvore, a embalagem mostra
  "1/50". Embalagens já cadastradas mantêm a quantidade digitada até alguém informar as peças.
- **PCP — "Sem alterações significativas":** os blocos Layout da fábrica, Custos logísticos e Observações têm
  a caixa "Sem alterações significativas", que libera o bloco sem preencher. Esses três blocos passam a exigir
  conteúdo **ou** a declaração (antes, Custos e Observações contavam como completos vazios). A caixa só pode
  ser marcada com o bloco vazio.
- **Reportar erro / sugestão:** novo item no menu lateral. Qualquer usuário descreve o erro ou a sugestão e
  anexa até 3 prints (botão ou **Ctrl+V** depois de Win+Shift+S). A tela em que a pessoa estava e a versão do
  app vão junto. Os administradores são avisados no sino.
  - **Reportes recebidos (administrador):** lista com filtro por status, detalhe com quem reportou, data/hora,
    prints e o **log de alterações**. O administrador muda o status (Aberto, Em análise, Resolvido,
    Descartado), comenta e dá baixa; quem reportou é avisado quando o reporte é resolvido ou descartado.

### Técnico
- Migrações:
  - 0046: `pecas_por_embalagem` em `av_estrutura_produto` (o servidor calcula `quantidade = 1/peças`);
  - 0047: `layout_sem_alteracoes`, `custos_sem_alteracoes` e `observacoes_sem_alteracoes` em `av_secao_pcp`;
  - 0048: `reportes`, `reporte_imagens` e `reporte_eventos` (log de alterações).
- Anexos da AV validados no servidor (`validarArquivoDeAnexo`): extensão e tamanho conferidos antes de copiar o
  primeiro arquivo do lote; arquivo removido se a gravação no banco falhar; caminho protegido contra path
  traversal.
- Quantidade acumulada da estrutura para o Mapa de Custo com 8 casas decimais (4 casas zeravam frações
  pequenas de embalagem).
- Módulo novo `reportes` (domínio, aplicação, infraestrutura e apresentação). Prints validados pela assinatura
  binária (PNG/JPEG/BMP), até 10 MB, gravados em `<pasta do banco>/reportes/<id>/`. Número sequencial atribuído
  no próprio INSERT.
- Canais IPC novos: `avs:abrir-anexo` (leitura), `reportes:criar` (leitura), `reportes:listar`,
  `reportes:obter`, `reportes:registrar-andamento` e `reportes:obter-imagem` (administração).
- Notificações novas: `reporte.novo` e `reporte.status`.

## 0.4.0 — 12/11/2026

### Novidades
- **Prazo das áreas na AV:** Eng. Produto, Eng. Processo, PCP e Mapa de Custo têm, cada uma, um prazo em
  **dias úteis** para preencher a sua aba (padrão: 3), contado a partir do dia em que a etapa chega à área.
  Sábado e domingo não contam; feriados ainda não entram na conta.
  - O aviso "chegou à sua área" passa a trazer a data-limite.
  - O responsável da área recebe um aviso na véspera útil (ou no próprio dia) e outro quando o prazo vence,
    uma vez cada.
  - **Painel das AVs:** faixa "Prazos das áreas" com No prazo, Vencendo e Atrasadas. Cada número abre o
    relatório já filtrado.
  - **Relatório das AVs:** colunas "Prazo da área" e "Situação" (atrasada há N dias úteis), filtros por prazo e
    por área e o quadro "Entregas no prazo por área (90 dias)". O indicador que comparava com o prazo do
    cliente passa a se chamar "Prazo do cliente vencido".
  - **Configurações (administrador):** dias úteis de cada área, de 1 a 30. A mudança vale para as próximas
    etapas liberadas; prazos em curso não mudam.
  - AVs que já estavam em andamento recebem o prazo a partir da data em que a etapa atual foi liberada. O
    histórico (H-AV) fica de fora.
- **Lead time na SD:** o Comercial informa o **prazo acordado com o cliente, em dias corridos** (obrigatório
  para abrir a SD) e uma observação do prazo (marcos do cliente, por exemplo).
- **Confirmação do aceite da SD:** o aceite abre o modal "Confirmar aceite da SD" com as especificações do
  produto (cliente, código, programa, volume, complexidade, linha, família, PO), o prazo acordado e o período
  do projeto. O término do PRO vem calculado como **início + lead time**. Se a Engenharia mudar o término, a
  justificativa é obrigatória (mínimo de 10 caracteres) e fica registrada na SD. SDs abertas antes desta
  versão, sem lead time, continuam com o padrão de 180 dias.

### Técnico
- Migrações:
  - 0044: `lead_time_dias`, `lead_time_observacao` e `prazo_justificativa` em `sd`;
  - 0045: `av_prazo_config` (dias úteis por área) e `av_prazos_area` (prazo de cada etapa, com entrega).
- `HistoricoComPrazos`: decorador do histórico de etapas; toda mudança de etapa (avançar, finalizar,
  declinar, concluir) entrega o prazo da etapa que sai e abre o da etapa que chega, na mesma transação.
- Rotina horária ganha `avs.rotinas.verificarPrazosDasAreas()` (preenchimento retroativo + avisos
  `av.area_vencendo` e `av.area_atrasada`, com deduplicação por chave).
- O servidor confere a regra do término no aceite (`exigirJustificativaDoPrazo`), não só a tela.
- Canais IPC novos: `avs:obter-prazos-config` (leitura), `avs:salvar-prazos-config` (administração) e
  `avs:entregas-no-prazo` (leitura).
- Calendário do núcleo (`calendario.ts`): dias corridos, dias úteis e dia local.

## 0.3.0 — 11/11/2026

### Novidades
- **Agente no Chat com IA (Projetos):** além de responder, a IA propõe alterações nos cronogramas:
  - dar baixa em atividades;
  - atualizar o percentual;
  - ajustar datas;
  - criar atividades encaixadas na fase e na posição certas;
  - arrumar a sequência cronológica de uma fase.

  A proposta aparece como um cartão no chat, com o que muda (antes → depois). **Nada é gravado até a pessoa
  clicar em "Aplicar"**. Tudo entra numa transação só, com as mesmas regras da tela. Se alguém alterou a
  tarefa depois da proposta, nada é aplicado e o cartão mostra o motivo. Só quem pode editar tarefas recebe
  o agente e o "Aplicar"; quem só consulta continua com o chat de perguntas.
- **Ponto de corte do uso multiusuário:**
  - o que foi criado antes de 11/11/2026 às 14h (5 projetos sem código e as AVs 26-028 a 26-033) virou
    **histórico**, com prefixo `H-` (ex.: H-AV 26-028);
  - o histórico fica em abas próprias ("Histórico" em AVs e em Projetos) e sai dos contadores, mas continua
    editável e segue no chat com IA, nas análises, nos relatórios e nos avisos de prazo;
  - a numeração do uso real recomeça em **AV 26-001 → SD 26-001 → PRO 26-001**.
- **Menu Notificações:** no fim do menu lateral, com bolinha vermelha de não lidas e filtro "Não lidas". O
  sino da barra superior passa a só sinalizar (ponto vermelho) e leva ao menu.
- **Tema claro por padrão.** O tema agora é guardado em cada computador, e não mais no banco compartilhado.
  Antes, quem escolhia o escuro mudava o tema de todos.

### Técnico
- Migrações:
  - 0042: coluna `historico` em `av`, `sd` e `cronogramas`; índice único de (ano, sequencial) só fora do
    histórico;
  - 0043: tabela `ia_propostas` e coluna `proposta_id` nas falas do chat.
- Agente:
  - laço de ferramentas na API da Anthropic (`ver_cronograma` e `propor_alteracoes`), com no máximo 8
    rodadas e fallback por recusa;
  - entradas validadas com zod, na infraestrutura;
  - lote aplicado em `tarefas.comandos.aplicarAlteracoes`.
- Canais IPC `ia:aplicar-proposta` (permissão `tarefas`) e `ia:descartar-proposta`.

## 0.2.2 — 11/11/2026

### Novidades
- **Modo Apresentação para todos os usuários:** serve de tutorial prático. Fica no painel inicial e no topo de
  **Tutoriais** ("Fazer o tour guiado"). Abre só os dados fictícios, numa pasta local; os dados reais não são
  abertos nem alterados. Ao sair, o app reinicia e pede o login de novo.
- **Atualização do sistema (administrador, painel inicial):**
  - "Pedir fechamento para atualizar", com prazo de 2, 5, 10 ou 15 minutos e mensagem opcional;
  - em todos os apps abertos (inclusive na tela de login e no modo apresentação) aparece um aviso na frente
    da tela, com contagem regressiva, "Fechar agora" e "Salvar meu trabalho primeiro" (minimiza; no último
    minuto o aviso volta para a frente);
  - no fim do prazo o app fecha sozinho e, por até 30 minutos, não abre; a versão nova libera ao ser aberta;
  - lista "Apps abertos agora", com usuário (ou "Tela de login"), computador, usuário do Windows, versão e
    modo, para saber quem ainda trava o executável.

### Técnico
- Quadro da atualização em arquivos na pasta de produção (`controle-de-atualizacao/`: `aviso.json` e um
  arquivo por app aberto), fora do banco, para valer também no modo apresentação.
- `npm run publicar` (`scripts/publicar-producao.ps1`):
  - recusa se houver apps abertos;
  - move o executável em uso para `Versões anteriores` (só a última versão anterior fica guardada);
  - copia o novo com o nome fixo e confere o hash.

## 0.2.1 — 11/11/2026

### Novidades
- **Chat com IA reconhece quem está perguntando:** a IA recebe o nome, o departamento, o perfil, os papéis
  (Gerente de Engenharia, Gestor de Programa, competências) e o recurso vinculado do usuário logado. Assim,
  perguntas como "quais são as minhas tarefas?" ou "que AVs estão comigo?" passam a ser respondidas.
- **Histórico de conversas do chat:** barra à esquerda com "Nova conversa" e as conversas anteriores do
  usuário, separadas por escopo (Projetos e AVs). Dá para retomar ou excluir uma conversa. Cada pessoa só vê
  as próprias conversas; as que ficam 90 dias sem uso são apagadas automaticamente.

### Técnico
- Migração 0041 (`ia_conversas` e `ia_conversa_mensagens`), aplicada sozinha na primeira abertura, com backup
  antes.
- Novos canais IPC `ia:listar-conversas`, `ia:obter-conversa` e `ia:excluir-conversa`. A posse da conversa é
  conferida no servidor.
- **Atenção (privacidade):** nome, departamento e papéis do usuário passam a ser enviados à Anthropic junto com a
  pergunta. Os nomes dos responsáveis já eram enviados nos dados.

## 0.2.0 — 12/11/2026

### Novidades
- **Novo nome:** Gestão de Novos Desenvolvimentos (AV-SD-PRO). Módulos: Gestão AVs, Gestão SDs e Gestão de
  Projetos (antes "Cronogramas"). O executável passa a se chamar `GestaoNovosDesenvolvimentos-0.2.0-portatil.exe`.
- **Código único AV → SD → PRO** no formato `AA-SSS` (ex.: AV 26-001 → SD 26-001 → PRO 26-001). AVs e SDs
  existentes são renumeradas na primeira abertura; o número antigo fica no histórico da AV.
- **Formulário da SD** (passagem de bastão Comercial → Engenharia):
  - o responsável Comercial da AV informa a data de envio da cotação e o nº do PO, anexa a evidência de
    oficialização do cliente (e-mail .msg/.eml, PDF, Office ou imagem) e abre a SD;
  - no fim da página, o **aceite** é dado só pelo Gerente de Engenharia ou por um Gestor de Programa: fecha a
    SD, cria o projeto `PRO AA-SSS` e leva a AV para "Projeto Criado". A Engenharia também pode devolver a SD
    ao Comercial, com motivo.
- **Papéis e competências** na tela de Usuários (administrador): competências por área da AV, "só visualiza",
  Gerente de Engenharia e Gestor de Programa.
- **Liberação fracionada nas abas da AV:** o primeiro bloco incompleto fica em destaque, os completos ganham selo
  e os seguintes ficam esmaecidos até o anterior ser preenchido (continuam editáveis). Indicador
  "N de M blocos" no topo da aba.
- **Inserir linha no cronograma, estilo Word:** alça ⊕ na borda esquerda entre as linhas.
- **Checklist de entrada técnica (Eng. Produto) com N/A:** terceira opção por item, para registrar que foi visto
  mas não se aplica. O bloco mostra o que falta para ficar completo.
- **Ícone do app** (conceito "Fluxo": três marcos em ascensão, AV → SD → PRO).
- **Parecer da Engenharia na SD:** campo antes dos botões de aceite. É o motivo obrigatório para devolver ao
  Comercial (ex.: anexo não é de fato o PO) e uma observação opcional no aceite, que fica registrada na SD.
- **Notificações (sino na barra superior):** contador de não lidas, lista com as 50 mais recentes, "marcar todas
  como lidas" e aviso nativo do Windows quando chega algo novo com o app aberto. Eventos:
  - AV: designação como responsável de área, etapa liberada para a sua área, AV declinada, dados do grupo
    aplicados, AV concluída com projeto criado;
  - SD: Pré-SD criada (Comercial), SD aberta (Gerente de Engenharia e Gestores de Programa), SD aceita e SD
    devolvida (Comercial, com o parecer);
  - Sistema: novas permissões no fluxo AV/SD, falha no backup automático (administradores).
- **E-mail no cadastro de usuários** (opcional), base do futuro status report por e-mail.
- **Recursos vinculados a usuários:** no cadastro de Recursos, campo "Usuário do sistema" (um usuário por
  recurso). A lista mostra quem está vinculado.
- **Notificações de Projetos** (para o usuário vinculado ao responsável da tarefa): tarefa atribuída, tarefa
  liberada (todas as predecessoras concluídas), datas deslocadas por atraso de outra tarefa, tarefa vencendo em até
  2 dias e tarefa atrasada.
- **Aviso de prazo do cliente na AV:** a 5 dias do prazo (ou vencido), o responsável da etapa atual é avisado.
- Os avisos de prazo são verificados na abertura do app e a cada hora, e cada um sai uma única vez por prazo, mesmo
  com vários computadores abertos.

- **Equipe FERKODA cadastrada** com departamento (Comercial, Eng. Processo, Gestão de Projetos, Qualidade, PCP,
  Financeiro), competências e papéis de aceite. Todos (menos o erico) entram pela primeira vez **sem senha**:
  informam o usuário, cadastram o e-mail e criam a senha. Logins: primeiro nome ou nome.sobrenome
  (ex.: `leandro.cruz`, `andre.pinto`). O administrador pode "Exigir novo primeiro acesso" (esqueci a senha).
- **Menu Tutoriais** nos três módulos, com o passo a passo para a equipe.
- **Modo Apresentação** (administrador, botão no painel inicial): o app reinicia com dados fictícios numa pasta
  própria no computador local (`%TEMP%\gestao-novos-desenvolvimentos\apresentacao`), recriada a cada entrada, e abre um **roteiro guiado de 18 passos** com destaque
  na tela, navegação automática e preenchimento ao vivo do parecer da SD. Setas ← → avançam, Esc pausa.
  "Sair da apresentação" reinicia com os dados reais, que nunca são abertos nesse modo.

### Dados e multiusuário
- **Backup automático** do banco em `backups/` (ao lado do .db): antes de toda atualização de estrutura e uma vez
  por dia; mantém 7 dias, 4 semanas e as 3 últimas pré-atualização.
- **Gravação otimista:** se outra pessoa salvou a mesma aba depois que você a abriu, o app avisa e oferece
  "Recarregar", em vez de apagar o trabalho dela.
- **Banco ocupado:** espera até 5 s pelo outro PC antes de desistir, com mensagem clara.
- Operações que gravam em várias tabelas (avançar etapa, finalizar AV, aceite da SD, criar grupo, copiar
  estrutura, inserir/duplicar tarefa) passam a ser atômicas.

### Correções e segurança
- Links de evidência não abrem mais programas ou scripts (.exe, .bat, .ps1…) nem esquemas como `file:`.
- Canais de gravação das AVs exigem permissão de edição também no processo principal.
- Datas exibidas no fuso local (antes, após as 21h aparecia o dia seguinte).
- Abas da AV mostram "somente leitura" para quem não é o responsável da área.
- Projeto criado a partir de SD não pode ser excluído (use "Arquivado").
- Fim do aviso "ainda não implementado" na etapa SD Aberta.
- IA: somente Anthropic (Claude); chaves antigas do Google/OpenRouter são apagadas do banco.

### Removido
- Componentes sem uso (`SecaoNaoImplementada`, `BarraProgresso`) e duplicações de formatação de data.

### Pendências conhecidas (próximas versões)
- O banco continua em SQLite numa pasta de rede. Funciona com backup e gravação otimista, mas, se o uso
  simultâneo crescer, o caminho seguro é um servidor de banco (PostgreSQL ou API).
- Cálculos de custo ainda são feitos na tela e gravados como vieram; vão para o processo principal.
- Regra única de "tarefa atrasada" (hoje há três definições: tela, portfólio e IA).
- Cifra das chaves de IA com `safeStorage` do Windows; versões de dependências fixadas.
- Cancelamento de SD (status existe, sem fluxo na tela).
- Notificar também o gestor do projeto (o projeto ainda não tem campo de gestor).
- Status report automático por e-mail (notificações e próximas atividades): precisa de um serviço que rode sem o
  app aberto (tarefa agendada do Windows, Power Automate ou serviço dedicado) e de conta SMTP/Microsoft 365.
