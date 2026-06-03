# Verofi — Inicia backend + app simultaneamente em dois terminais
# Execute: powershell -ExecutionPolicy Bypass -File iniciar.ps1

$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host ""
Write-Host "Iniciando Verofi..." -ForegroundColor Cyan
Write-Host ""

# Terminal 1: Backend
Start-Process powershell -ArgumentList "-NoExit", "-Command", "
  Set-Location '$root\backend';
  Write-Host 'VEROFI BACKEND' -ForegroundColor Cyan;
  npm run dev
"

Start-Sleep -Seconds 3

# Terminal 2: App Expo
Start-Process powershell -ArgumentList "-NoExit", "-Command", "
  Set-Location '$root\app';
  Write-Host 'VEROFI APP' -ForegroundColor Cyan;
  npx expo start
"

Write-Host "Dois terminais abertos:" -ForegroundColor Green
Write-Host "  - Backend rodando em http://localhost:3000" -ForegroundColor White
Write-Host "  - App Expo com QR code para escanear com Expo Go" -ForegroundColor White
Write-Host ""
Write-Host "Pressione CTRL+C nos terminais para encerrar." -ForegroundColor Yellow
