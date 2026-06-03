@echo off
title Verofi
SET PATH=C:\Program Files\nodejs;%PATH%

echo Iniciando Verofi...
echo.

start "VEROFI-BACKEND" cmd /k "SET PATH=C:\Program Files\nodejs;%%PATH%% && cd /d D:\Verofi\backend && npm run dev"
timeout /t 3 /nobreak >nul

start "VEROFI-APP" cmd /k "SET PATH=C:\Program Files\nodejs;%%PATH%% && cd /d D:\Verofi\app && node node_modules\expo\bin\cli start --web"

echo Aguardando o app ficar pronto na porta 8081...
echo (a primeira vez pode demorar ate ~1 minuto)

REM Espera ate o servidor do app responder de verdade antes de abrir o navegador.
REM Evita abrir cedo demais e mostrar erro de conexao. Desiste apos ~90s.
set /a _tentativas=0
:esperar_app
curl -s -o nul -m 2 http://localhost:8081
if %errorlevel%==0 goto app_pronto
set /a _tentativas+=1
if %_tentativas% geq 45 goto app_demorou
timeout /t 2 /nobreak >nul
goto esperar_app

:app_demorou
echo.
echo O app demorou mais que o esperado. Abrindo mesmo assim --
echo se der erro, espere o terminal VEROFI-APP terminar de carregar e recarregue a pagina (F5).

:app_pronto
start http://localhost:8081
echo.
echo Verofi aberto no navegador!
