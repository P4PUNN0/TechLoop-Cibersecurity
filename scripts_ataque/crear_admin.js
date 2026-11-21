#!/usr/bin/env node
// ====================================================================
// Utilidad para Crear o Promover Usuarios a Rol Administrador
// TechLoop - Ciberseguridad Actividad 3
//
// Uso:
//   node scripts_ataque/crear_admin.js [correo] [password] [nombre]
// Ejemplos:
//   node scripts_ataque/crear_admin.js rodrigo@techloop.com
//   node scripts_ataque/crear_admin.js nuevo@techloop.com MiPass2026! "Super Admin"
// ====================================================================

const path = require('path');
const fs = require('fs');
require(path.join(__dirname, '../backend/node_modules/dotenv')).config({ path: path.join(__dirname, '../backend/.env') });

const bcrypt = require(path.join(__dirname, '../backend/node_modules/bcryptjs'));
const { Pool } = require(path.join(__dirname, '../backend/node_modules/pg'));

const args = process.argv.slice(2);
const correo = args[0] || 'admin@techloop.com';
const password = args[1] || 'AdminPassword2026!';
const nombre = args[2] || (correo.split('@')[0].toUpperCase());

const rutaJson = path.join(__dirname, '../frontend/js/usuarios-demo.json');

async function ejecutar() {
  console.log('====================================================');
  console.log(`🛡️  Configurando Usuario Administrador: ${correo}`);
  console.log('====================================================');

  const salt = bcrypt.genSaltSync(10);
  const passwordHash = bcrypt.hashSync(password, salt);

  // 1. Actualizar el archivo local usuarios-demo.json
  try {
    let usuarios = [];
    if (fs.existsSync(rutaJson)) {
      usuarios = JSON.parse(fs.readFileSync(rutaJson, 'utf-8'));
    }
    const idx = usuarios.findIndex(u => u.correo.toLowerCase() === correo.toLowerCase());
    if (idx >= 0) {
      usuarios[idx].rol = 'admin';
      usuarios[idx].password_hash = passwordHash;
      if (args[2]) usuarios[idx].nombre = nombre;
      console.log(`✅ [Memoria Local] Usuario existente '${correo}' promovido a rol 'admin'.`);
    } else {
      const nuevoId = usuarios.length > 0 ? Math.max(...usuarios.map(u => u.id || 0)) + 1 : 1;
      usuarios.push({
        id: nuevoId,
        nombre: nombre,
        correo: correo,
        password_hash: passwordHash,
        rol: 'admin'
      });
      console.log(`✅ [Memoria Local] Nuevo administrador '${correo}' creado exitosamente.`);
    }
    fs.writeFileSync(rutaJson, JSON.stringify(usuarios, null, 2), 'utf-8');
  } catch (errJson) {
    console.warn('⚠️ No se pudo actualizar usuarios-demo.json:', errJson.message);
  }

  // 2. Si hay conexión a Supabase, actualizar en la base de datos PostgreSQL
  if (process.env.DATABASE_URL) {
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false }
    });

    try {
      const res = await pool.query('SELECT id FROM usuarios WHERE LOWER(correo) = LOWER($1)', [correo]);
      if (res.rows.length > 0) {
        await pool.query(
          'UPDATE usuarios SET rol = $1, password_hash = $2 WHERE id = $3',
          ['admin', passwordHash, res.rows[0].id]
        );
        console.log(`✅ [Supabase PostgreSQL] Usuario '${correo}' actualizado con rol 'admin'.`);
      } else {
        await pool.query(
          'INSERT INTO usuarios (nombre, correo, password_hash, rol) VALUES ($1, $2, $3, $4)',
          [nombre, correo, passwordHash, 'admin']
        );
        console.log(`✅ [Supabase PostgreSQL] Nuevo administrador '${correo}' insertado en la base de datos.`);
      }
    } catch (errDb) {
      console.error('❌ Error conectando con Supabase:', errDb.message);
    } finally {
      await pool.end();
    }
  }

  console.log('----------------------------------------------------');
  console.log(`Credenciales de acceso para la tienda (http://localhost:3000):`);
  console.log(`📧 Correo:     ${correo}`);
  console.log(`🔑 Contraseña: ${password}`);
  console.log(`👑 Rol:        ADMIN`);
  console.log('====================================================\n');
}

ejecutar();
