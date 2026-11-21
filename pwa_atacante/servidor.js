// ====================================================================
// Servidor Independiente de la PWA Atacante (Attack Console)
// Ejecuta en http://localhost:3001 y se conecta a TechLoop (http://localhost:3000)
// No requiere dependencias externas (usa módulos nativos de Node.js).
// ====================================================================

const http = require('http');
const fs = require('fs');
const path = require('path');

const PUERTO = process.env.PUERTO_PWA || 3001;
const DIRECTORIO_BASE = __dirname;

const TIPOS_MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

const servidor = http.createServer((solicitud, respuesta) => {
  let rutaSolicitada = new URL(solicitud.url, `http://${solicitud.headers.host}`).pathname;
  if (rutaSolicitada === '/' || rutaSolicitada === '') {
    rutaSolicitada = '/index.html';
  }

  // Sanitización de ruta para prevenir Directory Traversal
  const rutaNormalizada = path.normalize(rutaSolicitada).replace(/^(\.\.[\/\\])+/, '');
  const rutaArchivo = path.join(DIRECTORIO_BASE, rutaNormalizada);

  if (!rutaArchivo.startsWith(DIRECTORIO_BASE)) {
    respuesta.writeHead(403, { 'Content-Type': 'text/plain' });
    return respuesta.end('403 Prohibido');
  }

  fs.stat(rutaArchivo, (error, stats) => {
    if (error || !stats.isFile()) {
      // Fallback para SPA y Service Worker
      const indexFallback = path.join(DIRECTORIO_BASE, 'index.html');
      fs.readFile(indexFallback, (errIndex, contenidoIndex) => {
        if (errIndex) {
          respuesta.writeHead(404, { 'Content-Type': 'text/plain' });
          return respuesta.end('404 No encontrado');
        }
        respuesta.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        respuesta.end(contenidoIndex);
      });
      return;
    }

    const extension = path.extname(rutaArchivo).toLowerCase();
    const contentType = TIPOS_MIME[extension] || 'application/octet-stream';

    respuesta.writeHead(200, {
      'Content-Type': contentType,
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-cache'
    });

    const flujoLectura = fs.createReadStream(rutaArchivo);
    flujoLectura.pipe(respuesta);
  });
});

servidor.listen(PUERTO, '0.0.0.0', () => {
  console.log(`====================================================`);
  console.log(`[PWA] Attack Console corriendo de forma INDEPENDIENTE`);
  console.log(`URL: http://localhost:${PUERTO}`);
  console.log(`Objetivo: http://localhost:3000 (TechLoop API)`);
  console.log(`====================================================`);
});
