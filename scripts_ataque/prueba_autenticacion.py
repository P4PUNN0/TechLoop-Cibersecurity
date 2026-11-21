#!/usr/bin/env python3
# ====================================================================
# Script de Prueba: PR-AUTH-01 / Validación de Control de Acceso (Tokens)
# Materia: Ciberseguridad - Actividad 3 (TechLoop)
# ====================================================================

import argparse
import json
import sys

import requests


def encabezado(titulo):
    print("\n" + "=" * 75)
    print(f" {titulo}")
    print("=" * 75)


def obtener_token(sesion, url_token, clave_demo, tipo_usuario):
    respuesta = sesion.post(
        url_token,
        json={"tipo_usuario": tipo_usuario},
        headers={"X-Demo-Key": clave_demo},
        timeout=10,
    )
    respuesta.raise_for_status()
    return respuesta.json()["token"]


def ejecutar_caso(sesion, url_modificar, nombre, descripcion, encabezados, esperado):
    print(f"\n▶ {nombre}: {descripcion}")
    cuerpo = {
        "id_producto": 1,
        "nuevo_nombre": "iPhone 13 Pro Max (Edición Revisada)",
        "nuevo_precio": 799.99,
    }
    try:
        respuesta = sesion.post(url_modificar, json=cuerpo, headers=encabezados, timeout=10)
        obtenido = respuesta.status_code
        coincide = obtenido == esperado
        print(f"   Esperado: {esperado} | Obtenido: {obtenido} {'✅' if coincide else '❌'}")
        print("   Respuesta:")
        print("   " + json.dumps(respuesta.json(), indent=4, ensure_ascii=False))
        return coincide
    except Exception as error:
        print(f"   ❌ Error conectando al servidor: {error}")
        return False


def main():
    parser = argparse.ArgumentParser(description="PR-AUTH-01: control de acceso JWT")
    parser.add_argument("--url", default="http://localhost:3000", help="URL base del servidor")
    parser.add_argument("--demo-key", default="techloop-demo", help="X-Demo-Key del entorno local")
    argumentos = parser.parse_args()

    base = argumentos.url.rstrip('/')
    url_token = f"{base}/api/auth/generar-token-prueba"
    url_modificar = f"{base}/api/productos/modificar"
    sesion = requests.Session()

    encabezado("EJECUTANDO CASO 1: PR-AUTH-01 (CONTROL DE ACCESO CON TOKENS)")
    try:
        token_admin = obtener_token(sesion, url_token, argumentos.demo_key, "admin")
        token_regular = obtener_token(sesion, url_token, argumentos.demo_key, "regular")
        token_expirado = obtener_token(sesion, url_token, argumentos.demo_key, "expirado")
    except Exception as error:
        print(f"❌ No se pudieron obtener tokens: {error}")
        print("Verifica que el servidor esté activo y que X-Demo-Key sea correcta.")
        return 1

    token_alterado = token_admin[:-1] + ("A" if token_admin[-1] != "A" else "B")

    escenarios = [
        ("A (Admin)", "Token de administrador válido", {"Authorization": f"Bearer {token_admin}"}, 200),
        ("B (Sin token)", "Sin cabecera Authorization", {}, 401),
        ("C (Alterado)", "Un carácter de la firma alterado", {"Authorization": f"Bearer {token_alterado}"}, 401),
        ("D (Expirado)", "Token expirado", {"Authorization": f"Bearer {token_expirado}"}, 401),
        ("E (Regular)", "Usuario regular sin permisos", {"Authorization": f"Bearer {token_regular}"}, 403),
    ]

    resultados = [
        (nombre, ejecutar_caso(sesion, url_modificar, nombre, descripcion, cabeceras, esperado))
        for nombre, descripcion, cabeceras, esperado in escenarios
    ]

    encabezado("RESUMEN DE PRUEBAS PR-AUTH-01")
    for nombre, paso in resultados:
        print(f" • {nombre:20}: {'PASÓ' if paso else 'FALLÓ'}")
    correctos = sum(1 for _, paso in resultados if paso)
    print("-" * 75)
    print(f"Resultado: {correctos}/5 escenarios correctos")
    print("=" * 75)
    return 0 if correctos == 5 else 1


if __name__ == "__main__":
    sys.exit(main())
