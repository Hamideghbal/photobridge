# PhotoBridge Android release key setup. Run locally in Windows PowerShell.
# No private keys/passwords are printed, committed, or sent to ChatGPT.
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$repo = 'Hamideghbal/photobridge'
$branch = 'android-preview-v1'
$alias = 'photobridge-android-release'
$names = @('PB_ANDROID_KEYSTORE_B64','PB_ANDROID_STORE_PASSWORD','PB_ANDROID_KEY_ALIAS','PB_ANDROID_KEY_PASSWORD','PB_ANDROID_CERT_SHA256')
function Check-Exit([string]$message) { if ($LASTEXITCODE -ne 0) { throw $message } }
function Set-GhSecret([string]$name,[string]$value) {
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $gh
    $psi.Arguments = "secret set $name --repo $repo"
    $psi.UseShellExecute = $false
    $psi.RedirectStandardInput = $true
    $proc = [System.Diagnostics.Process]::Start($psi)
    try { $proc.StandardInput.Write($value); $proc.StandardInput.Close(); $proc.WaitForExit(); if ($proc.ExitCode -ne 0) { throw "GitHub could not save $name" } }
    finally { $proc.Dispose() }
}
function Start-Release {
    & $gh workflow run build-android-preview.yml --repo $repo --ref $branch -f release_required=true
    if ($LASTEXITCODE -ne 0) {
        Write-Host 'Signing configuration is saved. Manual workflow dispatch is unavailable. Ask your developer to trigger the next build.'
    } else { Write-Host 'Official release build requested.' -ForegroundColor Green }
    Write-Host "Build status: https://github.com/$repo/actions"
}
try {
    $ghCmd = Get-Command gh.exe -ErrorAction SilentlyContinue
    if (-not $ghCmd) { throw 'GitHub CLI is missing. Install it: winget install --id GitHub.cli -e. Reopen PowerShell and run this file again.' }
    $gh = $ghCmd.Source
    & $gh auth status --hostname github.com
    if ($LASTEXITCODE -ne 0) { & $gh auth login --hostname github.com --web --git-protocol https; Check-Exit 'GitHub login failed.' }
    $raw = & $gh secret list --repo $repo --json name
    Check-Exit 'Repository secrets cannot be listed. Sign in with repository admin access.'
    $existing = @($raw | ConvertFrom-Json | ForEach-Object { $_.name })
    $present = @($names | Where-Object { $_ -in $existing })
    if ($present.Count -eq $names.Count) {
        Write-Host 'All signing secrets already exist. Existing key will NOT be replaced.' -ForegroundColor Green
        Start-Release
        return
    }
    $folder = Join-Path $env:LOCALAPPDATA 'PhotoBridge\AndroidSigning'
    $keystore = Join-Path $folder 'photobridge-release.p12'
    if ($present.Count -gt 0 -and -not (Test-Path -LiteralPath $keystore)) {
        throw 'Partial signing configuration exists but its local key is missing. Recover the original key; never generate a replacement.'
    }
    $keytoolCmd = Get-Command keytool.exe -ErrorAction SilentlyContinue
    if ($keytoolCmd) { $keytool = $keytoolCmd.Source }
    elseif ($env:JAVA_HOME -and (Test-Path (Join-Path $env:JAVA_HOME 'bin\keytool.exe'))) { $keytool = Join-Path $env:JAVA_HOME 'bin\keytool.exe' }
    else { throw 'JDK is missing. Install a JDK: winget install --id EclipseAdoptium.Temurin.17.JDK -e. Reopen PowerShell and retry.' }
    New-Item -ItemType Directory -Force -Path $folder | Out-Null
    $secure = Read-Host 'Enter permanent Android keystore password (at least 16 characters, save in a password manager)' -AsSecureString
    $plain = [System.Net.NetworkCredential]::new('', $secure).Password
    if ($plain.Length -lt 16 -or $plain -match '[\r\n]') { throw 'Use at least 16 characters without line breaks.' }
    $env:PB_LOCAL_SIGN_PASS = $plain
    if (-not (Test-Path -LiteralPath $keystore)) {
        $confirm = Read-Host 'Repeat password' -AsSecureString
        if ([System.Net.NetworkCredential]::new('', $confirm).Password -cne $plain) { throw 'Passwords do not match.' }
        & $keytool -genkeypair -storetype PKCS12 -keystore $keystore -alias $alias -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=PhotoBridge, O=PhotoBridge' -storepass:env PB_LOCAL_SIGN_PASS -keypass:env PB_LOCAL_SIGN_PASS
        Check-Exit 'Key generation failed.'
    }
    $details = (& $keytool '-J-Duser.language=en' '-J-Duser.country=US' -list -v -storetype PKCS12 -keystore $keystore -alias $alias -storepass:env PB_LOCAL_SIGN_PASS | Out-String)
    Check-Exit 'Could not open existing signing key.'
    if ($details -notmatch 'SHA256:\s*([0-9A-Fa-f:]{95})') { throw 'Could not determine certificate SHA-256.' }
    $fingerprint = $Matches[1].Replace(':','').ToLowerInvariant()
    $pinPath = Join-Path $folder 'certificate-sha256.txt'
    if ((Test-Path -LiteralPath $pinPath) -and ((Get-Content -LiteralPath $pinPath -Raw).Trim() -cne $fingerprint)) { throw 'Local certificate changed. Refusing to replace release signing key.' }
    if ($present.Count -gt 0) {
        if (-not (Test-Path -LiteralPath $pinPath)) { throw 'Partial GitHub configuration without local certificate record. Recover and verify the original key first.' }
        Write-Host 'Resuming the local signing key setup. Existing remote secrets will not be overwritten.'
    }
    Set-Content -LiteralPath $pinPath -Value $fingerprint -Encoding ascii
    Write-Host "Permanent key: $keystore" -ForegroundColor Yellow
    Write-Host 'Keep an encrypted backup of this file and the password separately. Never send them through chat.'
    $ready = Read-Host 'Type BACKEDUP after saving a secure backup of the keystore and password'
    if ($ready -cne 'BACKEDUP') { throw 'Stopped before GitHub upload. Run again after backup.' }
    $values = @{
        PB_ANDROID_KEYSTORE_B64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes($keystore))
        PB_ANDROID_STORE_PASSWORD = $plain
        PB_ANDROID_KEY_ALIAS = $alias
        PB_ANDROID_KEY_PASSWORD = $plain
        PB_ANDROID_CERT_SHA256 = $fingerprint
    }
    foreach ($name in $names) { if ($name -notin $present) { Set-GhSecret $name $values[$name] } }
    Write-Host 'Permanent Android signing configuration saved to GitHub Actions Secrets.' -ForegroundColor Green
    Start-Release
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
} finally {
    Remove-Item Env:\PB_LOCAL_SIGN_PASS -ErrorAction SilentlyContinue
    Remove-Variable plain,values,secure,confirm -ErrorAction SilentlyContinue
}
