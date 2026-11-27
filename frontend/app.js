// TechLoop - Lógica de la tienda (catálogo, filtros, búsqueda, carrito, vendedores y administración)
import { inicializarInterfazAuth, obtenerUsuarioActual, obtenerTokenActual } from './js/auth.js';

const userSection = document.getElementById('user-section');
const productsGrid = document.getElementById('products-grid');
const searchInput = document.getElementById('search-input');
const categoryPills = document.getElementById('category-pills');
const cityFilter = document.getElementById('city-filter');
const cartCount = document.getElementById('cart-count');

// La API está en el mismo origen cuando el servidor Express sirve el frontend.
const URL_API = `${location.origin}/api`;

let allProducts = [];
let selectedCategory = 'all';
let selectedCity = 'all';
let articulosCarrito = 0;
const carrito = []; // Almacena { id, nombre, precio, imagen, vendedor, vendedor_contacto, ciudad, cantidad }

// ---------- Utilidades seguras ----------
const escaparHTML = (valor) => String(valor ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#39;');

const urlSegura = (valor) => {
  const texto = String(valor || '');
  if (texto.startsWith('data:image/')) return texto;
  return /^https?:\/\//i.test(texto) || texto.startsWith('./') ? texto : '';
};

const imagenPorDefecto = 'https://images.unsplash.com/photo-1550009158-9ebf69173e03?w=400&h=300&fit=crop';

function crearDebounce(callback, esperaMs = 300) {
  let temporizador;
  return (...argumentos) => {
    clearTimeout(temporizador);
    temporizador = setTimeout(() => callback(...argumentos), esperaMs);
  };
}

// ---------- Autenticación ----------
inicializarInterfazAuth();

// ---------- Carrito ----------
function actualizarCarrito() {
  articulosCarrito = carrito.reduce((acc, it) => acc + it.cantidad, 0);
  if (!cartCount) return;
  cartCount.textContent = String(articulosCarrito);
  cartCount.classList.add('actualizado');
  setTimeout(() => cartCount.classList.remove('actualizado'), 300);
}

function renderizarModalCarrito() {
  const contenedor = document.getElementById('cart-items-container');
  const totalPriceElem = document.getElementById('cart-total-price');
  if (!contenedor) return;

  if (carrito.length === 0) {
    contenedor.innerHTML = `
      <div style="text-align:center;padding:2rem 1rem;color:var(--text-secondary);">
        <p style="font-size:1rem;margin-bottom:0.5rem;">Tu carrito está vacío.</p>
        <small>Agrega dispositivos del catálogo para visualizarlos aquí.</small>
      </div>`;
    if (totalPriceElem) totalPriceElem.textContent = '$0.00';
    return;
  }

  contenedor.replaceChildren();
  let total = 0;

  carrito.forEach(item => {
    total += item.precio * item.cantidad;
    const fila = document.createElement('div');
    fila.className = 'cart-item-row';
    fila.innerHTML = `
      <img src="${escaparHTML(item.imagen)}" alt="${escaparHTML(item.nombre)}" class="cart-item-img">
      <div class="cart-item-info">
        <h4 class="cart-item-title">${escaparHTML(item.nombre)}</h4>
        <div class="cart-item-price">$${Number(item.precio).toFixed(2)} x ${item.cantidad}</div>
        <div style="font-size:0.75rem;color:#888888;">Vendedor: <span style="color:#00E676;">${escaparHTML(item.vendedor || 'TechLoop')}</span></div>
      </div>
      <button type="button" class="cart-item-remove" data-id="${escaparHTML(item.id)}" title="Eliminar">&times;</button>
    `;

    fila.querySelector('.cart-item-remove').addEventListener('click', () => {
      const idx = carrito.findIndex(it => String(it.id) === String(item.id));
      if (idx !== -1) {
        carrito.splice(idx, 1);
        actualizarCarrito();
        renderizarModalCarrito();
      }
    });

    contenedor.appendChild(fila);
  });

  if (totalPriceElem) {
    totalPriceElem.textContent = `$${total.toFixed(2)}`;
  }
}

// ---------- Modal Contactar Vendedor ----------
const modalContact = document.getElementById('contact-modal');
const btnCerrarContact = document.getElementById('btn-cerrar-contact');
const formContactSeller = document.getElementById('form-contact-seller');
const contactAlert = document.getElementById('contact-alert');

function abrirModalContacto(producto) {
  if (!modalContact) return;
  const nombre = producto.name || producto.nombre || 'Dispositivo';
  const vendedor = producto.vendedor || 'TechLoop Marketplace';
  const contacto = producto.vendedor_contacto || '+52 55 1234 5678';
  const ciudad = producto.city || producto.ciudad || 'México';
  const precio = `$${Number(producto.price || producto.precio || 0).toFixed(2)}`;

  document.getElementById('contact-seller-name').textContent = vendedor;
  document.getElementById('contact-product-title').textContent = nombre;
  document.getElementById('contact-product-city').textContent = ciudad;
  document.getElementById('contact-product-price').textContent = precio;

  // Enlace WhatsApp
  const btnWa = document.getElementById('btn-whatsapp-seller');
  const numeroLimpio = contacto.replace(/[^0-9]/g, '');
  const textoWa = encodeURIComponent(`¡Hola ${vendedor}! Vi tu publicación de "${nombre}" (${precio}) en TechLoop y me interesa adquirirlo. ¿Sigue disponible?`);
  btnWa.href = `https://wa.me/${numeroLimpio || '525512345678'}?text=${textoWa}`;

  // Enlace Correo
  const btnMail = document.getElementById('btn-email-seller');
  const esCorreo = contacto.includes('@');
  const destinatario = esCorreo ? contacto : 'contacto@techloop.com';
  const asuntoMail = encodeURIComponent(`Interés en compra: ${nombre} - TechLoop`);
  const cuerpoMail = encodeURIComponent(`Hola ${vendedor},\n\nTe contacto desde TechLoop sobre tu equipo "${nombre}". Me gustaría coordinar el pago y la entrega en ${ciudad}.\n\nSaludos.`);
  btnMail.href = `mailto:${destinatario}?subject=${asuntoMail}&body=${cuerpoMail}`;

  // Mensaje por defecto en textarea
  const textareaMsg = document.getElementById('contact-msg');
  if (textareaMsg) {
    textareaMsg.value = `Hola ${vendedor}, me interesa adquirir tu "${nombre}" anunciado en ${precio}. ¿Podrías compartirme más detalles?`;
  }
  if (contactAlert) contactAlert.hidden = true;

  modalContact.hidden = false;
}

btnCerrarContact?.addEventListener('click', () => {
  if (modalContact) modalContact.hidden = true;
});

formContactSeller?.addEventListener('submit', (e) => {
  e.preventDefault();
  if (contactAlert) {
    contactAlert.hidden = false;
    contactAlert.className = 'login-alert exito';
    contactAlert.innerHTML = `Mensaje enviado al vendedor por el chat seguro de TechLoop. También puedes contactarlo directamente vía WhatsApp.`;
  }
  setTimeout(() => {
    if (modalContact) modalContact.hidden = true;
    if (contactAlert) contactAlert.hidden = true;
  }, 2200);
});

// ---------- Acciones de Administrador ----------
async function toggleOcultarProducto(producto) {
  const token = obtenerTokenActual();
  const usuario = obtenerUsuarioActual();

  try {
    const res = await fetch(`${URL_API}/productos/ocultar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        'X-Admin-Role': usuario?.rol || 'admin'
      },
      body: JSON.stringify({ id_producto: producto.id })
    });
    if (res.ok) {
      const data = await res.json();
      producto.oculto = data.oculto;
    } else {
      producto.oculto = producto.oculto === 1 ? 0 : 1;
    }
  } catch {
    producto.oculto = producto.oculto === 1 ? 0 : 1;
  }
  filterProducts();
}

async function eliminarProducto(producto) {
  const nombre = producto.nombre || producto.name || 'Dispositivo';
  const confirmar = confirm(`¿Estás seguro de que deseas eliminar permanentemente "${nombre}" del catálogo?\n\nEsta acción solo la pueden realizar administradores.`);
  if (!confirmar) return;

  const token = obtenerTokenActual();
  const usuario = obtenerUsuarioActual();

  try {
    await fetch(`${URL_API}/productos/eliminar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        'X-Admin-Role': usuario?.rol || 'admin'
      },
      body: JSON.stringify({ id_producto: producto.id })
    });
  } catch {}

  const idx = allProducts.findIndex(p => p.id === producto.id);
  if (idx !== -1) {
    allProducts.splice(idx, 1);
  }
  filterProducts();
}

// ---------- Renderizado de Productos ----------
const obtenerInsignia = (producto) => {
  if (producto.oculto === 1) {
    return '<span class="badge" style="background:#78350f;color:#fbbf24;font-weight:bold;border:1px solid #d97706;">OCULTO (SOLO ADMIN)</span>';
  }
  if (producto.badge === 'new') return '<span class="badge badge-new">Nuevo</span>';
  if (producto.badge === 'refurbished') return '<span class="badge badge-refurbished">Reacondicionado</span>';
  return '';
};

function renderProducts(lista) {
  if (!productsGrid) return;

  const usuarioActual = obtenerUsuarioActual();
  const esAdmin = usuarioActual?.rol === 'admin';

  // Si no es admin, ocultar los productos con oculto === 1 (a menos que vengan explícitos por SQLi)
  const productosAMostrar = esAdmin
    ? lista
    : lista.filter(p => p.oculto === 0 || p.reveladoPorSqli);

  if (productosAMostrar.length === 0) {
    productsGrid.innerHTML = `
      <div class="mensaje-vacio">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="1.5" style="margin-bottom:1rem;"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
        <h3 style="font-size:1.5rem;margin-bottom:.5rem;">No se encontraron productos</h3>
        <p>Intenta ajustar los filtros de búsqueda</p>
      </div>`;
    return;
  }

  productsGrid.replaceChildren();

  productosAMostrar.forEach(producto => {
    const nombre = producto.name || producto.nombre || 'Producto';
    const vendedor = producto.vendedor || 'TechLoop Market';
    const ciudad = producto.city || producto.ciudad || 'México';
    const tarjeta = document.createElement('div');
    tarjeta.className = 'product-card';
    if (producto.oculto === 1) {
      tarjeta.style.border = '1px dashed #d97706';
      tarjeta.style.background = '#0a0804';
    }

    tarjeta.innerHTML = `
      <div class="card-image">
        <img src="${escaparHTML(urlSegura(producto.image || producto.imagen) || imagenPorDefecto)}"
             alt="${escaparHTML(nombre)}" loading="lazy"
             onerror="this.onerror=null;this.src='${imagenPorDefecto}';">
        <div class="card-badges">
          ${obtenerInsignia(producto)}
          <span class="badge badge-refurbished">${escaparHTML(producto.condition || producto.condicion || 'Reacondicionado')}</span>
          ${producto.stock !== undefined ? `<span class="badge" style="background:#050505;color:#00E676;border:1px solid #1a2e1c;">Stock: ${escaparHTML(producto.stock)}</span>` : ''}
        </div>
      </div>
      <div class="card-content">
        <h3 class="card-title">${escaparHTML(nombre)}</h3>
        <p class="card-description">${escaparHTML(producto.description || producto.descripcion || '')}</p>
        
        <div class="card-seller">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#00E676" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
          <span>Vendedor: <strong>${escaparHTML(vendedor)}</strong></span>
        </div>

        <div class="card-footer">
          <span class="card-price">$${Number(producto.price || producto.precio || 0).toFixed(2)}</span>
          <span class="card-city"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:middle;margin-right:3px;"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>${escaparHTML(ciudad)}</span>
        </div>

        <div class="card-buttons-row">
          <button class="add-to-cart-btn" data-id="${escaparHTML(producto.id)}">Añadir al carrito</button>
          <button type="button" class="contact-seller-btn" title="Contactar al vendedor">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
            Contactar
          </button>
        </div>

        ${esAdmin ? `
          <div class="admin-card-bar">
            <button type="button" class="btn-admin-act btn-admin-ocultar ${producto.oculto === 1 ? 'is-hidden' : ''}">
              ${producto.oculto === 1 ? 'Desocultar' : 'Ocultar'}
            </button>
            <button type="button" class="btn-admin-act btn-admin-eliminar">
              Eliminar
            </button>
          </div>
        ` : ''}
      </div>`;

    // Botón Añadir al carrito
    tarjeta.querySelector('.add-to-cart-btn').addEventListener('click', (evento) => {
      const id = producto.id;
      const itemExistente = carrito.find(it => String(it.id) === String(id));
      if (itemExistente) {
        itemExistente.cantidad++;
      } else {
        carrito.push({
          id: producto.id,
          nombre: producto.name || producto.nombre || 'Producto',
          precio: Number(producto.price || producto.precio || 0),
          imagen: urlSegura(producto.image || producto.imagen) || imagenPorDefecto,
          vendedor: producto.vendedor || 'TechLoop Market',
          vendedor_contacto: producto.vendedor_contacto || '+52 55 1234 5678',
          ciudad: producto.city || producto.ciudad || 'México',
          cantidad: 1
        });
      }
      actualizarCarrito();
      const boton = evento.currentTarget;
      boton.textContent = 'Añadido';
      boton.classList.add('added');
      setTimeout(() => {
        boton.textContent = 'Añadir al carrito';
        boton.classList.remove('added');
      }, 1000);
    });

    // Botón Contactar Vendedor
    tarjeta.querySelector('.contact-seller-btn').addEventListener('click', () => {
      abrirModalContacto(producto);
    });

    // Botones de Admin si corresponde
    if (esAdmin) {
      tarjeta.querySelector('.btn-admin-ocultar')?.addEventListener('click', () => {
        toggleOcultarProducto(producto);
      });
      tarjeta.querySelector('.btn-admin-eliminar')?.addEventListener('click', () => {
        eliminarProducto(producto);
      });
    }

    productsGrid.appendChild(tarjeta);
  });
}

// ---------- Carga de datos ----------
async function cargarRespaldoLocal() {
  try {
    const respuesta = await fetch('./js/productos-demo.json');
    const datos = await respuesta.json();
    allProducts = datos;
  } catch {
    allProducts = [];
  }
  filterProducts();
}

async function cargarCatalogoBackend() {
  const usuario = obtenerUsuarioActual();
  const esAdmin = usuario?.rol === 'admin';
  const urlFinal = esAdmin ? `${URL_API}/productos?admin=1` : `${URL_API}/productos`;

  try {
    const respuesta = await fetch(urlFinal, {
      headers: esAdmin ? { 'X-Admin-Role': 'admin' } : {}
    });
    if (respuesta.ok) {
      const datosJson = await respuesta.json();
      if (datosJson.datos?.length > 0) {
        allProducts = datosJson.datos;
        filterProducts();
        return;
      }
    }
  } catch {
    console.log('Backend no disponible; usando catálogo local de respaldo.');
  }
  await cargarRespaldoLocal();
}

// Escuchar cambios de autenticación para activar controles de administrador
window.addEventListener('techloop:auth-change', () => {
  cargarCatalogoBackend();
});

// ---------- Filtros y búsqueda ----------
async function filterProducts() {
  const terminoBusqueda = (searchInput?.value || '').trim();
  let productosBase = allProducts;

  if (terminoBusqueda) {
    try {
      const respuesta = await fetch(
        `${URL_API}/productos/buscar?busqueda=${encodeURIComponent(terminoBusqueda)}`
      );
      if (respuesta.ok) {
        const datos = await respuesta.json();
        if (Array.isArray(datos.productos)) {
          datos.productos.forEach(p => { p.reveladoPorSqli = true; });
          productosBase = datos.productos;
        }
      }
    } catch {
      const termino = terminoBusqueda.toLowerCase();
      productosBase = allProducts.filter(producto =>
        (producto.nombre || producto.name || '').toLowerCase().includes(termino) ||
        (producto.descripcion || producto.description || '').toLowerCase().includes(termino)
      );
    }

    // Si es un payload explícito de inyección SQL (para la práctica de laboratorio), mostrar todos los resultados
    const esSqli = terminoBusqueda.includes("'") || terminoBusqueda.includes("--") || terminoBusqueda.toLowerCase().includes("or '1'='1");
    if (esSqli) {
      renderProducts(productosBase);
      return;
    }
  }

  let filtrados = productosBase;
  if (selectedCategory !== 'all') {
    filtrados = filtrados.filter(producto =>
      (producto.categoria || producto.category) === selectedCategory
    );
  }
  if (selectedCity !== 'all') {
    filtrados = filtrados.filter(producto =>
      (producto.ciudad || producto.city) === selectedCity
    );
  }
  renderProducts(filtrados);
}

searchInput?.addEventListener('input', crearDebounce(filterProducts));

categoryPills?.addEventListener('click', (evento) => {
  if (!evento.target.classList.contains('pill')) return;
  document.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
  evento.target.classList.add('active');
  selectedCategory = evento.target.dataset.category;
  filterProducts();
});

cityFilter?.addEventListener('change', (evento) => {
  selectedCity = evento.target.value;
  filterProducts();
});

actualizarCarrito();
cargarCatalogoBackend();

// ---------- Interacción de Carrito ----------
const btnCart = document.getElementById('btn-cart');
const modalCart = document.getElementById('cart-modal');
const btnCerrarCart = document.getElementById('btn-cerrar-cart');
const btnVaciarCarrito = document.getElementById('btn-vaciar-carrito');
const btnCheckout = document.getElementById('btn-checkout');
const cartAlert = document.getElementById('cart-alert');

btnCart?.addEventListener('click', () => {
  renderizarModalCarrito();
  if (modalCart) modalCart.hidden = false;
  if (cartAlert) cartAlert.hidden = true;
});

btnCerrarCart?.addEventListener('click', () => {
  if (modalCart) modalCart.hidden = true;
});

btnVaciarCarrito?.addEventListener('click', () => {
  carrito.length = 0;
  actualizarCarrito();
  renderizarModalCarrito();
});

btnCheckout?.addEventListener('click', () => {
  if (carrito.length === 0) {
    if (cartAlert) {
      cartAlert.hidden = false;
      cartAlert.className = 'login-alert';
      cartAlert.textContent = 'Agrega al menos un producto al carrito antes de confirmar la orden.';
    }
    return;
  }

  const itemsComprados = [...carrito];
  const total = itemsComprados.reduce((acc, it) => acc + it.precio * it.cantidad, 0);

  if (cartAlert) {
    cartAlert.hidden = false;
    cartAlert.className = 'login-alert exito';
    
    // Lista de vendedores para contactar tras compra
    const vendedoresList = itemsComprados.map(it => `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-top:0.4rem;padding:0.4rem;background:#050505;border:1px solid #1a2e1c;border-radius:6px;">
        <span style="font-size:0.8rem;color:#f8fafc;">${escaparHTML(it.nombre)} &bull; <strong style="color:#00E676;">${escaparHTML(it.vendedor || 'TechLoop')}</strong></span>
        <button type="button" class="contact-seller-btn contact-cart-item-btn" data-id="${escaparHTML(it.id)}" style="padding:0.25rem 0.5rem;font-size:0.75rem;">Contactar</button>
      </div>
    `).join('');

    cartAlert.innerHTML = `
      <div><strong>¡Orden confirmada!</strong> Folio #TL-ORD-2026-${Math.floor(1000 + Math.random() * 9000)}. Total: $${total.toFixed(2)}</div>
      <div style="margin-top:0.6rem;font-size:0.82rem;color:#a0a0a0;">Contacta a los vendedores para coordinar la entrega:</div>
      ${vendedoresList}
    `;

    cartAlert.querySelectorAll('.contact-cart-item-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const itemId = e.currentTarget.dataset.id;
        const itemObj = itemsComprados.find(it => String(it.id) === String(itemId));
        if (itemObj) {
          abrirModalContacto(itemObj);
        }
      });
    });
  }

  setTimeout(() => {
    carrito.length = 0;
    actualizarCarrito();
    renderizarModalCarrito();
  }, 1000);
});

// ---------- Dropdown de Categorías ----------
const btnCategorias = document.getElementById('btn-categorias');
const menuCategorias = document.getElementById('dropdown-menu-categorias');

btnCategorias?.addEventListener('click', (e) => {
  e.stopPropagation();
  menuCategorias?.classList.toggle('activo');
});

document.addEventListener('click', (e) => {
  if (!e.target.closest('.dropdown')) {
    menuCategorias?.classList.remove('activo');
  }
});

menuCategorias?.addEventListener('click', (e) => {
  const item = e.target.closest('.dropdown-item');
  if (!item) return;
  e.preventDefault();
  const cat = item.dataset.category;
  if (cat) {
    selectedCategory = cat;
    document.querySelectorAll('.pill').forEach(p => {
      p.classList.toggle('active', p.dataset.category === cat);
    });
    filterProducts();
    menuCategorias.classList.remove('activo');
    document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' });
  }
});

// ---------- Modal Vender ----------
const btnVender = document.getElementById('btn-vender');
const modalVender = document.getElementById('vender-modal');
const btnCerrarVender = document.getElementById('btn-cerrar-vender');
const formVender = document.getElementById('form-vender');
const venderAlert = document.getElementById('vender-alert');

const inputImagenFile = document.getElementById('vender-imagen-file');
const previewContainer = document.getElementById('vender-preview-container');
const previewImg = document.getElementById('vender-preview-img');
let imagenSubidaBase64 = '';

// Previsualización interactiva de imagen cargada
inputImagenFile?.addEventListener('change', (evento) => {
  const archivo = evento.target.files?.[0];
  if (!archivo) return;

  const lector = new FileReader();
  lector.onload = (eLector) => {
    imagenSubidaBase64 = eLector.target.result;
    if (previewImg && previewContainer) {
      previewImg.src = imagenSubidaBase64;
      previewContainer.style.display = 'block';
    }
  };
  lector.readAsDataURL(archivo);
});

btnVender?.addEventListener('click', () => {
  if (modalVender) modalVender.hidden = false;
  if (venderAlert) venderAlert.hidden = true;

  // Si hay usuario logueado, autocompletar su nombre de vendedor
  const usuarioActual = obtenerUsuarioActual();
  const inputVendedor = document.getElementById('vender-vendedor');
  if (inputVendedor && usuarioActual && !inputVendedor.value) {
    inputVendedor.value = usuarioActual.nombre || usuarioActual.displayName || '';
  }

  document.getElementById('vender-nombre')?.focus();
});

btnCerrarVender?.addEventListener('click', () => {
  if (modalVender) modalVender.hidden = true;
});

// Cerrar modales con clic en el fondo oscuro
[modalCart, modalVender, modalContact].forEach(m => {
  m?.addEventListener('click', (e) => {
    if (e.target === m) m.hidden = true;
  });
});

formVender?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const nombre = (document.getElementById('vender-nombre')?.value || '').trim();
  const categoria = document.getElementById('vender-categoria')?.value || 'laptop';
  const precio = Number(document.getElementById('vender-precio')?.value || 0);
  const ciudad = document.getElementById('vender-ciudad')?.value || 'Ciudad de México';
  const vendedor = (document.getElementById('vender-vendedor')?.value || '').trim() || 'Vendedor TechLoop';
  const vendedor_contacto = (document.getElementById('vender-contacto')?.value || '').trim() || '+52 55 1234 5678';
  const descripcion = (document.getElementById('vender-desc')?.value || '').trim();

  if (!nombre || !precio) {
    if (venderAlert) {
      venderAlert.hidden = false;
      venderAlert.className = 'login-alert error';
      venderAlert.textContent = 'Por favor completa el nombre y el precio del equipo.';
    }
    return;
  }

  const nuevoEquipo = {
    id: Date.now(),
    nombre,
    precio,
    categoria,
    ciudad,
    descripcion,
    condicion: 'Reacondicionado',
    badge: 'refurbished',
    stock: 1,
    oculto: 0,
    vendedor,
    vendedor_contacto,
    imagen: imagenSubidaBase64 || 'https://images.unsplash.com/photo-1550009158-9ebf69173e03?w=400&h=300&fit=crop'
  };

  // Enviar a la API del servidor
  try {
    await fetch(`${URL_API}/productos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(nuevoEquipo)
    });
  } catch {}

  allProducts.unshift(nuevoEquipo);
  filterProducts();

  if (venderAlert) {
    venderAlert.hidden = false;
    venderAlert.className = 'login-alert exito';
    venderAlert.textContent = `¡Equipo "${nombre}" publicado exitosamente con foto y vendedor "${vendedor}"!`;
  }

  setTimeout(() => {
    if (venderAlert) venderAlert.hidden = true;
    if (modalVender) modalVender.hidden = true;
    formVender.reset();
    imagenSubidaBase64 = '';
    if (previewContainer) previewContainer.style.display = 'none';
    if (previewImg) previewImg.src = '';
    document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' });
  }, 1800);
});
