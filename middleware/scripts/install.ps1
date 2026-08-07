# One-click Windows setup for edge-mcp-singleton (sidecar default).
# Usage (from repo root):
#   powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1
#   powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1 -SkipConfigure
#   powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1 -Browser chrome

param(
  [ValidateSet('edge', 'chrome', 'all')]
  [string]$Browser = 'edge',
  [switch]$SkipConfigure,
  [switch]$SkipPatch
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
Write-Host 'Upstream: https://github.com/hangwin/mcp-chrome  |  npm: mcp-chrome-bridge'
Write-Host ''

$node = Find-Node20
if (-not $node) {
  Write-Error 'Node.js >= 20 required. Install Node 20+ (or set EDGE_MCP_NODE to node.exe) then re-run.'
}
Write-Host "[ok] Node: $(& $node -v) @ $node"

$npmCmd = Get-Command npm -ErrorAction SilentlyContinue
if (-not $npmCmd) { Write-Error 'npm not found on PATH' }

Write-Host '[..] npm install -g mcp-chrome-bridge'
& npm install -g mcp-chrome-bridge
if ($LASTEXITCODE -ne 0) { Write-Error 'npm install -g mcp-chrome-bridge failed' }

Write-Host "[..] mcp-chrome-bridge register --browser $Browser"
& mcp-chrome-bridge register --browser $Browser
if ($LASTEXITCODE -ne 0) {
  Write-Warning 'register returned non-zero; continue and check doctor / extension docs'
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

if (-not $SkipPatch) {
  Write-Host '[..] patch live Native Host bridge (required — prevents afternoon Already-connected)'
  & $node .\scripts\patch-bridge.mjs
  if ($LASTEXITCODE -ne 0) { Write-Warning 'patch-bridge failed; sidecar may break after MCP reconnects' }
} else {
  Write-Host '[skip] patch (not recommended)'
}

Write-Host '[..] doctor'
& $node .\scripts\doctor.mjs

Write-Host ''
Write-Host '=== MANUAL STEP (required) ===' -ForegroundColor Yellow
Write-Host '1. Install the Chrome MCP extension in Microsoft Edge (see upstream releases/docs):'
Write-Host '   https://github.com/hangwin/mcp-chrome'
Write-Host '2. Open Edge, connect the extension so http://127.0.0.1:12306/mcp is up'
Write-Host '3. Fully restart Cursor / Codex'
Write-Host '4. Verify:  npm run probe   (expect PROBE_OK)'
Write-Host 'If Already connected later: npm run recover'
Write-Host ''
Write-Host 'Done.' -ForegroundColor Green
