$ErrorActionPreference = 'Stop'
$major = & node.exe -p 'parseInt(process.versions.node, 10)'
if ($LASTEXITCODE -ne 0 -or [int]$major -lt 20) {
    throw 'Install Node.js 20 or newer before running this installer.'
}

$dir = Join-Path $env:LOCALAPPDATA 'fengbro'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$tempFile = Join-Path $dir ([guid]::NewGuid().ToString() + '.cjs')
try {
    Invoke-WebRequest -UseBasicParsing -Uri 'https://raw.githubusercontent.com/goldshoot0720/fengbroaiappwrite/main/cli/fengbro' -OutFile $tempFile
    & node.exe --check $tempFile
    if ($LASTEXITCODE -ne 0) { throw 'Invalid CLI download.' }
    Move-Item -LiteralPath $tempFile -Destination (Join-Path $dir 'fengbro.cjs') -Force
} finally {
    Remove-Item -LiteralPath $tempFile -ErrorAction SilentlyContinue
}

Set-Content -LiteralPath (Join-Path $dir 'fengbro.cmd') -Encoding Ascii -Value '@node.exe "%~dp0fengbro.cjs" %*'
$userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
if (($userPath -split ';') -notcontains $dir) {
    $newPath = (@($userPath, $dir) | Where-Object { $_ }) -join ';'
    [Environment]::SetEnvironmentVariable('Path', $newPath, 'User')
}
if (($env:Path -split ';') -notcontains $dir) {
    $env:Path += ";$dir"
}
Write-Host 'Installed fengbro. Run fengbro --help to get started.'
