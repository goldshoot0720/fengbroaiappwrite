$ErrorActionPreference = 'Stop'
if ($env:OS -ne "Windows_NT") { throw "Use the macOS or Linux installation instructions in README.md." }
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
# Preserve unexpanded entries such as %USERPROFILE% and the original registry type.
$key = [Microsoft.Win32.Registry]::CurrentUser.CreateSubKey('Environment')
try {
    $userPath = $key.GetValue('Path', $null, [Microsoft.Win32.RegistryValueOptions]::DoNotExpandEnvironmentNames)
    $expanded = [Environment]::ExpandEnvironmentVariables([string]$userPath)
    if (($expanded -split ';') -notcontains $dir) {
        $kind = if ($null -eq $userPath) { [Microsoft.Win32.RegistryValueKind]::ExpandString } else { $key.GetValueKind('Path') }
        $newPath = (@($userPath, $dir) | Where-Object { $_ }) -join ';'
        $key.SetValue('Path', $newPath, $kind)
        # Notify Explorer so new terminals inherit the updated PATH.
        if (-not ('Fengbro.EnvironmentChange' -as [type])) {
            Add-Type -Namespace Fengbro -Name EnvironmentChange -MemberDefinition @'
[System.Runtime.InteropServices.DllImport("user32.dll", CharSet = System.Runtime.InteropServices.CharSet.Unicode)]
public static extern IntPtr SendMessageTimeout(IntPtr hwnd, uint msg, IntPtr wParam, string lParam, uint flags, uint timeout, out UIntPtr result);
'@
        }
        $result = [UIntPtr]::Zero
        [void][Fengbro.EnvironmentChange]::SendMessageTimeout([IntPtr]65535, 26, [IntPtr]::Zero, 'Environment', 2, 2000, [ref]$result)
    }
} finally {
    $key.Dispose()
}
if (($env:Path -split ';') -notcontains $dir) {
    $env:Path += ";$dir"
}
Write-Host 'Installed fengbro. Run fengbro --help to get started.'
