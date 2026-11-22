@echo off
title TechLoop - Entorno de Ciberseguridad
echo ====================================================
echo  Iniciando Entorno de Ciberseguridad TechLoop
echo  Materia: Ciberseguridad - Actividad 3
echo ====================================================
echo.

cd /d "%~dp0"

if not exist "backend\node_modules" (
    echo [1/3] Instalando dependencias de Node.js en backend...
    cd backend && call npm install && cd ..
)

echo [2/3] Levantando servidores locales...
echo  - Tienda Web Legítima:    http://localhost:3000
echo  - Consola Atacante (PWA): http://localhost:3001
echo.

start "TechLoop Tienda Web (3000)" cmd /k "cd /d %~dp0\backend && node servidor.js"
start "TechLoop PWA Atacante (3001)" cmd /k "cd /d %~dp0\pwa_atacante && node servidor.js"

echo [3/3] Abriendo navegador en ambas plataformas...
timeout /t 2 /nobreak >nul
start http://localhost:3000
start http://localhost:3001

echo.
echo ====================================================
echo  Servidores en ejecucion en segundo plano.
echo  Para detenerlos, cierra las ventanas de terminal abiertas.
echo ====================================================
pause
