param([switch]$NoBrowser)
$OutputEncoding = [Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$PSDefaultParameterValues['*:Encoding'] = 'utf8'
$ErrorActionPreference = 'Stop'
$base = $PSScriptRoot
$serverDir = Join-Path $base 'server'
$serverExe = Join-Path $serverDir 'fate-server.exe'
$siteDir = Join-Path $base 'site'
$logDir = Join-Path $base 'logs'
$url = 'http://127.0.0.1:18082/'
[void][IO.Directory]::CreateDirectory($logDir)

function Test-Site {
    try {
        $response = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 2
        return $response.StatusCode -eq 200 -and $response.Content.Contains('YUMING')
    } catch { return $false }
}

if (!(Test-Site)) {
    $process = Start-Process -FilePath $serverExe -ArgumentList @('-addr','127.0.0.1:18082','-static-dir',('"' + $siteDir + '"')) -WorkingDirectory $serverDir -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $logDir 'server.stdout.log') -RedirectStandardError (Join-Path $logDir 'server.stderr.log')
    $ready = $false
    for ($attempt = 0; $attempt -lt 60; $attempt++) {
        if (Test-Site) { $ready = $true; break }
        if ($process.HasExited) { throw 'The naming server exited. See logs/server.stderr.log.' }
        Start-Sleep -Milliseconds 500
    }
    if (!$ready) { throw 'The naming server did not become ready. See logs.' }
}
Write-Host ('Yuming ready: ' + $url)
if (!$NoBrowser) { Start-Process $url }
