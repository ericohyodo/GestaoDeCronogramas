import { spawn } from 'node:child_process';
import { ErroDeDominio } from '../../../nucleo/dominio/erro-de-dominio';
import type { ConsultaAccess, ParametroDeConsulta } from '../aplicacao/portas';

// =====================================================================================================
// Consulta só leitura a bancos Access (.mdb) via PowerShell + System.Data.OleDb (driver Microsoft ACE).
// Por que PowerShell: o Windows já traz o .NET com OleDb; um pacote nativo (odbc) exigiria recompilar para
// o Electron a cada versão. A conexão abre com Mode=Read (compartilhada, nunca exclusiva) e os valores
// vindos da tela entram só como parâmetros "?" — o SQL é fixo no código do app.
// =====================================================================================================

/** Tempo máximo de uma consulta (rede lenta ou banco travado não pode prender a tela). */
const TEMPO_LIMITE_MS = 30_000;
/** Limite da resposta (proteção contra consultas sem filtro). */
const TAMANHO_MAXIMO_SAIDA = 20 * 1024 * 1024;

// Script executado pelo PowerShell. Recebe { arquivo, sql, parametros } em base64 (UTF-8) na variável
// de ambiente CONSULTA_ACCESS e escreve as linhas em JSON na saída padrão.
const SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
try {
  $json = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($env:CONSULTA_ACCESS))
  $entrada = $json | ConvertFrom-Json
  if ($entrada.sql -notmatch '^\s*SELECT\s') { throw 'Somente consultas SELECT são permitidas.' }
  $conexao = $null
  foreach ($provedor in @('Microsoft.ACE.OLEDB.16.0', 'Microsoft.ACE.OLEDB.12.0')) {
    try {
      $arquivo = [string]$entrada.arquivo
      if ($arquivo.Contains(';') -or $arquivo.Contains('"')) { throw 'Caminho do banco inválido.' }
      $conexao = New-Object System.Data.OleDb.OleDbConnection("Provider=$provedor;Data Source=$arquivo;Mode=Read")
      $conexao.Open()
      break
    } catch {
      $conexao = $null
      if ($provedor -eq 'Microsoft.ACE.OLEDB.12.0') { throw }
    }
  }
  try {
    $comando = $conexao.CreateCommand()
    $comando.CommandText = [string]$entrada.sql
    $i = 0
    foreach ($valor in @($entrada.parametros)) {
      if ($null -eq $valor) { $valor = [DBNull]::Value }
      [void]$comando.Parameters.AddWithValue("p$i", $valor)
      $i++
    }
    $tabela = New-Object System.Data.DataTable
    $adaptador = New-Object System.Data.OleDb.OleDbDataAdapter($comando)
    [void]$adaptador.Fill($tabela)
    $linhas = New-Object System.Collections.ArrayList
    foreach ($linha in $tabela.Rows) {
      $objeto = [ordered]@{}
      foreach ($coluna in $tabela.Columns) {
        $valor = $linha[$coluna]
        if ($valor -is [DBNull]) { $valor = $null }
        elseif ($valor -is [DateTime]) { $valor = $valor.ToString('yyyy-MM-ddTHH:mm:ss') }
        $objeto[$coluna.ColumnName] = $valor
      }
      [void]$linhas.Add($objeto)
    }
    [Console]::Out.Write((ConvertTo-Json -InputObject @($linhas) -Depth 3 -Compress))
  } finally {
    $conexao.Close()
  }
} catch {
  [Console]::Error.Write($_.Exception.Message)
  exit 1
}
`;

/**
 * Traduz a falha do driver numa mensagem para o usuário, sem expor detalhes internos.
 * @param detalhe mensagem do PowerShell/OleDb
 * @param arquivo banco consultado
 */
function erroDeConsulta(detalhe: string, arquivo: string): ErroDeDominio {
  const texto = detalhe.toLowerCase();
  if (texto.includes('não está registrado') || texto.includes('not registered')) {
    return new ErroDeDominio(
      'SAFER_SEM_DRIVER',
      'Este computador não tem o driver do Access (Microsoft Access Database Engine 64 bits). Peça ao T.I. para instalar.',
    );
  }
  if (texto.includes('localizar o arquivo') || texto.includes('could not find file') || texto.includes('não é um caminho válido')) {
    return new ErroDeDominio('SAFER_INDISPONIVEL', `Banco do SAFER não encontrado ou inacessível: ${arquivo}`);
  }
  if (texto.includes('bloqueado') || texto.includes('locked') || texto.includes('já está em uso')) {
    return new ErroDeDominio('SAFER_INDISPONIVEL', 'O banco do SAFER está bloqueado no momento. Tente de novo em instantes.');
  }
  return new ErroDeDominio('SAFER_INDISPONIVEL', 'Não foi possível consultar o SAFER. Confira o caminho em Configurações das AVs.');
}

export class ConsultaAccessPowerShell implements ConsultaAccess {
  /**
   * Executa um SELECT parametrizado num banco Access, só leitura.
   * @param arquivo caminho do .mdb/.accdb
   * @param sql consulta SELECT com parâmetros `?`
   * @param parametros valores na ordem dos `?`
   * @returns linhas como objetos (coluna → valor; datas em ISO local)
   */
  consultar(arquivo: string, sql: string, parametros: readonly ParametroDeConsulta[] = []): Promise<Record<string, unknown>[]> {
    if (process.platform !== 'win32') {
      return Promise.reject(new ErroDeDominio('SAFER_INDISPONIVEL', 'A consulta ao SAFER só funciona no Windows.'));
    }
    const entrada = Buffer.from(JSON.stringify({ arquivo, sql, parametros }), 'utf8').toString('base64');
    const comando = Buffer.from(SCRIPT, 'utf16le').toString('base64');

    return new Promise((resolver, rejeitar) => {
      const processo = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', comando],
        { env: { ...process.env, CONSULTA_ACCESS: entrada }, windowsHide: true },
      );
      const saida: Buffer[] = [];
      const erros: Buffer[] = [];
      let tamanho = 0;
      let encerrado = false;

      const encerrar = (falha: Error | null, linhas?: Record<string, unknown>[]) => {
        if (encerrado) return;
        encerrado = true;
        clearTimeout(relogio);
        if (falha) rejeitar(falha);
        else resolver(linhas ?? []);
      };

      const relogio = setTimeout(() => {
        processo.kill();
        encerrar(new ErroDeDominio('SAFER_INDISPONIVEL', 'O SAFER demorou demais para responder. Tente de novo.'));
      }, TEMPO_LIMITE_MS);

      processo.stdout.on('data', (pedaco: Buffer) => {
        tamanho += pedaco.length;
        if (tamanho > TAMANHO_MAXIMO_SAIDA) {
          processo.kill();
          encerrar(new ErroDeDominio('SAFER_INDISPONIVEL', 'A consulta ao SAFER trouxe dados demais.'));
          return;
        }
        saida.push(pedaco);
      });
      processo.stderr.on('data', (pedaco: Buffer) => erros.push(pedaco));
      processo.on('error', () =>
        encerrar(new ErroDeDominio('SAFER_INDISPONIVEL', 'Não foi possível iniciar o PowerShell para consultar o SAFER.')),
      );
      processo.on('close', (codigo) => {
        if (codigo !== 0) {
          const detalhe = Buffer.concat(erros).toString('utf8');
          // O detalhe técnico vai só para o log do processo principal; a tela recebe a mensagem traduzida.
          console.warn(`[SAFER] consulta falhou: ${detalhe.slice(0, 500)}`);
          encerrar(erroDeConsulta(detalhe, arquivo));
          return;
        }
        try {
          const texto = Buffer.concat(saida).toString('utf8').replace(/^﻿/, '').trim();
          const dados: unknown = texto ? JSON.parse(texto) : [];
          encerrar(null, Array.isArray(dados) ? (dados as Record<string, unknown>[]) : []);
        } catch {
          encerrar(new ErroDeDominio('SAFER_INDISPONIVEL', 'A resposta do SAFER veio num formato inesperado.'));
        }
      });
    });
  }
}
