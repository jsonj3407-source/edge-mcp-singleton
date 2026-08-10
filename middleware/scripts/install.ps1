# One-click Windows setup for edge-mcp-singleton (sidecar default).
# Usage (from repo root):
#   powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1
#   powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1 -SkipConfigure
#   powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1 -Browser chrome
#   powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1 -ExtensionId <extension-id>

param(
  [ValidateSet('edge', 'chrome', 'all')]
  [string]$Browser = 'edge',
  [ValidatePattern('^[a-p]{32}$')]
  [string]$ExtensionId,
  [switch]$SkipConfigure
)

$ErrorActionPreference = 'Stop'
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..')
Set-Location $RepoRoot

function Find-Node20 {
  $candidates = @()
  if ($env:EDGE_MCP_NODE) { $candidates += $env:EDGE_MCP_NODE }
  $candidates += (Get-Command node -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source)
  $nvmRoots = @()
  if ($env:NVM_HOME) { $nvmRoots += $env:NVM_HOME }
  $nvmRoots += @('D:\nvm', 'C:\nvm', (Join-Path $env:USERPROFILE 'AppData\Roaming\nvm'))
  foreach ($nvmRoot in $nvmRoots) {
    if (-not (Test-Path $nvmRoot)) { continue }
    Get-ChildItem $nvmRoot -Directory -ErrorAction SilentlyContinue |
      Where-Object { $_.Name -match '^v?20\.' } |
      Sort-Object Name -Descending |
      ForEach-Object { $candidates += (Join-Path $_.FullName 'node.exe') }
  }
  foreach ($c in $candidates) {
    if (-not $c -or -not (Test-Path $c)) { continue }
    $ver = & $c -v 2>$null
    if ($ver -match 'v(\d+)' -and [int]$Matches[1] -ge 20) { return $c }
  }
  return $null
}

Write-Host '=== edge-mcp-singleton one-click install (Windows) ===' -ForegroundColor Cyan
Write-Host "Repo: $RepoRoot"
Write-Host 'Owned package: edge-mcp-bridge@1.0.29'
Write-Host ''

$node = Find-Node20
if (-not $node) {
  Write-Error 'Node.js >= 20 required. Install Node 20+ (or set EDGE_MCP_NODE to node.exe) then re-run.'
}
Write-Host "[ok] Node: $(& $node -v) @ $node"

$npmCmd = Get-Command npm -ErrorAction SilentlyContinue
if (-not $npmCmd) { Write-Error 'npm not found on PATH' }

Write-Host '[..] npm install -g edge-mcp-bridge@1.0.29'
& npm install -g edge-mcp-bridge@1.0.29
if ($LASTEXITCODE -ne 0) { Write-Error 'npm install -g edge-mcp-bridge@1.0.29 failed' }

$resolvedExtensionId = if ($ExtensionId) { $ExtensionId } else { $env:EDGE_MCP_EXTENSION_ID }
if ($resolvedExtensionId) {
  Write-Host "[..] edge-mcp-bridge register --browser $Browser --extension-id $resolvedExtensionId"
  & edge-mcp-bridge register --browser $Browser --extension-id $resolvedExtensionId
  if ($LASTEXITCODE -ne 0) { Write-Error 'edge-mcp-bridge register failed' }
} else {
  Write-Warning 'Extension ID missing. Install the bundled extension, then run:'
  Write-Warning "edge-mcp-bridge register --browser $Browser --extension-id <extension-id>"
}

Write-Host '[..] npm install (this repo)'
& npm install
if ($LASTEXITCODE -ne 0) { Write-Error 'npm install failed' }

if (-not $SkipConfigure) {
  Write-Host '[..] configure Cursor + Codex MCP entries'
  & $node .\scripts\configure.mjs
  if ($LASTEXITCODE -ne 0) { Write-Error 'configure failed' }
} else {
  Write-Host '[skip] configure'
}

Write-Host '[..] verify built-in multi-session bridge support'
& $node .\scripts\verify-bridge.mjs
if ($LASTEXITCODE -ne 0) { Write-Error 'owned bridge verification failed' }

Write-Host '[..] doctor'
& $node .\scripts\doctor.mjs

Write-Host ''
Write-Host '=== MANUAL STEP (required) ===' -ForegroundColor Yellow
Write-Host '1. Install releases/chrome-extension/latest/edge-mcp-bridge-latest.zip in Edge'
Write-Host '2. Register its Extension ID if it was not provided to this script'
Write-Host '3. Connect the extension so http://127.0.0.1:12306/mcp is up'
Write-Host '4. Fully restart Cursor / Codex'
Write-Host '5. Verify: npm run probe   (expect PROBE_OK)'
Write-Host 'If Already connected later: npm run recover'
Write-Host ''
Write-Host 'Done.' -ForegroundColor Green
