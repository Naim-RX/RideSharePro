param([string]$ApkPath = (Join-Path $PSScriptRoot '../../artifacts/android/RideSharePro-1.0.0-preview.apk'))
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$releaseRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$apkFile = [IO.Path]::GetFullPath($ApkPath)
if (!(Test-Path -LiteralPath $apkFile)) { throw 'Build the release APK first.' }
if (!$env:JAVA_HOME) { $env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr' }
$sdkPath = $env:ANDROID_HOME
if (!$sdkPath) { $sdkPath = Join-Path $env:LOCALAPPDATA 'Android/Sdk' }
$buildTools = Get-ChildItem (Join-Path $sdkPath 'build-tools') -Directory | Where-Object { $_.Name -match '^\d+\.\d+\.\d+$' } | Sort-Object { [version]$_.Name } -Descending | Select-Object -First 1
$aapt = Join-Path $buildTools.FullName 'aapt.exe'
$signer = Join-Path $buildTools.FullName 'lib/apksigner.jar'
$java = Join-Path $env:JAVA_HOME 'bin/java.exe'
$ErrorActionPreference = 'Continue'
$signing = (& $java --enable-native-access=ALL-UNNAMED -jar $signer verify --verbose --print-certs $apkFile 2>&1 | Out-String)
$signingExit = $LASTEXITCODE
$ErrorActionPreference = 'Stop'
if ($signingExit -ne 0) { throw 'APK signature verification failed.' }
$certificate = Get-Content (Join-Path $releaseRoot 'mobile/.release/certificate.json') -Raw | ConvertFrom-Json
if ($signing -notmatch 'certificate SHA-1 digest:\s*([a-f0-9]+)') { throw 'No signing certificate found.' }
if ($Matches[1] -ne $certificate.sha1.Replace(':','')) { throw 'APK does not use the expected release signing identity.' }
$badging = (& $aapt dump badging $apkFile | Out-String)
if ($LASTEXITCODE -ne 0) { throw 'Could not inspect APK metadata.' }
if (!$badging.Contains("name='com.ridesharepro.app'") -or !$badging.Contains("versionName='1.0.0'") -or !$badging.Contains("application-label:'RideShare Pro'")) { throw 'Unexpected application identity/version.' }
if ($badging.Contains('application-debuggable')) { throw 'APK is debuggable.' }
$manifest = (& $aapt dump xmltree $apkFile AndroidManifest.xml | Out-String)
if ($manifest -notmatch 'android:allowBackup[^\r\n]*0x0' -or $manifest -notmatch 'android:usesCleartextTraffic[^\r\n]*0x0') { throw 'Backup or HTTP protections missing.' }
$permissionText = (& $aapt dump permissions $apkFile | Out-String)
$permissions = @([regex]::Matches($permissionText,"uses-permission: name='([^']+)'") | ForEach-Object { $_.Groups[1].Value })
$allowed = @('android.permission.INTERNET','android.permission.ACCESS_NETWORK_STATE','com.ridesharepro.app.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION')
foreach ($permission in $permissions) { if ($permission -notin $allowed) { throw "Review unexpected permission: $permission" } }
$zip = [IO.Compression.ZipFile]::OpenRead($apkFile)
try {
  foreach ($entry in $zip.Entries) {
    if ($entry.FullName -match '(^|/)(credentials\.json|\.env[^/]*|[^/]+\.(jks|keystore))$') { throw 'Private build file found in APK.' }
  }
  $bundle = $zip.GetEntry('assets/index.android.bundle')
  if (!$bundle) { throw 'Embedded JavaScript bundle missing; this is not a standalone build.' }
  $buffer = New-Object IO.MemoryStream
  $stream = $bundle.Open()
  try { $stream.CopyTo($buffer) } finally { $stream.Dispose() }
  $bundleBytes = $buffer.ToArray()
  $text = [Text.Encoding]::UTF8.GetString($bundleBytes)
  $buffer.Dispose()
  # Hermes packs neighboring strings without separators. Inspect decoded constants
  # so the SDK's literal "sb_secret_" prefix is not joined to an unrelated string.
  $inspection = Join-Path $releaseRoot '.expo/verification/release-private'
  [IO.Directory]::CreateDirectory($inspection) | Out-Null
  $bundlePath = Join-Path $inspection 'bundle.hbc'
  [IO.File]::WriteAllBytes($bundlePath, $bundleBytes)
  $hermes = Join-Path $releaseRoot 'node_modules/hermes-compiler/hermesc/win64-bin/hermesc.exe'
  $dump = (& $hermes -b -dump-bytecode $bundlePath | Out-String)
  if ($LASTEXITCODE -ne 0) { throw 'Could not inspect Hermes string constants.' }
  $constants = @($dump -split "`n" | ForEach-Object { if ($_ -match '^[si]\d+\[[^\]]+\]: (.*)$') { $Matches[1].TrimEnd("`r") } })
  if (!$constants.Count) { throw 'Hermes string table was not decoded.' }
  foreach ($constant in $constants) {
    if ($constant -match 'sb_secret_[A-Za-z0-9_-]{20,}') { throw 'Privileged credential found in bundle string constant.' }
    if ($constant -match '^(eyJ[A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+$') {
      $payload = $Matches[2].Replace('-','+').Replace('_','/')
      $payload = $payload.PadRight($payload.Length + ((4 - $payload.Length % 4) % 4), '=')
      $role = $null
      try { $role = ([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($payload)) | ConvertFrom-Json).role } catch { }
      if ($role -eq 'service_role') { throw 'Service-role JWT found in bundle.' }
    }
  }
  if ($text -match '-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----\s*[A-Za-z0-9+/=\r\n]{64,}\s*-----END (RSA |EC |OPENSSH )?PRIVATE KEY-----') { throw 'Private key material found in bundle.' }
  $credentials = Get-Content (Join-Path $releaseRoot 'mobile/credentials.json') -Raw | ConvertFrom-Json
  $privateValues = @($credentials.android.keystore.keystorePassword,$credentials.android.keystore.keyPassword)
  foreach ($file in @('mobile/.env.auth-test','admin/.env.admin-test')) {
    $path = Join-Path $releaseRoot $file
    if (Test-Path -LiteralPath $path) {
      foreach ($line in Get-Content -LiteralPath $path) {
        if ($line -match '^AUTH_TEST_\w+_PASSWORD=(.+)$') { $privateValues += $Matches[1].Trim().Trim('"').Trim("'") }
      }
    }
  }
  foreach ($value in $privateValues) { if ($value -and $text.Contains($value)) { throw 'Private password found in embedded bundle.' } }
  $expected = @{}
  foreach ($file in @('mobile/.env','mobile/.env.production')) {
    $path = Join-Path $releaseRoot $file
    if (Test-Path -LiteralPath $path) {
      foreach ($line in Get-Content -LiteralPath $path) {
        if ($line -match '^(EXPO_PUBLIC_SUPABASE_URL|EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY|GOOGLE_MAPS_ANDROID_API_KEY)=(.+)$') {
          $expected[$Matches[1]] = $Matches[2].Trim().Trim('"').Trim("'")
        }
      }
    }
  }
  foreach ($name in @('EXPO_PUBLIC_SUPABASE_URL','EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY','GOOGLE_MAPS_ANDROID_API_KEY')) {
    $fromProcess = [Environment]::GetEnvironmentVariable($name)
    if ($fromProcess) { $expected[$name] = $fromProcess }
    $value = $expected[$name]
    if (!$value) { throw 'Expected public release configuration is unavailable for verification.' }
    if ($name -eq 'GOOGLE_MAPS_ANDROID_API_KEY') { if (!$manifest.Contains($value)) { throw 'Android Maps key was not embedded correctly.' } }
    elseif (!$text.Contains($value)) { throw 'Expected public Supabase configuration missing in bundle.' }
  }
} finally { $zip.Dispose() }
$report = [ordered]@{
  package='com.ridesharepro.app'; version='1.0.0'; debuggable=$false; embeddedBundle=$true;
  signatureVerified=$true; sha1=$certificate.sha1; permissions=$permissions;
  apkSha256=(Get-FileHash -LiteralPath $apkFile -Algorithm SHA256).Hash.ToLowerInvariant();
  bytes=(Get-Item -LiteralPath $apkFile).Length; privateCredentialFindings=0
}
$report | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path (Split-Path $apkFile) 'verification.json')
Write-Output 'PASS: release identity, signature, embedded bundle, manifest protections, minimal permissions, public configuration and private-credential scan.'
$report | ConvertTo-Json -Depth 4
