# ===== CONFIG =====
$Server    = "72.60.204.176"
$User      = "root"
$RemoteDir = "/var/www/maheshwariradhebraj.org"
$Port      = 22
$BuildDir  = "out"   # Next.js static export folder

# ===== WORK INSIDE THE PORTFOLIO APP (this script lives in the repo root) =====
Set-Location (Join-Path $PSScriptRoot "apps\portfolio")

# ===== DEPENDENCY CHECK =====
function Find-Executable($Name) {
    $found = Get-Command $Name -ErrorAction SilentlyContinue
    if ($found) { return $found.Source }

    $commonPaths = @(
        "$env:ProgramFiles\PuTTY\$Name",
        "${env:ProgramFiles(x86)}\PuTTY\$Name"
    )

    foreach ($path in $commonPaths) {
        if (Test-Path $path) { return $path }
    }
    return $null
}

$plinkPath = Find-Executable "plink.exe"
if (-not $plinkPath) {
    Write-Error "plink.exe not found. Install PuTTY and add it to PATH."
    exit 1
}

$pscpPath = Find-Executable "pscp.exe"
if (-not $pscpPath) {
    Write-Error "pscp.exe not found. Install PuTTY and add it to PATH."
    exit 1
}

# ===== BUILD REACT APP =====
Write-Host "Preparing to build the portfolio (Next.js static export)..."

$installConfirm = Read-Host "Do you want to run 'npm install'? (y/n)"
if ($installConfirm -eq 'y') {
    npm install
    if ($LASTEXITCODE -ne 0) { exit 1 }
} else {
    Write-Host "Skipping npm install"
}

$buildConfirm = Read-Host "Do you want to run 'npm run build'? (y/n)"
if ($buildConfirm -eq 'y') {
    npm run build
    if ($LASTEXITCODE -ne 0) { exit 1 }
} else {
    Write-Host "Build cancelled by user"
    exit 0
}

if (-Not (Test-Path $BuildDir)) {
    Write-Error "Build directory '$BuildDir' not found. Run 'npm run build' first."
    exit 1
}

# ===== LAST CHECK BEFORE THE LIVE SITE IS TOUCHED =====
$go = Read-Host "This DELETES everything in $RemoteDir on $Server and uploads ./$BuildDir. Type DEPLOY to continue"
if ($go -ne "DEPLOY") { Write-Host "Cancelled. Nothing on the server was changed."; exit 0 }

# ===== PASSWORD PROMPT =====
$SecurePassword = Read-Host "Enter SSH password for $User@$Server" -AsSecureString

$Password = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
    [Runtime.InteropServices.Marshal]::SecureStringToBSTR($SecurePassword)
)

# ===== UPLOAD FILES =====
Write-Host "Uploading files to $RemoteDir ..."

& $plinkPath -ssh "$User@$Server" -P $Port -pw $Password `
    "mkdir -p $RemoteDir && rm -rf $RemoteDir/*"

if ($LASTEXITCODE -ne 0) {
    Write-Error "Failed to prepare remote directory"
    $Password = $null; [System.GC]::Collect()
    exit 1
}

& $pscpPath -r -P $Port -pw $Password "$BuildDir/*" "${User}@${Server}:${RemoteDir}"

if ($LASTEXITCODE -ne 0) {
    Write-Error "File upload failed"
    $Password = $null; [System.GC]::Collect()
    exit 1
}

# ===== CLEAN UP =====
$Password = $null
[System.GC]::Collect()

Write-Host "Deployment to $RemoteDir completed successfully"
