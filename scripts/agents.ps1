<#
.SYNOPSIS
  Muestra el estado de los agentes y proveedores registrados.

.DESCRIPTION
  Lee agents/registry.json y lo contrasta con la maquina:
  - CLIs: si el comando existe en PATH.
  - Proveedores: si aparecen en `opencode models` o si su variable de entorno esta definida.
  Es informativo: siempre devuelve exit 0 (salvo que falte el registro).

.PARAMETER Json
  Devuelve la tabla como JSON.

.PARAMETER Role
  Filtra por rol: all (por defecto), implementer o reviewer.

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File scripts/agents.ps1

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File scripts/agents.ps1 -Role reviewer -Json
#>
[CmdletBinding()]
param(
    [switch]$Json,
    [ValidateSet('all', 'implementer', 'reviewer')][string]$Role = 'all'
)

# Sin acentos a proposito: Windows PowerShell 5.1 lee .ps1 sin BOM como ANSI.

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$registryCandidates = @(
    (Join-Path $PSScriptRoot 'registry.json'),
    (Join-Path $root 'agents\registry.json')
)
$registryPath = ''
foreach ($c in $registryCandidates) {
    if (Test-Path -LiteralPath $c) { $registryPath = $c; break }
}
if (-not $registryPath) { $registryPath = $registryCandidates[$registryCandidates.Count - 1] }

if (-not (Test-Path -LiteralPath $registryPath)) {
    Write-Host "FAIL: falta el registro $registryPath" -ForegroundColor Red
    exit 1
}

$reg = [IO.File]::ReadAllText($registryPath, [Text.Encoding]::UTF8) | ConvertFrom-Json

$modelList = @()
try { $modelList = @(& opencode models 2>$null) } catch { }
$providerIds = @($modelList |
    Where-Object { [string]$_ -match '^[A-Za-z0-9_.-]+/' } |
    ForEach-Object { ([string]$_ -split '/')[0] } |
    Sort-Object -Unique)

function Test-AnyEnv([string[]]$Names) {
    foreach ($n in $Names) {
        if ($n -and (Test-Path "env:$n")) { return $true }
    }
    return $false
}

$rows = @()

foreach ($p in @($reg.providers)) {
    $visible = ($providerIds -contains [string]$p.id)
    $hasKey = (Test-AnyEnv @($p.env))
    $state = 'pending'
    if ($visible) { $state = 'active' }
    elseif ($hasKey) { $state = 'key-set' }

    $roles = @()
    if ($visible) { $roles = @('implementer', 'reviewer') }

    $rows += [pscustomobject]@{
        tipo = 'provider'
        id = [string]$p.id
        disponible = $visible
        credencial = $hasKey
        roles = ($roles -join ',')
        estado = $state
        notas = [string]$p.notes
    }
}

foreach ($c in @($reg.clis)) {
    $cmd = Get-Command ([string]$c.command) -ErrorAction SilentlyContinue
    $installed = [bool]$cmd
    $state = [string]$c.status
    if (-not $installed) { $state = 'not-installed' }

    $rows += [pscustomobject]@{
        tipo = 'cli'
        id = [string]$c.id
        disponible = $installed
        credencial = $false
        roles = (@($c.roles) -join ',')
        estado = $state
        notas = [string]$c.notes
    }
}

$filtered = @($rows)
if ($Role -ne 'all') {
    $filtered = @($rows | Where-Object { (',' + $_.roles + ',') -like "*,$Role,*" })
}

if ($Json) {
    [pscustomobject]@{
        registry = $registryPath
        providersVisible = $providerIds
        defaults = $reg.defaults
        rows = $filtered
    } | ConvertTo-Json -Depth 5
    exit 0
}

Write-Host "registry: $registryPath" -ForegroundColor Cyan
Write-Host "visibles en opencode: $($providerIds -join ', ')" -ForegroundColor Cyan
Write-Host ""
$filtered | Format-Table -AutoSize tipo, id, disponible, credencial, roles, estado, notas
exit 0
