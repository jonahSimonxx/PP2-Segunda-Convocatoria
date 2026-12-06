<#
.SYNOPSIS
  Corre el agente revisor sobre un worktree y parsea su veredicto.

.DESCRIPTION
  Espera que el loop haya escrito .loop/review.md dentro del worktree.
  Lanza `opencode run --agent reviewer` con el modelo indicado, extrae el
  JSON {verdict, reasons, files} de la respuesta y escribe verdict.json en -LogDir.
  Exit 0 solo si el veredicto es APPROVED; 1 si es REJECTED o no se puede parsear.

.PARAMETER Worktree
  Ruta del worktree a revisar.

.PARAMETER ReviewerModel
  Modelo del revisor. Debe ser distinto al del implementador.

.PARAMETER TimeoutMinutes
  Limite de tiempo de la llamada al revisor.

.PARAMETER LogDir
  Donde guardar transcript, stderr y verdict.json.

.PARAMETER Transcript
  Solo para pruebas: parsea un .jsonl existente en vez de llamar al modelo.
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$Worktree,
    [string]$ReviewerModel = 'opencode/deepseek-v4.1-flash-free',
    [int]$TimeoutMinutes = 15,
    [string]$LogDir = (Join-Path $env:TEMP 'opencode\loops'),
    [string]$Transcript
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'opencode-lib.ps1')

if (-not (Test-Path -LiteralPath $Worktree)) {
    Write-Host "FAIL: worktree no existe: $Worktree" -ForegroundColor Red
    exit 2
}
$worktreeFull = (Resolve-Path -LiteralPath $Worktree).Path

if (-not (Test-Path -LiteralPath $LogDir)) {
    New-Item -ItemType Directory -Path $LogDir -Force | Out-Null
}

if ($Transcript) {
    $jsonl = $Transcript
    if (-not [IO.Path]::IsPathRooted($jsonl)) { $jsonl = Join-Path $worktreeFull $jsonl }
    if (-not (Test-Path -LiteralPath $jsonl)) {
        Write-Host "FAIL: transcript no existe: $jsonl" -ForegroundColor Red
        exit 2
    }
}
else {
    $brief = Join-Path $worktreeFull '.loop\review.md'
    if (-not (Test-Path -LiteralPath $brief)) {
        Write-Host "FAIL: falta .loop/review.md en el worktree" -ForegroundColor Red
        exit 2
    }

    $exe = Get-OpenCodeExe
    if (-not $exe) {
        Write-Host "FAIL: no encuentro el ejecutable de opencode." -ForegroundColor Red
        exit 2
    }

    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
    $jsonl = Join-Path $LogDir "review-$stamp.jsonl"
    $errFile = Join-Path $LogDir "review-$stamp.err"
    $title = 'loop review ' + (Split-Path -Leaf $worktreeFull)
    $msg = 'Lee .loop/review.md y emite el veredicto. No edites archivos ni ejecutes comandos.'

    $r = Invoke-OpenCode -Exe $exe -Arguments @(
        'run', '--agent', 'reviewer', '--model', $ReviewerModel,
        '--auto', '--format', 'json', '--title', $title, $msg
    ) -WorkingDirectory $worktreeFull -StdoutFile $jsonl -StderrFile $errFile -TimeoutMinutes $TimeoutMinutes

    if ($r.TimedOut) {
        Write-Host "FAIL: el revisor agoto el tiempo ($TimeoutMinutes min)." -ForegroundColor Red
        exit 1
    }
    if ($r.ExitCode -ne 0) {
        Write-Host "AVISO: el revisor termino con codigo $($r.ExitCode)." -ForegroundColor Yellow
    }
}

$parsed = Read-JsonlText -Path $jsonl
if (@($parsed.Errors).Count -gt 0) {
    Write-Host "AVISO: $((@($parsed.Errors).Count)) error(es) en el stream del revisor." -ForegroundColor Yellow
}

$verdictObj = Get-VerdictFromText -Text $parsed.Text
$verdictPath = Join-Path $LogDir 'verdict.json'
$raw = $parsed.Text
if ($raw.Length -gt 20000) { $raw = $raw.Substring(0, 20000) }

if (-not $verdictObj) {
    $payload = [ordered]@{
        verdict = 'REJECTED'
        reasons = @('No se pudo parsear un veredicto JSON del revisor.')
        files = @()
        model = $ReviewerModel
        raw = $raw
    }
    $payload | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $verdictPath -Encoding UTF8
    Write-Host 'REVISOR: sin veredicto parseable -> REJECTED' -ForegroundColor Red
    exit 1
}

$verdict = ([string]$verdictObj.verdict).ToUpperInvariant()
if ($verdict -ne 'APPROVED' -and $verdict -ne 'REJECTED') { $verdict = 'REJECTED' }

$reasons = @()
if ($verdictObj.PSObject.Properties.Name -contains 'reasons') { $reasons = @($verdictObj.reasons) }
$files = @()
if ($verdictObj.PSObject.Properties.Name -contains 'files') { $files = @($verdictObj.files) }

$payload = [ordered]@{
    verdict = $verdict
    reasons = $reasons
    files = $files
    model = $ReviewerModel
    raw = $raw
}
$payload | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $verdictPath -Encoding UTF8

if ($verdict -eq 'APPROVED') {
    Write-Host 'REVISOR: APPROVED' -ForegroundColor Green
}
else {
    Write-Host 'REVISOR: REJECTED' -ForegroundColor Red
}
foreach ($reason in $reasons) { Write-Host "  - $reason" }

if ($verdict -eq 'APPROVED') { exit 0 }
exit 1
