# Pacote 01/12/2026 — responsáveis da AV, embalagem, anexos, proposta Ferkoda, login, e-mails e publicação

- **Data:** 01/12/2026
- **Versão alvo:** 0.13.0 (pode ser dividida em 0.13.x por fase)
- **Status:** plano aprovado nas respostas do Érico em 01/12; item 5 com uma dúvida aberta (seção 5).
- **Migrações:** a próxima livre é a **0060**. Nunca editar migração já salva.

## Fases de entrega

| Fase | Conteúdo | Por quê nesta ordem |
|---|---|---|
| A | Publicação sem travar (seção 7) + item 5 (login) | Tira o atrito de publicar antes das versões grandes |
| B | Itens 1 e 2 (responsáveis configuráveis, área Embalagem, farol) | Mesma mudança de modelo de responsáveis |
| C | Itens 3 e 4 (documentos do Comercial, proposta Ferkoda com aprovação) | Anexos e fluxo |
| D | E-mails (seção 6), depois da aprovação dos modelos visuais | Depende dos gatilhos novos das fases B e C |

---

## 1. Responsáveis na criação da AV

**Decisões:** Comercial = quem abre a AV (não editável). Eng. Produto, Processo, PCP, Custo e Embalagem selecionáveis só entre usuários com a competência da área. Padrões configuráveis pelo administrador.

| Área | Padrão |
|---|---|
| Comercial | quem abre a AV |
| Eng. Produto | Gleidson (linha Fogões); Érico (demais linhas) |
| Eng. Processo | Leandro Cruz |
| PCP | Thiago |
| Mapa de Custo | André Navarro |
| Embalagem (nova) | Anderson |

**Implementação**
- Migração 0060: tabela `av_equipe_padrao(area, linha NULL = todas, usuario_id)`, semeada com os nomes acima pelo id; competência `produto` para Gleidson, Érico e Anderson (hoje ninguém tem).
- `equipe-padrao.ts` deixa de usar nomes fixos e lê a tabela; regra de linha: padrão da linha específica vence o geral.
- Tela nas Configurações das AVs (só administrador): uma linha por área, seletor filtrado por competência.
- `NovaAvModal.tsx`: Comercial travado; demais seletores filtrados pela competência; já vêm com o padrão preenchido.
- Validação no backend: designado sem a competência da área → erro `MEMBRO_SEM_COMPETENCIA`.

## 2. Bloco Embalagem e farol de preenchimento

**Decisões:** embalagens continuam na estrutura do produto (o custo lê a mesma árvore), mas num bloco separado abaixo de Materiais, editado pelo responsável da Embalagem. Bloco obrigatório para liberar a aba Produto.

**Implementação**
- Migração 0061: coluna `av.membro_embalagem` + área `embalagem` em competências e `Area`.
- Autorização: nós `tipo = 'embalagem'` só podem ser criados/alterados por `membro_embalagem` ou administrador; os demais nós seguem com `membro_produto`. A gravação passa a ser por bloco, para um não sobrescrever o outro.
- UI: `ArvoreDeEstrutura` filtra embalagens fora do bloco Materiais; novo bloco "Embalagem" lista as embalagens com o item da estrutura ao qual se aplicam (seletor do nó pai), quantidade de embalagens e peças por embalagem.
- **Farol lateral** na AV (barra vertical à direita do detalhe): um item por bloco obrigatório de cada aba, cinza = vazio, verde = completo (âmbar opcional = parcial). Usa os mesmos critérios de "bloco completo" que já existem na liberação de cada aba. Embalagem é um dos itens.
- Aviso ao tentar liberar a aba Produto sem embalagem: "Falta a embalagem (responsável: Anderson)".

## 3. Documentos do cliente na aba Comercial

**Decisões:** arrastar arquivos (inclusive e-mails do Outlook) para o bloco; se arrastar do Outlook não funcionar, salvar `.msg` e anexar. Ícone para abrir a pasta e salvar manualmente.

**Implementação**
- Bloco "Documentos do cliente" abaixo do desenho do item.
- Os arquivos vão para `<pasta da AV>\Comercial\` (cria a pasta da AV e a subpasta se faltarem).
- Lista lida **da própria pasta** (o que o usuário salvar manualmente também aparece). Sem tabela nova.
- Tipos: `.msg`, `.eml`, `.pdf`, `.xlsx`, `.xls`, `.docx`, `.doc`, imagens. Limite 25 MB por arquivo. Nome sanitizado; nunca sobrescreve (acrescenta " (2)").
- Arrastar do Outlook clássico: **não verificado** — o Outlook entrega a mensagem como conteúdo virtual, não como arquivo; testar no Electron 44. Plano B já definido.
- Botões: abrir arquivo, abrir pasta no Explorer.

## 4. Proposta Ferkoda de design (aba Produto)

**Decisões:** em cima, visualização do desenho anexado na aba Comercial; abaixo, o anexo "Desenho Ferkoda"; abaixo, "Alterações / justificativas" (obrigatório quando houver desenho Ferkoda). Criar a proposta exige aprovação do Comercial (quem abriu a AV) para o fluxo da AV continuar.

**Implementação**
- Migração 0062: tabela `av_proposta_design(av_id, justificativa, status 'pendente'|'aprovada'|'reprovada', enviada_em, enviada_por, decidida_em, decidida_por, motivo_reprovacao)`.
- Fluxo:
  1. Eng. Produto anexa o desenho Ferkoda e escreve a justificativa → "Enviar para aprovação".
  2. Status `pendente`: a AV fica **parada na aba Produto** (não libera a próxima etapa) e a farol mostra "Aprovação do Comercial".
  3. Comercial recebe notificação `av.proposta_design` (app + e-mail na fase D) e vê na aba Produto os dois desenhos lado a lado com Aprovar / Reprovar (motivo obrigatório).
  4. Aprovada → fluxo segue. Reprovada → volta para o Eng. Produto com o motivo.
- Sem desenho Ferkoda, nada muda no fluxo atual.

## 5. Login — opção de voltar ao login completo

**Estado atual:** o print enviado é o login completo (Usuário + PIN). A única outra tela é "Crie um PIN" (primeiro acesso / PIN redefinido), que já tem "Voltar ao login" desde a 0.12.0.

**Esclarecido em 01/12:** "login completo" é usuário + **senha** (não só o PIN). Faltam também "esqueci a senha" e um "primeiro acesso" explícito (pessoa nova usando o terminal de outra pessoa, ou alguém que já logou antes).

**Implementação** — a tela de login passa a ter três caminhos, e todas as telas secundárias ganham "Voltar ao login":
- **Entrar com PIN / Entrar com senha:** alternância no próprio formulário (o backend já aceita senha antiga; passa a aceitar senha livre de 6+ caracteres como alternativa ao PIN, definida em Meu perfil).
- **Esqueci minha senha/PIN:** informa o usuário → o app envia um **código de 6 dígitos** para o e-mail cadastrado (pela fila de e-mail da 0.12.0, envio imediato), válido por 15 min, 5 tentativas → cria PIN novo. Sem e-mail cadastrado: mensagem orientando a pedir a redefinição ao administrador (fluxo atual).
- **Primeiro acesso:** botão explícito que leva direto à tela de criar PIN (hoje só acontece se a pessoa digitar o usuário sem PIN).
- Migração: tabela `codigos_redefinicao(usuario_id, hash_do_codigo, expira_em, tentativas)`; código guardado só como hash.

**Decisão:** login `erico` continua sem PIN (risco registrado: qualquer pessoa que digite `erico` entra como administrador).

## 6. E-mails — versão inicial

**Formato:** HTML com layout em tabelas (compatível com o Outlook clássico, que usa o motor do Word) + versão em texto puro no mesmo e-mail. Logo embutido (CID). Sem links para o app.

**Modelos (aprovar antes de implementar):**
1. **Atribuição de AV** — enviado na designação (agrupado em janela de 30 min).
2. **Workflow diário** — seg–sex às 7h00, todas as pendências do destinatário (AVs, SDs, abertura de projeto, projetos).
3. **Prazos** — área vencendo/atrasada e prazo do cliente (5 dias / vencido).

Inclui também, a partir da fase C, o aviso de **proposta Ferkoda aguardando aprovação** (seção 4) dentro do workflow diário e como gatilho imediato ao Comercial.

**Implementação:** decorador do `Notificador` que, para os tipos acima, enfileira o e-mail em `email_saida` (motor da 0.12.0); agendador do resumo diário com chave de deduplicação por dia; modelos editáveis só pelo administrador.

## 7. Publicação sem travar

**Frente 1 — app roda de cópia local**
- Inicializador pequeno (`IniciarGestao.exe`, apontado pelo atalho): lê `versao-atual.json` na pasta de produção, copia o `.exe` da versão para `%LOCALAPPDATA%\GestaoNovosDesenvolvimentos\versoes\`, confere o hash e executa a cópia local. Mantém as 2 últimas versões.
- `publicar-producao.ps1`: copia o `.exe` novo com a versão no nome, grava `versao-atual.json` por último (troca atômica), não move executável em uso; versões antigas vão para "Versões anteriores" quando não estiverem travadas.

**Frente 2 — apps desatualizados fecham sozinhos**
- A vigia lê `versao-atual.json`; versão mais nova publicada → contagem regressiva de 5 min → fecha e reabre pelo inicializador.
- Trava no banco: app que encontra migração mais nova do que conhece não grava e pede para reiniciar (hoje **não existe** essa proteção).

**Frente 3 — instância ociosa se encerra**
- Na tela de login sem uso por 30 min, o app fecha. Logado e parado: só fecha se houver atualização pendente.

**Transição:** a primeira publicação com o inicializador exige trocar o atalho manualmente uma vez.

## O que não está neste pacote
- Gatilhos de e-mail além dos três modelos (SD, tarefas de projeto) — ficam para depois da versão inicial.
