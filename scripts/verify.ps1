<#
.SYNOPSIS
  Verificacion unica del repo: typecheck, lint y tests (si existen).

.DESCRIPTION
  Corre los mismos pasos que debe correr el humano, el agente y el CI.
  - typecheck: usa el script "typecheck" de package.json o, si no existe,
    `npx tsc --noEmit`.
  - lint: solo si package.json define el script "lint".
  - tests: solo si package.json define el script "test".
  Emite un resumen por paso y devuelve exit 1 si alguno falla.

.PARAMETER Root
  Ruta a verificar. Por defecto, el directorio padre de este script.

.PARAMETER Install
  Ejecuta `npm ci` si falta node_modules.

.PARAMETER SkipTypecheck
  Omite el typecheck.

.PARAMETER SkipLint
  Omite el lint.

.PARAMETER SkipTests
  Omite los tests.

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File scripts/verify.ps1 -Install
#>
[CmdletBinding()]
param(
    [string]$Root,
    [switch]$Install,
    [switch]$SkipTypecheck,
    [switch]$SkipLint,
    [switch]$SkipTests
)

# Sin acentos a proposito: Windows PowerShell 5.1 lee .ps1 sin BOM como ANSI.

if ([string]::IsNullOrWhiteSpace($Root)) {
    $Root = Split-Path -Parent $PSScriptRoot
}
if (-not (Test-Path -LiteralPath $Root)) {
    Write-Host "FAIL: no existe -Root '$Root'" -ForegroundColor Red
    exit 1
}
$repoRoot = (Resolve-Path -LiteralPath $Root).Path
Set-Location -LiteralPath $repoRoot
Write-Host "verify: $repoRoot" -ForegroundColor Cyan

$npm = Get-Command npm -ErrorAction SilentlyContinue
if (-not $npm) {
    Write-Host "FAIL: npm no esta en PATH." -ForegroundColor Red
    exit 1
}

$pkgPath = Join-Path $repoRoot "package.json"
if (-not (Test-Path $pkgPath)) {
    Write-Host "FAIL: falta package.json en $repoRoot" -ForegroundColor Red
    exit 1
}
$pkg = Get-Content $pkgPath -Raw | ConvertFrom-Json
$scripts = $pkg.scripts

# Dependencias
if (-not (Test-Path (Join-Path $repoRoot "node_modules"))) {
    if ($Install) {
        Write-Host ""
        Write-Host "==> dependencias (node_modules ausente, corriendo npm ci)" -ForegroundColor Yellow
        & npm ci
        if ($LASTEXITCODE -ne 0) {
            Write-Host "FAIL: npm ci termino con codigo $LASTEXITCODE" -ForegroundColor Red
            exit $LASTEXITCODE
        }
    }
    else {
        Write-Host "FAIL: node_modules ausente. Corre con -Install (npm ci) o instala dependencias." -ForegroundColor Red
        exit 1
    }
}

function Invoke-Step {
    param(
        [string]$Name,
        [scriptblock]$Action
    )
    Write-Host ""
    Write-Host "==> $Name" -ForegroundColor Cyan
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    # Out-Host: la salida del comando se muestra pero NO entra al pipeline del
    # resumen (si entrara, cada linea de npm se contaria como un paso fallido).
    & $Action | Out-Host
    $code = $LASTEXITCODE
    $sw.Stop()
    $status = if ($code -eq 0) { "PASS" } else { "FAIL" }
    $color = if ($code -eq 0) { "Green" } else { "Red" }
    Write-Host ("<== {0}: {1} ({2:N1}s)" -f $Name, $status, $sw.Elapsed.TotalSeconds) -ForegroundColor $color
    [pscustomobject]@{
        Name = $Name
        Code = $code
        Seconds = [math]::Round($sw.Elapsed.TotalSeconds, 1)
    }
}

$results = @()

if (-not $SkipTypecheck) {
    if ($scripts.PSObject.Properties.Name -contains "typecheck") {
        $results += Invoke-Step "typecheck (npm run typecheck)" { & npm run typecheck }
    }
    else {
        $results += Invoke-Step "typecheck (npx tsc --noEmit)" { & npx --no-install tsc --noEmit }
    }
}

if (-not $SkipLint) {
    if ($scripts.PSObject.Properties.Name -contains "lint") {
        $results += Invoke-Step "lint (npm run lint)" { & npm run lint }
    }
    else {
        Write-Host ""
        Write-Host "==> lint: omitido (package.json no define el script 'lint')" -ForegroundColor DarkGray
    }
}

if (-not $SkipTests) {
    if ($scripts.PSObject.Properties.Name -contains "test") {
        $results += Invoke-Step "tests (npm test)" { & npm test }
    }
    else {
        Write-Host ""
        Write-Host "==> tests: omitido (package.json no define el script 'test')" -ForegroundColor DarkGray
    }
}

Write-Host ""
Write-Host "===== RESUMEN =====" -ForegroundColor Cyan
if ($results.Count -eq 0) {
    Write-Host "No se ejecuto ningun paso." -ForegroundColor Yellow
    exit 0
}
foreach ($r in $results) {
    $line = "{0,-32} {1,-4} {2,6:N1}s" -f $r.Name, $(if ($r.Code -eq 0) { "PASS" } else { "FAIL" }), $r.Seconds
    $color = if ($r.Code -eq 0) { "Green" } else { "Red" }
    Write-Host $line -ForegroundColor $color
}

$failed = $results | Where-Object { $_.Code -ne 0 }
if ($failed) {
    Write-Host ("verify: FAIL ({0}/{1} pasos fallaron)" -f @($failed).Count, @($results).Count) -ForegroundColor Red
    exit 1
}

Write-Host "verify: OK" -ForegroundColor Green
exit 0
