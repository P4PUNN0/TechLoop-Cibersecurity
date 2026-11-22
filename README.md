# TechLoop - Plataforma de Pruebas de Ciberseguridad

> **Plataforma de comercio circular de hardware (TechLoop) diseñada como entorno reproducible de laboratorio para la demostración de vulnerabilidades de Inyección SQL (SQLi), Denegación de Servicio local (DoS) y control de acceso con tokens criptográficos JWT.**

---

## Integrantes del Equipo

* **José Miguel Hernández Grado**
* **Rodrigo Pérez Robles**
* **Ian Uriel Vargas Bonilla**

* **Materia:** Ciberseguridad  
* **Docente:** Dr. Jordi Fabián González Contreras  
* **Institución:** Universidad Tecmilenio · Campus Ferrería  
* **Fecha:** Noviembre 2026  

---

## Resumen Ejecutivo

TechLoop es una aplicación web desacoplada y reproducible que simula un mercado electrónico circular de hardware reacondicionado. El proyecto introduce debilidades intencionales y controles de seguridad auditables para cumplir con los requerimientos académicos del avance de proyecto (Actividad 3):

1. **Inyección SQL en Inventario (PR-SQL-01):** Consulta no parametrizada con concatenación en `GET /api/productos/buscar` explotable mediante tautologías lógicas (`1' OR '1'='1' -- `) para extraer 2 registros marcados como confidenciales (`oculto = 1`).
2. **Inyección SQL en Autenticación (Login Bypass):** Elusión de la comprobación criptográfica de contraseñas con `bcrypt` en `POST /api/auth/login` mediante tautología (`' OR '1'='1' -- `), autenticando automáticamente como Administrador.
3. **Control de Acceso y Verificación de Tokens (PR-AUTH-01):** Validación estricta de 5 escenarios en `POST /api/productos/modificar` (Admin válido: `200`, Sin token: `401`, Firma alterada: `401`, Expirado: `401`, Regular sin permisos: `403`).
4. **Afectación de Disponibilidad (PR-DOS-01):** Endpoint de catálogo público sin *rate-limiting* (`GET /api/productos`) saturable mediante ráfagas multihilo concurrentes.

---

## Arquitectura Desacoplada

Para mantener un entorno de simulación realista, la plataforma separa visual y funcionalmente la aplicación víctima de las herramientas ofensivas:

* **Tienda Web Legítima (Puerto 3000 - `http://localhost:3000`):** Interfaz e-commerce comercial limpia, sin spoilers ni botones de explotación. Incluye catálogo, filtros en tiempo real, carrito de compras, login y registro con código de seguridad.
* **PWA Attack Console (Puerto 3001 - `http://localhost:3001`):** Aplicación Web Progresiva instalable e independiente con servidor propio en Node.js, diseñada específicamente para ejecutar los ataques contra la API de TechLoop de forma gráfica e interactiva.

---

## Credenciales y Usuarios del Laboratorio

Para garantizar reproducibilidad en las pruebas, todos los usuarios comparten una contraseña unificada:

| Nombre | Correo Electrónico | Rol | Contraseña |
| :--- | :--- | :--- | :--- |
| **Administrador** | `admin@techloop.com` | `admin` | `TechLoop2026!` |
| **Rodrigo Pérez** | `rodrigo@techloop.com` | `admin` | `TechLoop2026!` |
| **Ian Rogers** | `ian@techloop.com` | `admin` | `TechLoop2026!` |
| **José Hernández** | `jose@techloop.com` | `cliente` | `TechLoop2026!` |

> **Sello de Seguridad para Nuevos Administradores:**  
> Al registrar un nuevo usuario desde la interfaz web con rol Administrador, el backend exige el código secreto: **`TECHLOOP-ADMIN-2026`** (prevención de escalamiento de privilegios vertical).

---

## Estructura del Repositorio

```text
TechLoop/
├── Reporte_Ciberseguridad_Actividad_3_TechLoop.pdf  # Reporte formal en PDF (5 págs con evidencias y firmas)
├── TechLoop_Coleccion_Postman.json                  # Colección exportable de Postman v2.1.0
├── TechLoop_Laboratorio_Ciberseguridad.ipynb        # Cuaderno interactivo Jupyter Notebook
├── Ciberseguridad Actividad 3 Avance de Proyecto..pdf # Documento oficial de la actividad
├── iniciar.sh                                       # Script de arranque en un clic (Linux/macOS)
├── iniciar.bat                                      # Script de arranque en un clic (Windows CMD)
├── iniciar.ps1                                      # Script de arranque en un clic (Windows PowerShell)
├── package.json
│
├── backend/
│   ├── servidor.js                                  # API REST Express (soporte híbrido MySQL/Postgres/Memoria y Cognito/JWT)
│   ├── package.json
│   ├── .env.ejemplo                                 # Plantilla de variables de entorno
│   └── .env                                         # Configuración local (ignorado en git)
│
├── frontend/                                        # Tienda e-commerce independiente (puerto 3000)
│   ├── index.html                                   # Interfaz limpia con catálogo y modal de acceso
│   ├── styles.css                                   # Estilos CSS profesionales sin emojis
│   ├── app.js                                       # Lógica del catálogo y carrito
│   ├── favicon.ico                                  # Logotipo del rayo verde oficial
│   ├── manifest.json                                # Metadatos web app
│   ├── icons/                                       # Iconos vectoriales estándar (192px y 512px)
│   └── js/
│       ├── auth.js                                  # Gestión de sesión, roles y fallbacks
│       ├── productos-demo.json                      # Semilla de productos (5 visibles + 2 ocultos + stock)
│       └── usuarios-demo.json                       # Semilla de usuarios con hashes bcrypt
│
├── pwa_atacante/                                    # Consola atacante independiente (puerto 3001)
│   ├── servidor.js                                  # Servidor HTTP estático nativo independiente
│   ├── index.html                                   # Consola interactiva de explotación
│   ├── styles.css                                   # Tema oscuro de ciberseguridad
│   ├── app.js                                       # Scripts de ataque en el navegador
│   ├── manifest.webmanifest                         # Configuración PWA instalable
│   ├── sw.js                                        # Service Worker para ejecución offline
│   └── icons/                                       # Logotipo de la consola
│
├── scripts_ataque/                                  # Suite de scripts de ataque en Python / Node.js
│   ├── prueba_autenticacion.py                      # Caso 1 (PR-AUTH-01): Evalúa escenarios A, B, C, D, E
│   ├── ataque_sqli.py                               # Caso 2 (PR-SQL-01): Tautología y extracción de ocultos
│   ├── ataque_sqli_login.py                         # Prueba Extra: Bypass de login con bcrypt por SQLi
│   ├── ataque_dos.py                                # Caso 3 (PR-DOS-01): Ráfagas multihilo y latencias
│   └── crear_admin.js                               # Utilidad CLI para gestionar administradores
│
├── base_de_datos/
│   ├── esquema_mysql.sql                            # Script DDL/DML para MySQL v8.0 (puerto 3306)
│   └── esquema_supabase.sql                         # Script DDL/DML para PostgreSQL en Supabase
│
└── evidencia/
    └── techloop_dos.csv                             # Registro de latencias exportado de la prueba DoS
```

---

## Puesta en Marcha

### Requisitos Previos
* **Node.js:** v18.0.0 o superior (recomendado v20+).
* **Python:** v3.10 o superior con librería `requests` (`pip install requests`).

### Opción 1: Inicio en un Clic (Recomendado)

**En Windows:**
Haz doble clic en `iniciar.bat` o ejecuta en PowerShell:
```powershell
.\iniciar.ps1
```

**En Linux / macOS:**
```bash
chmod +x iniciar.sh
./iniciar.sh
```

### Opción 2: Inicio Manual por Terminal Separada

**Terminal 1 — Backend & Tienda Web:**
```bash
cd backend
npm install
node servidor.js
# Tienda accesible en: http://localhost:3000
```

**Terminal 2 — PWA Attack Console:**
```bash
cd pwa_atacante
node servidor.js
# Consola accesible en: http://localhost:3001
```

---

## Ejecución de Pruebas y Evidencias

### 1. Vía Scripts de Python (Línea de Comandos)

Cada script valida de forma reproducible los casos de prueba estipulados en el protocolo:

```bash
# Caso 1: Validación de control de acceso JWT (A, B, C, D, E)
python3 scripts_ataque/prueba_autenticacion.py

# Caso 2: Inyección SQL por tautología en catálogo (extracción de ocultos)
python3 scripts_ataque/ataque_sqli.py

# Prueba Extra: Bypass de autenticación por SQLi en login
python3 scripts_ataque/ataque_sqli_login.py

# Caso 3: Prueba de disponibilidad DoS con gráfica ASCII y exportación CSV
python3 scripts_ataque/ataque_dos.py --requests 100 --threads 10
```

### 2. Vía Colección de Postman

El repositorio incluye la colección completa para Postman en [TechLoop_Coleccion_Postman.json](./TechLoop_Coleccion_Postman.json):
1. Abre **Postman** y haz clic en **Import**.
2. Selecciona el archivo `TechLoop_Coleccion_Postman.json`.
3. Ejecuta las peticiones de la carpeta `1. PR-AUTH-01` (`0.1`, `0.2`, `0.3` para inicializar variables).
4. Ejecuta **Run Collection** para validar automáticamente los escenarios A, B, C, D, E con assertions integradas (`pm.test`).

### 3. Vía Jupyter Notebook

El archivo [TechLoop_Laboratorio_Ciberseguridad.ipynb](./TechLoop_Laboratorio_Ciberseguridad.ipynb) contiene un cuaderno paso a paso con celdas ejecutables para:
* Conexión y health-check con la API.
* Ejecución iterativa de PR-AUTH-01 con salida formateada.
* Exfiltración de datos con PR-SQL-01 y visualización de registros reservados.
* Demostración de bypass de login.
* Lanzamiento de ráfagas concurrentes de DoS con resumen de latencias.

### 4. Vía PWA Attack Console en el Navegador

Navega a `http://localhost:3001` para disparar los ataques desde una interfaz gráfica con métricas visuales en tiempo real y logs interactivos.

---

## Documentación Oficial Entregable

* 📄 **Reporte Técnico Formal (PDF):** [Reporte_Ciberseguridad_Actividad_3_TechLoop.pdf](./Reporte_Ciberseguridad_Actividad_3_TechLoop.pdf)  
  *Compilado a 5 páginas en tamaño A4 con portada institucional, tablas de resultados esperados vs. obtenidos, capturas forenses de consola, gráficas de latencia, matriz de remediación y sección de firmas para los integrantes.*
* 📑 **Protocolo Base de la Materia (PDF):** `Ciberseguridad Actividad 3 Avance de Proyecto..pdf`

---

## Matriz de Vulnerabilidades y Medidas de Mitigación

| Vulnerabilidad | Ubicación | Impacto | Mitigación Técnica en Producción |
| :--- | :--- | :--- | :--- |
| **Inyección SQL** | `GET /api/productos/buscar` | Exfiltración de hardware confidencial o dado de baja. | Sustituir concatenación por **Prepared Statements** (consultas parametrizadas `$1, $2`). |
| **Bypass SQLi en Login** | `POST /api/auth/login` | Suplantación completa de administradores eludiendo bcrypt. | Parametrizar la búsqueda de usuarios por correo y validar siempre `bcrypt.compare()` antes de emitir tokens. |
| **Denegación de Servicio** | `GET /api/productos` | Agotamiento del pool de conexiones y latencia degradada. | Integrar `express-rate-limit` (máx. 100 peticiones cada 15 min por IP) y caché en memoria/Redis. |
| **Control de Acceso (JWT)** | `POST /api/productos/modificar` | Modificación no autorizada de inventario. | **Protegido:** Validación matemática de firma, expiración y claim de rol (`admin`). Rotación periódica de claves. |

---

## Licencia y Uso Académico

Proyecto desarrollado exclusivamente con fines educativos y de investigación para la materia de **Ciberseguridad** en la **Universidad Tecmilenio Campus Ferrería**.
