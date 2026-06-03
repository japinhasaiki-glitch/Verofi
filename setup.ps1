# =============================================================
# Verofi — Setup automatico
# Execute: powershell -ExecutionPolicy Bypass -File setup.ps1
# =============================================================

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Verofi — Setup automatico" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# 1. Verifica Node.js
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
  Write-Host "[!] Node.js nao encontrado." -ForegroundColor Yellow
  Write-Host "    Baixe e instale: https://nodejs.org/en/download" -ForegroundColor Yellow
  Write-Host "    Escolha: Windows Installer (.msi) — versao LTS" -ForegroundColor Yellow
  Write-Host "    Depois de instalar, feche e reabra o PowerShell e rode este script novamente." -ForegroundColor Yellow
  Write-Host ""
  Start-Process "https://nodejs.org/en/download"
  Read-Host "Pressione Enter para sair"
  exit 1
}

$nodeVer = node --version
Write-Host "[OK] Node.js $nodeVer encontrado" -ForegroundColor Green

# 2. Backend
Write-Host ""
Write-Host "[1/3] Instalando dependencias do backend..." -ForegroundColor Cyan
Set-Location "$PSScriptRoot\backend"

if (-not (Test-Path ".env")) {
  Copy-Item ".env.example" ".env"
  Write-Host "[!] Arquivo .env criado. Edite D:\Verofi\backend\.env antes de continuar." -ForegroundColor Yellow
  Write-Host "    Campos obrigatorios:" -ForegroundColor Yellow
  Write-Host "      DATABASE_URL  -> connection string do Supabase" -ForegroundColor Yellow
  Write-Host "      JWT_SECRET    -> qualquer texto longo aleatorio" -ForegroundColor Yellow
  Write-Host "      JWT_REFRESH_SECRET -> outro texto aleatorio diferente" -ForegroundColor Yellow
  Write-Host "      ENCRYPTION_KEY -> rode: node -e `"console.log(require('crypto').randomBytes(32).toString('hex'))`"" -ForegroundColor Yellow
  Write-Host ""
  notepad ".env"
  Read-Host "Pressione Enter depois de salvar o .env"
}

npm install --silent
if ($LASTEXITCODE -ne 0) { Write-Host "[ERRO] npm install falhou" -ForegroundColor Red; exit 1 }
Write-Host "[OK] Dependencias do backend instaladas" -ForegroundColor Green

# 3. Migrations
Write-Host ""
Write-Host "[2/3] Rodando migrations do banco..." -ForegroundColor Cyan
node src/migrations/run.js
if ($LASTEXITCODE -ne 0) {
  Write-Host "[ERRO] Migration falhou. Verifique DATABASE_URL no .env" -ForegroundColor Red
  exit 1
}
Write-Host "[OK] Banco configurado" -ForegroundColor Green

# 4. App Expo
Write-Host ""
Write-Host "[3/3] Instalando dependencias do app..." -ForegroundColor Cyan
Set-Location "$PSScriptRoot\app"
npm install --silent
if ($LASTEXITCODE -ne 0) { Write-Host "[ERRO] npm install do app falhou" -ForegroundColor Red; exit 1 }
Write-Host "[OK] App pronto" -ForegroundColor Green

# 5. Instrucoes finais
Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host "  TUDO PRONTO!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
Write-Host "Para iniciar:" -ForegroundColor White
Write-Host ""
Write-Host "  Terminal 1 (backend):" -ForegroundColor Yellow
Write-Host "    cd D:\Verofi\backend" -ForegroundColor Cyan
Write-Host "    npm run dev" -ForegroundColor Cyan
Write-Host ""
Write-Host "  Terminal 2 (app):" -ForegroundColor Yellow
Write-Host "    cd D:\Verofi\app" -ForegroundColor Cyan
Write-Host "    npx expo start" -ForegroundColor Cyan
Write-Host ""
Write-Host "  Depois: abra o Expo Go no celular e escaneie o QR code" -ForegroundColor White
Write-Host ""
Read-Host "Pressione Enter para sair"
