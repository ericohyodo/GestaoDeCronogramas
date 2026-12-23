<#
.SYNOPSIS
  Publica o executável gerado por `npm run dist` na pasta de produção (rede).

.DESCRIPTION
  1. Confere que o .exe da versão do package.json existe em dist\.
  2. Apps abertos: a partir da 0.13.0 o app roda de uma cópia local e não prende o .exe da rede, então
     apps 0.13.0+ abertos só geram aviso (eles fecham sozinhos 5 min depois da publicação). Apps mais
     antigos rodando pela rede ainda bloqueiam, salvo com -IgnorarAppsAbertos.
  3. Move os executáveis anteriores para "Versões anteriores", com a versão no nome. NADA é apagado lá.
     Um executável ainda preso fica onde está (aviso) e é movido na próxima publicação. Depois da cópia
     conferida, só as -VersoesMantidas (5) mais novas ficam lá; as demais são apagadas.
  4. Copia o novo como "APP Gestao Novos Desenvolvimentos - X.Y.Z.exe" (a versão faz parte do nome),
     confere o hash e grava controle-de-atualizacaoersao-publicada.json, que avisa os apps abertos.
  5. Cria (ou atualiza) o atalho "Gestão de Novos Desenvolvimentos.lnk" na pasta acima da produção
     (ex.: E:\COMERCIAL - AV), apontando para a versão recém-publicada.
  O banco e os backups não são tocados: a nova versão aplica as migrações (com backup) na primeira abertura.

.PARAMETER Destino
  Pasta de produção.

.PARAMETER PastaDoAtalho
  Pasta onde o atalho é criado. Padrão: a pasta acima da produção (ex.: E:\COMERCIAL - AV).

.PARAMETER Forcar
  Publica mesmo que a mesma versão já esteja na pasta.

.EXAMPLE
  npm run publicar
#>
[CmdletBinding()]
param(
  [string]$Destino = 'E:\COMERCIAL - AV\APP - Gestão de Novos Desenvolvimentos - AV-SD-PRO',
  [string]$PastaDoAtalho = (Split-Path -Parent $Destino),
  [switch]$Forcar,
  # Publica mesmo com apps aparecendo como abertos (ex.: instância presa na tela de login). Só com autorização
  # explícita: quem estiver com o app aberto precisa fechá-lo antes de entrar de novo.
  [switch]$IgnorarAppsAbertos,
  # Quantos executáveis ficam em "Versões anteriores" (os mais novos); os demais são apagados.
  [ValidateRange(1, 50)]
  [int]$VersoesMantidas = 5
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

# ---------------------------------------------------------------------------------------------------------
# Configuração
# ---------------------------------------------------------------------------------------------------------
$PrefixoDoExe = 'APP Gestao Novos Desenvolvimentos'
$PastaAnteriores = Join-Path $Destino 'Versões anteriores'
$Repositorio = Split-Path -Parent $PSScriptRoot
$ValidadeDoSinalEmSegundos = 90

<#
  Falha com mensagem clara e código de saída 1.
  @param Mensagem texto mostrado ao usuário
#>
function Parar([string]$Mensagem) {
  Write-Host ''
  Write-Host "PUBLICAÇÃO CANCELADA: $Mensagem" -ForegroundColor Red
  exit 1
}

<#
  Apps abertos agora, segundo o quadro de atualização (cada app renova o seu arquivo a cada 30 s).
  @returns lista de objetos com usuario, computador, usuarioDoWindows e modo
#>
function Obter-AppsAbertos {
  $pastaApps = Join-Path $Destino 'controle-de-atualizacao\apps'
  if (-not (Test-Path -LiteralPath $pastaApps)) { return @() }
  $limite = (Get-Date).ToUniversalTime().AddSeconds(-$ValidadeDoSinalEmSegundos)
  $abertos = @()
  foreach ($arquivo in Get-ChildItem -LiteralPath $pastaApps -Filter '*.json' -ErrorAction SilentlyContinue) {
    try {
      $app = Get-Content -LiteralPath $arquivo.FullName -Raw -Encoding UTF8 | ConvertFrom-Json
      $sinal = if ($app.ultimoSinal -is [datetime]) { $app.ultimoSinal.ToUniversalTime() } else {
        [datetime]::Parse($app.ultimoSinal, [Globalization.CultureInfo]::InvariantCulture, [Globalization.DateTimeStyles]::AdjustToUniversal)
      }
      if ($sinal -ge $limite) { $abertos += $app }
    } catch {
      # arquivo sendo gravado ou corrompido: ignora
    }
  }
  return $abertos
}

# ---------------------------------------------------------------------------------------------------------
# 1. Executável novo
# ---------------------------------------------------------------------------------------------------------
$versao = (Get-Content -LiteralPath (Join-Path $Repositorio 'package.json') -Raw -Encoding UTF8 | ConvertFrom-Json).version
$novo = Join-Path $Repositorio "dist\GestaoNovosDesenvolvimentos-$versao-portatil.exe"
if (-not (Test-Path -LiteralPath $novo)) { Parar "não encontrei $novo. Rode 'npm run dist' antes." }
if (-not (Test-Path -LiteralPath $Destino)) { Parar "a pasta de produção não existe ou está fora do ar: $Destino" }

$alvo = Join-Path $Destino "$PrefixoDoExe - $versao.exe"
# Executáveis já na pasta (inclusive o antigo de nome fixo, sem versão): serão guardados em "Versões anteriores".
$emUso = @(Get-ChildItem -LiteralPath $Destino -File -Filter "$PrefixoDoExe*.exe" -ErrorAction SilentlyContinue)
$versaoEmUso = if ($emUso.Count -gt 0) { ($emUso | ForEach-Object { $_.VersionInfo.ProductVersion }) -join ', ' } else { $null }
if ((Test-Path -LiteralPath $alvo) -and -not $Forcar) {
  Parar "a versão $versao já está publicada. Use -Forcar para copiar de novo."
}
Write-Host "Publicando a versão $versao (em uso: $(if ($versaoEmUso) { $versaoEmUso } else { 'nenhuma' }))."

# ---------------------------------------------------------------------------------------------------------
# 2. Ninguém pode estar com o app aberto
# ---------------------------------------------------------------------------------------------------------
<#
  O app desta versão roda de uma cópia local (não prende o .exe da rede)?
  @param Versao versão no formato X.Y.Z
#>
function Roda-DaCopiaLocal([string]$Versao) {
  try { return ([version]$Versao) -ge ([version]'0.13.0') } catch { return $false }
}

$abertos = @(Obter-AppsAbertos)
$abertosPelaRede = @($abertos | Where-Object { -not (Roda-DaCopiaLocal $_.versao) })
if ($abertos.Count -gt 0 -and $abertosPelaRede.Count -eq 0) {
  Write-Host "Há $($abertos.Count) app(s) aberto(s) em versão com cópia local: eles fecham sozinhos 5 min depois da publicação." -ForegroundColor Yellow
} elseif ($abertos.Count -gt 0) {
  Write-Host 'Apps ainda abertos:' -ForegroundColor Yellow
  foreach ($app in $abertos) {
    $quem = if ($app.usuario) { $app.usuario } else { 'tela de login' }
    Write-Host ("  - {0} no {1} (Windows: {2}, modo {3})" -f $quem, $app.computador, $app.usuarioDoWindows, $app.modo)
  }
  if ($IgnorarAppsAbertos) {
    Write-Host 'Seguindo mesmo assim (-IgnorarAppsAbertos).' -ForegroundColor Yellow
  } else {
  Parar "peça o fechamento pelo painel inicial do app (Atualização do sistema) e rode de novo quando todos fecharem."
  }
}

# ---------------------------------------------------------------------------------------------------------
# 3. Executáveis em uso -> Versões anteriores (com a versão no nome; nada é apagado)
# ---------------------------------------------------------------------------------------------------------
$guardados = @()   # pares origem/destino, para desfazer se a cópia falhar
$aGuardar = @($emUso | Where-Object { $_.FullName -ne $alvo })
if ($aGuardar.Count -gt 0) { New-Item -ItemType Directory -Force -Path $PastaAnteriores | Out-Null }
foreach ($arquivo in $aGuardar) {
  $versaoDoArquivo = $arquivo.VersionInfo.ProductVersion
  $destinoGuardado = Join-Path $PastaAnteriores "$PrefixoDoExe - $versaoDoArquivo.exe"
  if (Test-Path -LiteralPath $destinoGuardado) {
    # Já existe uma cópia dessa versão: preserva as duas, sem sobrescrever.
    $destinoGuardado = Join-Path $PastaAnteriores ("$PrefixoDoExe - $versaoDoArquivo ({0}).exe" -f (Get-Date -Format 'yyyyMMdd-HHmmss'))
  }
  try {
    Move-Item -LiteralPath $arquivo.FullName -Destination $destinoGuardado
    $guardados += [pscustomobject]@{ Origem = $arquivo.FullName; Destino = $destinoGuardado }
  } catch {
    # Preso por alguém abrindo o app agora: fica na pasta (o atalho já aponta para o novo) e sai na próxima.
    Write-Host "Aviso: $($arquivo.Name) está em uso e ficou na pasta; será movido na próxima publicação." -ForegroundColor Yellow
  }
}

<#
  Apaga de "Versões anteriores" os executáveis além dos $VersoesMantidas mais novos (ordem pela versão do
  arquivo; empate pela data de gravação). Só roda depois que a versão nova foi copiada e conferida.
  @returns lista dos nomes apagados
#>
function Limpar-VersoesAnteriores {
  if (-not (Test-Path -LiteralPath $PastaAnteriores)) { return @() }
  $arquivos = @(Get-ChildItem -LiteralPath $PastaAnteriores -File -Filter "$PrefixoDoExe*.exe")
  $ordenados = @($arquivos | Sort-Object -Descending -Property `
      @{ Expression = { try { [version]$_.VersionInfo.ProductVersion } catch { [version]'0.0.0' } } },
      @{ Expression = { $_.LastWriteTime } })
  $apagados = @()
  foreach ($arquivo in ($ordenados | Select-Object -Skip $VersoesMantidas)) {
    try {
      Remove-Item -LiteralPath $arquivo.FullName -Force
      $apagados += $arquivo.Name
    } catch {
      Write-Host "Aviso: não consegui apagar $($arquivo.Name); fica para a próxima publicação." -ForegroundColor Yellow
    }
  }
  return $apagados
}

# ---------------------------------------------------------------------------------------------------------
# 4. Copia o novo e confere
# ---------------------------------------------------------------------------------------------------------
try {
  Copy-Item -LiteralPath $novo -Destination $alvo -Force
  if ((Get-FileHash -LiteralPath $alvo).Hash -ne (Get-FileHash -LiteralPath $novo).Hash) {
    throw 'o hash da cópia não confere com o executável gerado.'
  }
} catch {
  Remove-Item -LiteralPath $alvo -Force -ErrorAction SilentlyContinue
  foreach ($g in $guardados) { Move-Item -LiteralPath $g.Destino -Destination $g.Origem }
  Parar "falha ao copiar a versão nova; a anterior foi devolvida ao lugar. Detalhe: $($_.Exception.Message)"
}

# Avisa os apps abertos (lido pela vigia de cada app). Gravação atômica: temporário + troca.
$pastaDeControle = Join-Path $Destino 'controle-de-atualizacao'
New-Item -ItemType Directory -Force -Path $pastaDeControle | Out-Null
$arquivoDaVersao = Join-Path $pastaDeControle 'versao-publicada.json'
$temporario = "$arquivoDaVersao.tmp"
$conteudo = @{ versao = $versao; publicadaEm = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ss.fffZ') } | ConvertTo-Json
[IO.File]::WriteAllText($temporario, $conteudo, (New-Object Text.UTF8Encoding($false)))
Move-Item -LiteralPath $temporario -Destination $arquivoDaVersao -Force

# ---------------------------------------------------------------------------------------------------------
# 5. Atalho para a versão publicada (falha aqui não desfaz a publicação, só avisa)
# ---------------------------------------------------------------------------------------------------------
$atalho = Join-Path $PastaDoAtalho 'Gestão de Novos Desenvolvimentos.lnk'
try {
  $shell = New-Object -ComObject WScript.Shell
  $link = $shell.CreateShortcut($atalho)
  $link.TargetPath = $alvo
  $link.WorkingDirectory = $Destino
  $link.IconLocation = "$alvo,0"
  $link.Description = "Gestão de Novos Desenvolvimentos (AV-SD-PRO) - versão $versao"
  $link.Save()
} catch {
  $atalho = $null
  Write-Host "Aviso: não consegui criar o atalho em '$PastaDoAtalho'. A publicação foi concluída. Detalhe: $($_.Exception.Message)" -ForegroundColor Yellow
}

# Retenção de "Versões anteriores" (cada .exe tem ~100 MB; qualquer versão pode ser gerada de novo pelo git).
$apagados = @(Limpar-VersoesAnteriores)

Write-Host ''
Write-Host "Versão $versao publicada em: $alvo" -ForegroundColor Green
foreach ($g in $guardados) { Write-Host "Versão anterior guardada em: $($g.Destino)" }
if ($atalho) { Write-Host "Atalho atualizado em: $atalho" }
if ($apagados.Count -gt 0) { Write-Host "Versões antigas apagadas (mantidas as $VersoesMantidas mais novas): $($apagados -join ', ')" }
Write-Host 'Na primeira abertura, a nova versão faz backup do banco, aplica as migrações e libera o aviso de atualização.'
