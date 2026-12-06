<#
.SYNOPSIS
  Feedback loop implementer -> verify -> reviewer sobre un worktree aislado.

.DESCRIPTION
  1. Crea una rama loop/<slug>-<fecha> y un worktree (no toca tu rama actual).
  2. Enlaza node_modules con una junction al checkout principal, o corre npm ci con -Install.
  3. Lanza el agente implementer (opencode headless) con un brief en .loop/attempt-N.md.
  4. Corre scripts/verify.ps1 en el worktree; si falla, reintenta con el error real.
  5. Bloquea si el agente toca archivos protegidos o rutas fuera de -AllowedPaths.
  6. Pasa el diff y la salida de verify al agente reviewer con OTRO modelo.
  Solo devuelve exit 0 si el revisor responde APPROVED. No hace commit ni push.

.PARAMETER Task
  Texto de la tarea.

.PARAMETER TaskFile
  Archivo .md con la tarea (alternativa a -Task).

.PARAMETER RepoRoot
  Proyecto sobre el que se trabaja. Por defecto, el repo git del directorio
  actual o, si no hay, el padre de este script.

.PARAMETER RunId
  Identificador de la corrida (log y status). Por defecto slug-fecha.
  Lo usa el comando global /task para hacer polling del estado.

.PARAMETER LogDir
  Carpeta base de logs. Por defecto %TEMP%\opencode\loops.

.PARAMETER Name
  Nombre corto para rama/worktree. Por defecto se deriva de la tarea.

.PARAMETER BaseBranch
  Rama base. Por defecto, el HEAD actual del repo (main, master o la que uses).

.PARAMETER WorktreeRoot
  Carpeta donde crear el worktree. Por defecto ~/emdash/worktrees.

.PARAMETER ImplementerModel
  Modelo del implementador (provider/model).

.PARAMETER ReviewerModel
  Modelo del revisor. Debe ser distinto al implementador.

.PARAMETER MaxAttempts
  Intentos maximos de implementacion. Por defecto 3.

.PARAMETER TimeoutMinutes
  Limite por llamada de agente.

.PARAMETER AllowedPaths
  Glob(s) permitidos, por ejemplo 'src/*'. Vacio = todo salvo la lista protegida.

.PARAMETER Install
  Corre npm ci en el worktree en vez de crear la junction.

.PARAMETER RequireClean
  Aborta si el checkout principal tiene cambios sin commitear.

.PARAMETER RequireDifferentProvider
  Aborta si implementador y revisor comparten proveedor (prefijo antes de /).
  Sin este switch, solo avisa.

.PARAMETER DryRun
  Prepara worktree, junction y verify, sin llamar a ningun modelo.

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File scripts/loop.ps1 -TaskFile tasks/example-smoke.md

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File scripts/loop.ps1 -Task "Corrige los tipos de src/types/models.ts" -DryRun
#>
[CmdletBinding()]
param(
    [string]$Task,
    [string]$TaskFile,
    [string]$Name,
    [string]$RepoRoot,
    [string]$RunId,
    [string]$LogDir,
    [string]$BaseBranch = '',
    [string]$WorktreeRoot = (Join-Path $env:USERPROFILE 'emdash\worktrees'),
    [string]$ImplementerModel = 'opencode/big-pickle',
    [string]$ReviewerModel = 'opencode/deepseek-v4.1-flash-free',
    [int]$MaxAttempts = 3,
    [int]$TimeoutMinutes = 20,
    [string[]]$AllowedPaths = @(),
    [switch]$Install,
    [switch]$RequireClean,
    [switch]$RequireDifferentProvider,
    [switch]$DryRun
)

$ErrorActionPreference = 'Stop'
$scriptDir = $PSScriptRoot
. (Join-Path $scriptDir 'opencode-lib.ps1')

if ($RepoRoot) {
    if (-not (Test-Path -LiteralPath $RepoRoot)) { Write-Host "FAIL: no existe -RepoRoot '$RepoRoot'" -ForegroundColor Red; exit 1 }
    $repoRoot = (Resolve-Path -LiteralPath $RepoRoot).Path
}
else {
    $repoRoot = ''
    try { $repoRoot = ([string](& git -C $PWD rev-parse --show-toplevel 2>$null)).Trim() } catch { }
    if (-not $repoRoot) { $repoRoot = Split-Path -Parent $scriptDir }
}
Set-Location -LiteralPath $repoRoot

function Fail([string]$Message, [int]$Code = 1) {
    Write-Host "FAIL: $Message" -ForegroundColor Red
    exit $Code
}

function Get-ModelProvider([string]$Model) {
    $i = $Model.IndexOf('/')
    if ($i -gt 0) { return $Model.Substring(0, $i) }
    return $Model
}

# ---------------------------------------------------------------------------
# Validaciones
# ---------------------------------------------------------------------------
if (-not $Task -and -not $TaskFile) {
    Fail "indica -Task ""texto"" o -TaskFile ruta\a\tarea.md"
}
if ($Task -and $TaskFile) {
    Fail "usa -Task o -TaskFile, no ambos"
}
if ($MaxAttempts -lt 1) { Fail "-MaxAttempts debe ser >= 1" }
if ($TimeoutMinutes -lt 1) { Fail "-TimeoutMinutes debe ser >= 1" }
if ($ImplementerModel -eq $ReviewerModel) {
    Fail "implementador y revisor usan el mismo modelo ($ImplementerModel); deben ser distintos"
}
$implProvider = Get-ModelProvider $ImplementerModel
$revProvider = Get-ModelProvider $ReviewerModel
if ($implProvider -eq $revProvider) {
    if ($RequireDifferentProvider) {
        Fail "implementador y revisor comparten proveedor ($implProvider); usa modelos de proveedores distintos o quita -RequireDifferentProvider"
    }
    Write-Host "AVISO: implementador y revisor comparten proveedor ($implProvider); para exigir proveedores distintos usa -RequireDifferentProvider" -ForegroundColor Yellow
}

if ($TaskFile) {
    $tf = $TaskFile
    if (-not [IO.Path]::IsPathRooted($tf)) { $tf = Join-Path $repoRoot $tf }
    if (-not (Test-Path -LiteralPath $tf)) { Fail "no existe el archivo de tarea: $tf" }
    $taskText = [IO.File]::ReadAllText($tf, [Text.Encoding]::UTF8)
}
else {
    $taskText = $Task
}
if ([string]::IsNullOrWhiteSpace($taskText)) { Fail "la tarea esta vacia" }

$nameSource = $Name
if (-not $nameSource) {
    if ($TaskFile) { $nameSource = [IO.Path]::GetFileNameWithoutExtension($TaskFile) }
    else { $nameSource = ((($taskText -split '\s+') | Select-Object -First 5) -join '-') }
}
$slug = ([string]$nameSource).ToLowerInvariant()
$slug = [regex]::Replace($slug, '[^a-z0-9]+', '-').Trim('-')
if (-not $slug) { $slug = 'task' }
if ($slug.Length -gt 40) { $slug = $slug.Substring(0, 40).Trim('-') }

$started = Get-Date
$stamp = $started.ToString('yyyyMMdd-HHmmss')
$branch = "loop/$slug-$stamp"
$wt = Join-Path $WorktreeRoot "$slug-$stamp"

$runIdSafe = [string]$RunId
if (-not $runIdSafe) { $runIdSafe = "$slug-$stamp" }
$runIdSafe = [regex]::Replace($runIdSafe, '[^A-Za-z0-9._-]', '-').Trim('-')
if (-not $runIdSafe) { $runIdSafe = "run-$stamp" }
if ($runIdSafe.Length -gt 80) { $runIdSafe = $runIdSafe.Substring(0, 80) }

$baseLogDir = $LogDir
if (-not $baseLogDir) { $baseLogDir = Join-Path $env:TEMP 'opencode\loops' }
$logDir = Join-Path $baseLogDir $runIdSafe
New-Item -ItemType Directory -Path $logDir -Force | Out-Null
$logFile = Join-Path $logDir 'loop.json'
$statusFile = Join-Path $logDir 'status.json'

$n = 0
$reviewSummary = $null

function Write-RunStatus([string]$State, [string]$Phase) {
    try {
        $payload = [ordered]@{
            runId = $runIdSafe
            state = $State
            phase = $Phase
            attempt = $n
            maxAttempts = $MaxAttempts
            repo = $repoRoot
            worktree = $wt
            branch = $branch
            log = $logFile
            statusFile = $statusFile
            verifyExit = $verifyCode
            review = $reviewSummary
            updated = (Get-Date).ToString('o')
        }
        $tmp = "$statusFile.tmp"
        [IO.File]::WriteAllText($tmp, ($payload | ConvertTo-Json -Depth 5), (New-Object System.Text.UTF8Encoding($false)))
        Move-Item -LiteralPath $tmp -Destination $statusFile -Force
    }
    catch { }
}

Write-RunStatus 'RUNNING' 'init'
Write-Host "run: $runIdSafe" -ForegroundColor Cyan

$protectedPatterns = @(
    'opencode.json', 'opencode.jsonc', '.opencode/*', '.loop/*',
    'scripts/loop.ps1', 'scripts/verify.ps1', 'scripts/review.ps1', 'scripts/opencode-lib.ps1',
    'package-lock.json', '.github/*',
    '*.env', '*.env.*'
)

# ---------------------------------------------------------------------------
# Preflight de git
# ---------------------------------------------------------------------------
& git -C $repoRoot rev-parse --git-dir *> $null
if ($LASTEXITCODE -ne 0) { Fail "no es un repositorio git: $repoRoot" }

$baseSha = $null
if ($BaseBranch) {
    $baseSha = (& git -C $repoRoot rev-parse --verify $BaseBranch 2>$null)
    if ($LASTEXITCODE -ne 0 -or -not $baseSha) { Fail "la rama base '$BaseBranch' no existe" }
}
else {
    # Sin -BaseBranch: parte del HEAD actual del repo, sea main, master o trunk.
    $cur = ([string](& git -C $repoRoot rev-parse --abbrev-ref HEAD 2>$null)).Trim()
    if ($cur -and $cur -ne 'HEAD') { $BaseBranch = $cur } else { $BaseBranch = 'HEAD' }
    $baseSha = (& git -C $repoRoot rev-parse --verify HEAD 2>$null)
    if ($LASTEXITCODE -ne 0 -or -not $baseSha) { Fail "no pude resolver HEAD en '$repoRoot'" }
}
$baseSha = ([string]$baseSha).Trim()

# .loop/ es estado local del loop: fuera de git status tambien en el repo principal.
try {
    $mainExclude = ([string](& git -C $repoRoot rev-parse --git-path info/exclude)).Trim()
    if ($mainExclude -and -not [IO.Path]::IsPathRooted($mainExclude)) { $mainExclude = Join-Path $repoRoot $mainExclude }
    if ($mainExclude) {
        $exLinesMain = @()
        if (Test-Path -LiteralPath $mainExclude) { $exLinesMain = @(Get-Content -LiteralPath $mainExclude) }
        if (-not ($exLinesMain -contains '.loop/')) {
            Add-Content -LiteralPath $mainExclude -Value '.loop/' -Encoding ASCII
        }
    }
}
catch { }

$dirty = @(& git -C $repoRoot -c core.quotepath=false status --porcelain)
if ($dirty.Count -gt 0) {
    $warning = "hay $($dirty.Count) archivo(s) sin commitear; el worktree parte de $($baseSha.Substring(0, 8)) y NO los incluye"
    if ($RequireClean) { Fail $warning }
    Write-Host "AVISO: $warning" -ForegroundColor Yellow
}

$hasPackage = Test-Path -LiteralPath (Join-Path $repoRoot 'package.json')
$mainNodeModules = Join-Path $repoRoot 'node_modules'
$hasNodeModules = Test-Path -LiteralPath $mainNodeModules
if ($hasPackage -and -not $Install -and -not $hasNodeModules) {
    Fail "falta node_modules en el checkout principal; corre npm ci ahi o usa -Install"
}

$ocExe = Get-OpenCodeExe
if (-not $DryRun -and -not $ocExe) {
    Fail "no encuentro el ejecutable de opencode (Get-Command opencode)"
}

# ---------------------------------------------------------------------------
# Worktree aislado
# ---------------------------------------------------------------------------
New-Item -ItemType Directory -Path $WorktreeRoot -Force | Out-Null
& git -C $repoRoot worktree add -b $branch $wt $baseSha
if ($LASTEXITCODE -ne 0) { Fail "git worktree add fallo (codigo $LASTEXITCODE)" }

Write-Host ""
Write-Host "worktree: $wt" -ForegroundColor Cyan
Write-Host "rama:     $branch" -ForegroundColor Cyan
Write-Host "base:     $BaseBranch @ $($baseSha.Substring(0, 8))" -ForegroundColor Cyan

# Excluir .loop/ y los agentes copiados del status sin tocar el .gitignore versionado.
$excludeRaw = ([string](& git -C $wt rev-parse --git-path info/exclude)).Trim()
$excludePath = $excludeRaw
if (-not [IO.Path]::IsPathRooted($excludePath)) { $excludePath = Join-Path $wt $excludePath }

# OpenCode descubre .opencode desde el cwd; el worktree vive fuera del arbol del
# repo, asi que copiamos las definiciones de agentes al worktree.
$excludeEntries = @('.loop/')
$srcAgents = Join-Path $repoRoot '.opencode\agents'
if (Test-Path -LiteralPath $srcAgents) {
    $dstAgents = Join-Path $wt '.opencode\agents'
    New-Item -ItemType Directory -Path $dstAgents -Force | Out-Null
    foreach ($f in @(Get-ChildItem -LiteralPath $srcAgents -File)) {
        Copy-Item -LiteralPath $f.FullName -Destination (Join-Path $dstAgents $f.Name) -Force
        $excludeEntries += ".opencode/agents/$($f.Name)"
    }
}

$exLines = @()
if (Test-Path -LiteralPath $excludePath) { $exLines = @(Get-Content -LiteralPath $excludePath) }
foreach ($entry in $excludeEntries) {
    if (-not ($exLines -contains $entry)) {
        Add-Content -LiteralPath $excludePath -Value $entry -Encoding ASCII
    }
}

$loopDir = Join-Path $wt '.loop'
New-Item -ItemType Directory -Path $loopDir -Force | Out-Null

# ---------------------------------------------------------------------------
# Dependencias: junction (por defecto) o npm ci
# ---------------------------------------------------------------------------
$nmPath = Join-Path $wt 'node_modules'
if ($hasPackage -and $Install) {
    Write-Host "dependencias: npm ci en el worktree" -ForegroundColor Cyan
    Push-Location -LiteralPath $wt
    try { & npm ci } finally { Pop-Location }
    if ($LASTEXITCODE -ne 0) { Fail "npm ci fallo en el worktree (codigo $LASTEXITCODE)" }
}
elseif ($hasPackage -and $hasNodeModules) {
    try {
        New-Item -ItemType Junction -Path $nmPath -Target $mainNodeModules -ErrorAction Stop | Out-Null
    }
    catch {
        Fail "no se pudo crear la junction node_modules: $($_.Exception.Message). Usa -Install"
    }
}
else {
    Write-Host "dependencias: no aplica (sin package.json)" -ForegroundColor Cyan
}

$verifyHint = 'el verificador del proyecto (typecheck/lint/tests)'

# ---------------------------------------------------------------------------
# DryRun
# ---------------------------------------------------------------------------
if ($DryRun) {
    Write-Host ""
    Write-Host "== DryRun: verify en el worktree (sin agentes) ==" -ForegroundColor Cyan
    $dryLog = Join-Path $logDir "dryrun-$slug-$stamp-verify.log"
    $dryRes = Invoke-ProcessCapture -FileName 'powershell.exe' -Arguments @(
        '-NoProfile', '-ExecutionPolicy', 'Bypass',
        '-File', (Join-Path $scriptDir 'verify.ps1'), '-Root', $wt
    ) -WorkingDirectory $wt -TimeoutMinutes 30
    $dryCode = $dryRes.ExitCode
    $dryText = ([string]$dryRes.Stdout + "`n" + [string]$dryRes.Stderr).Trim()
    [IO.File]::WriteAllText($dryLog, $dryText, (New-Object System.Text.UTF8Encoding($false)))
    $dryText -split "`r?`n" | ForEach-Object { Write-Host $_ }

    Write-Host ""
    Write-Host "Comandos que usaria el loop:" -ForegroundColor Cyan
    Write-Host "  implementer: $ImplementerModel (hasta $MaxAttempts intentos)"
    Write-Host "  reviewer:    $ReviewerModel"
    Write-Host "  verify:      exit $dryCode (0 esperado; sin cambios el gate marcaria diff vacio)"
    Write-Host "  log:         $logFile"
    Write-Host "  worktree:    $wt (conservado, sin commit)"
    $verifyCode = $dryCode
    Write-RunStatus 'DRYRUN' 'done'
    exit $dryCode
}

# ---------------------------------------------------------------------------
# Bucle de implementacion
# ---------------------------------------------------------------------------
$attempts = @()
$status = 'FAILED'
$guardrailBlocked = $false
$violations = @()
$lastVerifyLog = ''
$verifyCode = $null
$candidateOk = $false

function Get-WorktreeChanges([string]$Wt) {
    $raw = @(& git -C $Wt -c core.quotepath=false status --porcelain -uall)
    $rows = @()
    foreach ($line in $raw) {
        $line = [string]$line
        if ([string]::IsNullOrWhiteSpace($line) -or $line.Length -lt 4) { continue }
        $code = $line.Substring(0, 2)
        $rest = $line.Substring(3)
        if ($rest -match '^(.+) -> (.+)$') { $rest = $Matches[2] }
        $rows += [pscustomobject]@{
            Code = $code
            Path = ($rest -replace '\\', '/')
        }
    }
    return $rows
}

for ($n = 1; $n -le $MaxAttempts; $n++) {
    Write-Host ""
    Write-Host "== Intento $n/$MaxAttempts ==" -ForegroundColor Cyan

    $briefPath = Join-Path $loopDir "attempt-$n.md"
    $sb = New-Object System.Text.StringBuilder
    [void]$sb.AppendLine('## Objetivo')
    [void]$sb.AppendLine('')
    [void]$sb.AppendLine($taskText.Trim())
    [void]$sb.AppendLine('')
    [void]$sb.AppendLine('## Reglas')
    [void]$sb.AppendLine('- Trabaja solo dentro de este worktree.')
    [void]$sb.AppendLine('- No hagas commit, push ni tag; no toques git config/remotes.')
    [void]$sb.AppendLine('- No instales dependencias.')
    [void]$sb.AppendLine('- No toques .env*, .git, opencode.json, .opencode, .github ni los scripts del loop.')
    [void]$sb.AppendLine('- No uses la red.')
    [void]$sb.AppendLine('- No instales dependencias; el loop correra ' + $verifyHint + ' como juez final.')
    if ($n -gt 1 -and $lastVerifyLog) {
        [void]$sb.AppendLine('')
        [void]$sb.AppendLine('## El intento anterior fallo verify')
        [void]$sb.AppendLine('Corrige estos errores:')
        [void]$sb.AppendLine('')
        [void]$sb.AppendLine('```text')
        [void]$sb.AppendLine($lastVerifyLog.Trim())
        [void]$sb.AppendLine('```')
    }
    Set-Content -LiteralPath $briefPath -Value $sb.ToString() -Encoding UTF8

    $msg = "Lee .loop/attempt-$n.md y ejecuta la tarea. Responde con un resumen corto."
    $ocOut = Join-Path $logDir "attempt-$n-implementer.jsonl"
    $ocErr = Join-Path $logDir "attempt-$n-implementer.err"
    $title = "loop $slug attempt $n"

    Write-Host "implementer: $ImplementerModel" -ForegroundColor Cyan
    Write-RunStatus 'RUNNING' 'implementer'
    $oc = Invoke-OpenCode -Exe $ocExe -Arguments @(
        'run', '--agent', 'implementer', '--model', $ImplementerModel,
        '--auto', '--format', 'json', '--title', $title, $msg
    ) -WorkingDirectory $wt -StdoutFile $ocOut -StderrFile $ocErr -TimeoutMinutes $TimeoutMinutes

    $parsed = Read-JsonlText -Path $ocOut

    $record = [ordered]@{
        attempt = $n
        implementerExit = $oc.ExitCode
        timedOut = $oc.TimedOut
        agentErrors = @($parsed.Errors)
        summary = $parsed.Text
        verifyExit = $null
        changed = @()
        violations = @()
        ok = $false
    }

    if ($oc.TimedOut) {
        $attempts += $record
        $status = 'TIMEOUT'
        Write-Host "TIMEOUT: el implementador excedio $TimeoutMinutes minutos." -ForegroundColor Red
        break
    }
    if ($oc.ExitCode -ne 0) {
        Write-Host "AVISO: el implementador termino con codigo $($oc.ExitCode); se evalua igual el diff." -ForegroundColor Yellow
    }

    $changes = @(Get-WorktreeChanges -Wt $wt)
    $paths = @($changes | ForEach-Object { $_.Path })
    $record.changed = $paths

    $violations = @()
    foreach ($p in $paths) {
        foreach ($pat in $protectedPatterns) {
            if ($p -like $pat) {
                $violations += "$p (protegido: $pat)"
                break
            }
        }
        if ($AllowedPaths.Count -gt 0) {
            $allowed = $false
            foreach ($ap in $AllowedPaths) {
                if ($p -like $ap) { $allowed = $true; break }
            }
            if (-not $allowed) { $violations += "$p (fuera de -AllowedPaths)" }
        }
    }

    if ($violations.Count -gt 0) {
        $record.violations = $violations
        $attempts += $record
        $guardrailBlocked = $true
        $status = 'GUARDRAIL_BLOCKED'
        Write-Host "GUARDRAIL: el agente toco archivos protegidos:" -ForegroundColor Red
        foreach ($v in $violations) { Write-Host "  - $v" -ForegroundColor Red }
        break
    }

    if ($paths.Count -eq 0) {
        Write-Host "sin cambios en este intento; se reintenta." -ForegroundColor Yellow
        $attempts += $record
        continue
    }

    Write-Host "verify en el worktree..." -ForegroundColor Cyan
    Write-RunStatus 'RUNNING' 'verify'
    $vlogPath = Join-Path $logDir "attempt-$n-verify.log"
    $vres = Invoke-ProcessCapture -FileName 'powershell.exe' -Arguments @(
        '-NoProfile', '-ExecutionPolicy', 'Bypass',
        '-File', (Join-Path $scriptDir 'verify.ps1'), '-Root', $wt
    ) -WorkingDirectory $wt -TimeoutMinutes 30

    if ($vres.TimedOut) {
        Write-Host "TIMEOUT: verify excedio 30 minutos." -ForegroundColor Red
        $attempts += $record
        $status = 'TIMEOUT'
        break
    }

    $verifyCode = $vres.ExitCode
    $verifyText = ([string]$vres.Stdout + "`n" + [string]$vres.Stderr).Trim()
    [IO.File]::WriteAllText($vlogPath, $verifyText, (New-Object System.Text.UTF8Encoding($false)))
    $lastVerifyLog = $verifyText
    $record.verifyExit = $verifyCode
    $record.ok = ($verifyCode -eq 0)

    if ($verifyCode -eq 3) {
        Write-Host "NEEDS_HUMAN: el proyecto no tiene verificador automatico." -ForegroundColor Yellow
        $attempts += $record
        $status = 'NEEDS_HUMAN'
        break
    }

    if ($verifyCode -eq 4) {
        Write-Host "TIMEOUT: un paso de verify agoto su tiempo." -ForegroundColor Red
        $attempts += $record
        $status = 'TIMEOUT'
        break
    }

    if ($verifyCode -eq 0) {
        Write-Host "verify: PASS" -ForegroundColor Green
        $candidateOk = $true
        $attempts += $record
        $status = 'VERIFIED'
        break
    }

    Write-Host "verify: FAIL (codigo $verifyCode)" -ForegroundColor Red
    $attempts += $record
}

function Complete-Loop([string]$FinalStatus, [int]$ExitCode, $Review) {
    $script:reviewSummary = $Review
    Write-RunStatus $FinalStatus 'done'

    $diffStat = ''
    try {
        $parts = @()
        $trackedStat = (((& git -C $wt -c core.quotepath=false diff --stat $baseSha) -join "`n")).Trim()
        if ($trackedStat) { $parts += $trackedStat }
        $untracked = @(& git -C $wt -c core.quotepath=false status --porcelain -uall |
            Where-Object { ([string]$_).StartsWith('??') } |
            ForEach-Object { 'nuevo: ' + ([string]$_).Substring(3) })
        if ($untracked.Count -gt 0) { $parts += ($untracked -join "`n") }
        $diffStat = ($parts -join "`n").Trim()
    } catch { }

    $payload = [ordered]@{
        runId = $runIdSafe
        started = $started.ToString('o')
        finished = (Get-Date).ToString('o')
        task = $taskText
        taskFile = $TaskFile
        repo = $repoRoot
        baseBranch = $BaseBranch
        baseSha = $baseSha
        branch = $branch
        worktree = $wt
        implementerModel = $ImplementerModel
        reviewerModel = $ReviewerModel
        maxAttempts = $MaxAttempts
        status = $FinalStatus
        attempts = $attempts
        guardrails = [ordered]@{
            blocked = $guardrailBlocked
            violations = $violations
            protectedPatterns = $protectedPatterns
            allowedPaths = $AllowedPaths
        }
        verifyExit = $verifyCode
        review = $Review
        diffStat = $diffStat
        log = $logFile
        statusFile = $statusFile
    }
    $json = $payload | ConvertTo-Json -Depth 8
    $json | Set-Content -LiteralPath $logFile -Encoding UTF8

    $firstLine = ([string]$taskText).Split("`n")[0].Trim()
    $color = if ($ExitCode -eq 0) { 'Green' } else { 'Red' }
    Write-Host ""
    Write-Host "===== LOOP: $FinalStatus =====" -ForegroundColor $color
    Write-Host "run:       $runIdSafe"
    Write-Host "tarea:     $firstLine"
    Write-Host "rama:      $branch"
    Write-Host "worktree:  $wt"
    Write-Host "modelos:   implementer=$ImplementerModel reviewer=$ReviewerModel"
    Write-Host "intentos:  $($attempts.Count)/$MaxAttempts"
    Write-Host "verify:    $verifyCode"
    if ($Review) {
        Write-Host "revisor:   $($Review.verdict)"
        foreach ($reason in @($Review.reasons)) {
            if ($reason) { Write-Host "  - $reason" }
        }
    }
    Write-Host "log:       $logFile"
    Write-Host "sin commit; revisa con: git -C `"$wt`" diff"
    exit $ExitCode
}

if ($status -eq 'GUARDRAIL_BLOCKED') { Complete-Loop 'GUARDRAIL_BLOCKED' 1 $null }
if ($status -eq 'TIMEOUT') { Complete-Loop 'TIMEOUT' 1 $null }
if ($status -eq 'NEEDS_HUMAN') { Complete-Loop 'NEEDS_HUMAN' 3 $null }
if (-not $candidateOk) { Complete-Loop 'FAILED' 1 $null }

# ---------------------------------------------------------------------------
# Revision independiente
# ---------------------------------------------------------------------------
Write-Host ""
Write-Host "== Revision independiente ($ReviewerModel) ==" -ForegroundColor Cyan
Write-RunStatus 'RUNNING' 'review'

$changes = @(Get-WorktreeChanges -Wt $wt)
$changedPaths = @($changes | ForEach-Object { $_.Path })

$diff = ''
try { $diff = (((& git -C $wt -c core.quotepath=false diff $baseSha) -join "`n")) } catch { }

$newFiles = New-Object System.Text.StringBuilder
foreach ($u in @($changes | Where-Object { $_.Code -eq '??' } | ForEach-Object { $_.Path })) {
    $full = Join-Path $wt $u
    if (Test-Path -LiteralPath $full -PathType Leaf) {
        $txt = ''
        try { $txt = Get-Content -LiteralPath $full -Raw -Encoding UTF8 } catch { $txt = '(no se pudo leer)' }
        if ($txt.Length -gt 30000) { $txt = $txt.Substring(0, 30000) + "`n... (truncado)" }
        [void]$newFiles.AppendLine("### $u")
        [void]$newFiles.AppendLine('```text')
        [void]$newFiles.AppendLine($txt.TrimEnd())
        [void]$newFiles.AppendLine('```')
        [void]$newFiles.AppendLine('')
    }
}
if ($diff.Length -gt 200000) { $diff = $diff.Substring(0, 200000) + "`n... (diff truncado)" }

$verifyTail = ''
$vlogLast = Join-Path $logDir "attempt-$($attempts.Count)-verify.log"
if (Test-Path -LiteralPath $vlogLast) { $verifyTail = Get-Content -LiteralPath $vlogLast -Raw -Encoding UTF8 }
if ($verifyTail.Length -gt 20000) { $verifyTail = $verifyTail.Substring(0, 20000) + "`n... (truncado)" }

$rb = New-Object System.Text.StringBuilder
[void]$rb.AppendLine('# Revision')
[void]$rb.AppendLine('')
[void]$rb.AppendLine('## Objetivo')
[void]$rb.AppendLine($taskText.Trim())
[void]$rb.AppendLine('')
[void]$rb.AppendLine('## Contexto')
[void]$rb.AppendLine("- Rama: $branch")
[void]$rb.AppendLine("- Base: $BaseBranch ($($baseSha.Substring(0, 8)))")
[void]$rb.AppendLine('- Archivos cambiados:')
foreach ($cp in $changedPaths) { [void]$rb.AppendLine("  - $cp") }
[void]$rb.AppendLine('')
[void]$rb.AppendLine('## Salida de verify')
[void]$rb.AppendLine('```text')
[void]$rb.AppendLine($verifyTail.Trim())
[void]$rb.AppendLine('```')
[void]$rb.AppendLine('')
[void]$rb.AppendLine('## Diff')
[void]$rb.AppendLine('```diff')
[void]$rb.AppendLine($diff.Trim())
[void]$rb.AppendLine('```')
[void]$rb.AppendLine('')
if ($newFiles.Length -gt 0) {
    [void]$rb.AppendLine('## Archivos nuevos (sin trackear, contenido completo)')
    [void]$rb.AppendLine('')
    [void]$rb.Append($newFiles.ToString())
}
[void]$rb.AppendLine('## Formato de respuesta')
[void]$rb.AppendLine('Devuelve SOLO un bloque ```json con:')
[void]$rb.AppendLine('{"verdict":"APPROVED|REJECTED","reasons":["..."],"files":["ruta:linea"]}')
Set-Content -LiteralPath (Join-Path $loopDir 'review.md') -Value $rb.ToString() -Encoding UTF8

$verdictPath = Join-Path $logDir 'verdict.json'
if (Test-Path -LiteralPath $verdictPath) { Remove-Item -LiteralPath $verdictPath -Force }

$reviewRes = Invoke-ProcessCapture -FileName 'powershell.exe' -Arguments @(
    '-NoProfile', '-ExecutionPolicy', 'Bypass',
    '-File', (Join-Path $scriptDir 'review.ps1'),
    '-Worktree', $wt, '-ReviewerModel', $ReviewerModel,
    '-TimeoutMinutes', [string]$TimeoutMinutes, '-LogDir', $logDir
) -WorkingDirectory $wt -TimeoutMinutes ($TimeoutMinutes + 5)
$reviewExit = $reviewRes.ExitCode
$reviewText = ([string]$reviewRes.Stdout + "`n" + [string]$reviewRes.Stderr).Trim()
$reviewText -split "`r?`n" | ForEach-Object { Write-Host $_ }

$review = $null
if (Test-Path -LiteralPath $verdictPath) {
    try { $review = Get-Content -LiteralPath $verdictPath -Raw -Encoding UTF8 | ConvertFrom-Json } catch { }
}

$approved = ($reviewExit -eq 0 -and $review -and ([string]$review.verdict) -eq 'APPROVED')
if ($approved) { Complete-Loop 'APPROVED' 0 $review }
Complete-Loop 'REJECTED' 1 $review
