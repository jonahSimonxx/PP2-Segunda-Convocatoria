# Funciones compartidas por loop.ps1 y review.ps1.
# Solo ASCII: Windows PowerShell 5.1 lee .ps1 sin BOM como ANSI.

function Get-OpenCodeExe {
    $cmd = Get-Command opencode -ErrorAction SilentlyContinue
    if (-not $cmd) { return $null }
    if ($cmd.Source -match '\.exe$' -and (Test-Path -LiteralPath $cmd.Source)) {
        return $cmd.Source
    }
    # El shim de npm (opencode.ps1) apunta al exe real del paquete.
    $prefix = Split-Path -Parent $cmd.Source
    $candidate = Join-Path $prefix 'node_modules\@opencode\cli\bin\opencode.exe'
    if (Test-Path -LiteralPath $candidate) { return $candidate }
    $npmPrefix = $null
    try { $npmPrefix = (& npm prefix -g 2>$null) } catch { }
    if ($npmPrefix) {
        $candidate2 = Join-Path ([string]$npmPrefix).Trim() 'node_modules\@opencode\cli\bin\opencode.exe'
        if (Test-Path -LiteralPath $candidate2) { return $candidate2 }
    }
    return $null
}

function Quote-BatchArg([string]$Value) {
    # Solo cita cuando hace falta; citar "/c" rompe `cmd /c`.
    $v = $Value
    $needsQuotes = ($v -eq '') -or ($v -match '[\s&|<>^"]')
    if ($v -match '%') { $v = $v -replace '%', '%%' }
    if ($needsQuotes) {
        $v = $v -replace '"', '""'
        if ($v.EndsWith('\')) { $v += '\' }
        return '"' + $v + '"'
    }
    return $v
}

function Read-TextShared([string]$Path) {
    # Lee aunque un nieto (daemon/hijo) aun tenga el handle abierto.
    if (-not (Test-Path -LiteralPath $Path)) { return '' }
    $fs = $null
    $sr = $null
    try {
        $fs = [IO.File]::Open($Path, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::ReadWrite)
        $sr = New-Object IO.StreamReader($fs, [Text.Encoding]::UTF8)
        return $sr.ReadToEnd()
    }
    finally {
        if ($sr) { $sr.Dispose() } elseif ($fs) { $fs.Dispose() }
    }
}

function Invoke-ProcessCapture {
    # Ejecuta un proceso via un .cmd temporal que redirige a archivos.
    # No usa pipes: si un nieto (p.ej. el daemon de opencode) hereda el handle,
    # ReadToEndAsync nunca veria EOF y el loop quedaria colgado.
    param(
        [Parameter(Mandatory = $true)][string]$FileName,
        [string[]]$Arguments = @(),
        [Parameter(Mandatory = $true)][string]$WorkingDirectory,
        [int]$TimeoutMinutes = 30
    )

    $baseDir = Join-Path $env:TEMP 'opencode\proc'
    New-Item -ItemType Directory -Path $baseDir -Force | Out-Null
    $id = [guid]::NewGuid().ToString('N')
    $outFile = Join-Path $baseDir "$id.out"
    $errFile = Join-Path $baseDir "$id.err"
    $cmdFile = Join-Path $baseDir "$id.cmd"

    $cmdLine = Quote-BatchArg $FileName
    foreach ($a in $Arguments) { $cmdLine += ' ' + (Quote-BatchArg $a) }

    $lines = @(
        '@echo off',
        ('cd /d ' + (Quote-BatchArg $WorkingDirectory)),
        ($cmdLine + ' > ' + (Quote-BatchArg $outFile) + ' 2> ' + (Quote-BatchArg $errFile)),
        'exit /b %ERRORLEVEL%'
    )
    [IO.File]::WriteAllText($cmdFile, (($lines -join "`r`n") + "`r`n"), (New-Object System.Text.ASCIIEncoding))

    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = 'cmd.exe'
    $psi.Arguments = '/d /c ' + (Quote-BatchArg $cmdFile)
    $psi.WorkingDirectory = $WorkingDirectory
    $psi.UseShellExecute = $false
    $psi.CreateNoWindow = $true

    $p = New-Object System.Diagnostics.Process
    $p.StartInfo = $psi
    $null = $p.Start()

    $timeoutMs = [int]([Math]::Max(1, $TimeoutMinutes) * 60000)
    $finished = $p.WaitForExit($timeoutMs)

    if (-not $finished) {
        try { & taskkill.exe /PID $p.Id /T /F 2>&1 | Out-Null } catch { }
        try { $p.Kill() } catch { }
        try { $p.WaitForExit(15000) | Out-Null } catch { }
    }

    $stdout = ''
    $stderr = ''
    try { $stdout = Read-TextShared -Path $outFile } catch { }
    try { $stderr = Read-TextShared -Path $errFile } catch { }

    $exitCode = $null
    try { $p.Refresh(); $exitCode = $p.ExitCode } catch { }

    foreach ($f in @($outFile, $errFile, $cmdFile)) {
        try { Remove-Item -LiteralPath $f -Force -ErrorAction SilentlyContinue } catch { }
    }

    [pscustomobject]@{
        ExitCode = $exitCode
        TimedOut = (-not $finished)
        ProcessId = $p.Id
        Stdout = $stdout
        Stderr = $stderr
    }
}

function Invoke-OpenCode {
    param(
        [Parameter(Mandatory = $true)][string]$Exe,
        [Parameter(Mandatory = $true)][string[]]$Arguments,
        [Parameter(Mandatory = $true)][string]$WorkingDirectory,
        [Parameter(Mandatory = $true)][string]$StdoutFile,
        [Parameter(Mandatory = $true)][string]$StderrFile,
        [int]$TimeoutMinutes = 15
    )

    $r = Invoke-ProcessCapture -FileName $Exe -Arguments $Arguments -WorkingDirectory $WorkingDirectory -TimeoutMinutes $TimeoutMinutes

    $utf8 = New-Object System.Text.UTF8Encoding($false)
    [IO.File]::WriteAllText($StdoutFile, [string]$r.Stdout, $utf8)
    [IO.File]::WriteAllText($StderrFile, [string]$r.Stderr, $utf8)

    [pscustomobject]@{
        ExitCode = $r.ExitCode
        TimedOut = $r.TimedOut
        ProcessId = $r.ProcessId
    }
}

function Read-JsonlText {
    # opencode run --format json emite un objeto JSON por linea.
    param([Parameter(Mandatory = $true)][string]$Path)

    $texts = New-Object System.Collections.Generic.List[string]
    $errors = New-Object System.Collections.Generic.List[string]

    if (-not (Test-Path -LiteralPath $Path)) {
        return [pscustomobject]@{ Text = ''; Errors = @('sin archivo de salida') }
    }

    foreach ($line in (Get-Content -LiteralPath $Path -Encoding UTF8)) {
        $trim = ([string]$line).Trim()
        if (-not $trim) { continue }
        $ev = $null
        try { $ev = $trim | ConvertFrom-Json } catch { continue }

        if ($ev.type -eq 'text' -and $ev.part -and $ev.part.text) {
            $texts.Add([string]$ev.part.text)
        }
        elseif ($ev.type -eq 'error') {
            $errors.Add($trim.Substring(0, [Math]::Min(500, $trim.Length)))
        }
    }

    [pscustomobject]@{
        Text = ($texts -join "`n")
        Errors = $errors.ToArray()
    }
}

function Get-VerdictFromText {
    # Busca un bloque ```json ... ``` o el ultimo objeto que contenga "verdict".
    param([Parameter(Mandatory = $true)][string]$Text)

    if (-not $Text) { return $null }

    $m = [regex]::Match($Text, '(?s)```json\s*(\{.*?\})\s*```')
    if ($m.Success) {
        try { return ($m.Groups[1].Value | ConvertFrom-Json) } catch { }
    }

    $idx = $Text.IndexOf('"verdict"')
    if ($idx -lt 0) { return $null }
    $start = $Text.LastIndexOf('{', $idx)
    if ($start -lt 0) { return $null }

    $candidate = $Text.Substring($start)
    if ($candidate.Length -gt 20000) { $candidate = $candidate.Substring(0, 20000) }

    $end = $candidate.LastIndexOf('}')
    $tries = 0
    while ($end -gt 0 -and $tries -lt 50) {
        $slice = $candidate.Substring(0, $end + 1)
        try {
            $obj = $slice | ConvertFrom-Json
            if ($obj.PSObject.Properties.Name -contains 'verdict') { return $obj }
        } catch { }
        $end = $candidate.LastIndexOf('}', $end - 1)
        $tries++
    }

    return $null
}
