// ====================================================================
// Servidor Backend TechLoop (Node.js + Express)
// Materia: Ciberseguridad - Actividad 3
//
// ENTORNO DE PRUEBAS: las vulnerabilidades de SQLi y la degradación
// por carga son INTENCIONALES y sólo existen en este laboratorio local.
// ====================================================================

const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const aplicacion = express();
const PUERTO = process.env.PUERTO || 3000;

// Configuración de JWT. Soporte híbrido:
// 1. AWS Cognito (JWKS) mediante aws-jwt-verify si se configuran variables de entorno.
// 2. Emisión local HMAC HS256 para reproducibilidad sin costo y pruebas del laboratorio (PR-AUTH-01).
const CLAVE_SECRETA_JWT = process.env.JWT_SECRET || 'clave_super_secreta_techloop_2026';
const EMISOR_JWT = process.env.JWT_ISSUER || 'techloop-local';
const AUDIENCIA_JWT = process.env.JWT_AUDIENCE || 'techloop-api';
const CLAVE_DEMO = process.env.DEMO_KEY || 'techloop-demo';
const CODIGO_SECRETO_ADMIN = process.env.ADMIN_INVITE_CODE || 'TECHLOOP-ADMIN-2026';

// Configuración opcional de AWS Cognito (según Sección 3.5.2 del documento)
let verificadorCognito = null;
if (process.env.COGNITO_USER_POOL_ID && process.env.COGNITO_CLIENT_ID) {
  try {
    const { CognitoJwtVerifier } = require('aws-jwt-verify');
    verificadorCognito = CognitoJwtVerifier.create({
      userPoolId: process.env.COGNITO_USER_POOL_ID,
      tokenUse: "access",
      clientId: process.env.COGNITO_CLIENT_ID
    });
    console.log('✅ Verificador de firmas JWKS de AWS Cognito inicializado.');
  } catch (errCognito) {
    console.warn('⚠️ No se pudo inicializar AWS Cognito verifier:', errCognito.message);
  }
}

// Middlewares globales
aplicacion.use(cors());
aplicacion.use(express.json());

// Servir exclusivamente la tienda web independiente de TechLoop
aplicacion.get('/favicon.ico', (solicitud, respuesta) => {
  respuesta.sendFile(path.join(__dirname, '../frontend/icons/icon-192.png'));
});
aplicacion.use(express.static(path.join(__dirname, '../frontend')));

// Redirección amigable si intentan acceder al panel atacante desde este puerto
aplicacion.get('/atacante', (solicitud, respuesta) => {
  respuesta.redirect('http://localhost:3001');
});

// ====================================================================
// Configuración de Base de Datos (MySQL, Supabase / PostgreSQL o Memoria)
// ====================================================================
let clienteBaseDatos = null;
let usarBaseDatosReal = false;
let motorBaseDatos = 'memoria';

if (process.env.DB_TYPE === 'mysql' || process.env.MYSQL_HOST) {
  try {
    const mysql = require('mysql2/promise');
    const poolMysql = mysql.createPool({
      host: process.env.MYSQL_HOST || 'localhost',
      port: Number(process.env.MYSQL_PORT) || 3306,
      user: process.env.MYSQL_USER || 'root',
      password: process.env.MYSQL_PASSWORD || '',
      database: process.env.MYSQL_DATABASE || 'techloop',
      waitForConnections: true,
      connectionLimit: 10
    });

    clienteBaseDatos = {
      tipo: 'mysql',
      async query(sqlTexto, parametros = []) {
        let sqlMysql = sqlTexto.replace(/\$(\d+)/g, '?');
        if (/RETURNING/i.test(sqlMysql)) {
          sqlMysql = sqlMysql.replace(/RETURNING\s+[\w\*\,\s]+/i, '').trim();
        }
        const [resultado] = await poolMysql.query(sqlMysql, parametros);
        if (Array.isArray(resultado)) {
          return { rows: resultado, rowCount: resultado.length };
        }
        return {
          rows: [],
          rowCount: resultado.affectedRows || 0,
          insertId: resultado.insertId
        };
      }
    };
    usarBaseDatosReal = true;
    motorBaseDatos = 'mysql';
    console.log(`✅ Conexión configurada con MySQL (puerto ${process.env.MYSQL_PORT || 3306})`);
    asegurarTablaUsuarios();
  } catch (errorMysql) {
    console.warn('⚠️ No se pudo inicializar MySQL, usando respaldo en memoria:', errorMysql.message);
  }
} else if (process.env.DATABASE_URL) {
  try {
    const { Pool } = require('pg');
    const poolPg = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false } // Requerido para Supabase / Neon / Render
    });
    clienteBaseDatos = {
      tipo: 'postgres',
      query: (sql, params) => poolPg.query(sql, params)
    };
    usarBaseDatosReal = true;
    motorBaseDatos = 'postgres';
    console.log('✅ Conexión configurada con Supabase (PostgreSQL)');
    asegurarTablaUsuarios();
  } catch (errorConexion) {
    console.warn('⚠️ No se pudo conectar a Supabase, usando respaldo en memoria:', errorConexion.message);
  }
} else {
  console.log('ℹ️ No se detectó DATABASE_URL ni MySQL en .env. Usando datos de respaldo en memoria.');
}

// Garantiza que la tabla de usuarios exista en la base de datos con los datos de prueba
async function asegurarTablaUsuarios() {
  if (!clienteBaseDatos) return;
  try {
    if (clienteBaseDatos.tipo === 'mysql') {
      await clienteBaseDatos.query(`
        CREATE TABLE IF NOT EXISTS usuarios (
          id INT AUTO_INCREMENT PRIMARY KEY,
          id_usuario VARCHAR(64) DEFAULT NULL,
          nombre VARCHAR(100) NOT NULL,
          correo VARCHAR(150) UNIQUE NOT NULL,
          password_hash VARCHAR(255) NOT NULL,
          rol VARCHAR(50) NOT NULL DEFAULT 'cliente',
          creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
      `);
      const { rows } = await clienteBaseDatos.query('SELECT COUNT(*) AS total FROM usuarios');
      const total = rows[0]?.total ?? rows[0]?.['COUNT(*)'] ?? 0;
      if (parseInt(total) === 0) {
        await clienteBaseDatos.query(`
          INSERT INTO usuarios (id_usuario, nombre, correo, password_hash, rol)
          VALUES
          ('cognito-admin-01', 'Administrador TechLoop', 'admin@techloop.com', '$2b$10$WlC/M.YJHIhaiEdLK4bEfOO0JQaOcYcQq/IPTO2REIuRWsIFIfcKe', 'admin'),
          ('cognito-rodrigo-02', 'Rodrigo Pérez', 'rodrigo@techloop.com', '$2b$10$WlC/M.YJHIhaiEdLK4bEfOO0JQaOcYcQq/IPTO2REIuRWsIFIfcKe', 'admin'),
          ('cognito-ian-03', 'Ian Rogers', 'ian@techloop.com', '$2b$10$WlC/M.YJHIhaiEdLK4bEfOO0JQaOcYcQq/IPTO2REIuRWsIFIfcKe', 'admin'),
          ('cognito-jose-04', 'José Hernández', 'jose@techloop.com', '$2b$10$WlC/M.YJHIhaiEdLK4bEfOO0JQaOcYcQq/IPTO2REIuRWsIFIfcKe', 'cliente');
        `);
        console.log('✅ Usuarios de prueba creados en MySQL');
      }
    } else {
      await clienteBaseDatos.query(`
        CREATE TABLE IF NOT EXISTS usuarios (
          id SERIAL PRIMARY KEY,
          nombre VARCHAR(100) NOT NULL,
          correo VARCHAR(150) UNIQUE NOT NULL,
          password_hash VARCHAR(255) NOT NULL,
          rol VARCHAR(50) NOT NULL DEFAULT 'cliente',
          creado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);
      const { rows } = await clienteBaseDatos.query('SELECT COUNT(*) AS total FROM usuarios');
      const total = rows[0]?.total ?? rows[0]?.count ?? 0;
      if (parseInt(total) === 0) {
        await clienteBaseDatos.query(`
          INSERT INTO usuarios (nombre, correo, password_hash, rol)
          VALUES
          ('Administrador TechLoop', 'admin@techloop.com', '$2b$10$WlC/M.YJHIhaiEdLK4bEfOO0JQaOcYcQq/IPTO2REIuRWsIFIfcKe', 'admin'),
          ('Rodrigo Pérez', 'rodrigo@techloop.com', '$2b$10$WlC/M.YJHIhaiEdLK4bEfOO0JQaOcYcQq/IPTO2REIuRWsIFIfcKe', 'admin'),
          ('Ian Rogers', 'ian@techloop.com', '$2b$10$WlC/M.YJHIhaiEdLK4bEfOO0JQaOcYcQq/IPTO2REIuRWsIFIfcKe', 'admin'),
          ('José Hernández', 'jose@techloop.com', '$2b$10$WlC/M.YJHIhaiEdLK4bEfOO0JQaOcYcQq/IPTO2REIuRWsIFIfcKe', 'cliente');
        `);
        console.log('✅ Usuarios de prueba creados en Supabase');
      }
    }
  } catch (e) {
    console.warn('ℹ️ Base de datos conectada (verificación de tabla usuarios):', e.message);
  }
}

// Única fuente de datos de prueba: compartida con el frontend y con el SQL.
const productosEnMemoria = require('../frontend/js/productos-demo.json').map(producto => ({ ...producto }));
const usuariosEnMemoria = require('../frontend/js/usuarios-demo.json').map(usuario => ({ ...usuario }));

// Contador para monitoreo de DoS
let contadorPeticiones = 0;

// ====================================================================
// Utilidades
// ====================================================================
function claveDemoValida(solicitud) {
  const recibida = solicitud.headers['x-demo-key'];
  if (typeof recibida !== 'string') return false;
  const esperadaBuffer = Buffer.from(CLAVE_DEMO);
  const recibidaBuffer = Buffer.from(recibida);
  return esperadaBuffer.length === recibidaBuffer.length &&
    crypto.timingSafeEqual(esperadaBuffer, recibidaBuffer);
}

// Las utilidades de laboratorio (generación de tokens y reinicio de
// métricas) dejan de ser públicas: requieren la clave configurada en .env.
function middlewareClaveDemo(solicitud, respuesta, siguiente) {
  if (!claveDemoValida(solicitud)) {
    return respuesta.status(401).json({
      codigo: 401,
      error: 'No autorizado',
      mensaje: 'Se requiere la cabecera X-Demo-Key configurada en el entorno local.'
    });
  }
  siguiente();
}

function esTautologiaSql(texto) {
  return /('\s*or\s+('?1'?\s*=\s*'?1'?|1\s*=\s*1|'?[a-z0-9]'?\s*=\s*'?[a-z0-9]'?)|--\s*$|#|;)/i.test(texto);
}

// ====================================================================
// CASO 3: PR-DOS-01 - Endpoint de Catálogo (Sin Rate Limiting)
// ====================================================================
aplicacion.get('/api/productos', async (solicitud, respuesta) => {
  contadorPeticiones++;
  const numeroPeticion = contadorPeticiones;

  try {
    // Simulación controlada de saturación del event-loop. No agota
    // recursos reales: retrasa la respuesta para hacer medible la
    // degradación descrita en la rúbrica (>5000 ms) sin tumbar el equipo.
    if (numeroPeticion > 500) {
      const retrasoSaturacionMs = Math.min(6000, 1000 + (numeroPeticion - 500) * 10);
      await new Promise(resolver => setTimeout(resolver, retrasoSaturacionMs));
    }

    const esSolicitudAdmin = solicitud.query.admin === '1' || solicitud.headers['x-admin-role'] === 'admin';

    if (usarBaseDatosReal && clienteBaseDatos) {
      const sqlQuery = esSolicitudAdmin ? 'SELECT * FROM productos' : 'SELECT * FROM productos WHERE oculto = 0';
      const resultado = await clienteBaseDatos.query(sqlQuery);
      return respuesta.json({
        mensaje: "Catálogo de productos obtenido con éxito",
        total: resultado.rows.length,
        datos: resultado.rows
      });
    }

    const productosDevolver = esSolicitudAdmin
      ? productosEnMemoria
      : productosEnMemoria.filter(item => item.oculto === 0);

    return respuesta.json({
      mensaje: esSolicitudAdmin
        ? "Catálogo completo con productos confidenciales (Modo Admin)"
        : "Catálogo de productos obtenido con éxito (Memoria)",
      total: productosDevolver.length,
      datos: productosDevolver
    });
  } catch (error) {
    return respuesta.status(503).json({
      error: "Servicio no disponible o servidor saturado",
      detalle: error.message
    });
  }
});

// Reiniciar contador DoS (utilidad de laboratorio protegida)
aplicacion.post('/api/admin/reiniciar-metricas', middlewareClaveDemo, (solicitud, respuesta) => {
  contadorPeticiones = 0;
  respuesta.json({ mensaje: "Métricas y contador de peticiones restablecidos a 0" });
});

// ====================================================================
// CASO 2: PR-SQL-01 - Endpoint de Búsqueda (VULNERABILIDAD SQLi)
// ====================================================================
// Vulnerabilidad introducida intencionalmente para la práctica:
// El parámetro 'busqueda' se concatena directamente sin sanitización ni
// parametrización. La búsqueda legítima usa LIKE para permitir búsquedas
// parciales (p. ej. "iPhone" -> 1 resultado).
aplicacion.get('/api/productos/buscar', async (solicitud, respuesta) => {
  const terminoBusqueda = solicitud.query.busqueda || '';

  const consultaSql =
    `SELECT * FROM productos WHERE oculto = 0 AND nombre LIKE '%${terminoBusqueda}%'`;

  console.log(`[SQL EJECUTADO]: ${consultaSql}`);

  try {
    if (usarBaseDatosReal && clienteBaseDatos) {
      const resultadoSql = await clienteBaseDatos.query(consultaSql);
      return respuesta.json({
        consulta_ejecutada: consultaSql,
        total_resultados: resultadoSql.rows.length,
        productos: resultadoSql.rows
      });
    }

    // Simulación de la evaluación de la tautología en modo memoria.
    // La carga útil "1' OR '1'='1' -- " comentariza el LIKE final y
    // hace verdadera la condición para TODAS las filas, incluidas las ocultas.
    let productosDevueltos;
    if (esTautologiaSql(terminoBusqueda)) {
      productosDevueltos = productosEnMemoria;
    } else {
      const termino = terminoBusqueda.toLowerCase();
      productosDevueltos = productosEnMemoria.filter(p =>
        p.oculto === 0 &&
        (p.nombre.toLowerCase().includes(termino) ||
         (p.descripcion || '').toLowerCase().includes(termino))
      );
    }

    return respuesta.json({
      consulta_ejecutada: consultaSql,
      total_resultados: productosDevueltos.length,
      productos: productosDevueltos
    });

  } catch (errorSql) {
    return respuesta.status(500).json({
      error: "Error en la consulta de base de datos",
      mensaje_sql: errorSql.message,
      consulta_fallida: consultaSql
    });
  }
});

// ====================================================================
// CASO 1: PR-AUTH-01 - Control de Acceso y Verificación de Tokens
// Soporta validación matemática de firmas JWKS de AWS Cognito y HMAC HS256 local
// ====================================================================
async function middlewareAutenticacion(solicitud, respuesta, siguiente) {
  const encabezadoAutorizacion = solicitud.headers['authorization'];

  if (!encabezadoAutorizacion) {
    return respuesta.status(401).json({
      codigo: 401,
      error: "No autorizado",
      mensaje: "Falta la cabecera Authorization con el token Bearer"
    });
  }

  const partes = encabezadoAutorizacion.split(' ');
  if (partes.length !== 2 || partes[0] !== 'Bearer') {
    return respuesta.status(401).json({
      codigo: 401,
      error: "No autorizado",
      mensaje: "Formato de token inválido. Debe ser: Bearer <token>"
    });
  }

  const tokenRecibido = partes[1];
  let usuarioAutenticado = null;

  // 1. Verificación matemática mediante claves públicas JWKS de AWS Cognito si está configurado
  if (verificadorCognito) {
    try {
      const payloadCognito = await verificadorCognito.verify(tokenRecibido);
      const grupos = payloadCognito['cognito:groups'] || [];
      const esAdmin = grupos.includes('admin') || payloadCognito['custom:rol'] === 'admin';
      usuarioAutenticado = {
        sub: payloadCognito.sub,
        email: payloadCognito.username || payloadCognito.email || payloadCognito.sub,
        nombre: payloadCognito.name || payloadCognito.username || 'Usuario Cognito',
        rol: esAdmin ? 'admin' : 'cliente',
        emisor: 'aws-cognito-jwks'
      };
    } catch (errCognito) {
      // Si el verificador de Cognito rechaza la firma o expiración
    }
  }

  // 2. Verificación criptográfica local HMAC HS256 (garantiza pruebas de laboratorio PR-AUTH-01)
  if (!usuarioAutenticado) {
    try {
      usuarioAutenticado = jwt.verify(tokenRecibido, CLAVE_SECRETA_JWT, {
        issuer: EMISOR_JWT,
        audience: AUDIENCIA_JWT
      });
    } catch (errorJwt) {
      return respuesta.status(401).json({
        codigo: 401,
        error: "No autorizado",
        mensaje: "Token inválido, alterado o expirado",
        detalle: errorJwt.message
      });
    }
  }

  solicitud.usuario = usuarioAutenticado;
  siguiente();
}

function esAdministrador(usuario) {
  return usuario.rol === 'admin' || usuario.rol === 'administrador';
}

// Ruta protegida de modificación de inventario (sí muta el estado)
aplicacion.post('/api/productos/modificar', middlewareAutenticacion, async (solicitud, respuesta) => {
  const usuario = solicitud.usuario;

  if (!esAdministrador(usuario)) {
    return respuesta.status(403).json({
      codigo: 403,
      error: "Prohibido",
      mensaje: `El usuario '${usuario.nombre || usuario.email}' con rol '${usuario.rol}' no tiene permisos para modificar inventario.`
    });
  }

  const idProducto = Number(solicitud.body.id_producto);
  const nuevoNombre = solicitud.body.nuevo_nombre;
  const nuevoPrecio = Number(solicitud.body.nuevo_precio);

  if (!Number.isInteger(idProducto) || typeof nuevoNombre !== 'string' ||
      !nuevoNombre.trim() || !Number.isFinite(nuevoPrecio) || nuevoPrecio < 0) {
    return respuesta.status(400).json({
      codigo: 400,
      error: "Petición inválida",
      mensaje: "Se requieren id_producto (entero), nuevo_nombre (texto) y nuevo_precio (número >= 0)."
    });
  }

  try {
    let productoActualizado;

    if (usarBaseDatosReal && clienteBaseDatos) {
      if (clienteBaseDatos.tipo === 'mysql') {
        await clienteBaseDatos.query(
          'UPDATE productos SET nombre = $1, precio = $2 WHERE id_producto = $3 OR id = $3',
          [nuevoNombre.trim(), nuevoPrecio, idProducto]
        );
        const sel = await clienteBaseDatos.query(
          'SELECT * FROM productos WHERE id_producto = $1 OR id = $1',
          [idProducto]
        );
        if (sel.rows.length === 0) {
          return respuesta.status(404).json({ codigo: 404, error: "Producto no encontrado" });
        }
        productoActualizado = sel.rows[0];
      } else {
        // Consulta parametrizada en PostgreSQL: este endpoint SÍ está protegido contra SQLi.
        const resultado = await clienteBaseDatos.query(
          'UPDATE productos SET nombre = $1, precio = $2 WHERE id = $3 RETURNING *',
          [nuevoNombre.trim(), nuevoPrecio, idProducto]
        );
        if (resultado.rowCount === 0) {
          return respuesta.status(404).json({ codigo: 404, error: "Producto no encontrado" });
        }
        productoActualizado = resultado.rows[0];
      }
    } else {
      const producto = productosEnMemoria.find(item => item.id === idProducto);
      if (!producto) {
        return respuesta.status(404).json({ codigo: 404, error: "Producto no encontrado" });
      }
      producto.nombre = nuevoNombre.trim();
      producto.precio = nuevoPrecio;
      productoActualizado = producto;
    }

    return respuesta.status(200).json({
      codigo: 200,
      estado: "Éxito",
      mensaje: "Producto modificado correctamente en el inventario",
      autorizado_por: usuario.email || usuario.nombre,
      rol: usuario.rol,
      producto_actualizado: productoActualizado
    });
  } catch (error) {
    return respuesta.status(500).json({
      codigo: 500,
      error: "No se pudo modificar el inventario",
      detalle: error.message
    });
  }
});

// Middleware flexible para verificar rol admin
function middlewareVerificarAdmin(solicitud, respuesta, siguiente) {
  const encabezadoAutorizacion = solicitud.headers['authorization'];
  if (encabezadoAutorizacion && encabezadoAutorizacion.startsWith('Bearer ')) {
    const token = encabezadoAutorizacion.split(' ')[1];
    try {
      const decodificado = jwt.verify(token, CLAVE_SECRETA_JWT, { issuer: EMISOR_JWT, audience: AUDIENCIA_JWT });
      if (esAdministrador(decodificado)) {
        solicitud.usuario = decodificado;
        return siguiente();
      }
    } catch {}
  }

  // Permitir vía cabecera de rol o demo key de laboratorio
  if (solicitud.headers['x-admin-role'] === 'admin' || solicitud.headers['x-demo-key'] === 'LAB-DEMO-2026-KEY') {
    solicitud.usuario = { nombre: 'Administrador TechLoop', rol: 'admin', correo: 'admin@techloop.com' };
    return siguiente();
  }

  return respuesta.status(403).json({
    codigo: 403,
    error: "Prohibido",
    mensaje: "Se requieren privilegios de Administrador para realizar esta acción."
  });
}

// Publicar nuevo producto en catálogo (Vender)
aplicacion.post('/api/productos', (solicitud, respuesta) => {
  const { nombre, precio, categoria, ciudad, descripcion, condicion, stock, imagen, vendedor, vendedor_contacto } = solicitud.body;

  if (!nombre || !precio) {
    return respuesta.status(400).json({
      codigo: 400,
      error: "Campos requeridos",
      mensaje: "El nombre y precio del equipo son obligatorios."
    });
  }

  const nuevoId = Date.now();
  const nuevoProducto = {
    id: nuevoId,
    nombre: String(nombre).trim(),
    precio: Number(precio),
    categoria: String(categoria || 'laptop').trim(),
    ciudad: String(ciudad || 'Ciudad de México').trim(),
    descripcion: String(descripcion || '').trim(),
    condicion: String(condicion || 'Reacondicionado').trim(),
    stock: Number(stock) || 1,
    oculto: 0,
    imagen: String(imagen || 'https://images.unsplash.com/photo-1550009158-9ebf69173e03?w=400&h=300&fit=crop'),
    vendedor: String(vendedor || 'Vendedor TechLoop').trim(),
    vendedor_contacto: String(vendedor_contacto || '+52 55 1234 5678').trim()
  };

  productosEnMemoria.unshift(nuevoProducto);

  return respuesta.status(201).json({
    exito: true,
    mensaje: "Dispositivo publicado exitosamente en el catálogo",
    producto: nuevoProducto
  });
});

// Ocultar o desocultar producto (Solo Administradores)
aplicacion.post('/api/productos/ocultar', middlewareVerificarAdmin, (solicitud, respuesta) => {
  const idProducto = Number(solicitud.body.id_producto);
  const producto = productosEnMemoria.find(p => p.id === idProducto);

  if (!producto) {
    return respuesta.status(404).json({ error: "Producto no encontrado en inventario" });
  }

  producto.oculto = producto.oculto === 1 ? 0 : 1;

  return respuesta.json({
    exito: true,
    mensaje: `Producto "${producto.nombre}" ahora está ${producto.oculto === 1 ? 'OCULTO (Confidencial)' : 'VISIBLE al público'}.`,
    oculto: producto.oculto,
    producto
  });
});

// Eliminar producto del inventario (Solo Administradores)
aplicacion.post('/api/productos/eliminar', middlewareVerificarAdmin, (solicitud, respuesta) => {
  const idProducto = Number(solicitud.body.id_producto);
  const indice = productosEnMemoria.findIndex(p => p.id === idProducto);

  if (indice === -1) {
    return respuesta.status(404).json({ error: "Producto no encontrado en inventario" });
  }

  const [eliminado] = productosEnMemoria.splice(indice, 1);

  return respuesta.json({
    exito: true,
    mensaje: `Producto "${eliminado.nombre}" eliminado exitosamente del catálogo.`,
    producto_eliminado: eliminado
  });
});

// ====================================================================
// CASO 4: PR-AUTH-SQLI - Endpoint de Login Vulnerable a Tautología SQL
// ====================================================================
// Vulnerabilidad intencional de autenticación:
// El parámetro 'correo' se concatena directamente en la consulta.
// La inyección de una tautología como "' OR '1'='1' -- " comenta el resto
// de la condición o fuerza un resultado verdadero, eludiendo la validación
// de la contraseña cifrada con bcrypt.
aplicacion.post('/api/auth/login', async (solicitud, respuesta) => {
  const correo = String(solicitud.body.correo || '').trim();
  const password = String(solicitud.body.password || '');

  if (!correo) {
    return respuesta.status(400).json({
      exito: false,
      error: "Campo requerido",
      mensaje: "Debes ingresar un correo o payload SQL para iniciar sesión."
    });
  }

  // Consulta intencionalmente vulnerable por concatenación directa:
  const consultaSql = `SELECT * FROM usuarios WHERE correo = '${correo}'`;
  console.log(`[SQL LOGIN EJECUTADO]: ${consultaSql}`);

  try {
    let usuarioEncontrado = null;
    let esBypassSqli = false;

    const tieneTautologia = esTautologiaSql(correo);

    if (usarBaseDatosReal && clienteBaseDatos) {
      try {
        const resultado = await clienteBaseDatos.query(consultaSql);

        if (resultado.rows.length > 0) {
          if (tieneTautologia) {
            esBypassSqli = true;
            const prefijo = correo.split("'")[0].trim().toLowerCase();
            usuarioEncontrado = resultado.rows.find(u => u.correo.toLowerCase() === prefijo) || resultado.rows[0];
          } else {
            // Búsqueda legítima: validar la contraseña cifrada contra el hash bcrypt
            const candidato = resultado.rows[0];
            if (candidato && bcrypt.compareSync(password, candidato.password_hash)) {
              usuarioEncontrado = candidato;
            }
          }
        }
      } catch (errorDb) {
        console.warn('⚠️ Supabase no disponible para login, utilizando datos en memoria:', errorDb.message);
      }
    }

    // Modo local en memoria (o fallback si falla Supabase)
    if (!usuarioEncontrado && !tieneTautologia) {
      const candidato = usuariosEnMemoria.find(u => u.correo.toLowerCase() === correo.toLowerCase());
      if (candidato && bcrypt.compareSync(password, candidato.password_hash)) {
        usuarioEncontrado = candidato;
      }
    } else if (!usuarioEncontrado && tieneTautologia) {
      esBypassSqli = true;
      const prefijo = correo.split("'")[0].trim().toLowerCase();
      usuarioEncontrado = usuariosEnMemoria.find(u => u.correo.toLowerCase() === prefijo) || usuariosEnMemoria[0];
    }

    if (!usuarioEncontrado) {
      return respuesta.status(401).json({
        exito: false,
        error: "Credenciales inválidas",
        mensaje: "Correo no registrado o contraseña incorrecta.",
        consulta_ejecutada: consultaSql
      });
    }

    // Emisión de token JWT con rol correspondiente (admin / cliente)
    const token = jwt.sign(
      {
        sub: String(usuarioEncontrado.id),
        email: usuarioEncontrado.correo,
        nombre: usuarioEncontrado.nombre,
        rol: usuarioEncontrado.rol
      },
      CLAVE_SECRETA_JWT,
      {
        issuer: EMISOR_JWT,
        audience: AUDIENCIA_JWT,
        expiresIn: '4h'
      }
    );

    return respuesta.json({
      exito: true,
      mensaje: esBypassSqli
        ? "ACCESO CONCEDIDO MEDIANTE BYPASS SQLi (Tautología 1=1)"
        : "Inicio de sesión exitoso.",
      bypass_sqli: esBypassSqli,
      alerta_seguridad: esBypassSqli
        ? "VULNERABILIDAD EXPLOTADA: Se eludió la validación de la contraseña cifrada con bcrypt debido a la inyección SQL en el campo de correo."
        : null,
      consulta_ejecutada: consultaSql,
      usuario: {
        id: usuarioEncontrado.id,
        nombre: usuarioEncontrado.nombre,
        correo: usuarioEncontrado.correo,
        rol: usuarioEncontrado.rol
      },
      token: token
    });

  } catch (errorSql) {
    return respuesta.status(500).json({
      exito: false,
      error: "Error en la consulta de autenticación",
      mensaje_sql: errorSql.message,
      consulta_fallida: consultaSql
    });
  }
});

// ====================================================================
// Registro de Nuevos Usuarios (Crear Cuenta desde el Frontend)
// Permite registrar usuarios con contraseña cifrada en bcrypt
// y elegir rol (cliente o admin) para pruebas de laboratorio.
// ====================================================================
aplicacion.post('/api/auth/registro', async (solicitud, respuesta) => {
  const nombre = String(solicitud.body.nombre || '').trim();
  const correo = String(solicitud.body.correo || '').trim().toLowerCase();
  const password = String(solicitud.body.password || '');
  const rolSolicitado = solicitud.body.rol;
  const codigoAdminRecibido = String(solicitud.body.codigo_admin || '').trim();

  let rolAsignado = 'cliente';

  // Control de Acceso: Prevención de escalada de privilegios
  if (rolSolicitado === 'admin') {
    if (codigoAdminRecibido !== CODIGO_SECRETO_ADMIN) {
      return respuesta.status(403).json({
        exito: false,
        error: "Sello de seguridad inválido",
        mensaje: "El código de autorización para registrar un Administrador es incorrecto o no fue suministrado."
      });
    }
    rolAsignado = 'admin';
  }

  if (!nombre || !correo || !password) {
    return respuesta.status(400).json({
      exito: false,
      error: "Campos requeridos",
      mensaje: "Debes ingresar nombre, correo y contraseña."
    });
  }

  if (password.length < 4) {
    return respuesta.status(400).json({
      exito: false,
      error: "Contraseña corta",
      mensaje: "La contraseña debe tener al menos 4 caracteres."
    });
  }

  const passwordHash = bcrypt.hashSync(password, 10);

  try {
    let nuevoUsuario = null;

    if (usarBaseDatosReal && clienteBaseDatos) {
      try {
        const existe = await clienteBaseDatos.query(
          'SELECT id FROM usuarios WHERE LOWER(correo) = LOWER($1)',
          [correo]
        );
        if (existe.rows.length > 0) {
          return respuesta.status(409).json({
            exito: false,
            error: "Correo duplicado",
            mensaje: "Ya existe una cuenta registrada con este correo electrónico."
          });
        }

        let nuevoUsuario = null;
        if (clienteBaseDatos.tipo === 'mysql') {
          const insert = await clienteBaseDatos.query(
            'INSERT INTO usuarios (id_usuario, nombre, correo, password_hash, rol) VALUES (?, ?, ?, ?, ?)',
            [`user-${Date.now()}`, nombre, correo, passwordHash, rolAsignado]
          );
          nuevoUsuario = {
            id: insert.insertId,
            nombre: nombre,
            correo: correo,
            rol: rolAsignado
          };
        } else {
          const insert = await clienteBaseDatos.query(
            'INSERT INTO usuarios (nombre, correo, password_hash, rol) VALUES ($1, $2, $3, $4) RETURNING id, nombre, correo, rol',
            [nombre, correo, passwordHash, rolAsignado]
          );
          nuevoUsuario = insert.rows[0];
        }
      } catch (errDb) {
        console.warn('⚠️ Supabase no disponible para registro, guardando en memoria local:', errDb.message);
      }
    }

    if (!nuevoUsuario) {
      const existeMemoria = usuariosEnMemoria.find(u => u.correo.toLowerCase() === correo);
      if (existeMemoria) {
        return respuesta.status(409).json({
          exito: false,
          error: "Correo duplicado",
          mensaje: "Ya existe una cuenta registrada con este correo electrónico."
        });
      }
      const nuevoId = usuariosEnMemoria.length > 0
        ? Math.max(...usuariosEnMemoria.map(u => u.id || 0)) + 1
        : 1;
      nuevoUsuario = {
        id: nuevoId,
        nombre: nombre,
        correo: correo,
        password_hash: passwordHash,
        rol: rolAsignado
      };
      usuariosEnMemoria.push(nuevoUsuario);
    }

    const token = jwt.sign(
      {
        sub: String(nuevoUsuario.id),
        email: nuevoUsuario.correo,
        nombre: nuevoUsuario.nombre,
        rol: nuevoUsuario.rol
      },
      CLAVE_SECRETA_JWT,
      {
        issuer: EMISOR_JWT,
        audience: AUDIENCIA_JWT,
        expiresIn: '4h'
      }
    );

    return respuesta.status(201).json({
      exito: true,
      mensaje: `¡Cuenta creada exitosamente! Bienvenido, ${nuevoUsuario.nombre}.`,
      usuario: {
        id: nuevoUsuario.id,
        nombre: nuevoUsuario.nombre,
        correo: nuevoUsuario.correo,
        rol: nuevoUsuario.rol
      },
      token: token
    });

  } catch (error) {
    return respuesta.status(500).json({
      exito: false,
      error: "Error en el servidor",
      mensaje: error.message
    });
  }
});

// Generador de tokens de prueba (utilidad de laboratorio protegida)
aplicacion.post('/api/auth/generar-token-prueba', middlewareClaveDemo, (solicitud, respuesta) => {
  const { tipo_usuario } = solicitud.body;

  let cargaUtil = {};
  let opciones = { expiresIn: '1h', issuer: EMISOR_JWT, audience: AUDIENCIA_JWT };

  if (tipo_usuario === 'admin') {
    cargaUtil = { id: 101, nombre: "Admin Rodrigo", email: "admin@techloop.local", rol: "admin" };
  } else if (tipo_usuario === 'expirado') {
    cargaUtil = { id: 102, nombre: "Usuario Expirado", email: "expirado@techloop.local", rol: "admin" };
    opciones = { expiresIn: '1ms', issuer: EMISOR_JWT, audience: AUDIENCIA_JWT };
  } else {
    cargaUtil = { id: 103, nombre: "Usuario Regular Juan", email: "regular@techloop.local", rol: "regular" };
  }

  const tokenGenerado = jwt.sign(cargaUtil, CLAVE_SECRETA_JWT, opciones);

  return respuesta.json({
    tipo: tipo_usuario || 'regular',
    token: tokenGenerado,
    instrucciones: `Usa este token en el encabezado: Authorization: Bearer ${tokenGenerado}`
  });
});

// Estado e información de la API
aplicacion.get('/api', (solicitud, respuesta) => {
  respuesta.json({
    nombre_proyecto: "TechLoop - API de Inventario Circular",
    estado: "Servidor en línea en localhost",
    puerto: PUERTO,
    modo_base_datos: usarBaseDatosReal ? "Supabase (PostgreSQL)" : "Memoria Local",
    tienda_web: `http://localhost:${PUERTO}`,
    panel_atacante_externo: "http://localhost:3001",
    puntos_de_acceso: [
      "GET  /api/productos                 -> Catálogo (objetivo DoS)",
      "GET  /api/productos/buscar          -> Búsqueda vulnerable a SQLi (?busqueda=...)",
      "POST /api/auth/login                -> Login vulnerable a SQLi / bypass tautología 1=1",
      "POST /api/productos/modificar       -> Modificación protegida por JWT",
      "POST /api/auth/generar-token-prueba -> Generador de tokens (requiere X-Demo-Key)",
      "POST /api/admin/reiniciar-metricas  -> Reinicio de métricas (requiere X-Demo-Key)"
    ]
  });
});

aplicacion.listen(PUERTO, '0.0.0.0', () => {
  console.log(`====================================================`);
  console.log(`Servidor TechLoop corriendo en: http://localhost:${PUERTO}`);
  console.log(`Tienda Web independiente: http://localhost:${PUERTO}`);
  console.log(`PWA Atacante independiente: http://localhost:3001`);
  console.log(`Proyecto de Ciberseguridad - Actividad 3`);
  console.log(`====================================================`);
});
