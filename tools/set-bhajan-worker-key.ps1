# Stores the Supabase secret key for the Mera Bhajan worker in the Modal secret `mera-bhajan-supabase`.
# Run from the repository root:   powershell -ExecutionPolicy Bypass -File tools\set-bhajan-worker-key.ps1
# The key is typed at a hidden prompt, is never printed, never written to a file, and exists only in this process's memory.
$ErrorActionPreference = 'Stop'
$env:PYTHONIOENCODING = 'utf-8'; $env:PYTHONUTF8 = '1'
$URL = 'https://dptvnpbwbmyjwydqevyh.supabase.co'
$sec = Read-Host 'Paste the Supabase secret key (sb_secret_...) and press Enter' -AsSecureString
$KEY = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
if (-not $KEY.StartsWith('sb_secret_')) { Write-Host 'That does not look like a new-style secret key (it should start with sb_secret_). Nothing was saved.'; exit 1 }

# Check the key works BEFORE saving it (status codes only; the key is sent in the apikey header, as the worker does).
function Probe($path) { try { (Invoke-WebRequest -UseBasicParsing -Uri "$URL$path" -Headers @{ apikey = $KEY } -TimeoutSec 20).StatusCode } catch { [int]$_.Exception.Response.StatusCode } }
$rest = Probe '/rest/v1/feature_flags?select=key&limit=1'
$stor = Probe '/storage/v1/bucket'
Write-Host "REST check: HTTP $rest    Storage check: HTTP $stor   (200 = accepted)"
if ($rest -ne 200) { Write-Host 'The key was rejected by the database API. Nothing was saved.'; exit 1 }
if ($stor -ne 200) { Write-Host 'Warning: Storage did not accept this key style. Tell Claude; a fallback exists. Saving anyway.' }

modal secret create mera-bhajan-supabase "SUPABASE_URL=$URL" "SUPABASE_SERVICE_ROLE_KEY=$KEY" --force *> $null
if ($LASTEXITCODE -ne 0) { Write-Host 'Modal secret could not be created.'; exit 1 }
Remove-Variable KEY, sec
Write-Host 'Saved: Modal secret mera-bhajan-supabase. You can close this window and tell Claude "key saved".'
