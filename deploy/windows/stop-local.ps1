$OutputEncoding = [Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$PSDefaultParameterValues['*:Encoding'] = 'utf8'
$ErrorActionPreference = 'Stop'
$expected = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot 'server/fate-server.exe'))
Get-Process -Name fate-server -ErrorAction SilentlyContinue | ForEach-Object {
    if ($_.Path -eq $expected) {
        Stop-Process -Id $_.Id -ErrorAction Stop
        Write-Host ('Stopped Yuming (' + $_.Id + ')')
    }
}
