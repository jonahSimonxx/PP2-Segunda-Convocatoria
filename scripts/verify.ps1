<#
.SYNOPSIS
  Verificacion determinista del proyecto: typecheck, lint y tests segun el stack.

.DESCRIPTION
  Corre los mismos pasos que deberia correr el humano, el agente y el CI.
  Orden de resolucion:
  1. Si existe .opencode/loop.json (o -Config) con "verify", usa esos comandos.
  2. Si no, detecta el stack: Node, Python, .NET, Go y Rust.
  3. Si no detecta nada, sale con codigo 3 (NEEDS_HUMAN): sin verificador no
     hay aprobacion automatica.
  Cada paso tiene timeout propio. Devuelve 0 si todo pasa, 1 si algo falla,
  3 si no hay verificador y 4 si un paso agoto el tiempo.

.PARAMETER Root
  Ruta a verificar. Por defecto, el directorio padre de este script.

.PARAMETER Config
  Ruta a un loop.json alternativo.

.PARAMETER Install
  Corre npm ci si falta node_modules.

.PARAMETER SkipTypecheck
.PARAMETER SkipLint
.PARAMETER SkipTests
  Omite el grupo correspondiente en la deteccion Node.

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File verify.ps1 -Root C:\repo
#>
[CmdletBinding()]
param(
    [string]$Root,
    [string]$Config,
    [switch]$Install,
    [switch]$SkipTypecheck,
    [switch]$SkipLint,
    [switch]$SkipTests
)

# Sin acentos a proposito: Windows PowerShell 5.1 lee .ps1 sin BOM como ANSI.

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'opencode-lib.ps1')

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

function New-Step([string]$Name, [string]$Command) {
    [pscustomobject]@{ Name = $Name; Command = $Command }
}

function Find-Python {
    foreach ($c in @('python', 'py')) {
        $cmd = Get-Command $c -ErrorAction SilentlyContinue
        if ($cmd) { return $c }
    }
    return $null
}

function Get-ProjectFiles([string]$Pattern, [int]$Depth = 3) {
    return @(Get-ChildItem -LiteralPath $repoRoot -Filter $Pattern -File -Recurse -Depth $Depth -ErrorAction SilentlyContinue |
        Where-Object { $_.FullName -notmatch '[\\/](node_modules|\.venv|venv|__pycache__|bin|obj|target)[\\/]' })
}

# ---------------------------------------------------------------------------
# Plan de verificacion
# ---------------------------------------------------------------------------
$steps = @()
$seen = @{}
$source = 'auto'

function Add-Step([string]$Name, [string]$Command) {
    if ($seen.ContainsKey($Name)) { return }
    $seen[$Name] = $true
    $script:steps += (New-Step $Name $Command)
}

$configPath = $Config
if (-not $configPath) { $configPath = Join-Path $repoRoot '.opencode\loop.json' }
if ($configPath -and -not [IO.Path]::IsPathRooted($configPath)) {
    $configPath = Join-Path $repoRoot $configPath
}

if ($configPath -and (Test-Path -LiteralPath $configPath)) {
    try {
        $cfg = [IO.File]::ReadAllText($configPath, [Text.Encoding]::UTF8) | ConvertFrom-Json
        if ($cfg -and $cfg.PSObject.Properties.Name -contains 'verify') {
            foreach ($entry in @($cfg.verify)) {
                if ($null -eq $entry) { continue }
                if ($entry -is [string]) {
                    if (-not [string]::IsNullOrWhiteSpace($entry)) { Add-Step $entry $entry }
                }
                elseif ($entry.PSObject.Properties.Name -contains 'command') {
                    $nm = [string]$entry.command
                    if ($entry.PSObject.Properties.Name -contains 'name' -and $entry.name) { $nm = [string]$entry.name }
                    Add-Step $nm ([string]$entry.command)
                }
            }
            if ($steps.Count -gt 0) { $source = "config: $configPath" }
        }
    }
    catch {
        Write-Host "AVISO: no pude leer $configPath : $($_.Exception.Message)" -ForegroundColor Yellow
    }
}

if ($steps.Count -eq 0) {
    # -----------------------------------------------------------------------
    # Node / TypeScript
    # -----------------------------------------------------------------------
    $pkgPath = Join-Path $repoRoot 'package.json'
    if (Test-Path -LiteralPath $pkgPath) {
        $runner = 'npm'
        if (Test-Path (Join-Path $repoRoot 'pnpm-lock.yaml')) { $runner = 'pnpm' }
        elseif (Test-Path (Join-Path $repoRoot 'yarn.lock')) { $runner = 'yarn' }
        elseif (Test-Path (Join-Path $repoRoot 'bun.lockb')) { $runner = 'bun' }

        if (-not (Test-Path (Join-Path $repoRoot 'node_modules'))) {
            if ($Install) {
                Write-Host ""
                Write-Host "==> dependencias (node_modules ausente, corriendo $runner install)" -ForegroundColor Yellow
                $inst = Invoke-ProcessCapture -FileName 'cmd.exe' -Arguments @('/d', '/c', "$runner install") -WorkingDirectory $repoRoot -TimeoutMinutes 20
                if (([string]$inst.Stdout).Trim()) { ([string]$inst.Stdout).Trim() -split "`r?`n" | ForEach-Object { Write-Host $_ } }
                if ($inst.ExitCode -ne 0) {
                    Write-Host "FAIL: $runner install termino con codigo $($inst.ExitCode)" -ForegroundColor Red
                    exit 1
                }
            }
            else {
                Write-Host "FAIL: node_modules ausente. Corre con -Install o instala dependencias." -ForegroundColor Red
                exit 1
            }
        }

        $pkg = $null
        try { $pkg = [IO.File]::ReadAllText($pkgPath, [Text.Encoding]::UTF8) | ConvertFrom-Json } catch { }
        $scriptNames = @()
        if ($pkg -and $pkg.scripts) { $scriptNames = @($pkg.scripts.PSObject.Properties.Name) }

        $wanted = @()
        if (-not $SkipTypecheck) { $wanted += @('typecheck', 'types') }
        if (-not $SkipLint) { $wanted += @('lint') }
        if (-not $SkipTests) { $wanted += @('test') }

        $hasTypecheck = $false
        foreach ($name in $wanted) {
            if (-not ($scriptNames -contains $name)) { continue }
            $body = ''
            if ($pkg -and $pkg.scripts) { $body = [string]$pkg.scripts.$name }
            if ($body -match '(?i)(--watch|\bwatch\b|\bdev\b|\bserve\b)') {
                Write-Host "==> ${name}: omitido (parece un watcher: $body)" -ForegroundColor DarkGray
                continue
            }
            Add-Step "$name ($runner run $name)" "$runner run $name"
            if ($name -eq 'typecheck' -or $name -eq 'types') { $hasTypecheck = $true }
        }

        if (-not $SkipTypecheck -and -not $hasTypecheck -and (Test-Path (Join-Path $repoRoot 'tsconfig.json'))) {
            Add-Step 'typecheck (npx tsc --noEmit)' 'npx --no-install tsc --noEmit'
        }
    }

    # -----------------------------------------------------------------------
    # Python
    # -----------------------------------------------------------------------
    $python = Find-Python
    $pyFiles = @(Get-ProjectFiles '*.py' 3)
    if ($python -and $pyFiles.Count -gt 0) {
        $hasPytest = (Test-Path (Join-Path $repoRoot 'pytest.ini')) -or (Test-Path (Join-Path $repoRoot 'tests'))
        foreach ($marker in @('pyproject.toml', 'setup.cfg', 'tox.ini')) {
            $mp = Join-Path $repoRoot $marker
            if (Test-Path -LiteralPath $mp) {
                try {
                    $txt = [IO.File]::ReadAllText($mp, [Text.Encoding]::UTF8)
                    if ($txt -match '(?i)pytest') { $hasPytest = $true }
                }
                catch { }
            }
        }
        foreach ($f in $pyFiles) {
            if ($f.Name -like 'test_*.py' -or $f.Name -like '*_test.py') { $hasPytest = $true; break }
        }

        if ($hasPytest -and -not $SkipTests) {
            Add-Step 'pytest' "$python -m pytest -q"
        }
        else {
            Add-Step 'python compileall' "$python -m compileall -q -x `"(node_modules|\.venv|venv)`" ."
        }
    }

    # -----------------------------------------------------------------------
    # .NET
    # -----------------------------------------------------------------------
    $sln = @(Get-ChildItem -LiteralPath $repoRoot -Filter '*.sln' -File -ErrorAction SilentlyContinue | Select-Object -First 1)
    $csproj = @(Get-ProjectFiles '*.csproj' 3)
    if ($sln.Count -gt 0 -or $csproj.Count -gt 0) {
        $hasTests = $false
        foreach ($p in $csproj) {
            try {
                if (([IO.File]::ReadAllText($p.FullName, [Text.Encoding]::UTF8)) -match 'Microsoft\.NET\.Test\.Sdk') { $hasTests = $true; break }
            }
            catch { }
        }
        $target = '.'
        if ($sln.Count -gt 0) { $target = '"' + $sln[0].Name + '"' }
        if ($hasTests -and -not $SkipTests) {
            Add-Step 'dotnet test' "dotnet test $target --nologo -v q"
        }
        else {
            Add-Step 'dotnet build' "dotnet build $target --nologo -v q"
        }
    }

    # -----------------------------------------------------------------------
    # Go
    # -----------------------------------------------------------------------
    if (Test-Path (Join-Path $repoRoot 'go.mod')) {
        Add-Step 'go vet' 'go vet ./...'
        if (-not $SkipTests) { Add-Step 'go test' 'go test ./...' }
    }

    # -----------------------------------------------------------------------
    # Rust
    # -----------------------------------------------------------------------
    if (Test-Path (Join-Path $repoRoot 'Cargo.toml')) {
        Add-Step 'cargo check' 'cargo check --quiet'
        if (-not $SkipTests) { Add-Step 'cargo test' 'cargo test --quiet' }
    }
}

Write-Host "origen: $source" -ForegroundColor DarkGray

if ($steps.Count -eq 0) {
    Write-Host ""
    Write-Host "NO_VERIFIER: no encontre pasos de verificacion para este proyecto." -ForegroundColor Yellow
    Write-Host "Agrega .opencode/loop.json con {""verify"": [""tu comando""]}." -ForegroundColor Yellow
    exit 3
}

# ---------------------------------------------------------------------------
# Ejecucion
# ---------------------------------------------------------------------------
$results = @()
foreach ($step in $steps) {
    Write-Host ""
    Write-Host "==> $($step.Name)" -ForegroundColor Cyan
    Write-Host "    $($step.Command)" -ForegroundColor DarkGray
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $r = Invoke-ProcessCapture -FileName 'cmd.exe' -Arguments @('/d', '/c', $step.Command) -WorkingDirectory $repoRoot -TimeoutMinutes 10
    $sw.Stop()

    $out = (([string]$r.Stdout) + "`n" + ([string]$r.Stderr)).Trim()
    if ($out) { $out -split "`r?`n" | ForEach-Object { Write-Host $_ } }

    $code = 0
    if ($r.TimedOut) { $code = 4 }
    elseif ($null -eq $r.ExitCode) { $code = 1 }
    else { $code = [int]$r.ExitCode }

    $status = if ($code -eq 0) { 'PASS' } else { 'FAIL' }
    $color = if ($code -eq 0) { 'Green' } else { 'Red' }
    Write-Host ("<== {0}: {1} ({2:N1}s)" -f $step.Name, $status, $sw.Elapsed.TotalSeconds) -ForegroundColor $color

    $results += [pscustomobject]@{
        Name = $step.Name
        Code = $code
        Seconds = [math]::Round($sw.Elapsed.TotalSeconds, 1)
    }

    if ($code -ne 0) { break }
}

Write-Host ""
Write-Host "===== RESUMEN =====" -ForegroundColor Cyan
foreach ($r in $results) {
    $line = "{0,-34} {1,-4} {2,6:N1}s" -f $r.Name, $(if ($r.Code -eq 0) { 'PASS' } else { 'FAIL' }), $r.Seconds
    $color = if ($r.Code -eq 0) { 'Green' } else { 'Red' }
    Write-Host $line -ForegroundColor $color
}

$timedOut = @($results | Where-Object { $_.Code -eq 4 })
if ($timedOut.Count -gt 0) {
    Write-Host "verify: TIMEOUT" -ForegroundColor Red
    exit 4
}
$failed = @($results | Where-Object { $_.Code -ne 0 })
if ($failed.Count -gt 0) {
    Write-Host ("verify: FAIL ({0}/{1} pasos fallaron)" -f $failed.Count, $results.Count) -ForegroundColor Red
    exit 1
}

Write-Host "verify: OK ($($results.Count) paso(s))" -ForegroundColor Green
exit 0
