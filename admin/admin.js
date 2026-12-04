// admin.js — Panel para editar el menú de Catorce 81.
// Todo cambio se guarda como BORRADOR en este navegador (localStorage).
// "Vista previa" muestra la página con el borrador y "Publicar" escribe
// datos.js en GitHub usando una llave cifrada con la contraseña (ver abajo).

const CLAVE = "catorce81-borrador";
const $ = (id) => document.getElementById(id);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pesos = (n) => "$" + Number(n).toLocaleString("es-MX");
const esFoto = (img) => /\.(jpe?g|png|webp|gif|svg)$/i.test(img || "");
const clonar = (o) => JSON.parse(JSON.stringify(o));
// Fotos recién subidas: se muestran desde el celular mientras GitHub las publica
const FOTOS_LOCALES = {};
const srcImg = (ruta) => FOTOS_LOCALES[ruta] || "../" + ruta;
const miniatura = (img) =>
  `<div class="miniatura">${esFoto(img) ? `<img src="${esc(srcImg(img))}" alt="">` : esc(img || "🍽️")}</div>`;

// Lo que está publicado ahora mismo (viene de ../datos.js)
let PUBLICADO = clonar({ NEGOCIO, MENU });

// Imágenes disponibles en la carpeta img/ y emojis para elegir
let IMAGENES = [
  "img/cafe-vaso.jpg", "img/cafe-taza.jpg", "img/baguette.jpg", "img/hamburguesa.jpg", "img/lonche.jpg",
  "img/enmoladas.jpg", "img/flautas.jpg", "img/sandwich.jpg", "img/ensalada.jpg", "img/jericalla.jpg",
];
const EMOJIS = ["☕", "🧋", "🥤", "🧃", "🍵", "🥛", "🍹", "🥐", "🥖", "🥪", "🍔", "🍟", "🌮", "🌯", "🫔", "🥗", "🍳", "🥚", "🌶️", "🧀", "🍮", "🍰", "🧁", "🍩", "🍪", "🍫", "🍓", "🍌", "🍽️"];

// ---------- Estado ----------
let datos = (() => {
  try {
    const b = JSON.parse(localStorage.getItem(CLAVE));
    if (b?.datos) return b.datos;
  } catch {}
  return clonar(PUBLICADO);
})();

const hayCambios = () => JSON.stringify(datos) !== JSON.stringify(PUBLICADO);

function guardar(mensaje) {
  if (hayCambios()) localStorage.setItem(CLAVE, JSON.stringify({ datos, fecha: Date.now() }));
  else localStorage.removeItem(CLAVE);
  renderBarra();
  renderDisponibilidad();
  renderMenu();
  if (mensaje) avisar(mensaje);
}

// ---------- Utilidades de interfaz ----------
let tAviso;
function avisar(texto) {
  $("aviso").textContent = texto;
  $("aviso").classList.add("visible");
  clearTimeout(tAviso);
  tAviso = setTimeout(() => $("aviso").classList.remove("visible"), 1800);
}

// Ventana de confirmación. Devuelve true/false, o el texto escrito si lleva campo.
function dialogo({ icono = "⚠️", titulo, texto = "", si = "Sí", no = "Cancelar", peligro = false, campo = null, valor = "" }) {
  return new Promise((resolver) => {
    $("confirmar-icono").textContent = icono;
    $("confirmar-titulo").textContent = titulo;
    $("confirmar-texto").innerHTML = texto;
    $("confirmar-campo").hidden = !campo;
    if (campo) { $("confirmar-etiqueta").textContent = campo; $("confirmar-input").value = valor; }
    $("confirmar-no").hidden = no === null;
    $("confirmar-no").textContent = no || "";
    $("confirmar-si").textContent = si;
    $("confirmar-si").className = "boton" + (peligro ? " boton-peligro" : "");
    $("confirmar").classList.add("abierta");
    setTimeout(() => (campo ? $("confirmar-input") : $("confirmar-si")).focus(), 50);

    const terminar = (ok) => {
      $("confirmar").classList.remove("abierta");
      $("confirmar-si").onclick = $("confirmar-no").onclick = $("confirmar-input").onkeydown = null;
      resolver(campo ? (ok ? $("confirmar-input").value.trim() : null) : ok);
    };
    $("confirmar-si").onclick = () => terminar(true);
    $("confirmar-no").onclick = () => terminar(false);
    $("confirmar-input").onkeydown = (e) => e.key === "Enter" && terminar(true);
  });
}
const alerta = (titulo, texto, icono = "ℹ️") => dialogo({ icono, titulo, texto, si: "Entendido", no: null });

function slug(texto) {
  const base = texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "platillo";
  const usados = new Set(datos.MENU.flatMap((c) => c.platillos.map((p) => p.id)));
  let id = base, n = 2;
  while (usados.has(id)) id = `${base}-${n++}`;
  return id;
}

function precioTexto(p) {
  if (p.consultar) return "Precio a consultar";
  const fijo = (p.opciones || []).find((o) => o.valores.some((v) => v.precio != null));
  if (fijo) return "desde " + pesos(Math.min(...fijo.valores.map((v) => v.precio).filter((x) => x != null)));
  return p.precio != null ? pesos(p.precio) : "Sin precio";
}

// ---------- Pestañas ----------
$("pestanas").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-tab]");
  if (!b) return;
  mostrarTab(b.dataset.tab);
});
function mostrarTab(tab) {
  document.querySelectorAll("#pestanas button").forEach((x) => x.classList.toggle("activa", x.dataset.tab === tab));
  document.querySelectorAll(".tab").forEach((x) => x.classList.toggle("activa", x.id === "tab-" + tab));
  if (tab === "negocio") renderNegocio();
  document.body.dataset.tab = tab;
  if (typeof cajaMostrarTab === "function") cajaMostrarTab(tab);
  sessionStorage.setItem("tab-admin", tab);
  scrollTo(0, 0);
}

// ---------- Barra de cambios ----------
function renderBarra() {
  $("barra-cambios").classList.toggle("visible", hayCambios());
}

$("descartar").addEventListener("click", async () => {
  const ok = await dialogo({
    icono: "↩️", titulo: "¿Descartar los cambios?",
    texto: "Se perderán todos los cambios que no has publicado y el menú quedará como está en la página.",
    si: "Sí, descartar", peligro: true,
  });
  if (!ok) return;
  datos = clonar(PUBLICADO);
  localStorage.removeItem(CLAVE);
  guardar("Cambios descartados");
  renderNegocio();
});

$("publicar").addEventListener("click", publicar);

// =====================================================================
//  PESTAÑA "HOY": agotados rápidos
// =====================================================================
function ingredientes() {
  // Junta todas las opciones con el mismo nombre (ej. "Lomo" en baguette y ensalada)
  const mapa = new Map();
  datos.MENU.forEach((c) => c.platillos.forEach((p) => (p.opciones || []).forEach((o) => o.valores.forEach((v) => {
    const k = v.nombre.trim().toLowerCase();
    if (!mapa.has(k)) mapa.set(k, { nombre: v.nombre.trim(), grupos: new Set(), platillos: new Set(), usos: [] });
    const it = mapa.get(k);
    it.grupos.add(o.nombre); it.platillos.add(p.nombre); it.usos.push({ v, o, p });
  }))));
  return [...mapa.values()]
    .map((it) => ({ ...it, disponible: it.usos.every((u) => u.v.disponible !== false) }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

const interruptor = (encendido, attrs) =>
  `<label class="interruptor"><input type="checkbox" ${encendido ? "checked" : ""} ${attrs}><span></span></label>`;
const estadoTexto = (si) => `<span class="estado-texto ${si ? "si" : "no"}">${si ? "Hay" : "Agotado"}</span>`;

function renderDisponibilidad() {
  const filtro = $("buscar-disp").value.trim().toLowerCase();
  const coincide = (t) => !filtro || t.toLowerCase().includes(filtro);

  // Resumen de lo agotado
  const platAgotados = [];
  datos.MENU.forEach((c, ci) => c.platillos.forEach((p, pi) => p.disponible === false && platAgotados.push({ p, ci, pi })));
  const ingAgotados = ingredientes().filter((i) => !i.disponible);
  $("resumen-agotados").innerHTML = platAgotados.length + ingAgotados.length
    ? `<strong>Agotado ahora:</strong>` +
      platAgotados.map(({ p, ci, pi }) => `<button class="chip" data-reactivar="${ci}:${pi}" title="Toca para volver a activar">${esc(p.nombre)} ✕</button>`).join("") +
      ingAgotados.map((i) => `<button class="chip" data-reactivar-ing="${esc(i.nombre)}" title="Toca para volver a activar">${esc(i.nombre)} ✕</button>`).join("")
    : `<span class="chip ok">✓ Todo está disponible</span>`;

  // Platillos
  $("lista-disp").innerHTML = datos.MENU.map((c, ci) => {
    const filas = c.platillos.map((p, pi) => {
      if (!coincide(p.nombre)) return "";
      const si = p.disponible !== false;
      return `
        <div class="fila ${si ? "" : "apagada"}">
          ${miniatura(p.imagen)}
          <div class="fila-texto">
            <span class="fila-nombre">${esc(p.nombre)}</span>
            <span class="fila-detalle">${esc(precioTexto(p))}</span>
          </div>
          ${estadoTexto(si)}
          ${interruptor(si, `data-platillo="${ci}:${pi}" aria-label="Disponible: ${esc(p.nombre)}"`)}
        </div>`;
    }).join("");
    return filas ? `<div class="grupo-disp"><h3>${esc(c.categoria)}</h3>${filas}</div>` : "";
  }).join("") || `<p class="vacio">No hay platillos que coincidan.</p>`;

  // Ingredientes / opciones
  $("lista-ingredientes").innerHTML = ingredientes().filter((i) => coincide(i.nombre)).map((i) => `
    <div class="fila ${i.disponible ? "" : "apagada"}">
      <div class="fila-texto">
        <span class="fila-nombre">${esc(i.nombre)}</span>
        <span class="fila-detalle">${esc([...i.grupos].join(", "))} · en ${esc([...i.platillos].join(", "))}</span>
      </div>
      ${estadoTexto(i.disponible)}
      ${interruptor(i.disponible, `data-ingrediente="${esc(i.nombre)}" aria-label="Disponible: ${esc(i.nombre)}"`)}
    </div>`).join("") || `<p class="vacio">No hay opciones que coincidan.</p>`;
}

$("buscar-disp").addEventListener("input", renderDisponibilidad);

async function cambiarPlatillo(ci, pi, quiereDisponible) {
  const p = datos.MENU[ci].platillos[pi];
  const ok = quiereDisponible
    ? await dialogo({ icono: "✅", titulo: `¿Volver a activar «${p.nombre}»?`, texto: "Los clientes lo podrán pedir otra vez.", si: "Sí, ya hay" })
    : await dialogo({ icono: "🚫", titulo: `¿Marcar «${p.nombre}» como agotado?`, texto: "Los clientes lo verán como <b>AGOTADO</b> y no lo podrán pedir.", si: "Sí, está agotado", peligro: true });
  if (!ok) return;
  p.disponible = quiereDisponible;
  guardar(quiereDisponible ? `${p.nombre}: disponible ✓` : `${p.nombre}: agotado`);
}

async function cambiarIngrediente(nombre, quiereDisponible) {
  const it = ingredientes().find((i) => i.nombre.toLowerCase() === nombre.toLowerCase());
  if (!it) return;
  let texto = quiereDisponible
    ? `Se podrá elegir otra vez en: <b>${esc([...it.platillos].join(", "))}</b>.`
    : `Se mostrará como agotado en: <b>${esc([...it.platillos].join(", "))}</b>.`;
  if (!quiereDisponible) {
    // ¿Algún platillo se quedaría sin ninguna opción obligatoria?
    const bloqueados = new Set();
    it.usos.forEach(({ o, p }) => {
      if (o.tipo === "una" && o.requerido && o.valores.every((v) => v.disponible === false || v.nombre.trim().toLowerCase() === nombre.toLowerCase()))
        bloqueados.add(p.nombre);
    });
    if (bloqueados.size) texto += `<br><br>⚠️ <b>${esc([...bloqueados].join(", "))}</b> ya no se podrá pedir, porque no le quedaría ninguna opción de «${esc([...it.grupos].join(", "))}».`;
  }
  const ok = await dialogo({
    icono: quiereDisponible ? "✅" : "🚫",
    titulo: quiereDisponible ? `¿Ya hay «${it.nombre}»?` : `¿Se acabó «${it.nombre}»?`,
    texto, si: quiereDisponible ? "Sí, ya hay" : "Sí, está agotado", peligro: !quiereDisponible,
  });
  if (!ok) return;
  it.usos.forEach(({ v }) => { if (quiereDisponible) delete v.disponible; else v.disponible = false; });
  guardar(quiereDisponible ? `${it.nombre}: disponible ✓` : `${it.nombre}: agotado`);
}

// Los interruptores no cambian solos: primero se pide confirmación
document.addEventListener("click", (e) => {
  const inp = e.target.closest("input[data-platillo], input[data-ingrediente]");
  if (inp) {
    e.preventDefault();
    const quiere = inp.checked; // el navegador ya lo cambió: ese es el estado al que se quiere ir
    if (inp.dataset.platillo) { const [ci, pi] = inp.dataset.platillo.split(":").map(Number); cambiarPlatillo(ci, pi, quiere); }
    else cambiarIngrediente(inp.dataset.ingrediente, quiere);
    return;
  }
  const chip = e.target.closest("[data-reactivar], [data-reactivar-ing]");
  if (chip?.dataset.reactivar) { const [ci, pi] = chip.dataset.reactivar.split(":").map(Number); cambiarPlatillo(ci, pi, true); }
  else if (chip?.dataset.reactivarIng) cambiarIngrediente(chip.dataset.reactivarIng, true);
});

// =====================================================================
//  PESTAÑA "MENÚ": categorías y platillos
// =====================================================================
function renderMenu() {
  const n = datos.MENU.length;
  $("lista-menu").innerHTML = datos.MENU.map((c, ci) => `
    <div class="categoria-admin">
      <div class="categoria-cabeza">
        <h2>${esc(c.categoria)}</h2>
        <button class="icono" data-cat-subir="${ci}" ${ci === 0 ? "disabled" : ""} aria-label="Subir categoría">▲</button>
        <button class="icono" data-cat-bajar="${ci}" ${ci === n - 1 ? "disabled" : ""} aria-label="Bajar categoría">▼</button>
        <button class="icono" data-cat-editar="${ci}" aria-label="Editar categoría">✏️</button>
        <button class="icono" data-cat-borrar="${ci}" aria-label="Borrar categoría">🗑️</button>
      </div>
      ${c.platillos.map((p, pi) => `
        <div class="fila">
          ${miniatura(p.imagen)}
          <div class="fila-texto" data-editar="${ci}:${pi}" style="cursor:pointer">
            <span class="fila-nombre">${esc(p.nombre)}
              ${p.disponible === false ? `<span class="etiqueta roja">Agotado</span>` : ""}
              ${p.consultar ? `<span class="etiqueta gris">A consultar</span>` : ""}
            </span>
            <span class="fila-detalle">${esc(precioTexto(p))}${p.opciones?.length ? ` · con opciones` : ""}</span>
          </div>
          <button class="icono" data-subir="${ci}:${pi}" ${pi === 0 ? "disabled" : ""} aria-label="Subir">▲</button>
          <button class="icono" data-bajar="${ci}:${pi}" ${pi === c.platillos.length - 1 ? "disabled" : ""} aria-label="Bajar">▼</button>
          <button class="icono" data-editar="${ci}:${pi}" aria-label="Editar">✏️</button>
        </div>`).join("") || `<p class="vacio">Esta categoría está vacía.</p>`}
      <button class="agregar-aqui" data-nuevo-en="${ci}">＋ Agregar en ${esc(c.categoria)}</button>
    </div>`).join("");
}

const mover = (lista, i, d) => { const j = i + d; if (j < 0 || j >= lista.length) return; [lista[i], lista[j]] = [lista[j], lista[i]]; };

$("lista-menu").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-editar],[data-subir],[data-bajar],[data-nuevo-en],[data-cat-subir],[data-cat-bajar],[data-cat-editar],[data-cat-borrar]");
  if (!b) return;
  const d = b.dataset;
  if (d.editar) { const [ci, pi] = d.editar.split(":").map(Number); abrirEditor(ci, pi); }
  else if (d.subir || d.bajar) {
    const [ci, pi] = (d.subir || d.bajar).split(":").map(Number);
    mover(datos.MENU[ci].platillos, pi, d.subir ? -1 : 1); guardar();
  }
  else if (d.nuevoEn) abrirEditor(Number(d.nuevoEn), null);
  else if (d.catSubir || d.catBajar) { mover(datos.MENU, Number(d.catSubir || d.catBajar), d.catSubir ? -1 : 1); guardar(); }
  else if (d.catEditar) abrirEditorCategoria(Number(d.catEditar));
  else if (d.catBorrar) {
    const c = datos.MENU[Number(d.catBorrar)];
    const ok = await dialogo({
      icono: "🗑️", titulo: `¿Borrar la categoría «${c.categoria}»?`,
      texto: c.platillos.length ? `También se borrarán sus <b>${c.platillos.length}</b> platillo(s): ${esc(c.platillos.map((p) => p.nombre).join(", "))}.` : "Está vacía.",
      si: "Sí, borrar", peligro: true,
    });
    if (ok) { datos.MENU.splice(Number(d.catBorrar), 1); guardar("Categoría borrada"); }
  }
});

$("nuevo-platillo").addEventListener("click", () => {
  if (!datos.MENU.length) return alerta("Primero crea una categoría", "Por ejemplo «Café», «Comida» o «Postres».");
  abrirEditor(0, null);
});

$("nueva-categoria").addEventListener("click", async () => {
  const nombre = await dialogo({ icono: "🗂️", titulo: "Nueva categoría", campo: "Nombre", valor: "", si: "Crear" });
  if (!nombre) return;
  datos.MENU.push({ categoria: nombre, platillos: [] });
  guardar(`Categoría «${nombre}» creada`);
  setTimeout(() => $("lista-menu").lastElementChild?.scrollIntoView({ behavior: "smooth" }), 50);
});

// ---------- Editor de categoría (nombre y nota) ----------
function abrirEditorCategoria(ci) {
  const c = datos.MENU[ci];
  editando = { tipo: "categoria", ci };
  $("editor-titulo").textContent = "Editar categoría";
  $("editor-cuerpo").innerHTML = `
    <div class="tarjeta formulario">
      <label class="campo">Nombre de la categoría
        <input id="cat-nombre" value="${esc(c.categoria)}" maxlength="40">
      </label>
      <label class="campo">Aviso de la categoría <small>(opcional) Aparece arriba de sus platillos.</small>
        <textarea id="cat-nota" rows="3" maxlength="300" placeholder="Ej. Sujeto a disponibilidad...">${esc(c.nota || "")}</textarea>
      </label>
    </div>`;
  abrirCapa();
}

// =====================================================================
//  EDITOR DE PLATILLO
// =====================================================================
let editando = null; // { tipo: "platillo", ci, pi (null = nuevo), p }

const MODOS = { ninguno: "No cambia el precio", fijo: "Cada opción tiene su precio", extra: "Cada opción suma un extra (+$)" };
function modoDe(o) {
  if (o.modoPrecio) return o.modoPrecio;
  if (o.valores.some((v) => v.precio != null)) return "fijo";
  if (o.valores.some((v) => v.extra)) return "extra";
  return "ninguno";
}

const PLANTILLAS = {
  tamanos: { nombre: "Tamaño", tipo: "una", requerido: true, modoPrecio: "fijo", valores: [{ nombre: "Chico", precio: 0 }, { nombre: "Grande", precio: 0 }] },
  uno: { nombre: "Elige uno", tipo: "una", requerido: true, modoPrecio: "ninguno", valores: [{ nombre: "" }] },
  varias: { nombre: "Ingredientes", tipo: "varias", modoPrecio: "ninguno", valores: [{ nombre: "" }] },
  extras: { nombre: "Extras", tipo: "varias", modoPrecio: "extra", valores: [{ nombre: "", extra: 10 }] },
};

function abrirEditor(ci, pi) {
  const nuevo = pi == null;
  const p = nuevo
    ? { id: "", nombre: "", descripcion: "", precio: null, imagen: "🍽️", disponible: true, opciones: [] }
    : clonar(datos.MENU[ci].platillos[pi]);
  p.opciones = p.opciones || [];
  p.opciones.forEach((o) => (o.modoPrecio = modoDe(o)));
  editando = { tipo: "platillo", ci, pi, p, nuevo };
  $("editor-titulo").textContent = nuevo ? "Nuevo platillo o bebida" : "Editar platillo";
  renderEditor();
  abrirCapa();
}

function abrirCapa() {
  $("editor").classList.add("abierta");
  $("editor").setAttribute("aria-hidden", "false");
  document.body.classList.add("sin-scroll");
  $("editor-cuerpo").scrollTop = 0;
}
function cerrarCapa() {
  $("editor").classList.remove("abierta");
  $("editor").setAttribute("aria-hidden", "true");
  document.body.classList.remove("sin-scroll");
  editando = null;
}

function renderEditor() {
  const { p, ci, nuevo } = editando;
  const scroll = $("editor-cuerpo").scrollTop;
  const imgs = [...new Set([...IMAGENES, ...datos.MENU.flatMap((c) => c.platillos.map((x) => x.imagen)).filter(esFoto)])];

  $("editor-cuerpo").innerHTML = `
    <div class="tarjeta formulario">
      <label class="campo">Nombre *
        <input data-campo="nombre" value="${esc(p.nombre)}" maxlength="60" placeholder="Ej. Café de olla">
      </label>
      <label class="campo">Descripción <small>(opcional)</small>
        <textarea data-campo="descripcion" rows="2" maxlength="250" placeholder="Ej. Con canela y piloncillo">${esc(p.descripcion)}</textarea>
      </label>
      <label class="campo">Categoría
        <select data-campo="categoria">
          ${datos.MENU.map((c, i) => `<option value="${i}" ${i === ci ? "selected" : ""}>${esc(c.categoria)}</option>`).join("")}
        </select>
      </label>

      <label class="casilla"><input type="checkbox" data-campo="consultar" ${p.consultar ? "checked" : ""}> Precio a consultar (fuera de menú / sujeto a disponibilidad)</label>
      ${p.consultar ? "" : `
      <label class="campo">Precio *
        <small>${p.opciones.some((o) => o.modoPrecio === "fijo") ? "Este platillo toma el precio de su grupo de tamaños, abajo." : "En pesos, sin el signo $."}</small>
        <div class="precio-entrada" data-signo="$"><input class="entrada" type="number" inputmode="decimal" min="0" step="0.5" data-campo="precio" value="${p.precio ?? ""}" ${p.opciones.some((o) => o.modoPrecio === "fijo") ? "disabled" : ""}></div>
      </label>`}

      <label class="casilla"><input type="checkbox" data-campo="disponible" ${p.disponible !== false ? "checked" : ""}> Disponible (desmárcalo si está agotado)</label>

      <label class="campo">Cinta destacada <small>(opcional) Ej. «Nuevo», «Precio de inauguración»</small>
        <input data-campo="etiqueta" value="${esc(p.etiqueta || "")}" maxlength="30">
      </label>
      <label class="campo">Ejemplo para las indicaciones <small>(opcional) Lo que aparece en gris en el campo de notas del cliente. Si lo dejas vacío se pone uno según la categoría.</small>
        <input data-campo="ejemploNota" value="${esc(p.ejemploNota || "")}" maxlength="80" placeholder="Ej. sin cebolla, aderezo aparte">
      </label>
    </div>

    <div class="tarjeta formulario">
      <h3>Imagen</h3>
      <div class="galeria">
        ${imgs.map((src) => `<button type="button" data-imagen="${esc(src)}" class="${p.imagen === src ? "elegida" : ""}"><img src="${esc(srcImg(src))}" alt=""></button>`).join("")}
        ${EMOJIS.map((em) => `<button type="button" data-imagen="${em}" class="${p.imagen === em ? "elegida" : ""}">${em}</button>`).join("")}
      </div>
      <label class="boton boton-claro subir-foto">📷 Subir foto nueva
        <input type="file" accept="image/*" id="subir-foto">
      </label>
      <p class="nota-subir">La foto se ajusta de tamaño sola. En la página aparece en 1 o 2 minutos.</p>
    </div>

    <div class="tarjeta formulario">
      <h3>Opciones y aditivos</h3>
      <p class="ayuda">Tamaños, tipo de pan, proteína, verduras, extras con costo… El cliente las elige al agregar el platillo.</p>
      ${p.opciones.map((o, gi) => renderGrupo(o, gi, p.opciones.length)).join("")}
      <div class="plantillas">
        <button type="button" class="boton boton-claro chico" data-plantilla="tamanos">＋ Tamaños con precio</button>
        <button type="button" class="boton boton-claro chico" data-plantilla="uno">＋ Elegir uno</button>
        <button type="button" class="boton boton-claro chico" data-plantilla="varias">＋ Elegir varios</button>
        <button type="button" class="boton boton-claro chico" data-plantilla="extras">＋ Extras con costo</button>
      </div>
    </div>

    ${nuevo ? "" : `
    <div class="tarjeta formulario">
      <button type="button" class="boton boton-claro" data-accion="duplicar">⧉ Duplicar este platillo</button>
      <button type="button" class="boton boton-peligro" data-accion="borrar">🗑️ Borrar este platillo</button>
    </div>`}`;
  $("editor-cuerpo").scrollTop = scroll;
}

function renderGrupo(o, gi, total) {
  const modo = o.modoPrecio;
  const conPrecio = modo !== "ninguno";
  return `
    <div class="grupo-op">
      <div class="grupo-op-cabeza">
        <input class="entrada" data-g="${gi}" data-gcampo="nombre" value="${esc(o.nombre)}" placeholder="Nombre del grupo (ej. Tipo de pan)">
        <button type="button" class="icono" data-g-subir="${gi}" ${gi === 0 ? "disabled" : ""} aria-label="Subir grupo">▲</button>
        <button type="button" class="icono" data-g-bajar="${gi}" ${gi === total - 1 ? "disabled" : ""} aria-label="Bajar grupo">▼</button>
        <button type="button" class="icono" data-g-borrar="${gi}" aria-label="Borrar grupo">🗑️</button>
      </div>
      <div class="dos">
        <select class="entrada" data-g="${gi}" data-gcampo="tipo">
          <option value="una" ${o.tipo === "una" ? "selected" : ""}>El cliente elige 1</option>
          <option value="varias" ${o.tipo === "varias" ? "selected" : ""}>Puede elegir varias</option>
        </select>
        <select class="entrada" data-g="${gi}" data-gcampo="modoPrecio">
          ${Object.entries(MODOS).filter(([k]) => k !== "fijo" || o.tipo === "una")
            .map(([k, t]) => `<option value="${k}" ${modo === k ? "selected" : ""}>${t}</option>`).join("")}
        </select>
      </div>
      ${o.tipo === "una" ? `<label class="casilla"><input type="checkbox" data-g="${gi}" data-gcampo="requerido" ${o.requerido ? "checked" : ""}> Obligatorio</label>` : ""}
      <input class="entrada" data-g="${gi}" data-gcampo="ayuda" value="${esc(o.ayuda || "")}" placeholder="Texto de ayuda (opcional)">
      ${o.valores.map((v, vi) => `
        <div class="valor-fila ${conPrecio ? "" : "sin-precio"}">
          ${interruptor(v.disponible !== false, `data-g="${gi}" data-v="${vi}" data-vcampo="disponible" title="Disponible"`)}
          <input class="entrada" data-g="${gi}" data-v="${vi}" data-vcampo="nombre" value="${esc(v.nombre)}" placeholder="Opción">
          ${conPrecio ? `<div class="precio-entrada" data-signo="${modo === "extra" ? "+$" : "$"}"><input class="entrada" type="number" inputmode="decimal" min="0" step="0.5"
              data-g="${gi}" data-v="${vi}" data-vcampo="${modo === "extra" ? "extra" : "precio"}" value="${(modo === "extra" ? v.extra : v.precio) ?? ""}"></div>` : ""}
          <button type="button" class="icono" data-v-borrar="${gi}:${vi}" aria-label="Quitar opción">✕</button>
        </div>`).join("")}
      <button type="button" class="agregar-aqui" data-v-agregar="${gi}">＋ Agregar opción</button>
    </div>`;
}

// Escritura en campos (sin volver a dibujar, para no perder el cursor)
$("editor-cuerpo").addEventListener("input", (e) => {
  if (!editando) return;
  const t = e.target, d = t.dataset;
  if (editando.tipo === "categoria") return;
  const p = editando.p;
  const num = (x) => (x === "" ? null : Number(x));
  if (d.campo && t.type !== "checkbox" && t.tagName !== "SELECT") p[d.campo] = d.campo === "precio" ? num(t.value) : t.value;
  if (d.gcampo && t.type !== "checkbox" && t.tagName !== "SELECT") p.opciones[d.g][d.gcampo] = t.value;
  if (d.vcampo && t.type !== "checkbox") {
    const v = p.opciones[d.g].valores[d.v];
    v[d.vcampo] = d.vcampo === "nombre" ? t.value : num(t.value);
  }
});

// Cambios que sí necesitan volver a dibujar (casillas, listas, botones)
$("editor-cuerpo").addEventListener("change", (e) => {
  if (!editando || editando.tipo !== "platillo") return;
  const t = e.target, d = t.dataset, p = editando.p;
  if (d.campo === "categoria") { editando.ci = Number(t.value); return; }
  if (d.campo === "consultar") { p.consultar = t.checked; if (t.checked) p.precio = null; renderEditor(); }
  if (d.campo === "disponible") p.disponible = t.checked;
  if (d.gcampo === "requerido") p.opciones[d.g].requerido = t.checked;
  if (d.gcampo === "tipo") {
    const o = p.opciones[d.g]; o.tipo = t.value;
    if (o.tipo === "varias") { delete o.requerido; if (o.modoPrecio === "fijo") o.modoPrecio = "ninguno"; }
    renderEditor();
  }
  if (d.gcampo === "modoPrecio") { p.opciones[d.g].modoPrecio = t.value; renderEditor(); }
  if (d.vcampo === "disponible") {
    const v = p.opciones[d.g].valores[d.v];
    if (t.checked) delete v.disponible; else v.disponible = false;
  }
});

$("editor-cuerpo").addEventListener("click", async (e) => {
  if (!editando || editando.tipo !== "platillo") return;
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset, p = editando.p;
  if (d.imagen) { p.imagen = d.imagen; renderEditor(); }
  else if (d.plantilla) { p.opciones.push(clonar(PLANTILLAS[d.plantilla])); renderEditor(); }
  else if (d.gSubir || d.gBajar) { mover(p.opciones, Number(d.gSubir || d.gBajar), d.gSubir ? -1 : 1); renderEditor(); }
  else if (d.gBorrar) {
    const o = p.opciones[d.gBorrar];
    if (await dialogo({ icono: "🗑️", titulo: `¿Quitar el grupo «${o.nombre || "sin nombre"}»?`, texto: `Con sus ${o.valores.length} opción(es).`, si: "Sí, quitar", peligro: true })) {
      p.opciones.splice(Number(d.gBorrar), 1); renderEditor();
    }
  }
  else if (d.vAgregar) {
    const o = p.opciones[d.vAgregar];
    o.valores.push(o.modoPrecio === "extra" ? { nombre: "", extra: 0 } : o.modoPrecio === "fijo" ? { nombre: "", precio: 0 } : { nombre: "" });
    renderEditor();
    const inputs = $("editor-cuerpo").querySelectorAll(`[data-g="${d.vAgregar}"][data-vcampo="nombre"]`);
    inputs[inputs.length - 1]?.focus();
  }
  else if (d.vBorrar) { const [gi, vi] = d.vBorrar.split(":").map(Number); p.opciones[gi].valores.splice(vi, 1); renderEditor(); }
  else if (d.accion === "borrar") {
    if (await dialogo({ icono: "🗑️", titulo: `¿Borrar «${p.nombre}»?`, texto: "Se quitará del menú. Esto no se puede deshacer (salvo con «Descartar» antes de publicar).", si: "Sí, borrar", peligro: true })) {
      const lista = datos.MENU[editandoCategoriaOriginal()].platillos;
      lista.splice(lista.findIndex((x) => x.id === p.id), 1);
      cerrarCapa(); guardar("Platillo borrado");
    }
  }
  else if (d.accion === "duplicar") {
    const copia = clonar(p);
    copia.nombre = p.nombre + " (copia)"; copia.id = "";
    editando = { tipo: "platillo", ci: editando.ci, pi: null, p: copia, nuevo: true };
    $("editor-titulo").textContent = "Nuevo platillo (copia)";
    renderEditor(); $("editor-cuerpo").scrollTop = 0;
    avisar("Copia creada · revisa y guarda");
  }
});

// Categoría en la que estaba el platillo antes de editarlo
function editandoCategoriaOriginal() {
  return datos.MENU.findIndex((c) => c.platillos.some((x) => x.id === editando.p.id));
}

// ---------- Guardar ----------
$("editor-guardar").addEventListener("click", async () => {
  if (!editando) return;

  if (editando.tipo === "categoria") {
    const c = datos.MENU[editando.ci];
    const nombre = $("cat-nombre").value.trim();
    if (!nombre) return alerta("Falta el nombre", "Escribe el nombre de la categoría.", "✏️");
    c.categoria = nombre;
    const nota = $("cat-nota").value.trim();
    if (nota) c.nota = nota; else delete c.nota;
    cerrarCapa(); guardar("Categoría guardada ✓");
    return;
  }

  const p = clonar(editando.p);
  const errores = [];
  p.nombre = p.nombre.trim();
  if (!p.nombre) errores.push("Escribe el <b>nombre</b> del platillo.");

  // Limpiar y validar opciones
  p.opciones = p.opciones.filter((o) => o.nombre.trim() || o.valores.some((v) => v.nombre.trim()));
  p.opciones.forEach((o) => {
    o.nombre = o.nombre.trim();
    o.valores = o.valores.filter((v) => v.nombre.trim()).map((v) => ({ ...v, nombre: v.nombre.trim() }));
    if (!o.nombre) errores.push("Un grupo de opciones no tiene nombre.");
    if (!o.valores.length) errores.push(`El grupo «${esc(o.nombre)}» no tiene opciones.`);
    o.valores.forEach((v) => {
      if (o.modoPrecio === "fijo") { delete v.extra; if (v.precio == null || isNaN(v.precio)) errores.push(`Falta el precio de «${esc(v.nombre)}» en «${esc(o.nombre)}».`); }
      else if (o.modoPrecio === "extra") { delete v.precio; v.extra = Number(v.extra) || 0; if (!v.extra) delete v.extra; }
      else { delete v.precio; delete v.extra; }
    });
    if (o.tipo !== "una") delete o.requerido;
    if (!o.ayuda?.trim()) delete o.ayuda;
    delete o.modoPrecio;
  });

  const fijo = p.opciones.find((o) => o.valores.some((v) => v.precio != null));
  if (p.consultar) { delete p.precio; }
  else if (fijo) p.precio = fijo.valores[0].precio;
  else if (p.precio == null || isNaN(p.precio) || p.precio < 0) errores.push("Escribe el <b>precio</b> (o marca «Precio a consultar»).");

  if (errores.length) return alerta("Falta algo", errores.map((x) => "• " + x).join("<br>"), "✏️");

  if (!p.consultar) delete p.consultar;
  if (!p.etiqueta?.trim()) delete p.etiqueta;
  if (!p.ejemploNota?.trim()) delete p.ejemploNota;
  if (!p.descripcion?.trim()) p.descripcion = "";
  if (!p.opciones.length) delete p.opciones;
  p.disponible = p.disponible !== false;

  const destino = editando.ci;
  if (editando.nuevo) {
    p.id = slug(p.nombre);
    datos.MENU[destino].platillos.push(p);
  } else {
    const origen = editandoCategoriaOriginal();
    const idx = datos.MENU[origen].platillos.findIndex((x) => x.id === p.id);
    if (origen === destino) datos.MENU[origen].platillos[idx] = p;
    else { datos.MENU[origen].platillos.splice(idx, 1); datos.MENU[destino].platillos.push(p); }
  }
  cerrarCapa();
  guardar(`«${p.nombre}» guardado ✓`);
});

$("editor-cerrar").addEventListener("click", async () => {
  if (editando?.tipo === "platillo") {
    const original = editando.nuevo ? null : datos.MENU[editandoCategoriaOriginal()]?.platillos.find((x) => x.id === editando.p.id);
    const sinCambios = !editando.nuevo && JSON.stringify(editando.p.opciones.map(({ modoPrecio, ...o }) => o)) === JSON.stringify(original?.opciones || []) &&
      ["nombre", "descripcion", "precio", "imagen", "etiqueta", "ejemploNota", "consultar", "disponible"].every((k) => (editando.p[k] ?? "") === (original?.[k] ?? ""));
    if (!sinCambios && !(await dialogo({ icono: "✋", titulo: "¿Salir sin guardar?", texto: "Los cambios de este platillo se perderán.", si: "Salir sin guardar", no: "Seguir editando", peligro: true }))) return;
  }
  cerrarCapa();
});

// =====================================================================
//  PESTAÑA "NEGOCIO"
// =====================================================================
function renderNegocio() {
  const N = datos.NEGOCIO, H = N.horario;
  const nombresDias = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
  const diez = (w) => w.numero.replace(/^52/, "");
  $("form-negocio").innerHTML = `
    <h3>Nombre</h3>
    <div class="dos">
      <label class="campo">Tipo <input data-n="tipo" value="${esc(N.tipo)}" maxlength="30"></label>
      <label class="campo">Nombre <input data-n="nombre" value="${esc(N.nombre)}" maxlength="40"></label>
    </div>
    <label class="campo">Eslogan <input data-n="eslogan" value="${esc(N.eslogan)}" maxlength="80"></label>

    <h3>Horario</h3>
    <div class="dias">${nombresDias.map((t, i) => `<label><input type="checkbox" data-dia="${i}" ${H.dias.includes(i) ? "checked" : ""}><span>${t}</span></label>`).join("")}</div>
    <div class="dos">
      <label class="campo">Abre <input type="time" data-h="abre" value="${esc(H.abre)}"></label>
      <label class="campo">Cierra <input type="time" data-h="cierra" value="${esc(H.cierra)}"></label>
    </div>
    <label class="campo">Cómo se muestra <small>Ej. «Lunes a viernes»</small><input data-h="texto" value="${esc(H.texto)}" maxlength="40"></label>

    <h3>WhatsApp para pedidos</h3>
    <p class="ayuda">El primero recibe los pedidos; el segundo aparece como alterno. 10 dígitos.</p>
    <div class="lista-editable">
      ${N.whatsapp.map((w, i) => `
        <div class="renglon">
          <input class="entrada" inputmode="numeric" maxlength="10" data-wa="${i}" value="${esc(diez(w))}" placeholder="3312345678">
          <button type="button" class="icono" data-wa-borrar="${i}" aria-label="Quitar número" ${N.whatsapp.length === 1 ? "disabled" : ""}>✕</button>
        </div>`).join("")}
      ${N.whatsapp.length < 3 ? `<button type="button" class="agregar-aqui" data-wa-agregar>＋ Agregar número</button>` : ""}
    </div>

    <h3>Ubicación</h3>
    <label class="campo">Dirección <small>Se usa también para el mapa</small><input data-n="direccion" value="${esc(N.direccion)}" maxlength="120"></label>

    <h3>Formas de pago</h3>
    <div class="lista-editable">
      ${N.formasDePago.map((f, i) => `
        <div class="renglon"><input class="entrada" data-pago="${i}" value="${esc(f)}"><button type="button" class="icono" data-pago-borrar="${i}" aria-label="Quitar">✕</button></div>`).join("")}
      <button type="button" class="agregar-aqui" data-pago-agregar>＋ Agregar forma de pago</button>
    </div>

    <h3>Frases destacadas</h3>
    <div class="lista-editable">
      ${N.destacados.map((d, i) => `
        <div class="renglon">
          <input class="entrada" style="max-width:60px;text-align:center" data-dest-icono="${i}" value="${esc(d.icono)}">
          <input class="entrada" data-dest-texto="${i}" value="${esc(d.texto)}">
          <button type="button" class="icono" data-dest-borrar="${i}" aria-label="Quitar">✕</button>
        </div>`).join("")}
      ${N.destacados.length < 4 ? `<button type="button" class="agregar-aqui" data-dest-agregar>＋ Agregar frase</button>` : ""}
    </div>

    <h3>🔒 Seguridad</h3>
    <p class="ayuda">Cambia la contraseña del panel. Se cambia para todos los dispositivos.</p>
    <input type="password" class="entrada" id="nueva-pass" autocomplete="new-password" placeholder="Contraseña nueva (mínimo 10 caracteres)">
    <input type="password" class="entrada" id="nueva-pass2" autocomplete="new-password" placeholder="Repite la contraseña nueva">
    <button type="button" class="boton boton-claro" id="cambiar-pass">Cambiar contraseña</button>`;
}

const formatoTel = (d) => `${d.slice(0, 2)} ${d.slice(2, 6)} ${d.slice(6)}`;

$("form-negocio").addEventListener("input", (e) => {
  const t = e.target, d = t.dataset, N = datos.NEGOCIO;
  if (t.id === "nueva-pass" || t.id === "nueva-pass2") return;
  if (d.n) N[d.n] = t.value;
  if (d.h) N.horario[d.h] = t.value;
  if (d.wa) {
    t.value = t.value.replace(/\D/g, "");
    t.style.borderColor = t.value.length === 10 ? "" : "#b3261e";
    if (t.value.length === 10) N.whatsapp[d.wa] = { numero: "52" + t.value, texto: formatoTel(t.value) };
  }
  if (d.pago) N.formasDePago[d.pago] = t.value;
  if (d.destIcono) N.destacados[d.destIcono].icono = t.value;
  if (d.destTexto) N.destacados[d.destTexto].texto = t.value;
  guardarNegocio();
});
$("form-negocio").addEventListener("change", (e) => {
  const d = e.target.dataset;
  if (d.dia != null) {
    datos.NEGOCIO.horario.dias = [...document.querySelectorAll("[data-dia]:checked")].map((x) => Number(x.dataset.dia));
    guardarNegocio();
  }
});
$("form-negocio").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.id === "cambiar-pass") return cambiarContrasena();
  const d = b.dataset, N = datos.NEGOCIO;
  if (d.waBorrar) N.whatsapp.splice(Number(d.waBorrar), 1);
  else if (d.waAgregar !== undefined) N.whatsapp.push({ numero: "52", texto: "" });
  else if (d.pagoBorrar) N.formasDePago.splice(Number(d.pagoBorrar), 1);
  else if (d.pagoAgregar !== undefined) N.formasDePago.push("");
  else if (d.destBorrar) N.destacados.splice(Number(d.destBorrar), 1);
  else if (d.destAgregar !== undefined) N.destacados.push({ icono: "⭐", texto: "" });
  else return;
  renderNegocio(); guardarNegocio();
});
let tNegocio;
function guardarNegocio() {
  clearTimeout(tNegocio);
  tNegocio = setTimeout(() => {
    if (hayCambios()) localStorage.setItem(CLAVE, JSON.stringify({ datos, fecha: Date.now() }));
    else localStorage.removeItem(CLAVE);
    renderBarra();
  }, 300);
}

// ---------- Inicio ----------
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if ($("confirmar").classList.contains("abierta")) $("confirmar-no").click();
  else if ($("editor").classList.contains("abierta")) $("editor-cerrar").click();
});

renderBarra();
renderDisponibilidad();
renderMenu();
mostrarTab(sessionStorage.getItem("tab-admin") || "ventas");


// =====================================================================
//  SEGURIDAD Y PUBLICACIÓN
//
//  - La llave de GitHub (fine-grained, solo repo catorce81, permiso Contents)
//    se guarda CIFRADA en admin/llave.json con AES-256-GCM.
//  - La clave de cifrado sale de la contraseña con PBKDF2-SHA256 (600 000 vueltas),
//    así que sin la contraseña la llave no sirve de nada.
//  - Con la llave descifrada, el panel escribe datos.js y sube fotos con la API de GitHub.
//  - Ventas y gastos se cifran con una "clave de datos" aparte (AES-256 al azar).
//    Esa clave también va en llave.json, cifrada con la misma contraseña, así que
//    cambiar la contraseña o la llave de GitHub no hace perder el registro.
// =====================================================================
const REPO = "OscarLupercio/catorce81", RAMA = "main", VUELTAS = 600000;
const API = `https://api.github.com/repos/${REPO}/contents/`;
const SESION = "catorce81-sesion";
const SESION_DATOS = "catorce81-clave-datos";
let TOKEN = null, SHA_DATOS = null;
let CLAVE_DATOS_B64 = null;   // clave de datos (ventas) en base64, solo en memoria / sesión
let CLAVE_PENDIENTE = null;   // clave de datos descifrada en un intento de entrada con llave vencida

// --- base64 con UTF-8 (acentos, emojis) ---
function bytesAB64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
const b64ABytes = (b) => Uint8Array.from(atob(b.replace(/\s/g, "")), (c) => c.charCodeAt(0));
const textoAB64 = (t) => bytesAB64(new TextEncoder().encode(t));
const b64ATexto = (b) => new TextDecoder().decode(b64ABytes(b));

// --- cifrado ---
async function derivarClave(pass, salt, vueltas) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: vueltas, hash: "SHA-256" },
    base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
// Cifra la llave de GitHub y la clave de datos (si no se da, se crea una nueva al azar)
async function cifrarLlave(token, pass, claveDatosB64 = null) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const ivDatos = crypto.getRandomValues(new Uint8Array(12));
  const datos = claveDatosB64 ? b64ABytes(claveDatosB64) : crypto.getRandomValues(new Uint8Array(32));
  const clave = await derivarClave(pass, salt, VUELTAS);
  const cifrado = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, clave, new TextEncoder().encode(token));
  const datosCifrados = await crypto.subtle.encrypt({ name: "AES-GCM", iv: ivDatos }, clave, datos);
  return {
    version: 2, vueltas: VUELTAS, salt: bytesAB64(salt), iv: bytesAB64(iv), llave: bytesAB64(new Uint8Array(cifrado)),
    datosIv: bytesAB64(ivDatos), datosClave: bytesAB64(new Uint8Array(datosCifrados)), fecha: new Date().toISOString(),
  };
}
// Devuelve { token, claveDatosB64 } (claveDatosB64 es null si llave.json es del formato viejo)
async function descifrarLlave(guardada, pass) {
  const clave = await derivarClave(pass, b64ABytes(guardada.salt), guardada.vueltas);
  const plano = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64ABytes(guardada.iv) }, clave, b64ABytes(guardada.llave));
  let claveDatosB64 = null; // si la contraseña es incorrecta, decrypt lanza error
  if (guardada.datosClave) {
    const d = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64ABytes(guardada.datosIv) }, clave, b64ABytes(guardada.datosClave));
    claveDatosB64 = bytesAB64(new Uint8Array(d));
  }
  return { token: new TextDecoder().decode(plano), claveDatosB64 };
}
// Solo la clave de datos (para conservar las ventas al configurar una llave nueva)
async function descifrarClaveDatos(guardada, pass) {
  const clave = await derivarClave(pass, b64ABytes(guardada.salt), guardada.vueltas);
  const d = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64ABytes(guardada.datosIv) }, clave, b64ABytes(guardada.datosClave));
  return bytesAB64(new Uint8Array(d));
}
function usarClaveDatos(b64, recordar = false) {
  CLAVE_DATOS_B64 = b64;
  if (!b64) return;
  sessionStorage.setItem(SESION_DATOS, b64);
  if (recordar) {
    try {
      const r = JSON.parse(localStorage.getItem(SESION));
      if (r) localStorage.setItem(SESION, JSON.stringify({ ...r, claveDatos: b64 }));
    } catch {}
  }
  if (typeof cajaClaveLista === "function") cajaClaveLista(b64);
}

// --- API de GitHub ---
async function gh(ruta, { metodo = "GET", cuerpo, crudo = false, token = TOKEN, publico = false } = {}) {
  const url = API + ruta + (metodo === "GET" ? `?ref=${RAMA}&_=${Date.now()}` : "");
  const headers = { Accept: crudo ? "application/vnd.github.raw+json" : "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
  if (!publico) headers.Authorization = `Bearer ${token}`;
  let r;
  try { r = await fetch(url, { method: metodo, headers, cache: "no-store", body: cuerpo ? JSON.stringify(cuerpo) : undefined }); }
  catch { const e = new Error("sin red"); e.status = 0; throw e; }
  if (!r.ok) { const e = new Error("GitHub " + r.status); e.status = r.status; throw e; }
  return crudo ? r.text() : r.json();
}
const shaDe = async (ruta) => { try { return (await gh(ruta)).sha; } catch (e) { if (e.status === 404) return null; throw e; } };
async function escribir(ruta, contenidoB64, mensaje, sha, token = TOKEN) {
  const r = await gh(ruta, { metodo: "PUT", token, cuerpo: { message: mensaje, content: contenidoB64, branch: RAMA, ...(sha ? { sha } : {}) } });
  return r.content.sha;
}
function mensajeError(e) {
  if (e.status === 0) return "Sin conexión a internet. Intenta de nuevo.";
  if (e.status === 401) return "La llave de GitHub ya venció o fue revocada. Hay que configurar una nueva.";
  if (e.status === 403 || e.status === 404) return "La llave no tiene permiso para modificar el repositorio catorce81.";
  if (e.status === 409 || e.status === 422) return "Alguien más publicó al mismo tiempo. Recarga el panel e intenta de nuevo.";
  return "Ocurrió un error con GitHub (" + e.status + "). Intenta de nuevo.";
}

// --- Pantalla de acceso ---
let LLAVE_GUARDADA = null;
function pantalla(cual) {
  $("acceso-cargando").hidden = cual !== "cargando";
  $("acceso-sin-red").hidden = cual !== "sin-red";
  $("form-entrar").hidden = cual !== "entrar";
  $("form-configurar").hidden = cual !== "configurar";
  $("ir-entrar").hidden = !LLAVE_GUARDADA;
  $("acceso").classList.toggle("oculto", cual === "dentro");
  document.body.classList.toggle("sin-scroll", cual !== "dentro");
  document.body.classList.toggle("bloqueado", cual !== "dentro"); // sin sesión no se ve el panel
  if (cual === "entrar") setTimeout(() => $("entrar-pass").focus(), 50);
}

async function iniciarAcceso() {
  pantalla("cargando");
  try { LLAVE_GUARDADA = JSON.parse(await gh("admin/llave.json", { crudo: true, publico: true })); }
  catch (e) { if (e.status !== 404) return pantalla("sin-red"); }

  // ¿Sesión abierta en esta pestaña o recordada en el dispositivo?
  let token = sessionStorage.getItem(SESION), claveDatos = sessionStorage.getItem(SESION_DATOS);
  if (!token) {
    try {
      const r = JSON.parse(localStorage.getItem(SESION));
      if (r && r.vence > Date.now()) { token = r.token; claveDatos = r.claveDatos || null; }
      else localStorage.removeItem(SESION);
    } catch {}
  }
  if (token && LLAVE_GUARDADA) {
    try { await entrarConToken(token); usarClaveDatos(claveDatos); return; } catch { cerrarSesionLocal(); }
  }
  pantalla(LLAVE_GUARDADA ? "entrar" : "configurar");
}

// Con la llave lista: lee lo publicado en GitHub (siempre lo más reciente) y abre el panel
async function entrarConToken(token) {
  const archivo = await gh("datos.js", { token });
  const remoto = new Function(b64ATexto(archivo.content) + "\n;return { NEGOCIO, MENU };")();
  TOKEN = token;
  SHA_DATOS = archivo.sha;
  const habiaBorrador = !!localStorage.getItem(CLAVE);
  PUBLICADO = clonar(remoto);
  if (!habiaBorrador) datos = clonar(PUBLICADO);
  sessionStorage.setItem(SESION, token);
  pantalla("dentro");
  guardar();
  renderNegocio();
  cargarGaleria();
}

function cerrarSesionLocal() {
  sessionStorage.removeItem(SESION);
  sessionStorage.removeItem(SESION_DATOS);
  localStorage.removeItem(SESION);
  TOKEN = null;
  CLAVE_DATOS_B64 = null;
}

$("form-entrar").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("entrar-error").textContent = "";
  $("entrar-boton").disabled = true; $("entrar-boton").textContent = "Entrando…";
  try {
    const pass = $("entrar-pass").value;
    let token, claveDatosB64;
    try { ({ token, claveDatosB64 } = await descifrarLlave(LLAVE_GUARDADA, pass)); }
    catch { throw Object.assign(new Error(), { mensaje: "Contraseña incorrecta." }); }
    CLAVE_PENDIENTE = claveDatosB64;
    await entrarConToken(token);
    CLAVE_PENDIENTE = null;
    // llave.json del formato viejo: se le agrega la clave de datos para ventas y gastos
    if (!claveDatosB64) {
      try {
        const nueva = await cifrarLlave(token, pass);
        await escribir("admin/llave.json", textoAB64(JSON.stringify(nueva, null, 2) + "\n"), "Panel: prepara el cifrado de ventas", await shaDe("admin/llave.json"));
        LLAVE_GUARDADA = nueva;
        ({ claveDatosB64 } = await descifrarLlave(nueva, pass));
      } catch (e) { console.error("Clave de datos:", e); }
    }
    const recordar = $("entrar-recordar").checked;
    if (recordar) localStorage.setItem(SESION, JSON.stringify({ token, vence: Date.now() + 30 * 864e5 }));
    usarClaveDatos(claveDatosB64, recordar);
    $("entrar-pass").value = "";
  } catch (err) {
    $("entrar-error").textContent = err.mensaje || mensajeError(err);
    if (err.status === 401) setTimeout(() => pantalla("configurar"), 1500);
  } finally {
    $("entrar-boton").disabled = false; $("entrar-boton").textContent = "Entrar";
  }
});

$("form-configurar").addEventListener("submit", async (e) => {
  e.preventDefault();
  const token = $("conf-llave").value.trim(), pass = $("conf-pass").value, pass2 = $("conf-pass2").value;
  const error = (t) => ($("conf-error").textContent = t);
  error("");
  if (!token.startsWith("github_pat_")) return error("Esa no es una llave detallada de GitHub (fine-grained). Debe empezar con «github_pat_».");
  if (pass.length < 10) return error("La contraseña debe tener al menos 10 caracteres.");
  if (pass !== pass2) return error("Las contraseñas no coinciden.");
  // Conservar la clave de las ventas: de la sesión, de un intento de entrada o de una contraseña
  let claveDatos = CLAVE_DATOS_B64 || CLAVE_PENDIENTE;
  if (!claveDatos && LLAVE_GUARDADA?.datosClave && !$("conf-olvide").checked) {
    for (const p of [pass, $("conf-pass-anterior").value].filter(Boolean)) {
      try { claveDatos = await descifrarClaveDatos(LLAVE_GUARDADA, p); break; } catch {}
    }
    if (!claveDatos) {
      $("conf-anterior").hidden = false;
      return error($("conf-pass-anterior").value
        ? "La contraseña anterior no es correcta."
        : "Para no perder el registro de ventas, escribe también la contraseña anterior.");
    }
  }
  $("conf-boton").disabled = true; $("conf-boton").textContent = "Comprobando la llave…";
  try {
    await gh("datos.js", { token }); // ¿la llave sirve y ve el repositorio?
    $("conf-boton").textContent = "Cifrando…";
    const cifrada = await cifrarLlave(token, pass, claveDatos);
    const sha = await gh("admin/llave.json", { token }).then((r) => r.sha).catch((x) => { if (x.status === 404) return null; throw x; });
    await escribir("admin/llave.json", textoAB64(JSON.stringify(cifrada, null, 2) + "\n"), "Panel: configura el acceso seguro", sha, token);
    LLAVE_GUARDADA = cifrada;
    $("conf-llave").value = $("conf-pass").value = $("conf-pass2").value = $("conf-pass-anterior").value = "";
    $("conf-anterior").hidden = true;
    await entrarConToken(token);
    usarClaveDatos((await descifrarLlave(cifrada, pass)).claveDatosB64);
    alerta("¡Acceso configurado!", "Desde ahora se entra al panel con la contraseña que elegiste, desde cualquier celular o computadora.", "🔒");
  } catch (err) {
    console.error("Configurar acceso:", err);
    error(err.status === 401 ? "La llave no es válida. Cópiala completa otra vez desde GitHub." :
          err.status === 404 ? "La llave no tiene acceso al repositorio catorce81. Revisa «Repository access»." :
          err.status === 403 ? "La llave no tiene permiso de escritura. En «Contents» elige «Read and write»." : mensajeError(err));
  } finally {
    $("conf-boton").disabled = false; $("conf-boton").textContent = "Guardar y entrar";
  }
});

$("ir-configurar").addEventListener("click", () => pantalla("configurar"));
$("ir-entrar").addEventListener("click", () => pantalla("entrar"));
$("salir").addEventListener("click", async () => {
  if (hayCambios() && !(await dialogo({ icono: "🚪", titulo: "¿Salir del panel?", texto: "Tus cambios sin publicar se quedan guardados en este dispositivo.", si: "Salir" }))) return;
  if (typeof cajaAntesDeSalir === "function" && !(await cajaAntesDeSalir())) return;
  cerrarSesionLocal();
  location.reload();
});

async function cambiarContrasena() {
  const pass = $("nueva-pass").value, pass2 = $("nueva-pass2").value;
  if (pass.length < 10) return alerta("Contraseña muy corta", "Debe tener al menos 10 caracteres.", "✏️");
  if (pass !== pass2) return alerta("No coinciden", "Escribe la misma contraseña en los dos campos.", "✏️");
  if (LLAVE_GUARDADA?.datosClave && !CLAVE_DATOS_B64)
    return alerta("Primero entra con tu contraseña", "Sal del panel y vuelve a entrar con la contraseña actual; después ya podrás cambiarla sin perder el registro de ventas.", "🔑");
  if (!(await dialogo({ icono: "🔑", titulo: "¿Cambiar la contraseña?", texto: "La contraseña anterior dejará de funcionar en todos los dispositivos.", si: "Sí, cambiar" }))) return;
  try {
    const cifrada = await cifrarLlave(TOKEN, pass, CLAVE_DATOS_B64);
    await escribir("admin/llave.json", textoAB64(JSON.stringify(cifrada, null, 2) + "\n"), "Panel: cambia la contraseña", await shaDe("admin/llave.json"));
    LLAVE_GUARDADA = cifrada;
    if (!CLAVE_DATOS_B64) usarClaveDatos((await descifrarLlave(cifrada, pass)).claveDatosB64);
    $("nueva-pass").value = $("nueva-pass2").value = "";
    alerta("Contraseña cambiada", "Úsala la próxima vez que entres.", "✅");
  } catch (e) { alerta("No se pudo cambiar", mensajeError(e), "⚠️"); }
}

// --- Publicar ---
function generarDatosJs(d) {
  return `// =====================================================================
//  datos.js — CONTENIDO DEL NEGOCIO (nombre, WhatsApp, horario y menú)
//  Lo genera el panel de administración (admin/) cada vez que se publica.
//  Última publicación: ${new Date().toLocaleString("es-MX")}
// =====================================================================

const NEGOCIO = ${JSON.stringify(d.NEGOCIO, null, 2)};

const MENU = ${JSON.stringify(d.MENU, null, 2)};
`;
}

async function publicar() {
  if (!(await dialogo({ icono: "🚀", titulo: "¿Publicar los cambios?", texto: "Todos los clientes los verán en la página en 1 a 2 minutos.", si: "Sí, publicar" }))) return;
  const boton = $("publicar");
  boton.disabled = true; boton.textContent = "Publicando…";
  try {
    const shaActual = await shaDe("datos.js");
    if (shaActual !== SHA_DATOS) {
      const ok = await dialogo({
        icono: "⚠️", titulo: "Hay cambios más recientes",
        texto: "Alguien publicó desde otro dispositivo después de que abriste el panel. Si publicas, <b>se reemplazarán</b> por los tuyos.",
        si: "Publicar de todos modos", no: "Cancelar", peligro: true,
      });
      if (!ok) return;
    }
    SHA_DATOS = await escribir("datos.js", textoAB64(generarDatosJs(datos)), "Panel: actualiza el menú", shaActual);
    PUBLICADO = clonar(datos);
    localStorage.removeItem(CLAVE);
    renderBarra();
    alerta("¡Publicado!", "En 1 o 2 minutos los cambios se verán en la página. Si no los ves, recarga la página.", "🎉");
  } catch (e) {
    alerta("No se pudo publicar", mensajeError(e) + "<br><br>Tus cambios siguen guardados en este dispositivo.", "⚠️");
  } finally {
    boton.disabled = false; boton.textContent = "Publicar";
  }
}

// --- Fotos ---
async function cargarGaleria() {
  const listar = async (carpeta) => { try { return await gh(carpeta); } catch { return []; } };
  const archivos = [...await listar("img"), ...await listar("img/subidas")];
  const fotos = archivos.filter((f) => f.type === "file" && esFoto(f.name) && !/papel-picado/.test(f.name)).map((f) => f.path);
  if (fotos.length) IMAGENES = [...new Set([...IMAGENES, ...fotos])];
}

function ajustarFoto(archivo, max = 900) {
  return new Promise((ok, mal) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      ok(c.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => mal(new Error("No se pudo leer la imagen"));
    img.src = URL.createObjectURL(archivo);
  });
}

$("editor-cuerpo").addEventListener("change", async (e) => {
  if (e.target.id !== "subir-foto" || !e.target.files[0] || !editando) return;
  const archivo = e.target.files[0];
  avisar("Subiendo foto…");
  try {
    const dataUrl = await ajustarFoto(archivo);
    const nombre = (editando.p.nombre || "foto").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "foto";
    const ruta = `img/subidas/${nombre}-${Date.now().toString(36)}.jpg`;
    await escribir(ruta, dataUrl.split(",")[1], `Panel: sube foto de ${editando.p.nombre || "platillo"}`);
    FOTOS_LOCALES[ruta] = dataUrl;
    IMAGENES.push(ruta);
    editando.p.imagen = ruta;
    renderEditor();
    avisar("Foto subida ✓");
  } catch (err) {
    alerta("No se pudo subir la foto", err.status !== undefined ? mensajeError(err) : "Intenta con otra imagen (JPG o PNG).", "⚠️");
  }
});

// ---------- Arranque: primero pedir acceso ----------
iniciarAcceso();
