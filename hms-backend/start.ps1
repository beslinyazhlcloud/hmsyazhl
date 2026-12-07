$envFile = Join-Path $PSScriptRoot '.env'
if (Test-Path -LiteralPath $envFile) {
Get-Content -LiteralPath $envFile | ForEach-Object {
    if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$') {
        $key = $matches[1]
        if ($key -in @('DATABASE_URL','DATABASE_USERNAME','DATABASE_PASSWORD','HMS_BOOTSTRAP_ENABLED','HMS_BOOTSTRAP_USERNAME','HMS_BOOTSTRAP_PASSWORD','HMS_ALLOWED_ORIGIN','HMS_PORT','HMS_SESSION_COOKIE_SECURE')) {
            $value = $matches[2].Trim()
            if ($value.Length -ge 2 -and (($value.StartsWith('"') -and $value.EndsWith('"')) -or ($value.StartsWith("'") -and $value.EndsWith("'")))) { $value = $value.Substring(1, $value.Length - 2) }
            [Environment]::SetEnvironmentVariable($key, $value, 'Process')
        }
    }
}
}
foreach ($required in @('DATABASE_URL','DATABASE_USERNAME','DATABASE_PASSWORD')) {
    if (-not [Environment]::GetEnvironmentVariable($required, 'Process')) { throw "Missing required environment variable: $required" }
}
Push-Location $PSScriptRoot
try { & mvn spring-boot:run; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } } finally { Pop-Location }
