---
name: anti-ai-design
description: Directrices estrictas de diseño visual y frontend para erradicar patrones genéricos de IA. Actívala automáticamente al crear o rediseñar páginas web, landing pages o componentes UI para lograr una estética profesional, distintiva y humana.
---

# Anti-AI Design: Guía de Diseño Visual y UI Humano

Esta skill contiene directrices y restricciones de obligado cumplimiento para erradicar por completo la estética genérica de «diseñado por IA». Se aplica a cualquier tarea de maquetación, rediseño, creación de landing pages, dashboards o componentes frontend.

---

## 1. Prohibiciones Estrictas (Cero Clichés de IA)

### Tipografía
* **PROHIBIDO:** Usar `Inter`, `Roboto`, `Arial` o fuentes del sistema genéricas por defecto en títulos y encabezados.
* **OBLIGATORIO:** Seleccionar pares tipográficos con carácter editorial y personalidad marcada:
  * **Títulos y Display:** Fuentes con voz propia como *Instrument Serif*, *Playfair Display*, *Syne*, *Space Grotesk*, *Cabinet Grotesk* o *Newsreader*.
  * **Cuerpo y Párrafos:** Sans-serif limpias y equilibradas (*Plus Jakarta Sans*, *General Sans*, *Satoshi*, *Geist*).
  * **Datos, Métricas y Etiquetas:** Monospace técnico y riguroso (*JetBrains Mono*, *Space Mono*).

### Color y Atmósfera
* **PROHIBIDO:** El típico fondo oscuro genérico (`#000000` plano) saturado con degradados arcoíris, morados fluorescentes, azules cian neón (`#00F0FF`) o efectos borrosos tipo aurora/glow.
* **OBLIGATORIO:** Paletas intencionales, sobrias y de alto contraste:
  * **Modo Claro:** Fondos cálidos inspirados en papel o editorial (`#F8F7F4`, `#F4F0EB`, `#FAF8F5`) con tinta profunda (`#1A1A1A`, `#121212`).
  * **Modo Oscuro:** Negros y grises orgánicos con textura (`#111111`, `#161616`, `#1C1C1C`) en lugar de negro puro digital.
  * **Color de Acento:** Máximo **un** color de acento bien dosificado (ej. bermellón `#E63946`, verde oliva `#2D6A4F`, cobalto `#1D3557` o ámbar oscuro), aplicado en menos del 10% de la superficie para puntos focales críticos.

### Layout y Composición
* **PROHIBIDO:** El cliché de «3 tarjetas idénticas con un icono centrado arriba y texto plano debajo» repetido a lo largo de la página.
* **OBLIGATORIO:** Estructuras asimétricas y dinámicas:
  * **Composiciones Asimétricas:** Ratios 60/40 o 70/30 que guíen deliberadamente la mirada.
  * **Listas Editoriales:** Filas informativas separadas por líneas finas (`1px solid`) con estados interactivos sutiles al pasar el cursor.
  * **Bento Grids con Jerarquía Real:** Celdas de distintos tamaños, pesos visuales y tipos de contenido (gráfica, dato numérico grande, vista previa viva).
  * **Alineación:** Predominio de alineación a la izquierda en textos, evitando centrar bloques largos de párrafos.

### Bordes, Sombras y Acabados
* **PROHIBIDO:** Sombras difusas gigantescas (`shadow-2xl` desenfocadas), efecto glassmorphism excesivo y bordes inflados hiper-redondeados (`rounded-3xl` indiscriminado).
* **OBLIGATORIO:**
  * Bordes nítidos y elegantes: `1px solid` con contraste refinado (`rgba(0,0,0,0.08)` o `rgba(255,255,255,0.12)`).
  * Radios de borde geométricos y controlados: entre `4px` y `12px`.
  * Profundidad basada en contraste tonal y separación de planos, no en desenfoques artificiales.

---

## 2. Flujo Obligatorio Antes de Programar

Antes de emitir la primera línea de HTML, CSS o Tailwind, debes definir y documentar brevemente en tu respuesta:

1. **Concepto Estético:** Una frase que defina el carácter visual (ej. *«Minimalismo editorial suizo de alto contraste»* o *«Brutalismo técnico industrial con acentos cálidos»*).
2. **Paleta de Color Exacta:**
   * Fondo: `#HEX`
   * Superficie / Tarjetas: `#HEX`
   * Tinta Principal: `#HEX`
   * Tinta Secundaria / Bordes: `#HEX`
   * Acento Único: `#HEX`
3. **Par Tipográfico:** Fuente para encabezados + Fuente para cuerpo (+ Fuente mono opcional).
4. **Copywriting Real y Humano:**
   * Prohibidas las frases cliché de IA (*«Potencia tu flujo de trabajo al siguiente nivel»*, *«Desbloquea el poder del mañana»*, *«La solución definitiva impulsada por tecnología de vanguardia»*).
   * Escribir propuestas de valor concretas, claras, sin relleno y con cifras o verbos tangibles.
5. **Microinteracciones:** Transiciones contenidas (`150ms - 250ms ease-out`) en hover, foco y active. Cero animaciones eternas o flotantes que generen fatiga visual.

---

## 3. Checklist de Auto-Revisión Pre-Entrega

Antes de dar por terminado cualquier diseño o componente, verifica punto por punto:

- [ ] **Tipografía con Carácter:** ¿Se utilizaron fuentes con personalidad y se evitaron Inter/Roboto en títulos?
- [ ] **Cero Clichés Cromáticos:** ¿Está libre de degradados morados/cian genéricos y fondos negros planos?
- [ ] **Composición Variada:** ¿Se rompió la simetría aburrida de 3 tarjetas idénticas centradas?
- [ ] **Bordes y Geometría:** ¿Los bordes son limpios (`1px`) y los radios de esquina están entre 4px y 12px?
- [ ] **Espaciado Generoso:** ¿Hay suficiente aire vertical (`py-20` o superior entre secciones clave)?
- [ ] **Contenido Auténtico:** ¿El copywriting suena a producto real y no a texto autogenerado?
- [ ] **Contraste y Legibilidad:** ¿Cumple con estándares WCAG AA en ratios de contraste?
- [ ] **Responsividad:** ¿La composición se adapta limpiamente a dispositivos móviles sin desbordamientos?
