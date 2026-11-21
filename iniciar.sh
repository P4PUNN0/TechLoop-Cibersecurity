#!/bin/bash
# ====================================================================
# Script de Inicio Rápido - TechLoop & PWA Atacante
# Levanta la tienda independiente (puerto 3000) y la PWA atacante (puerto 3001)
# ====================================================================

echo "===================================================="
echo "Iniciando Entorno de Ciberseguridad TechLoop"
echo "===================================================="

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" >/dev/null 2>&1 && pwd)"
cd "$DIR"

if [ ! -d backend/node_modules ]; then
  echo "Instalando dependencias del backend..."
  (cd backend && npm install)
fi

# Manejador de salida limpia para detener ambos servidores al presionar Ctrl+C
trap 'echo -e "\nDeteniendo servidores..."; kill $PID_TECHLOOP $PID_PWA 2>/dev/null; exit 0' EXIT INT TERM

# 1. Iniciar servidor principal de TechLoop (puerto 3000)
node backend/servidor.js &
PID_TECHLOOP=$!

# 2. Iniciar servidor de la PWA Atacante independiente (puerto 3001)
node pwa_atacante/servidor.js &
PID_PWA=$!

sleep 1.2

echo ""
echo "===================================================="
echo "Tienda TechLoop (Independiente):  http://localhost:3000"
echo "PWA Atacante (Laboratorio Lab):   http://localhost:3001"
echo "===================================================="
echo "Presiona Ctrl+C en cualquier momento para detener ambos servicios."
echo ""

# Abrir automáticamente el navegador en ambas plataformas
(sleep 0.8 && (
  xdg-open "http://localhost:3000" 2>/dev/null || sensible-browser "http://localhost:3000" 2>/dev/null
  xdg-open "http://localhost:3001" 2>/dev/null || sensible-browser "http://localhost:3001" 2>/dev/null
)) &

# Mantener activo el script esperando a los procesos
wait $PID_TECHLOOP $PID_PWA
