# Exportar o Mapa de Custo em Excel — plano de implantação (0.19.0)

## Contexto
Na aba **Mapa de Custo** da AV, gerar um arquivo `.xlsx` com tudo o que tem valor em R$, transformando os blocos
da tela em tabelas. Hoje o app só exporta PDF (módulo `impressao`) e não tem biblioteca de Excel.

## Ajustes feitos na implementação
- **Biblioteca:** `write-excel-file` 4.1.17 no lugar do exceljs (exceljs parado desde 2023, com dependências
  antigas). Sem "Tabela do Excel" com filtro: cada bloco é um intervalo formatado (cabeçalho azul, faixas,
  subtotal). Alerta moderado do `npm audit` herdado do `minimatch` (glob), caminho que não usamos.
- **Quem monta as tabelas é o renderer** (`renderer/modulos/avs/planilha-mapa-custo.ts`), reaproveitando rótulos
  e regras da tela; o main confere a permissão de Custo, valida a forma, completa o cabeçalho e grava.
- Resumo de investimento por área (Produto/Processo/total), não Ferkoda × Cliente: os da Eng. Produto não têm
  "quem paga". O "Pago por" aparece linha a linha na tabela da Eng. Processo.

## Decisões fechadas com o Érico (14/12/2026)
| Tema | Decisão |
|------|---------|
| Escopo | Mapa de Custo (5 blocos) **+ investimentos** (Eng. Produto e Eng. Processo) **+ custos logísticos** (PCP) |
| Layout | **Uma aba só**, tabelas empilhadas na ordem da tela |
| Fonte | **O que está na tela** para o Mapa de Custo (inclui o que não foi salvo); investimentos e logística vêm do que está **salvo** (são de outras abas) |
| Rascunho | **Sem aviso** de alterações não salvas no arquivo |
| Cálculo | **Valores fixos** (sem fórmulas), exatamente como no app |
| Cabeçalho | Nº da AV, descrição, cliente, volume anual, Incoterm, quem exportou e data/hora |
| Permissão | **Só quem edita a área de Custo** (responsável de Custo e administradores) — conferido no renderer e no servidor |

## Layout do arquivo (aba única "Mapa de Custo")
1. **Cabeçalho:** "Mapa de Custo — AV 26-xxx", descrição, cliente, volume anual, Incoterm, observações, "Exportado por … em dd/mm/aaaa hh:mm".
2. **Matéria-prima** → Código | Descrição | Qtde bruta | Qtde líquida | UM | Custo unit. (R$) | Custo total (R$) + linha **Subtotal**.
3. **Outros insumos** → mesmas colunas + Subtotal.
4. **Embalagem** → mesmas colunas + Subtotal.
5. **Mão de obra por processo** → Processo | Máquina | Pç/h | Eficiência (%) | Colaboradores | Taxa MOD | Taxa MOI | Taxa GGF | Custo total (R$/pç) + Subtotal.
6. **Custo por peça** = soma dos 4 subtotais acima (o mesmo "Total geral" da tela).
7. **Investimentos — Eng. Produto** → Descrição | Classificação | Valor (R$) + Subtotal.
8. **Investimentos — Eng. Processo** → Peça (bloco) | Operação | Categoria | Descrição | Pago por | Valor (R$) (+ os investimentos do formato antigo por categoria, se houver) + Subtotal.
9. **Custos logísticos (PCP)** → Descrição | Valor (R$) + Subtotal.
10. **Resumo final:** Custo por peça · Investimento total (Ferkoda × Cliente) · Logística total.
   **Não somar** custo por peça com investimentos e logística: são grandezas diferentes (R$/peça × R$ totais).

Cada bloco vira uma **Tabela do Excel** (cabeçalho com filtro, faixas alternadas), com título acima. Blocos
sem linhas aparecem com "Sem itens". Formatos: R$ com 4 casas nos custos por peça (o app arredonda em 4),
R$ com 2 casas em investimentos e logística, números em pt-BR pelo próprio Excel; colunas com largura
ajustada, texto longo com quebra de linha, cabeçalho congelado não se aplica (várias tabelas).

## Arquitetura (segue o padrão do `exportar-pdf`)
Renderer monta só os **dados**; o main valida, confere permissão, busca o resto e grava o arquivo.

1. **Contrato** — `contratos/avs.contrato.ts`
   - `ExportarMapaCustoExcelEntrada { avId; incoterm; observacoes; materiais: ItemCustoMaterialEntrada[]; processo: ItemCustoProcessoEntrada[] }` (reaproveita os tipos de entrada do `salvarSecaoCusto`).
   - Resposta `{ caminho: string } | null` (null = cancelou o diálogo).
   - Canal novo em `CANAIS.avs` e método em `contratos/api-desktop.ts` + preload.
2. **Validação** — esquema zod em `electron/nucleo/infraestrutura/ipc/esquemas.ts` (ou junto aos esquemas das AVs), reaproveitando o do `salvarSecaoCusto`; limites de tamanho de texto e de nº de linhas.
3. **Caso de uso** — `electron/modulos/avs/aplicacao/casos-de-uso/exportar-mapa-custo-excel.ts`
   - Carrega a AV; `autorizacao.exigirEdicaoDaArea(av, 'custo')` (`electron/modulos/avs/aplicacao/autorizacao.ts`).
   - Busca investimentos salvos (seções Produto e Processo, incluindo os por operação — mesma fonte do `investimentoTotal` em `obter-relatorio-avs.ts`) e custos logísticos (seção PCP).
   - Pergunta o destino **antes** de gerar (cancelou → `null`); nome sugerido `Mapa de Custo - AV 26-xxx.xlsx` com `nomeDeArquivo()` de `impressao/aplicacao/exportar-pdf.ts`.
   - Monta um "modelo de planilha" puro (seções, linhas, subtotais) → **testável sem Excel**.
   - Porta `GeradorDeExcel` gera os bytes; `DestinoDoArquivo` grava e abre.
4. **Infraestrutura**
   - `electron/modulos/avs/infraestrutura/gerador-de-excel-exceljs.ts` — converte o modelo em `.xlsx` com **exceljs** (Tabelas, formatos, larguras).
   - Generalizar `DestinoDoArquivoElectron` (`impressao/infraestrutura/destino-do-arquivo-electron.ts`) para receber título e filtro (PDF/Excel), em vez de duplicar. Mensagem de erro de gravação já cobre "arquivo aberto em outro programa".
5. **Controlador IPC** — registrar em `controlador-ipc-avs.ts` com o esquema novo.
6. **Renderer** — `AbaMapaCusto.tsx`
   - Botão **"Exportar Excel"** (ícone `FileSpreadsheet`) ao lado de "Sugerir com IA", visível só com `podeEditarAreaDaAv(meuPerfil, av.membros.custo?.id, 'custo')`.
   - Envia o estado atual (reaproveita a montagem de `materiais`/`paraItensProcesso` já usada no `salvar` — extrair para uma função comum para não duplicar).
   - Estado "Gerando…", erro com `MensagemErro`; sucesso abre o arquivo.
7. **Dependência** — `exceljs` com **versão fixa** (sem `^`) em `devDependencies` (o tsup empacota no `main.js`, como as demais). Antes de adotar: conferir na documentação oficial a API usada (`Workbook`, `addTable`, `numFmt`, `writeBuffer`) e rodar `npm audit` — **não verificado ainda**.
8. **Patch Notes** — `CHANGELOG.md` 0.19.0 e `package.json` 0.19.0. Sem migração de banco.

## Riscos e pontos de atenção
- **Dados mistos:** Mapa de Custo da tela (pode estar sem salvar) + investimentos/logística salvos. Decidido não avisar; fica registrado aqui.
- **Arquivo contém cliente e custos:** informação confidencial; o arquivo sai do controle do app ao ser salvo. Restrito a quem edita Custo.
- **exceljs:** biblioteca grande (~1 MB no bundle) e com ritmo de manutenção a confirmar; alternativa seria SheetJS pela CDN oficial (o pacote `xlsx` do npm está desatualizado). Validar o empacotamento no `npm run dist`.
- Valores fixos: quem simular no Excel precisa recalcular à mão (decisão do Érico).

## Testes
- **Unitários** (`testes/unitarios/avs/`): modelo da planilha — ordem dos blocos, subtotais, custo por peça igual ao "Total geral" da tela, blocos vazios, investimentos por operação somados certo, Ferkoda × Cliente.
- **Integração** (`testes/integracao/`): caso de uso com dublês — sem permissão de Custo → erro; cancelar o diálogo → `null`; arquivo gerado reabre com exceljs e tem as tabelas e valores esperados.
- **Manual no app (npm run dev):** exportar uma AV completa e uma vazia, abrir no Excel, conferir formatos pt-BR e larguras; usuário sem Custo não vê o botão.
- `npm run typecheck`, `npm run lint`, `npm test`, `npm run dist` (garante que o exceljs empacota).

## Ordem de execução
1. Instalar exceljs (versão fixa) e conferir a API → 2. modelo da planilha + testes unitários → 3. gerador exceljs →
4. contrato, esquema, caso de uso, IPC + testes de integração → 5. botão na aba → 6. verificação no app → 7. CHANGELOG/versão e commit.
