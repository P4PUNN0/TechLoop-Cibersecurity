# ====================================================================
# Script de Inicio en PowerShell - TechLoop & PWA Atacante (Windows)
# ====================================================================

Write-Host "====================================================" -ForegroundColor Cyan
Write-Host "Iniciando Entorno de Ciberseguridad TechLoop (Windows)" -ForegroundColor Green
Write-Host "====================================================" -ForegroundColor Cyan

$scriptPath = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $scriptPath

if (-not (Test-Path "$scriptPath\backend\node_modules")) {
    Write-Host "`n[1/3] Instalando dependencias de Node.js..." -ForegroundColor Yellow
    Push-Location "$scriptPath\backend"
    npm install
    Pop-Location
}

Write-Host "`n[2/3] Levantando servidores..." -ForegroundColor Yellow
Write-Host " • Tienda Web Legítima:    http://localhost:3000" -ForegroundColor White
Write-Host " • Consola Atacante (PWA): http://localhost:3001" -ForegroundColor White

$procBackend = Start-Process node -ArgumentList "servidor.js" -WorkingDirectory "$scriptPath\backend" -PassThru
$procPWA = Start-Process node -ArgumentList "servidor.js" -WorkingDirectory "$scriptPath\pwa_atacante" -PassThru

Start-Sleep -Seconds 2

Write-Host "`n[3/3] Abriendo plataformas en navegador..." -ForegroundColor Yellow
Start-Process "http://localhost:3000"
Start-Process "http://localhost:3001"

Write-Host "`n====================================================" -ForegroundColor Cyan
Write-Host "Presiona Ctrl+C o Enter para detener ambos servidores." -ForegroundColor Yellow
Write-Host "====================================================" -ForegroundColor Cyan

try {
    [Console]::ReadLine()
} finally {
    Write-Host "`nDeteniendo servidores..." -ForegroundColor Red
    Stop-Process -Id $procBackend.Id -ErrorAction SilentlyContinue
    Stop-Process -Id $procPWA.Id -ErrorAction SilentlyContinue
}
