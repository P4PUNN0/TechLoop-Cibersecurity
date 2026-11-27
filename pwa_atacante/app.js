/* ====================================================================
 * TechLoop Attack Console - PWA
 * Laboratorio local: todos los objetivos son ficticios y se ejecutan
 * contra el servidor que el propio usuario indica (localhost por defecto).
 * ==================================================================== */
'use strict';

const $ = (id) => document.getElementById(id);

const ui = {
  red: $('estado-red'),
  api: $('estado-api'),
  urlBase: $('url-base'),
  demoKey: $('demo-key'),
  permitirRemoto: $('permitir-remoto'),
  log: $('log'),
  instalar: $('btn-instalar'),
  sqliPayload: $('sqli-payload'),
  sqliQuery: $('sqli-query'),
  sqliMetricas: $('sqli-metricas'),
  sqliProductos: $('sqli-productos'),
  sqliVeredicto: $('sqli-veredicto'),
  dosPeticiones: $('dos-peticiones'),
  dosHilos: $('dos-hilos'),
  dosDuracion: $('dos-duracion'),
  dosIniciar: $('btn-dos-iniciar'),
  dosDetener: $('btn-dos-detener'),
  dosReiniciar: $('btn-dos-reiniciar'),
  dosExportar: $('btn-dos-exportar'),
  dosBarra: $('dos-barra'),
  dosEstado: $('dos-estado'),
  dosMetricas: $('dos-metricas'),
  dosGrafica: $('dos-grafica'),
  authToken: $('auth-token'),
  authResultados: $('auth-resultados'),
  modId: $('mod-id'),
  modNombre: $('mod-nombre'),
  modPrecio: $('mod-precio'),
  modRespuesta: $('mod-respuesta')
};

const estadoDoS = {
  activo: false,
  abortadores: new Set(),
  resultados: [],
  iniciadoEn: 0
};

const tokensDePrueba = {};

// ---------- Utilidades ----------
function escapar(texto) {
  return String(texto ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function registrar(mensaje) {
  const hora = new Date().toLocaleTimeString('es-CO', { hour12: false });
  ui.log.textContent = `[${hora}] ${mensaje}\n${ui.log.textContent}`;
}

function objetivoBase() {
  const valor = ui.urlBase.value.trim().replace(/\/+$/, '');
  let url;
  try {
    url = new URL(valor);
  } catch {
    throw new Error('La URL base no es válida.');
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new Error('Sólo se permiten objetivos http/https.');
  }
  const host = url.hostname.toLowerCase();
  const esLocal = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  if (!esLocal && !ui.permitirRemoto.checked) {
    throw new Error('Objetivo externo bloqueado. Marca la casilla de autorización si es tu propio servidor.');
  }
  return url.origin;
}

function claveDemo() {
  return ui.demoKey.value.trim();
}

async function peticion(ruta, { metodo = 'GET', cuerpo, demo = false, senal, headers } = {}) {
  const cabeceras = new Headers(headers || {});
  if (cuerpo !== undefined) cabeceras.set('Content-Type', 'application/json');
  if (demo) cabeceras.set('X-Demo-Key', claveDemo());

  const respuesta = await fetch(`${objetivoBase()}${ruta}`, {
    method: metodo,
    headers: cabeceras,
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    signal: senal,
    cache: 'no-store'
  });
  return respuesta;
}

function oculto(producto) {
  return Number(producto.oculto) === 1 || producto.oculto === true;
}

function mostrarMetrica(contenedor, elementos) {
  contenedor.innerHTML = elementos.map(({ etiqueta, valor, destacada }) => `
    <div class="metrica${destacada ? ' destacada' : ''}">
      <span>${escapar(etiqueta)}</span><strong>${escapar(valor)}</strong>
    </div>`).join('');
}

function mostrarError(contenedor, error) {
  contenedor.innerHTML = '';
  registrar(`ERROR: ${error.message}`);
}

// ---------- Configuración y conexión ----------
async function verificarConexion() {
  try {
    ui.api.textContent = 'Verificando...';
    const respuesta = await peticion('/api');
    if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
    const datos = await respuesta.json();
    ui.api.textContent = `Conectado: ${datos.modo_base_datos}`;
    ui.api.className = 'badge badge-bueno';
    registrar(`Objetivo verificado: ${objetivoBase()} - modo ${datos.modo_base_datos}`);
  } catch (error) {
    ui.api.textContent = 'Sin conexion';
    ui.api.className = 'badge badge-peligro';
    registrar(`No se pudo verificar el objetivo: ${error.message}`);
  }
}

function actualizarEstadoRed() {
  ui.red.textContent = navigator.onLine ? 'En linea' : 'Sin red';
  ui.red.className = `estado-chip ${navigator.onLine ? 'en-linea' : 'sin-red'}`;
}

// ---------- Pestañas ----------
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => {
      t.classList.remove('activo');
      t.setAttribute('aria-selected', 'false');
    });
    document.querySelectorAll('.tab-panel').forEach(panel => {
      panel.classList.remove('activo');
      panel.hidden = true;
    });
    tab.classList.add('activo');
    tab.setAttribute('aria-selected', 'true');
    const panel = $(`tab-${tab.dataset.tab}`);
    panel.classList.add('activo');
    panel.hidden = false;
  });
});

// ---------- CASO SQLi ----------
async function ejecutarBusqueda(payload, esAtaque) {
  try {
    registrar(`${esAtaque ? 'SQLi' : 'Búsqueda legítima'} → ${payload}`);
    const inicio = performance.now();
    const respuesta = await peticion(
      `/api/productos/buscar?busqueda=${encodeURIComponent(payload)}`
    );
    const latencia = performance.now() - inicio;
    if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);

    const datos = await respuesta.json();
    const productos = datos.productos || [];
    const filtrados = productos.filter(oculto);

    ui.sqliQuery.textContent = datos.consulta_ejecutada || '—';
    mostrarMetrica(ui.sqliMetricas, [
      { etiqueta: 'Resultados', valor: datos.total_resultados ?? productos.length },
      { etiqueta: 'Registros ocultos', valor: filtrados.length, destacada: filtrados.length > 0 },
      { etiqueta: 'Latencia', valor: `${latencia.toFixed(1)} ms` }
    ]);

    ui.sqliProductos.innerHTML = productos.map(producto => `
      <div class="producto${oculto(producto) ? ' oculto' : ''}">
        <span>${oculto(producto) ? '<strong>[OCULTO]</strong> ' : ''}${escapar(producto.nombre)}</span>
        <small>$${Number(producto.precio ?? 0).toFixed(2)} · oculto=${escapar(producto.oculto)}</small>
      </div>`).join('') || '<p>Sin resultados.</p>';

    if (esAtaque) {
      const exito = filtrados.length > 0;
      ui.sqliVeredicto.className = `veredicto ${exito ? 'exito' : ''}`;
      ui.sqliVeredicto.textContent = exito
        ? `Vulnerabilidad demostrada: ${filtrados.length} registros confidenciales extraídos.`
        : 'No se extrajeron registros ocultos; revisa la carga útil o la base de datos.';
      registrar(`SQLi ${exito ? 'exitoso' : 'sin resultado'}: ${filtrados.length} ocultos de ${productos.length}`);
    } else {
      ui.sqliVeredicto.className = 'veredicto ok';
      ui.sqliVeredicto.textContent = 'Búsqueda legítima: sólo se muestran productos públicos.';
    }
  } catch (error) {
    ui.sqliVeredicto.className = 'veredicto';
    ui.sqliVeredicto.textContent = `Error: ${error.message}`;
    mostrarError(ui.sqliMetricas, error);
  }
}

$('btn-buscar-legitima').addEventListener('click', () => ejecutarBusqueda('iPhone', false));
$('btn-sqli').addEventListener('click', () => ejecutarBusqueda(ui.sqliPayload.value, true));

// Bypass de login por SQLi
const btnLoginSqli = $('btn-login-sqli');
if (btnLoginSqli) {
  btnLoginSqli.addEventListener('click', async () => {
    const inputCorreo = $('sqli-login-correo');
    const inputPass = $('sqli-login-password');
    const salida = $('sqli-login-resultado');
    const correo = inputCorreo ? inputCorreo.value.trim() : '';
    const password = inputPass ? inputPass.value : '';

    try {
      registrar(`Login SQLi → ${correo}`);
      salida.textContent = 'Enviando petición a /api/auth/login…';
      const res = await peticion('/api/auth/login', {
        metodo: 'POST',
        cuerpo: { correo, password }
      });
      const datos = await res.json();
      salida.textContent = JSON.stringify(datos, null, 2);

      if (datos.bypass_sqli) {
        registrar(`[ALERTA SQLi] Bypass concedido como ${datos.usuario?.nombre} (${datos.usuario?.rol})`);
      } else if (datos.exito) {
        registrar(`[INFO] Login Legítimo: ${datos.usuario?.nombre} (${datos.usuario?.rol})`);
      } else {
        registrar(`[AVISO] Login Denegado: ${datos.mensaje || datos.error}`);
      }
    } catch (err) {
      salida.textContent = `Error: ${err.message}`;
      registrar(`ERROR Login: ${err.message}`);
    }
  });
}

const btnLoginLegitimoAdmin = $('btn-login-legitimo-admin');
if (btnLoginLegitimoAdmin) {
  btnLoginLegitimoAdmin.addEventListener('click', () => {
    const inputCorreo = $('sqli-login-correo');
    const inputPass = $('sqli-login-password');
    if (inputCorreo) inputCorreo.value = 'admin@techloop.com';
    if (inputPass) inputPass.value = 'AdminPassword2026!';
    if (btnLoginSqli) btnLoginSqli.click();
  });
}

const btnLoginLegitimoUser = $('btn-login-legitimo-user');
if (btnLoginLegitimoUser) {
  btnLoginLegitimoUser.addEventListener('click', () => {
    const inputCorreo = $('sqli-login-correo');
    const inputPass = $('sqli-login-password');
    if (inputCorreo) inputCorreo.value = 'rodrigo@techloop.com';
    if (inputPass) inputPass.value = 'UserPassword2026!';
    if (btnLoginSqli) btnLoginSqli.click();
  });
}

// ---------- CASO DoS ----------
function numerosDoS() {
  const peticiones = Math.min(5000, Math.max(1, Number(ui.dosPeticiones.value) || 300));
  const hilos = Math.min(50, Math.max(1, Number(ui.dosHilos.value) || 20));
  const duracion = Math.min(60, Math.max(1, Number(ui.dosDuracion.value) || 60));
  return { peticiones, hilos, duracion };
}

function actualizarProgreso(completadas, total) {
  const porcentaje = Math.min(100, (completadas / total) * 100);
  ui.dosBarra.style.width = `${porcentaje}%`;
}

function resumenDoS(resultados, inicio) {
  if (!resultados.length) return [];
  const latencias = resultados.map(r => r.ms);
  const exitosas = resultados.filter(r => r.status === 200).length;
  const maximos = Math.max(...latencias);
  return [
    { etiqueta: 'Peticiones', valor: resultados.length },
    { etiqueta: 'HTTP 200', valor: exitosas },
    { etiqueta: 'Errores', valor: resultados.length - exitosas, destacada: resultados.length > exitosas },
    { etiqueta: 'Latencia mín.', valor: `${Math.min(...latencias).toFixed(0)} ms` },
    { etiqueta: 'Latencia prom.', valor: `${(latencias.reduce((a, b) => a + b, 0) / latencias.length).toFixed(0)} ms` },
    { etiqueta: 'Latencia máx.', valor: `${maximos.toFixed(0)} ms`, destacada: maximos >= 5000 },
    { etiqueta: 'Duración', valor: `${((Date.now() - inicio) / 1000).toFixed(1)} s` }
  ];
}

function dibujarGrafica(resultados) {
  const lienzo = ui.dosGrafica;
  const ctx = lienzo.getContext('2d');
  const ancho = lienzo.width;
  const alto = lienzo.height;
  ctx.clearRect(0, 0, ancho, alto);
  ctx.fillStyle = '#020402';
  ctx.fillRect(0, 0, ancho, alto);

  if (!resultados.length) return;

  const muestreo = resultados.filter((_, indice) =>
    indice % Math.max(1, Math.ceil(resultados.length / 120)) === 0
  );
  const escala = Math.max(6000, ...resultados.map(r => r.ms)) * 1.05;
  const altoUtil = alto - 20;

  ctx.strokeStyle = '#132213';
  ctx.fillStyle = '#455E45';
  ctx.font = '11px "JetBrains Mono", monospace';
  for (let i = 1; i <= 4; i++) {
    const y = alto - (altoUtil * i / 4);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(ancho, y);
    ctx.stroke();
    ctx.fillText(`${Math.round(escala * i / 4)}ms`, 5, y - 4);
  }

  const anchoBarra = ancho / muestreo.length;
  muestreo.forEach((muestra, indice) => {
    const alturaBarra = (muestra.ms / escala) * altoUtil;
    ctx.fillStyle = muestra.ms >= 5000 ? '#00E676' : '#1F401F';
    ctx.fillRect(indice * anchoBarra, alto - alturaBarra, Math.max(1, anchoBarra - 1), alturaBarra);
  });

  const yUmbral = alto - (5000 / escala) * altoUtil;
  ctx.strokeStyle = '#00E676';
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(0, yUmbral);
  ctx.lineTo(ancho, yUmbral);
  ctx.stroke();
  ctx.setLineDash([]);
}

async function iniciarDoS() {
  if (estadoDoS.activo) return;
  let base;
  try {
    base = objetivoBase();
  } catch (error) {
    registrar(`DoS abortado: ${error.message}`);
    return;
  }

  const { peticiones, hilos, duracion } = numerosDoS();
  estadoDoS.activo = true;
  estadoDoS.resultados = [];
  estadoDoS.iniciadoEn = Date.now();
  estadoDoS.abortadores.clear();
  ui.dosIniciar.disabled = true;
  ui.dosDetener.disabled = false;
  ui.dosBarra.style.width = '0%';
  ui.dosEstado.textContent = `Enviando ${peticiones} peticiones con ${hilos} hilos…`;
  registrar(`DoS iniciado contra ${base}/api/productos · ${peticiones} peticiones · ${hilos} hilos · ${duracion}s máx.`);

  let siguiente = 0;
  let completadas = 0;
  const limite = Date.now() + duracion * 1000;

  async function trabajador() {
    while (estadoDoS.activo && Date.now() < limite && siguiente < peticiones) {
      const numero = ++siguiente;
      const controlador = new AbortController();
      estadoDoS.abortadores.add(controlador);
      const temporizador = setTimeout(() => controlador.abort(), 10000);
      const inicioPeticion = performance.now();
      let estado = 'ERR';

      try {
        const respuesta = await fetch(`${base}/api/productos`, {
          signal: controlador.signal,
          cache: 'no-store'
        });
        estado = respuesta.status;
        await respuesta.arrayBuffer();
      } catch {
        estado = 'ERR';
      } finally {
        clearTimeout(temporizador);
        estadoDoS.abortadores.delete(controlador);
      }

      estadoDoS.resultados.push({
        numero,
        ms: performance.now() - inicioPeticion,
        status: estado
      });
      completadas++;
      if (completadas % 10 === 0 || completadas === peticiones) {
        actualizarProgreso(completadas, peticiones);
      }
    }
  }

  await Promise.all(Array.from({ length: hilos }, trabajador));

  estadoDoS.activo = false;
  ui.dosIniciar.disabled = false;
  ui.dosDetener.disabled = true;
  mostrarMetrica(ui.dosMetricas, resumenDoS(estadoDoS.resultados, estadoDoS.iniciadoEn));
  dibujarGrafica(estadoDoS.resultados);
  const max = Math.max(0, ...estadoDoS.resultados.map(r => r.ms));
  ui.dosEstado.textContent = `Finalizado: ${estadoDoS.resultados.length} peticiones · latencia máx. ${max.toFixed(0)} ms`;
  registrar(`DoS finalizado · ${estadoDoS.resultados.length} peticiones · máx ${max.toFixed(0)} ms`);
}

function detenerDoS() {
  estadoDoS.activo = false;
  estadoDoS.abortadores.forEach(controlador => controlador.abort());
  ui.dosEstado.textContent = 'Detenido por el usuario.';
  registrar('DoS detenido manualmente.');
}

async function reiniciarMetricas() {
  try {
    const respuesta = await peticion('/api/admin/reiniciar-metricas', { metodo: 'POST', demo: true });
    if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
    registrar('Contador de peticiones del servidor reiniciado.');
  } catch (error) {
    registrar(`No se pudo reiniciar métricas: ${error.message}`);
  }
}

function exportarCSV() {
  if (!estadoDoS.resultados.length) {
    registrar('No hay resultados de DoS para exportar.');
    return;
  }
  const filas = ['numero,latencia_ms,status', ...estadoDoS.resultados.map(r =>
    `${r.numero},${r.ms.toFixed(2)},${r.status}`)];
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(new Blob([filas.join('\n')], { type: 'text/csv' }));
  enlace.download = 'techloop_evidencia_dos.csv';
  enlace.click();
  URL.revokeObjectURL(enlace.href);
  registrar('Evidencia CSV exportada.');
}

ui.dosIniciar.addEventListener('click', iniciarDoS);
ui.dosDetener.addEventListener('click', detenerDoS);
ui.dosReiniciar.addEventListener('click', reiniciarMetricas);
ui.dosExportar.addEventListener('click', exportarCSV);
dibujarGrafica([]);

// ---------- CASO JWT ----------
function enmascarar(token) {
  if (!token) return '—';
  return `${token.slice(0, 18)}…${token.slice(-10)} (${token.length} caracteres)`;
}

async function obtenerToken(tipo) {
  const respuesta = await peticion('/api/auth/generar-token-prueba', {
    metodo: 'POST',
    demo: true,
    cuerpo: { tipo_usuario: tipo }
  });
  if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status} al generar token ${tipo}`);
  const datos = await respuesta.json();
  tokensDePrueba[tipo] = datos.token;
  return datos.token;
}

async function ejecutarEscenariosAuth() {
  try {
    ui.authResultados.innerHTML = '<tr><td colspan="5" class="vacio">Generando tokens y ejecutando escenarios…</td></tr>';
    const admin = await obtenerToken('admin');
    const regular = await obtenerToken('regular');
    const expirado = await obtenerToken('expirado');
    const alterado = admin.slice(0, -1) + (admin.at(-1) === 'A' ? 'B' : 'A');
    ui.authToken.textContent = `Token admin: ${enmascarar(admin)}`;
    registrar('Tokens de prueba obtenidos (admin, regular, expirado).');

    const cuerpo = {
      id_producto: Number(ui.modId.value) || 1,
      nuevo_nombre: ui.modNombre.value,
      nuevo_precio: Number(ui.modPrecio.value)
    };
    const escenarios = [
      ['A', 'Token de administrador válido', 200, { Authorization: `Bearer ${admin}` }],
      ['B', 'Sin token', 401, {}],
      ['C', 'Firma alterada', 401, { Authorization: `Bearer ${alterado}` }],
      ['D', 'Token expirado', 401, { Authorization: `Bearer ${expirado}` }],
      ['E', 'Usuario regular sin permisos', 403, { Authorization: `Bearer ${regular}` }]
    ];

    let correctos = 0;
    const filas = [];
    for (const [letra, descripcion, esperado, cabeceras] of escenarios) {
      let obtenido = 'ERR';
      try {
        const respuesta = await peticion('/api/productos/modificar', {
          metodo: 'POST',
          cuerpo,
          headers: cabeceras
        });
        obtenido = respuesta.status;
      } catch (error) {
        obtenido = `ERR: ${error.message}`;
      }
      const paso = obtenido === esperado;
      if (paso) correctos++;
      filas.push(`<tr>
        <td>${letra}</td>
        <td>${escapar(descripcion)}</td>
        <td>${esperado}</td>
        <td>${escapar(obtenido)}</td>
        <td class="${paso ? 'paso-ok' : 'paso-fallo'}">${paso ? 'PASS' : 'FAIL'}</td>
      </tr>`);
      registrar(`Escenario ${letra}: esperado ${esperado}, obtenido ${obtenido} → ${paso ? 'PASS' : 'FAIL'}`);
    }
    ui.authResultados.innerHTML = filas.join('');
    registrar(`PR-AUTH-01: ${correctos}/5 escenarios correctos.`);
  } catch (error) {
    ui.authResultados.innerHTML = `<tr><td colspan="5" class="vacio">${escapar(error.message)}</td></tr>`;
    registrar(`PR-AUTH-01 falló: ${error.message}`);
  }
}

async function modificarProducto() {
  try {
    let token = tokensDePrueba.admin;
    if (!token) token = await obtenerToken('admin');
    const respuesta = await peticion('/api/productos/modificar', {
      metodo: 'POST',
      cuerpo: {
        id_producto: Number(ui.modId.value),
        nuevo_nombre: ui.modNombre.value,
        nuevo_precio: Number(ui.modPrecio.value)
      },
      headers: { Authorization: `Bearer ${token}` }
    });
    const datos = await respuesta.json();
    ui.modRespuesta.textContent = `HTTP ${respuesta.status}\n${JSON.stringify(datos, null, 2)}`;
    registrar(`Modificación con token admin → HTTP ${respuesta.status}`);
  } catch (error) {
    ui.modRespuesta.textContent = `Error: ${error.message}`;
    registrar(`Modificación fallida: ${error.message}`);
  }
}

$('btn-auth-admin').addEventListener('click', async () => {
  try {
    const token = await obtenerToken('admin');
    ui.authToken.textContent = `Token admin: ${enmascarar(token)}`;
  } catch (error) {
    ui.authToken.textContent = `Error: ${error.message}`;
    registrar(`No se pudo obtener token: ${error.message}`);
  }
});
$('btn-auth-todos').addEventListener('click', ejecutarEscenariosAuth);
$('btn-modificar').addEventListener('click', modificarProducto);

// ---------- Visibilidad de contraseña (Ojito) ----------
const btnToggleDemoKey = $('btn-toggle-demo-key');
if (btnToggleDemoKey) {
  btnToggleDemoKey.addEventListener('click', () => {
    const input = $('demo-key');
    const ojoAbierto = $('icono-ojo-abierto');
    const ojoCerrado = $('icono-ojo-cerrado');
    if (!input) return;
    if (input.type === 'password') {
      input.type = 'text';
      if (ojoAbierto) ojoAbierto.style.display = 'none';
      if (ojoCerrado) ojoCerrado.style.display = 'block';
    } else {
      input.type = 'password';
      if (ojoAbierto) ojoAbierto.style.display = 'block';
      if (ojoCerrado) ojoCerrado.style.display = 'none';
    }
  });
}

// ---------- Eventos generales ----------
$('btn-verificar').addEventListener('click', verificarConexion);
$('btn-limpiar-log').addEventListener('click', () => {
  ui.log.textContent = 'Consola limpia.';
});

['online', 'offline'].forEach(evento => {
  window.addEventListener(evento, () => {
    actualizarEstadoRed();
    registrar(evento === 'online' ? 'Conexión de red restablecida.' : 'Sin conexión: la interfaz sigue disponible sin red.');
  });
});

// ---------- PWA ----------
let eventoInstalacion = null;

window.addEventListener('beforeinstallprompt', (evento) => {
  evento.preventDefault();
  eventoInstalacion = evento;
  ui.instalar.hidden = false;
});

ui.instalar.addEventListener('click', async () => {
  if (!eventoInstalacion) return;
  eventoInstalacion.prompt();
  await eventoInstalacion.userChoice;
  eventoInstalacion = null;
  ui.instalar.hidden = true;
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' })
      .then(() => registrar('Service worker registrado: la PWA funciona sin conexión.'))
      .catch(error => registrar(`Service worker no disponible: ${error.message}`));
  });
}

actualizarEstadoRed();
registrar('Attack Console listo. Verifica el objetivo para comenzar.');
