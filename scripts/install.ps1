<#
.SYNOPSIS
  Despliega el loop como comando global de OpenCode y detecta divergencias.

.DESCRIPTION
  Copia desde el repo a la configuracion global:
    scripts\*.ps1              -> <Target>\loop\
    agents\registry.json       -> <Target>\loop\registry.json
    agents\defs\agents\*.md    -> <Target>\agents\
    agents\defs\commands\*.md  -> <Target>\commands\
  Con -Check no copia: compara hashes y sale con 1 si hay drift o faltantes.

.PARAMETER Target
  Destino. Por defecto %USERPROFILE%\.config\opencode.

.PARAMETER Source
  Raiz del repo. Por defecto, el padre de este script.

.PARAMETER Check
  Solo compara, no copia.

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File scripts\install.ps1

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File scripts\install.ps1 -Check
#>
[CmdletBinding()]
param(
    [string]$Target = (Join-Path $env:USERPROFILE '.config\opencode'),
    [string]$Source,
    [switch]$Check
)

# Sin acentos a proposito: Windows PowerShell 5.1 lee .ps1 sin BOM como ANSI.

$ErrorActionPreference = 'Stop'

if (-not $Source) { $Source = Split-Path -Parent $PSScriptRoot }
if (-not (Test-Path -LiteralPath (Join-Path $Source 'agents\defs'))) {
    Write-Host "FAIL: no encuentro agents\defs en '$Source'." -ForegroundColor Red
    Write-Host "Ejecutalo desde el repo (scripts\install.ps1) o pasa -Source <repo>." -ForegroundColor Red
    exit 1
}

$pairs = @()
foreach ($f in @(Get-ChildItem -LiteralPath (Join-Path $Source 'scripts') -Filter '*.ps1' -File)) {
    $pairs += [pscustomobject]@{ Src = $f.FullName; Dst = (Join-Path $Target "loop\$($f.Name)") }
}
$pairs += [pscustomobject]@{
    Src = (Join-Path $Source 'agents\registry.json')
    Dst = (Join-Path $Target 'loop\registry.json')
}
foreach ($f in @(Get-ChildItem -LiteralPath (Join-Path $Source 'agents\defs\agents') -Filter '*.md' -File -ErrorAction SilentlyContinue)) {
    $pairs += [pscustomobject]@{ Src = $f.FullName; Dst = (Join-Path $Target "agents\$($f.Name)") }
}
foreach ($f in @(Get-ChildItem -LiteralPath (Join-Path $Source 'agents\defs\commands') -Filter '*.md' -File -ErrorAction SilentlyContinue)) {
    $pairs += [pscustomobject]@{ Src = $f.FullName; Dst = (Join-Path $Target "commands\$($f.Name)") }
}

function Get-Sha([string]$Path) {
    if (-not (Test-Path -LiteralPath $Path)) { return '' }
    return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash
}

$missing = 0
$drift = 0
$copied = 0

foreach ($p in $pairs) {
    if (-not (Test-Path -LiteralPath $p.Src)) {
        Write-Host "FALTA EN ORIGEN: $($p.Src)" -ForegroundColor Red
        $missing++
        continue
    }
    if ($Check) {
        $a = Get-Sha $p.Src
        $b = Get-Sha $p.Dst
        if (-not $b) {
            Write-Host "FALTA: $($p.Dst)" -ForegroundColor Yellow
            $missing++
        }
        elseif ($a -ne $b) {
            Write-Host "DRIFT: $($p.Dst)" -ForegroundColor Yellow
            $drift++
        }
        continue
    }

    $dir = Split-Path -Parent $p.Dst
    if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    Copy-Item -LiteralPath $p.Src -Destination $p.Dst -Force
    $copied++
}

Write-Host ""
if ($Check) {
    Write-Host "destino: $Target" -ForegroundColor Cyan
    Write-Host "archivos: $($pairs.Count)  faltantes: $missing  drift: $drift"
    if ($missing -gt 0 -or $drift -gt 0) { exit 1 }
    Write-Host "todo sincronizado" -ForegroundColor Green
    exit 0
}

Write-Host "copiados: $copied de $($pairs.Count) a $Target" -ForegroundColor Green
Write-Host "comando global: /task <texto>" -ForegroundColor Cyan
Write-Host "motor: $(Join-Path $Target 'loop\loop.ps1')" -ForegroundColor Cyan
exit 0
