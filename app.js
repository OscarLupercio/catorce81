// app.js — dibuja la página desde datos.js y maneja el carrito, las opciones
// de cada platillo y el envío del pedido por WhatsApp.

const $ = (id) => document.getElementById(id);
const pesos = (n) => "$" + n.toLocaleString("es-MX");
const escapar = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const esFoto = (img) => /\.(jpe?g|png|webp|gif|svg)$/i.test(img);
const imagenHTML = (p) => (esFoto(p.imagen) ? `<img src="${p.imagen}" alt="${escapar(p.nombre)}" loading="lazy">` : `<span class="emoji">${p.imagen}</span>`);

// Hora "14:30" → "2:30 pm"
function hora12(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

// Vista previa: el panel de administración guarda un borrador en este navegador.
// Con ?borrador en la dirección se muestra ese borrador en vez de lo publicado.
if (new URLSearchParams(location.search).has("borrador")) {
  try {
    const b = JSON.parse(localStorage.getItem("catorce81-borrador"));
    if (b?.datos) {
      Object.keys(NEGOCIO).forEach((k) => delete NEGOCIO[k]);
      Object.assign(NEGOCIO, b.datos.NEGOCIO);
      MENU.splice(0, MENU.length, ...b.datos.MENU);
      window.ES_BORRADOR = true;
    }
  } catch (e) { console.warn("Borrador inválido", e); }
}

const PLATILLOS = {};
MENU.forEach((cat) => cat.platillos.forEach((p) => (PLATILLOS[p.id] = p)));

// Precio más bajo posible (para mostrar "desde $22" en el café)
const opDisponible = (v) => v.disponible !== false;
// Un platillo se puede pedir si no está agotado y cada grupo obligatorio tiene al menos una opción disponible
function estaDisponible(p) {
  return p.disponible !== false &&
    (p.opciones || []).every((o) => !(o.tipo === "una" && o.requerido) || o.valores.some(opDisponible));
}
function precioDesde(p) {
  const conPrecio = (p.opciones || []).find((o) => o.valores.some((v) => v.precio != null));
  if (!conPrecio) return p.precio;
  const precios = conPrecio.valores.filter(opDisponible).map((v) => v.precio).filter((x) => x != null);
  return precios.length ? Math.min(...precios) : p.precio;
}

// ---------- Datos del negocio ----------
const H = NEGOCIO.horario;
$("marca-tipo").textContent = NEGOCIO.tipo;
$("marca-nombre").textContent = NEGOCIO.nombre;
$("portada-tipo").textContent = NEGOCIO.tipo;
$("portada-nombre").textContent = NEGOCIO.nombre;
$("portada-eslogan").textContent = NEGOCIO.eslogan;
$("pie-nombre").textContent = `${NEGOCIO.tipo} ${NEGOCIO.nombre}`;
$("anio").textContent = new Date().getFullYear();
$("direccion").textContent = "📍 " + NEGOCIO.direccion;
const consultaMapa = encodeURIComponent(NEGOCIO.direccion);
$("link-mapa").href = `https://www.google.com/maps/search/?api=1&query=${consultaMapa}`;
$("mapa").src = `https://maps.google.com/maps?q=${consultaMapa}&z=16&output=embed`;
$("lista-horario").innerHTML =
  `<li><span>${H.texto}</span><strong>${hora12(H.abre)} – ${hora12(H.cierra)}</strong></li>`;
$("lista-whatsapp").innerHTML = NEGOCIO.whatsapp
  .map((w) => `<li><span>WhatsApp</span><a href="https://wa.me/${w.numero}" target="_blank" rel="noopener">${w.texto}</a></li>`)
  .join("");
$("cliente-pago").innerHTML = NEGOCIO.formasDePago.map((f) => `<option>${f}</option>`).join("");
$("destacados").innerHTML = NEGOCIO.destacados
  .map((d) => `<div class="destacado"><span>${d.icono}</span><p>${d.texto}</p></div>`)
  .join("");

// ---------- Hora de recoger ----------
// Solo dentro del horario y nunca antes de "ahora + tiempo de preparación".
// Si hoy ya no alcanza (o hoy no abren), el pedido queda para el siguiente día que abren.
const PREPARACION = 15; // minutos mínimos para preparar el pedido
const aMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const aHora = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
let diaRecoger = "hoy";

function ajustarHoraRecoger() {
  const ahora = new Date();
  const min = ahora.getHours() * 60 + ahora.getMinutes();
  // Lo más pronto que se puede recoger hoy, redondeado a 5 minutos
  const pronto = Math.max(aMin(H.abre), Math.ceil((min + PREPARACION) / 5) * 5);
  let minimo = H.abre;
  if (H.dias.includes(ahora.getDay()) && pronto <= aMin(H.cierra)) {
    diaRecoger = "hoy";
    minimo = aHora(pronto);
  } else {
    for (let i = 1; i <= 7; i++) {
      const d = (ahora.getDay() + i) % 7;
      if (H.dias.includes(d)) { diaRecoger = i === 1 ? "mañana" : "el " + DIAS[d]; break; }
    }
  }
  const campo = $("cliente-hora");
  campo.min = minimo;
  campo.max = H.cierra;
  $("hora-ayuda").textContent = diaRecoger === "hoy"
    ? `Hoy, entre ${hora12(minimo)} y ${hora12(H.cierra)}`
    : `${H.dias.includes(ahora.getDay()) ? "Hoy ya cerramos" : "Hoy no abrimos"}: tu pedido queda para ${diaRecoger}, entre ${hora12(H.abre)} y ${hora12(H.cierra)}`;
  // Si ya había una hora escrita que ahora quedó fuera, se marca al enviar
  campo.setCustomValidity("");
}
ajustarHoraRecoger();

// ---------- ¿Abierto ahora? ----------
function estadoNegocio() {
  const ahora = new Date();
  const min = ahora.getHours() * 60 + ahora.getMinutes();
  const aMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
  const abiertoHoy = H.dias.includes(ahora.getDay());
  if (abiertoHoy && min >= aMin(H.abre) && min < aMin(H.cierra))
    return { abierto: true, texto: `Abierto ahora · cerramos a las ${hora12(H.cierra)}` };
  // Buscar el siguiente día que abre
  const nombres = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  let dia = ahora.getDay(), cuando = "hoy";
  if (!abiertoHoy || min >= aMin(H.cierra)) {
    for (let i = 1; i <= 7; i++) {
      dia = (ahora.getDay() + i) % 7;
      if (H.dias.includes(dia)) { cuando = i === 1 ? "mañana" : "el " + nombres[dia]; break; }
    }
  }
  return { abierto: false, texto: `Cerrado · abrimos ${cuando} a las ${hora12(H.abre)}` };
}
const est = estadoNegocio();
$("estado").textContent = est.texto;
$("estado").classList.add(est.abierto ? "abierto" : "cerrado");

// ---------- Dibujar el menú ----------
$("lista-menu").innerHTML = MENU.map((cat, i) => `
  <section class="categoria" id="cat-${i}">
    <h3>${escapar(cat.categoria)}</h3>
    ${cat.nota ? `<p class="categoria-nota">${escapar(cat.nota)}</p>` : ""}
    <div class="platillos">
      ${cat.platillos.map((p) => {
        const desde = precioDesde(p);
        const disp = estaDisponible(p);
        const variaPrecio = (p.opciones || []).some((o) => o.valores.some((v) => v.precio != null));
        return `
        <article class="platillo ${disp ? "" : "agotado"} ${p.consultar ? "consultar" : ""}" ${disp ? `data-id="${p.id}"` : ""}>
          ${p.etiqueta ? `<span class="cinta">${escapar(p.etiqueta)}</span>` : ""}
          <div class="platillo-imagen">${imagenHTML(p)}</div>
          <div class="platillo-info">
            <h4>${escapar(p.nombre)}</h4>
            <p>${escapar(p.descripcion || "")}</p>
            <div class="platillo-precio">${p.consultar ? "Precio a consultar" : (variaPrecio ? "desde " : "") + pesos(desde)}</div>
          </div>
          ${disp
            ? `<button class="agregar" data-id="${p.id}" aria-label="Agregar ${escapar(p.nombre)}">+</button>`
            : `<span class="sello-agotado">AGOTADO</span>`}
        </article>`;
      }).join("")}
    </div>
  </section>`).join("");

$("filtros").innerHTML =
  `<button class="filtro activo" data-cat="todas">Todo</button>` +
  MENU.map((cat, i) => `<button class="filtro" data-cat="${i}">${escapar(cat.categoria)}</button>`).join("");

$("filtros").addEventListener("click", (e) => {
  const boton = e.target.closest(".filtro");
  if (!boton) return;
  document.querySelectorAll(".filtro").forEach((b) => b.classList.toggle("activo", b === boton));
  document.querySelectorAll(".categoria").forEach((sec, i) => {
    sec.style.display = boton.dataset.cat === "todas" || boton.dataset.cat == i ? "" : "none";
  });
});

// ---------- Carrito ----------
// Cada renglón: { clave, id, elecciones: {grupo: valor o [valores]}, nota, precio, cantidad }
let carrito = JSON.parse(localStorage.getItem("carrito-v2") || "[]")
  .filter((r) => PLATILLOS[r.id] && estaDisponible(PLATILLOS[r.id]));

function guardar() {
  localStorage.setItem("carrito-v2", JSON.stringify(carrito));
  dibujarCarrito();
}

function agregarAlCarrito(id, elecciones = {}, nota = "", precio = PLATILLOS[id].precio ?? null, cantidad = 1) {
  const clave = id + "|" + JSON.stringify(elecciones) + "|" + nota;
  const existente = carrito.find((r) => r.clave === clave);
  if (existente) existente.cantidad += cantidad;
  else carrito.push({ clave, id, elecciones, nota, precio, cantidad });
  guardar();
  avisar(`✓ ${PLATILLOS[id].nombre} agregado`);
  const c = $("contador");
  c.classList.remove("salto"); void c.offsetWidth; c.classList.add("salto");
}

// Los platillos "a consultar" no tienen precio: no suman al total
const totalPedido = () => carrito.reduce((s, r) => s + (r.precio ?? 0) * r.cantidad, 0);
const hayConsultas = () => carrito.some((r) => PLATILLOS[r.id].consultar);
const textoTotal = () => pesos(totalPedido()) + (hayConsultas() ? " + por confirmar" : "");

// Texto corto de lo que eligió: "280 ml con vaso · Cargado"
function resumenElecciones(r) {
  return Object.values(r.elecciones)
    .map((v) => (Array.isArray(v) ? (v.length ? v.join(", ") : "Sin verduras") : v))
    .join(" · ");
}

function dibujarCarrito() {
  const piezas = carrito.reduce((a, r) => a + r.cantidad, 0);
  const total = totalPedido();
  const hay = carrito.length > 0;

  $("contador").textContent = piezas;
  $("total").textContent = textoTotal();
  $("total-flotante").textContent = textoTotal();
  $("carrito-vacio").style.display = hay ? "none" : "";
  $("formulario").classList.toggle("oculto", !hay);
  $("enviar-pedido").disabled = !hay;
  $("enviar-alterno").style.display = hay && NEGOCIO.whatsapp[1] ? "" : "none";
  $("vaciar").style.display = hay ? "" : "none";
  document.body.classList.toggle("hay-pedido", hay);

  $("carrito-lista").innerHTML = carrito.map((r, i) => {
    const p = PLATILLOS[r.id];
    const detalle = resumenElecciones(r);
    return `
      <li class="carrito-item">
        <div class="mini">${imagenHTML(p)}</div>
        <div class="carrito-texto">
          <span class="nombre">${p.nombre}</span>
          ${detalle ? `<span class="detalle">${escapar(detalle)}</span>` : ""}
          ${r.nota ? `<span class="detalle">📝 ${escapar(r.nota)}</span>` : ""}
        </div>
        <div class="carrito-derecha">
          <span class="subtotal ${p.consultar ? "por-confirmar" : ""}">${p.consultar ? "Por confirmar" : pesos(r.precio * r.cantidad)}</span>
          <div class="cantidad">
            <button data-menos="${i}" aria-label="Quitar uno">−</button>
            <span>${r.cantidad}</span>
            <button data-mas="${i}" aria-label="Agregar uno">+</button>
          </div>
        </div>
      </li>`;
  }).join("");
}

$("carrito-lista").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.mas) carrito[b.dataset.mas].cantidad++;
  if (b.dataset.menos) {
    const r = carrito[b.dataset.menos];
    if (--r.cantidad <= 0) carrito.splice(b.dataset.menos, 1);
  }
  guardar();
});

$("vaciar").addEventListener("click", () => {
  if (confirm("¿Vaciar todo el pedido?")) { carrito = []; guardar(); }
});

const abrirCarrito = () => { ajustarHoraRecoger(); document.body.classList.add("carrito-abierto"); };
const cerrarCarrito = () => document.body.classList.remove("carrito-abierto");
$("abrir-carrito").addEventListener("click", abrirCarrito);
$("carrito-flotante").addEventListener("click", abrirCarrito);
$("cerrar-carrito").addEventListener("click", cerrarCarrito);
$("fondo-oscuro").addEventListener("click", cerrarCarrito);

// ---------- Ventana para personalizar ----------
let actual = null, cantidadModal = 1;

// Ejemplo en gris para las indicaciones: el del platillo, o uno según su categoría
function ejemploNota(p) {
  if (p.ejemploNota) return p.ejemploNota;
  const cat = (MENU.find((c) => c.platillos.includes(p))?.categoria || "").toLowerCase();
  if (/caf|bebida|t[eé]|jugo|agua|licuado|frapp/.test(cat)) return "Ej. bien caliente, con azúcar aparte";
  if (/postre|dulce|pan/.test(cat)) return "Ej. con cucharita para llevar";
  return "Ej. sin cebolla, salsa aparte";
}

function abrirModal(id) {
  const p = PLATILLOS[id];
  actual = p; cantidadModal = 1;
  $("modal-imagen").innerHTML = imagenHTML(p);
  $("modal-titulo").textContent = p.nombre;
  $("modal-desc").textContent = p.descripcion;

  $("modal-form").innerHTML = (p.opciones || []).map((o, gi) => `
    <fieldset class="grupo">
      <legend>${escapar(o.nombre)} <small>${o.tipo === "una" ? "Elige 1" : "Elige las que quieras"}</small></legend>
      ${o.ayuda ? `<p class="ayuda">${escapar(o.ayuda)}</p>` : ""}
      <div class="valores">
        ${o.valores.map((v, vi) => {
          const primeraDisponible = o.valores.findIndex(opDisponible);
          const agotada = !opDisponible(v);
          return `
          <label class="valor ${agotada ? "valor-agotado" : ""}">
            <input type="${o.tipo === "una" ? "radio" : "checkbox"}" name="g${gi}" value="${vi}" ${agotada ? "disabled" : ""}
              ${o.tipo === "una" && o.requerido ? "required" : ""} ${o.tipo === "una" && vi === primeraDisponible ? "checked" : ""}>
            <span>${escapar(v.nombre)}${agotada ? " <em class=\"agotada\">(agotado)</em>" : v.nota ? ` <em>(${escapar(v.nota)})</em>` : ""}</span>
            ${v.precio != null ? `<strong>${pesos(v.precio)}</strong>` : v.extra ? `<strong>+${pesos(v.extra)}</strong>` : ""}
          </label>`;
        }).join("")}
      </div>
    </fieldset>`).join("") + `
    ${p.consultar ? `<p class="aviso-consulta">⚠️ Sujeto a disponibilidad: te confirmamos por WhatsApp si hay y el precio.</p>` : ""}
    <label class="nota-platillo">${p.consultar ? "¿Cómo los quieres?" : "Indicaciones para este platillo (opcional)"}
      <input type="text" id="modal-nota" placeholder="${escapar(ejemploNota(p))}" maxlength="120">
    </label>`;

  actualizarModal();
  $("modal").classList.add("abierto");
  $("modal").setAttribute("aria-hidden", "false");
  document.body.classList.add("sin-scroll");
}

function leerModal() {
  const elecciones = {};
  let precio = actual.precio ?? null, extras = 0;
  (actual.opciones || []).forEach((o, gi) => {
    const marcados = [...$("modal-form").querySelectorAll(`[name="g${gi}"]:checked`)].map((x) => o.valores[x.value]);
    marcados.forEach((v) => (extras += Number(v.extra) || 0)); // aditivos con costo extra
    if (o.tipo === "una") {
      if (marcados[0]) { elecciones[o.nombre] = marcados[0].nombre; if (marcados[0].precio != null) precio = marcados[0].precio; }
    } else {
      elecciones[o.nombre] = marcados.map((v) => v.nombre);
    }
  });
  if (precio != null) precio += extras;
  return { elecciones, precio, nota: ($("modal-nota")?.value || "").trim() };
}

function actualizarModal() {
  const { precio } = leerModal();
  $("modal-cantidad").textContent = cantidadModal;
  $("modal-agregar").textContent = actual.consultar
    ? "Agregar · precio por confirmar"
    : `Agregar · ${pesos(precio * cantidadModal)}`;
}

function cerrarModal() {
  $("modal").classList.remove("abierto");
  $("modal").setAttribute("aria-hidden", "true");
  document.body.classList.remove("sin-scroll");
}

$("modal-form").addEventListener("change", actualizarModal);
$("modal-form").addEventListener("submit", (e) => e.preventDefault());
$("modal-menos").addEventListener("click", () => { cantidadModal = Math.max(1, cantidadModal - 1); actualizarModal(); });
$("modal-mas").addEventListener("click", () => { cantidadModal++; actualizarModal(); });
$("modal-cerrar").addEventListener("click", cerrarModal);
$("modal").addEventListener("click", (e) => e.target === $("modal") && cerrarModal());
$("modal-agregar").addEventListener("click", () => {
  if (!$("modal-form").reportValidity()) return;
  const { elecciones, precio, nota } = leerModal();
  agregarAlCarrito(actual.id, elecciones, nota, precio, cantidadModal);
  cerrarModal();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { cerrarModal(); cerrarCarrito(); }
});

// Clic en un platillo: si tiene opciones abre la ventana; si no, se agrega directo
$("lista-menu").addEventListener("click", (e) => {
  const tarjeta = e.target.closest("[data-id]");
  if (!tarjeta) return;
  const p = PLATILLOS[tarjeta.dataset.id];
  if (p.opciones?.length || p.consultar) abrirModal(p.id);
  else if (e.target.closest(".agregar")) agregarAlCarrito(p.id);
  else abrirModal(p.id); // tocar la tarjeta también abre la ventana (para poner indicaciones)
});

// ---------- Enviar pedido por WhatsApp ----------
$("cliente-nombre").value = localStorage.getItem("cliente-nombre") || "";

function armarMensaje() {
  const nombre = $("cliente-nombre").value.trim();
  const pago = $("cliente-pago").value;
  const notas = $("cliente-notas").value.trim();
  localStorage.setItem("cliente-nombre", nombre);

  const lineas = [], consultas = [];
  carrito.filter((r) => PLATILLOS[r.id].consultar).forEach((r) => {
    consultas.push(`• ${r.cantidad} x ${PLATILLOS[r.id].nombre}${r.nota ? ` (${r.nota})` : ""}`);
  });
  carrito.filter((r) => !PLATILLOS[r.id].consultar).forEach((r) => {
    lineas.push(`• ${r.cantidad} x ${PLATILLOS[r.id].nombre} — ${pesos(r.precio * r.cantidad)}`);
    for (const [grupo, v] of Object.entries(r.elecciones)) {
      const texto = Array.isArray(v) ? (v.length ? v.join(", ") : "Sin verduras") : v;
      // "Elige una proteína" → "Proteína", "¿Cómo lo quieres?" → "Preparación"
      let etiqueta = grupo.replace(/^Elige una? /i, "").replace(/^¿Cómo lo quieres\?$/, "Preparación");
      etiqueta = etiqueta.charAt(0).toUpperCase() + etiqueta.slice(1);
      lineas.push(`    ${etiqueta}: ${texto}`);
    }
    if (r.nota) lineas.push(`    Nota: ${r.nota}`);
  });

  return [
    `¡Hola ${NEGOCIO.tipo} ${NEGOCIO.nombre}! 👋 Quiero hacer un pedido para recoger:`,
    "",
    ...lineas,
    ...(consultas.length
      ? [...(lineas.length ? [""] : []), "*Pregunto si hay disponible (fuera de menú):*", ...consultas]
      : []),
    "",
    `*Total: ${pesos(totalPedido())}*${consultas.length ? " + lo fuera de menú (me confirman precio)" : ""}`,
    "",
    `👤 Nombre: ${nombre}`,
    `🕐 Paso a recoger: ${diaRecoger} a las ${hora12($("cliente-hora").value)}`,
    `💳 Pago: ${pago}`,
    ...(notas ? [`📝 Notas: ${notas}`] : []),
  ].join("\n");
}

function enviar(numero) {
  ajustarHoraRecoger(); // por si la página llevaba rato abierta
  if (!$("formulario").reportValidity()) return; // pide nombre y hora válida si faltan
  window.open(`https://wa.me/${numero}?text=${encodeURIComponent(armarMensaje())}`, "_blank");
}

$("enviar-pedido").addEventListener("click", () => enviar(NEGOCIO.whatsapp[0].numero));
if (NEGOCIO.whatsapp[1]) {
  $("enviar-alterno").textContent = `¿No te contestan? Enviar al ${NEGOCIO.whatsapp[1].texto}`;
  $("enviar-alterno").addEventListener("click", () => enviar(NEGOCIO.whatsapp[1].numero));
}

// ---------- Aviso pequeño ----------
let temporizador;
function avisar(texto) {
  $("aviso").textContent = texto;
  $("aviso").classList.add("visible");
  clearTimeout(temporizador);
  temporizador = setTimeout(() => $("aviso").classList.remove("visible"), 1600);
}

dibujarCarrito();

// Aviso visible cuando se está viendo un borrador del panel
if (window.ES_BORRADOR) {
  const aviso = document.createElement("div");
  aviso.className = "banda-borrador";
  aviso.textContent = "👀 Vista previa de cambios sin publicar · Solo tú la ves";
  document.body.prepend(aviso);
}

// ---------- Mensajes de validación siempre en español ----------
// (si no, el navegador los muestra en su idioma, p. ej. "Please fill out this field")
document.addEventListener("invalid", (e) => {
  const c = e.target, v = c.validity;
  let m = "";
  if (v.valueMissing) m = c.type === "radio" ? "Elige una opción." : c.type === "time" ? "Escribe la hora en que pasas." : "Completa este campo.";
  else if (c.type === "time" && v.rangeUnderflow && diaRecoger === "hoy" && c.min !== H.abre)
    m = `Esa hora ya pasó o no alcanzamos a prepararlo. Elige a partir de las ${hora12(c.min)}.`;
  else if (v.rangeUnderflow || v.rangeOverflow) m = c.type === "time" ? `Elige una hora entre ${hora12(c.min)} y ${hora12(c.max)}.` : "El valor está fuera del rango permitido.";
  else if (v.badInput || v.typeMismatch) m = "Escribe un valor válido.";
  else if (v.tooLong) m = "El texto es demasiado largo.";
  if (m) c.setCustomValidity(m);
}, true);
// Al corregir el campo se quita el mensaje (en radios, para todo el grupo)
["input", "change"].forEach((tipo) => document.addEventListener(tipo, (e) => {
  const c = e.target;
  if (!c.setCustomValidity) return;
  if (c.type === "radio") document.querySelectorAll(`input[name="${c.name}"]`).forEach((r) => r.setCustomValidity(""));
  else c.setCustomValidity("");
}, true));
