// TechLoop - Lógica de la tienda (catálogo, filtros, búsqueda y carrito)
import { inicializarInterfazAuth } from './js/auth.js';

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

// ---------- Utilidades seguras ----------
const escaparHTML = (valor) => String(valor ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#39;');

const urlSegura = (valor) => {
  const texto = String(valor || '');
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
  if (!cartCount) return;
  cartCount.textContent = String(articulosCarrito);
  cartCount.classList.add('actualizado');
  setTimeout(() => cartCount.classList.remove('actualizado'), 300);
}

// ---------- Renderizado ----------
const obtenerInsignia = (producto) => {
  if (producto.oculto === 1) {
    return '<span class="badge" style="background:#dc2626;color:#fff;font-weight:bold;">CONFIDENCIAL / OCULTO</span>';
  }
  if (producto.badge === 'new') return '<span class="badge badge-new">Nuevo</span>';
  if (producto.badge === 'refurbished') return '<span class="badge badge-refurbished">Reacondicionado</span>';
  return '';
};

function renderProducts(lista) {
  if (!productsGrid) return;

  if (lista.length === 0) {
    productsGrid.innerHTML = `
      <div class="mensaje-vacio">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="1.5" style="margin-bottom:1rem;"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
        <h3 style="font-size:1.5rem;margin-bottom:.5rem;">No se encontraron productos</h3>
        <p>Intenta ajustar los filtros de búsqueda</p>
      </div>`;
    return;
  }

  productsGrid.replaceChildren();

  lista.forEach(producto => {
    const nombre = producto.name || producto.nombre || 'Producto';
    const tarjeta = document.createElement('div');
    tarjeta.className = 'product-card';
    tarjeta.innerHTML = `
      <div class="card-image">
        <img src="${escaparHTML(urlSegura(producto.image || producto.imagen) || imagenPorDefecto)}"
             alt="${escaparHTML(nombre)}" loading="lazy"
             onerror="this.onerror=null;this.src='${imagenPorDefecto}';">
        <div class="card-badges">
          ${obtenerInsignia(producto)}
          <span class="badge badge-refurbished">${escaparHTML(producto.condition || producto.condicion || 'Reacondicionado')}</span>
          ${producto.stock !== undefined ? `<span class="badge" style="background:#0f172a;color:#38bdf8;border:1px solid #0284c7;">Stock: ${escaparHTML(producto.stock)}</span>` : ''}
        </div>
      </div>
      <div class="card-content">
        <h3 class="card-title">${escaparHTML(nombre)}</h3>
        <p class="card-description">${escaparHTML(producto.description || producto.descripcion || '')}</p>
        <div class="card-footer">
          <span class="card-price">$${Number(producto.price || producto.precio || 0).toFixed(2)}</span>
          <span class="card-city"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:middle;margin-right:3px;"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>${escaparHTML(producto.city || producto.ciudad || 'Colombia')}</span>
        </div>
        <button class="add-to-cart-btn" data-id="${escaparHTML(producto.id)}">Añadir al carrito</button>
      </div>`;

    tarjeta.querySelector('.add-to-cart-btn').addEventListener('click', (evento) => {
      articulosCarrito++;
      actualizarCarrito();
      const boton = evento.currentTarget;
      boton.textContent = 'Añadido';
      boton.classList.add('added');
      setTimeout(() => {
        boton.textContent = 'Añadir al carrito';
        boton.classList.remove('added');
      }, 1000);
    });

    productsGrid.appendChild(tarjeta);
  });
}

// ---------- Carga de datos ----------
async function cargarRespaldoLocal() {
  try {
    const respuesta = await fetch('./js/productos-demo.json');
    const datos = await respuesta.json();
    allProducts = datos.filter(producto => producto.oculto === 0);
  } catch {
    allProducts = [];
  }
  renderProducts(allProducts);
}

async function cargarCatalogoBackend() {
  try {
    const respuesta = await fetch(`${URL_API}/productos`);
    if (respuesta.ok) {
      const datosJson = await respuesta.json();
      if (datosJson.datos?.length > 0) {
        allProducts = datosJson.datos;
        renderProducts(allProducts);
        return;
      }
    }
  } catch {
    console.log('Backend no disponible; usando catálogo local de respaldo.');
  }
  await cargarRespaldoLocal();
}

// ---------- Filtros y búsqueda ----------
async function filterProducts() {
  const terminoBusqueda = (searchInput?.value || '').trim();

  if (terminoBusqueda) {
    // La búsqueda apunta al endpoint vulnerable del laboratorio.
    try {
      const respuesta = await fetch(
        `${URL_API}/productos/buscar?busqueda=${encodeURIComponent(terminoBusqueda)}`
      );
      if (respuesta.ok) {
        const datos = await respuesta.json();
        if (Array.isArray(datos.productos)) {
          renderProducts(datos.productos);
          return;
        }
      }
    } catch {
      // Sin backend: búsqueda local, nunca revela productos ocultos.
    }

    const termino = terminoBusqueda.toLowerCase();
    renderProducts(allProducts.filter(producto =>
      (producto.nombre || producto.name || '').toLowerCase().includes(termino) ||
      (producto.descripcion || producto.description || '').toLowerCase().includes(termino)
    ));
    return;
  }

  let filtrados = allProducts;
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
