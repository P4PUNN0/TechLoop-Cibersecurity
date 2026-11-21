#!/usr/bin/env python3
# ====================================================================
# Script de Prueba: PR-DOS-01 / Afectación de la Disponibilidad (DoS Local)
# Materia: Ciberseguridad - Actividad 3 (TechLoop)
# Límites: 5000 peticiones, 50 hilos y 60 segundos como máximo.
# ====================================================================

import argparse
import csv
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from urllib.parse import urlparse

import requests

LIMITE_PETICIONES = 5000
LIMITE_HILOS = 50
LIMITE_DURACION = 60


def validar_objetivo(url, permitir_remoto):
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https"):
        raise ValueError("Sólo se permiten objetivos http/https.")
    local = parsed.hostname in ("localhost", "127.0.0.1", "::1")
    if not local and not permitir_remoto:
        raise ValueError(
            "Objetivo externo bloqueado. Usa --allow-remote sólo si es tu propio servidor autorizado."
        )


def grafica_ascii(latencias):
    if not latencias:
        return
    grupos = 40
    tam = max(1, len(latencias) // grupos)
    promedios = [
        sum(latencias[i:i + tam]) / len(latencias[i:i + tam])
        for i in range(0, min(len(latencias), grupos * tam), tam)
    ]
    print("\n  Latencia por bloque de peticiones (cada █ ≈ 250 ms):")
    for indice, promedio in enumerate(promedios):
        barras = "█" * min(24, max(1, int(promedio / 250)))
        print(f"  {indice + 1:>2} | {barras:<24} {promedio:>8.0f} ms")


def main():
    parser = argparse.ArgumentParser(description="PR-DOS-01: ráfaga local contra TechLoop")
    parser.add_argument("--url", default="http://localhost:3000", help="URL base del servidor")
    parser.add_argument("--requests", type=int, default=800, help="Peticiones totales (máx. 5000)")
    parser.add_argument("--threads", type=int, default=40, help="Hilos concurrentes (máx. 50)")
    parser.add_argument("--duration", type=int, default=60, help="Duración máxima en segundos (máx. 60)")
    parser.add_argument("--demo-key", default="techloop-demo", help="X-Demo-Key para reiniciar métricas")
    parser.add_argument("--allow-remote", action="store_true", help="Permitir objetivo externo autorizado")
    argumentos = parser.parse_args()

    try:
        validar_objetivo(argumentos.url, argumentos.allow_remote)
    except ValueError as error:
        print(f"❌ {error}")
        return 1

    total = min(LIMITE_PETICIONES, max(1, argumentos.requests))
    hilos = min(LIMITE_HILOS, max(1, argumentos.threads))
    duracion = min(LIMITE_DURACION, max(1, argumentos.duration))
    base = argumentos.url.rstrip('/')
    objetivo = f"{base}/api/productos"

    print("=" * 70)
    print(" INICIANDO PRUEBA DE DISPONIBILIDAD (DoS LOCAL) - PR-DOS-01")
    print(f" Objetivo: {objetivo}")
    print(f" Peticiones: {total} | Hilos: {hilos} | Duración máx.: {duracion}s")
    print("=" * 70)

    sesion_base = requests.Session()
    try:
        inicio = time.time()
        base_respuesta = sesion_base.get(objetivo, timeout=5)
        latencia_base = (time.time() - inicio) * 1000
        print(f"\n[FASE 1] Latencia en reposo: {latencia_base:.2f} ms (HTTP {base_respuesta.status_code})")
        sesion_base.post(
            f"{base}/api/admin/reiniciar-metricas",
            headers={"X-Demo-Key": argumentos.demo_key},
            timeout=5,
        )
    except Exception as error:
        print(f"❌ Error conectando al servidor: {error}")
        return 1

    print(f"\n[FASE 2] Ráfaga con {hilos} trabajadores…")
    detener = threading.Event()
    fecha_limite = time.time() + duracion
    resultados = []
    bloqueo = threading.Lock()

    def enviar(numero):
        if detener.is_set() or time.time() >= fecha_limite:
            return "OMITIDA"
        sesion = requests.Session()
        try:
            inicio_peticion = time.time()
            respuesta = sesion.get(objetivo, timeout=10)
            ms = (time.time() - inicio_peticion) * 1000
            estado = respuesta.status_code
            respuesta.close()
        except requests.exceptions.RequestException:
            ms = (time.time() - inicio_peticion) * 1000 if 'inicio_peticion' in locals() else -1
            estado = "FALLO_CONEXION"

        with bloqueo:
            resultados.append((numero, ms, estado))
            procesadas = len(resultados)
        if procesadas % 200 == 0:
            print(f"  -> {procesadas}/{total} peticiones completadas…")
        return estado

    inicio_ataque = time.time()
    with ThreadPoolExecutor(max_workers=hilos) as ejecutor:
        tareas = []
        for numero in range(1, total + 1):
            if detener.is_set() or time.time() >= fecha_limite:
                break
            tareas.append(ejecutor.submit(enviar, numero))
        for tarea in as_completed(tareas):
            if time.time() >= fecha_limite:
                detener.set()
    duracion_total = time.time() - inicio_ataque

    print("\n" + "=" * 70)
    print(" RESUMEN DE RESULTADOS DE DISPONIBILIDAD (EVIDENCIA)")
    print("=" * 70)
    if not resultados:
        print("No se registraron respuestas.")
        return 1

    latencias = [ms for _, ms, _ in resultados if ms >= 0]
    exitosas = sum(1 for _, _, estado in resultados if estado == 200)
    errores = len(resultados) - exitosas
    maxima = max(latencias) if latencias else 0
    promedio = sum(latencias) / len(latencias) if latencias else 0

    print(f"• Peticiones realizadas:            {len(resultados)}")
    print(f"• Peticiones exitosas (HTTP 200):   {exitosas}")
    print(f"• Errores / degradadas:             {errores}")
    print(f"• Tiempo total del ataque:          {duracion_total:.2f} s")
    print(f"• Latencia base:                    {latencia_base:.2f} ms")
    print(f"• Latencia mínima:                  {min(latencias):.2f} ms" if latencias else "")
    print(f"• Latencia promedio bajo carga:     {promedio:.2f} ms")
    print(f"• Latencia MÁXIMA alcanzada:        {maxima:.2f} ms")

    grafica_ascii(latencias)

    ruta_csv = Path(__file__).resolve().parents[1] / "evidencia" / "techloop_dos.csv"
    ruta_csv.parent.mkdir(parents=True, exist_ok=True)
    with ruta_csv.open("w", newline="", encoding="utf-8") as archivo:
        escritor = csv.writer(archivo)
        escritor.writerow(["numero", "latencia_ms", "status"])
        escritor.writerows(resultados)
    print(f"\nEvidencia guardada en: {ruta_csv}")

    criterio = maxima >= 5000 or promedio > 3000 or errores > 0
    if criterio:
        print("\n🚨 CRITERIO DE DEGRADACIÓN ALCANZADO (umbral 5.000 ms / errores).")
    else:
        print("\nℹ️ El servidor respondió rápido; aumenta --requests para forzar la saturación simulada.")
    print("=" * 70)
    return 0 if criterio else 1


if __name__ == "__main__":
    sys.exit(main())
