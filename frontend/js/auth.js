// ====================================================================
// Interfaz de Autenticación de la Tienda TechLoop
// Soporta autenticación nativa por correo/contraseña (vulnerable a SQLi)
// y proveedor Google / Firebase.
// ====================================================================

import { auth, googleProvider } from "./firebase-config.js";
import { signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/9.22.2/firebase-auth.js";

const CLAVE_STORAGE_TOKEN = 'techloop_jwt_token';
const CLAVE_STORAGE_USUARIO = 'techloop_usuario';

// Retorna el usuario local almacenado
export function obtenerUsuarioActual() {
  try {
    const raw = localStorage.getItem(CLAVE_STORAGE_USUARIO);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

// Retorna el token JWT almacenado
export function obtenerTokenActual() {
  return localStorage.getItem(CLAVE_STORAGE_TOKEN) || null;
}

export function guardarSesionLocal(usuario, token) {
  localStorage.setItem(CLAVE_STORAGE_USUARIO, JSON.stringify(usuario));
  localStorage.setItem(CLAVE_STORAGE_TOKEN, token);
  window.dispatchEvent(new CustomEvent('techloop:auth-change', { detail: usuario }));
}

export function limpiarSesionLocal() {
  localStorage.removeItem(CLAVE_STORAGE_USUARIO);
  localStorage.removeItem(CLAVE_STORAGE_TOKEN);
  window.dispatchEvent(new CustomEvent('techloop:auth-change', { detail: null }));
}

export function loginWithGoogle() {
  return signInWithPopup(auth, googleProvider).catch(error => {
    console.error('Error en login con Google:', error);
    alert('No se pudo conectar con Firebase Google Auth: ' + error.message);
  });
}

export function logout() {
  limpiarSesionLocal();
  return signOut(auth).catch(error =>
    console.error('Error al cerrar sesión de Firebase:', error)
  ).finally(() => {
    actualizarVistaUsuario(null);
  });
}

// Renderiza los elementos del usuario en el navbar
function actualizarVistaUsuario(usuario) {
  const contenedor = document.getElementById('user-section');
  if (!contenedor) return;

  contenedor.replaceChildren();

  if (!usuario) {
    const boton = document.createElement('button');
    boton.id = 'login-btn';
    boton.className = 'login-btn';
    boton.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;margin-right:6px;"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>Iniciar Sesión';
    boton.addEventListener('click', abrirModalLogin);
    contenedor.appendChild(boton);
    return;
  }

  const avatar = document.createElement('div');
  avatar.className = 'user-avatar';
  if (usuario.photoURL) {
    const imagen = document.createElement('img');
    imagen.src = usuario.photoURL;
    imagen.alt = 'Perfil';
    avatar.appendChild(imagen);
  } else {
    avatar.textContent = (usuario.nombre || usuario.displayName || usuario.email || 'U').charAt(0).toUpperCase();
  }

  const nombreWrapper = document.createElement('div');
  nombreWrapper.className = 'user-info-wrapper';

  const nombre = document.createElement('span');
  nombre.className = 'user-name';
  nombre.textContent = usuario.nombre || usuario.displayName || usuario.email || 'Usuario';
  nombreWrapper.appendChild(nombre);

  if (usuario.rol) {
    const badgeRol = document.createElement('span');
    badgeRol.className = usuario.rol === 'admin' ? 'user-role-badge role-admin' : 'user-role-badge role-client';
    badgeRol.textContent = usuario.rol.toUpperCase();
    nombreWrapper.appendChild(badgeRol);
  }

  const botonSalir = document.createElement('button');
  botonSalir.id = 'logout-btn';
  botonSalir.className = 'logout-btn';
  botonSalir.textContent = 'Cerrar Sesión';
  botonSalir.addEventListener('click', logout);

  contenedor.append(avatar, nombreWrapper, botonSalir);
}

// Control del Modal de Login
export function abrirModalLogin() {
  const modal = document.getElementById('login-modal');
  if (!modal) return;
  modal.hidden = false;
  const inputEmail = document.getElementById('login-email');
  if (inputEmail) inputEmail.focus();
}

export function cerrarModalLogin() {
  const modal = document.getElementById('login-modal');
  if (!modal) return;
  modal.hidden = true;
  const alerta = document.getElementById('login-alert');
  if (alerta) {
    alerta.hidden = true;
    alerta.className = 'login-alert';
    alerta.replaceChildren();
  }
}

// Configura los eventos del formulario y botones del modal
function configurarModal() {
  const modal = document.getElementById('login-modal');
  if (!modal) return;

  const btnCerrar = document.getElementById('btn-cerrar-modal');
  if (btnCerrar) {
    btnCerrar.addEventListener('click', cerrarModalLogin);
  }

  modal.addEventListener('click', (evento) => {
    if (evento.target === modal) {
      cerrarModalLogin();
    }
  });

  const btnGoogle = document.getElementById('btn-login-google');
  if (btnGoogle) {
    btnGoogle.addEventListener('click', async () => {
      try {
        await loginWithGoogle();
        cerrarModalLogin();
      } catch (e) {
        console.error(e);
      }
    });
  }

  // Control de pestañas: Iniciar Sesión vs Crear Cuenta
  const tabLogin = document.getElementById('tab-login');
  const tabRegistro = document.getElementById('tab-registro');
  const formLogin = document.getElementById('form-login');
  const formRegistro = document.getElementById('form-registro');
  const modalTitle = document.getElementById('auth-modal-title');
  const modalSubtitle = document.getElementById('auth-modal-subtitle');
  const switchToRegistro = document.getElementById('switch-to-registro');
  const switchToLogin = document.getElementById('switch-to-login');
  const alerta = document.getElementById('login-alert');

  function activarModoLogin() {
    if (tabLogin) tabLogin.classList.add('active');
    if (tabRegistro) tabRegistro.classList.remove('active');
    if (formLogin) formLogin.hidden = false;
    if (formRegistro) formRegistro.hidden = true;
    if (modalTitle) modalTitle.textContent = 'Iniciar Sesión';
    if (modalSubtitle) modalSubtitle.textContent = 'Accede a tu cuenta de TechLoop';
    if (alerta) alerta.hidden = true;
  }

  function activarModoRegistro() {
    if (tabRegistro) tabRegistro.classList.add('active');
    if (tabLogin) tabLogin.classList.remove('active');
    if (formRegistro) formRegistro.hidden = false;
    if (formLogin) formLogin.hidden = true;
    if (modalTitle) modalTitle.textContent = 'Crear Cuenta';
    if (modalSubtitle) modalSubtitle.textContent = 'Únete al mercado de electrónica circular';
    if (alerta) alerta.hidden = true;
  }

  if (tabLogin) tabLogin.addEventListener('click', activarModoLogin);
  if (tabRegistro) tabRegistro.addEventListener('click', activarModoRegistro);
  if (switchToRegistro) switchToRegistro.addEventListener('click', activarModoRegistro);
  if (switchToLogin) switchToLogin.addEventListener('click', activarModoLogin);

  const inputEmail = document.getElementById('login-email');
  const inputPass = document.getElementById('login-password');

  if (formLogin) {
    formLogin.addEventListener('submit', async (evento) => {
      evento.preventDefault();
      const correo = inputEmail ? inputEmail.value.trim() : '';
      const password = inputPass ? inputPass.value : '';

      if (!correo) {
        mostrarAlerta('Por favor ingresa tu correo electrónico.', 'danger');
        return;
      }

      mostrarAlerta('Verificando credenciales...', 'info');

      try {
        const endpointLogin = (location.protocol === 'http:' || location.protocol === 'https:') && location.port === '3000'
          ? '/api/auth/login'
          : 'http://localhost:3000/api/auth/login';

        const respuesta = await fetch(endpointLogin, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ correo, password })
        });

        const texto = await respuesta.text();
        let datos = {};
        try {
          datos = texto ? JSON.parse(texto) : {};
        } catch {
          throw new Error(`El servidor backend respondió sin formato JSON (HTTP ${respuesta.status}).`);
        }

        if (!respuesta.ok || !datos.exito) {
          mostrarAlerta(datos.mensaje || datos.error || 'Credenciales inválidas.', 'danger');
          return;
        }

        // Éxito: guardar sesión local
        guardarSesionLocal(datos.usuario, datos.token);
        mostrarAlerta(`Bienvenido, ${datos.usuario.nombre}`, 'success');

        setTimeout(() => {
          actualizarVistaUsuario(datos.usuario);
          cerrarModalLogin();
        }, 900);

      } catch (errorRed) {
        mostrarAlerta(`Error de conexión con el backend: ${errorRed.message}`, 'danger');
      }
    });
  }

  // Manejo de Registro (Crear Cuenta)
  const inputRegNombre = document.getElementById('registro-nombre');
  const inputRegEmail = document.getElementById('registro-email');
  const inputRegPass = document.getElementById('registro-password');
  const selectRegRol = document.getElementById('registro-rol');
  const inputRegCodigo = document.getElementById('registro-codigo-admin');
  const grupoCodigoAdmin = document.getElementById('grupo-codigo-admin');

  if (selectRegRol && grupoCodigoAdmin) {
    selectRegRol.addEventListener('change', () => {
      const esAdmin = selectRegRol.value === 'admin';
      grupoCodigoAdmin.hidden = !esAdmin;
      if (esAdmin && inputRegCodigo) {
        inputRegCodigo.focus();
      }
    });
  }

  if (formRegistro) {
    formRegistro.addEventListener('submit', async (evento) => {
      evento.preventDefault();
      const nombre = inputRegNombre ? inputRegNombre.value.trim() : '';
      const correo = inputRegEmail ? inputRegEmail.value.trim() : '';
      const password = inputRegPass ? inputRegPass.value : '';
      const rol = selectRegRol ? selectRegRol.value : 'cliente';
      const codigo_admin = inputRegCodigo ? inputRegCodigo.value.trim() : '';

      if (!nombre || !correo || !password) {
        mostrarAlerta('Por favor completa todos los campos del formulario.', 'danger');
        return;
      }

      if (password.length < 4) {
        mostrarAlerta('La contraseña debe tener al menos 4 caracteres.', 'danger');
        return;
      }

      if (rol === 'admin' && !codigo_admin) {
        mostrarAlerta('Debes ingresar el Sello / Clave de Seguridad para crear un Administrador.', 'danger');
        if (inputRegCodigo) inputRegCodigo.focus();
        return;
      }

      mostrarAlerta('Creando tu cuenta y cifrando credenciales...', 'info');

      try {
        const endpointRegistro = (location.protocol === 'http:' || location.protocol === 'https:') && location.port === '3000'
          ? '/api/auth/registro'
          : 'http://localhost:3000/api/auth/registro';

        const respuesta = await fetch(endpointRegistro, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nombre, correo, password, rol, codigo_admin })
        });

        const texto = await respuesta.text();
        let datos = {};
        try {
          datos = texto ? JSON.parse(texto) : {};
        } catch {
          throw new Error(`Error en respuesta del servidor (HTTP ${respuesta.status}).`);
        }

        if (!respuesta.ok || !datos.exito) {
          mostrarAlerta(datos.mensaje || datos.error || 'No se pudo crear la cuenta.', 'danger');
          return;
        }

        // Éxito: guardar sesión local iniciada
        guardarSesionLocal(datos.usuario, datos.token);
        mostrarAlerta(`Cuenta creada exitosamente. Bienvenido, ${datos.usuario.nombre} (${datos.usuario.rol.toUpperCase()}).`, 'success');

        setTimeout(() => {
          actualizarVistaUsuario(datos.usuario);
          cerrarModalLogin();
        }, 1100);

      } catch (errorRed) {
        mostrarAlerta(`Error al registrar cuenta: ${errorRed.message}`, 'danger');
      }
    });
  }

  function mostrarAlerta(mensaje, tipo) {
    if (!alerta) return;
    alerta.hidden = false;
    alerta.className = `login-alert alert-${tipo}`;
    alerta.textContent = mensaje;
  }
}

// Inicialización de la interfaz
export function inicializarInterfazAuth() {
  configurarModal();

  // Revisar si ya hay un usuario local guardado
  const usuarioLocal = obtenerUsuarioActual();
  if (usuarioLocal) {
    actualizarVistaUsuario(usuarioLocal);
  } else {
    // Si no hay local, revisar Firebase
    onAuthStateChanged(auth, usuarioFirebase => {
      if (usuarioFirebase && !obtenerUsuarioActual()) {
        const usuarioAdaptado = {
          nombre: usuarioFirebase.displayName || 'Usuario Google',
          email: usuarioFirebase.email,
          photoURL: usuarioFirebase.photoURL,
          rol: 'cliente'
        };
        actualizarVistaUsuario(usuarioAdaptado);
      } else if (!obtenerUsuarioActual()) {
        actualizarVistaUsuario(null);
      }
    });
  }
}
