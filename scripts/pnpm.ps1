# Prefer an installed pnpm; fall back to the pnpm bundled beside Codex's Node.
$ErrorActionPreference = 'Stop'
$pnpmCommand = Get-Command pnpm -ErrorAction SilentlyContinue
if ($pnpmCommand) {
  & $pnpmCommand.Source @args
  exit $LASTEXITCODE
}
$nodeCommand = Get-Command node -ErrorAction Stop
$nodeParent = Split-Path (Split-Path $nodeCommand.Source)
$bundledPnpm = Join-Path $nodeParent 'node_modules\pnpm\bin\pnpm.cjs'
if (-not (Test-Path -LiteralPath $bundledPnpm)) {
  throw '未找到 pnpm。请安装 Node.js 24 和 pnpm 11.25.0 后重试。'
}
& $nodeCommand.Source $bundledPnpm @args
exit $LASTEXITCODE
