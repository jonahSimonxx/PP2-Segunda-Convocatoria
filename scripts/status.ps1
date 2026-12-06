<#
.SYNOPSIS
  Lee el estado de una corrida del loop y, opcionalmente, espera a que termine.

.DESCRIPTION
  Imprime lineas KEY=VALUE para que el orquestador las parsee sin JSON.
  Exit 0: la corrida llego a un estado terminal (cualquiera).
  Exit 1: sigue corriendo al vencer -WaitMinutes.
  Exit 2: no existe el status.json.

.PARAMETER RunId
  Identificador de la corrida (el mismo que se paso a loop.ps1).

.PARAMETER Path
  Ruta directa al status.json (alternativa a -RunId).

.PARAMETER LogDir
  Carpeta base de logs. Por defecto %TEMP%\opencode\loops.

.PARAMETER WaitMinutes
  Espera hasta N minutos a que el estado deje de ser RUNNING.

.PARAMETER IntervalSeconds
  Intervalo de sondeo. Por defecto 5.

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File status.ps1 -RunId task-20261206-101500 -WaitMinutes 2
#>
[CmdletBinding()]
param(
    [string]$RunId,
    [string]$Path,
    [string]$LogDir,
    [int]$WaitMinutes = 0,
    [int]$IntervalSeconds = 5
)

# Sin acentos a proposito: Windows PowerShell 5.1 lee .ps1 sin BOM como ANSI.

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'opencode-lib.ps1')

if (-not $Path) {
    if (-not $RunId) {
        Write-Host "FAIL: indica -RunId o -Path" -ForegroundColor Red
        exit 2
    }
    if (-not $LogDir) { $LogDir = Join-Path $env:TEMP 'opencode\loops' }
    $Path = Join-Path (Join-Path $LogDir $RunId) 'status.json'
}

if ($IntervalSeconds -lt 1) { $IntervalSeconds = 5 }
$deadline = (Get-Date).AddMinutes([Math]::Max(0, $WaitMinutes))

while ($true) {
    $obj = $null
    if (Test-Path -LiteralPath $Path) {
        try {
            $raw = Read-TextShared -Path $Path
            if ($raw) { $obj = $raw | ConvertFrom-Json }
        }
        catch { $obj = $null }
    }

    if ($obj) {
        $state = [string]$obj.state
        Write-Output "STATE=$state"
        Write-Output "PHASE=$([string]$obj.phase)"
        Write-Output "ATTEMPT=$([string]$obj.attempt)/$([string]$obj.maxAttempts)"
        Write-Output "RUN_ID=$([string]$obj.runId)"
        Write-Output "WORKTREE=$([string]$obj.worktree)"
        Write-Output "LOG=$([string]$obj.log)"
        Write-Output "STATUS=$Path"
        Write-Output "VERIFY_EXIT=$([string]$obj.verifyExit)"
        Write-Output "UPDATED=$([string]$obj.updated)"
        if ($obj.review) {
            Write-Output "VERDICT=$([string]$obj.review.verdict)"
            Write-Output ("REASONS=" + ((@($obj.review.reasons) | ForEach-Object { [string]$_ }) -join ' | '))
        }
        else {
            Write-Output "VERDICT="
            Write-Output "REASONS="
        }

        if ($state -and $state -ne 'RUNNING') { exit 0 }
    }
    else {
        Write-Output "STATE=MISSING"
        Write-Output "STATUS=$Path"
    }

    if ((Get-Date) -ge $deadline) {
        if (-not $obj) { exit 2 }
        exit 1
    }
    Start-Sleep -Seconds $IntervalSeconds
}
