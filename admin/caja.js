// caja.js — Ventas, compras y resumen semanal de Catorce 81.
//
// Cada venta o compra se guarda al instante en este dispositivo y, unos segundos
// después, se sube CIFRADA (AES-256-GCM) a GitHub: rama "ventas", un archivo por mes
// (ventas/2026-12.json). Así se ve igual en el celular y en la computadora, y aunque
// el repositorio es público, sin la contraseña del panel nadie puede leerlo.
// La rama "ventas" no es la de la página, así que guardar ventas no la vuelve a publicar.
//
// Usa lo que define admin.js: $, esc, dialogo, alerta, avisar, mostrarTab, PUBLICADO,
// TOKEN, REPO, RAMA, b64ABytes, bytesAB64, textoAB64, b64ATexto, mensajeError.

const RAMA_CAJA = "ventas";
const CAJA_LOCAL = "catorce81-caja";
const CUENTA_LOCAL = "catorce81-cuenta";
const API_REPO = `https://api.github.com/repos/${REPO}/`;
const TABS_CAJA = ["ventas", "gastos", "semana"];
const CATEGORIAS_GASTO = [
  ["ingredientes", "🥬", "Ingredientes"],
  ["desechables", "🥤", "Desechables"],
  ["servicios", "🔥", "Gas y servicios"],
  ["otros", "🧰", "Otros"],
];

// ---------- Fechas y dinero ----------
const DIAS_LARGO = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const dos = (n) => String(n).padStart(2, "0");
const aFecha = (d) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
const deFecha = (f) => { const [y, m, d] = f.split("-").map(Number); return new Date(y, m - 1, d, 12); };
const hoy = () => aFecha(new Date());
const sumarDias = (f, n) => { const d = deFecha(f); d.setDate(d.getDate() + n); return aFecha(d); };
const lunesDe = (f) => sumarDias(f, -((deFecha(f).getDay() + 6) % 7));
const horaAhora = () => { const d = new Date(); return `${dos(d.getHours())}:${dos(d.getMinutes())}`; };
const diaSemana = (f) => deFecha(f).getDay();
const fechaLarga = (f) => { const d = deFecha(f); return `${DIAS_LARGO[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`; };
const diaCorto = (f) => `${DIAS_LARGO[diaSemana(f)]} ${deFecha(f).getDate()}`;
const mesDe = (f) => f.slice(0, 7);
const nombreMes = (m) => { const [y, mm] = m.split("-").map(Number); return `${MESES[mm - 1][0].toUpperCase() + MESES[mm - 1].slice(1)} ${y}`; };
const redondo = (n) => Math.round((Number(n) || 0) * 100) / 100;
const dinero = (n) => {
  n = redondo(n);
  const s = Math.abs(n).toLocaleString("es-MX", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
  return (n < 0 ? "−$" : "$") + s;
};
const nuevoId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const sumar = (lista, f) => redondo(lista.reduce((s, x) => s + (Number(f(x)) || 0), 0));
function rango(fechas) {
  if (!fechas.length) return "";
  const a = deFecha(fechas[0]), b = deFecha(fechas[fechas.length - 1]);
  if (fechas.length === 1) return `${a.getDate()} de ${MESES[a.getMonth()]}`;
  return a.getMonth() === b.getMonth()
    ? `${a.getDate()} al ${b.getDate()} de ${MESES[b.getMonth()]}`
    : `${a.getDate()} de ${MESES[a.getMonth()]} al ${b.getDate()} de ${MESES[b.getMonth()]}`;
}

const rangoCorto = (fechas) => {
  const a = deFecha(fechas[0]).getDate(), b = deFecha(fechas[fechas.length - 1]).getDate();
  return fechas.length === 1 ? `Día ${a}` : `${a} al ${b}`;
};

// ---------- Estado ----------
const formasDePago = () => (PUBLICADO?.NEGOCIO?.formasDePago?.filter(Boolean).length ? PUBLICADO.NEGOCIO.formasDePago.filter(Boolean) : ["Efectivo", "Transferencia", "Tarjeta"]);
const diasAbiertos = () => PUBLICADO?.NEGOCIO?.horario?.dias || [1, 2, 3, 4, 5];
let CLAVE_CAJA = null;            // CryptoKey para cifrar y descifrar
let caja = cargarLocal();         // { meses: { "2026-12": { registros: {id: registro}, sha, pendiente, version, leido } } }
let fechaCaja = hoy();            // día que se ve en Ventas y Compras
let semanaCaja = lunesDe(hoy());  // lunes de la semana que se ve en Semana
let cuenta = cargarCuenta();      // pedido que se está armando
let cuentaEnEspera = null;        // pedido nuevo guardado mientras se edita uno viejo
let gastoEditando = null;
let categoriaGasto = "ingredientes";
let estadoNube = { estado: "ok", error: null };

function cargarLocal() {
  try { const c = JSON.parse(localStorage.getItem(CAJA_LOCAL)); if (c?.meses) return c; } catch {}
  return { meses: {} };
}
const guardarLocal = () => localStorage.setItem(CAJA_LOCAL, JSON.stringify(caja));
const mes = (m) => (caja.meses[m] ||= { registros: {}, sha: null, pendiente: false, version: 0, leido: 0 });
const hayPendientes = () => Object.values(caja.meses).some((M) => M.pendiente);

function cuentaVacia() {
  return { id: null, fecha: null, hora: "", articulos: [], pago: formasDePago()[0], nota: "" };
}
function cargarCuenta() {
  try { const c = JSON.parse(localStorage.getItem(CUENTA_LOCAL)); if (c?.articulos) return c; } catch {}
  return cuentaVacia();
}
const guardarCuenta = () => localStorage.setItem(CUENTA_LOCAL, JSON.stringify(cuenta));

// ---------- Registros ----------
const delDia = (f, tipo) => Object.values(mes(mesDe(f)).registros)
  .filter((r) => !r.borrado && r.fecha === f && r.tipo === tipo)
  .sort((a, b) => (a.hora || "").localeCompare(b.hora || "") || a.t - b.t);
const hayDatos = (f) => delDia(f, "venta").length + delDia(f, "gasto").length > 0;

function totalesDia(f) {
  const v = delDia(f, "venta"), g = delDia(f, "gasto");
  const ventas = sumar(v, (r) => r.total), compras = sumar(g, (r) => r.monto);
  return { f, v, g, ventas, compras, ganancia: redondo(ventas - compras) };
}
function totales(fechas) {
  const dias = fechas.map(totalesDia);
  const ventas = sumar(dias, (d) => d.ventas), compras = sumar(dias, (d) => d.compras);
  return { dias, ventas, compras, ganancia: redondo(ventas - compras), v: dias.flatMap((d) => d.v), g: dias.flatMap((d) => d.g) };
}

function guardarRegistro(r) {
  r.t = Date.now();
  const M = mes(mesDe(r.fecha));
  M.registros[r.id] = r;
  M.pendiente = true;
  M.version = (M.version || 0) + 1;
  guardarLocal();
  programarSubida();
  renderCaja();
}
const borrarRegistro = (r) => guardarRegistro({ id: r.id, tipo: r.tipo, fecha: r.fecha, hora: r.hora, borrado: true });

// Junta dos copias: de cada registro gana la versión más reciente (los borrados también cuentan)
function mezclar(a, b) {
  const r = { ...a };
  for (const [id, x] of Object.entries(b || {})) if (!r[id] || (x.t || 0) >= (r[id].t || 0)) r[id] = x;
  return r;
}

// =====================================================================
//  NUBE: cifrado y GitHub
// =====================================================================
async function cajaClaveLista(b64) {
  try {
    CLAVE_CAJA = await crypto.subtle.importKey("raw", b64ABytes(b64), "AES-GCM", false, ["encrypt", "decrypt"]);
  } catch (e) { console.error("Clave de caja:", e); CLAVE_CAJA = null; }
  renderCaja();
  await actualizarDesdeNube(null, true);
  subirPendientes();
}

const AAD = (m) => new TextEncoder().encode("catorce81-caja-" + m);
async function cifrarMes(m, registros) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plano = new TextEncoder().encode(JSON.stringify({ mes: m, registros }));
  const c = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: AAD(m) }, CLAVE_CAJA, plano);
  return JSON.stringify({ version: 1, mes: m, cifrado: "AES-256-GCM", iv: bytesAB64(iv), datos: bytesAB64(new Uint8Array(c)) }) + "\n";
}
async function descifrarMes(m, texto) {
  const j = JSON.parse(texto);
  const p = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64ABytes(j.iv), additionalData: AAD(m) }, CLAVE_CAJA, b64ABytes(j.datos));
  return JSON.parse(new TextDecoder().decode(p)).registros || {};
}

async function ghCaja(ruta, { metodo = "GET", cuerpo } = {}) {
  let r;
  try {
    r = await fetch(API_REPO + ruta, {
      method: metodo, cache: "no-store",
      headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", Authorization: `Bearer ${TOKEN}` },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
  } catch { throw Object.assign(new Error("sin red"), { status: 0 }); }
  if (!r.ok) throw Object.assign(new Error("GitHub " + r.status), { status: r.status });
  return r.status === 204 ? null : r.json();
}

const rutaMes = (m) => `ventas/${m}.json`;
async function leerMes(m) {
  let archivo;
  try { archivo = await ghCaja(`contents/${rutaMes(m)}?ref=${RAMA_CAJA}&_=${Date.now()}`); }
  catch (e) { if (e.status === 404) return { sha: null, registros: {} }; throw e; }
  try { return { sha: archivo.sha, registros: await descifrarMes(m, b64ATexto(archivo.content)) }; }
  catch (e) {
    // Cifrado con otra clave (se configuró el acceso sin la contraseña anterior): no se puede leer
    console.warn("Mes ilegible:", m, e);
    return { sha: archivo.sha, registros: {}, ilegible: true };
  }
}

let ramaLista = false;
async function asegurarRama() {
  if (ramaLista) return;
  try { await ghCaja(`git/ref/heads/${RAMA_CAJA}`); }
  catch (e) {
    if (e.status !== 404) throw e;
    const base = await ghCaja(`git/ref/heads/${RAMA}`);
    try { await ghCaja("git/refs", { metodo: "POST", cuerpo: { ref: `refs/heads/${RAMA_CAJA}`, sha: base.object.sha } }); }
    catch (x) { if (x.status !== 422) throw x; } // 422: otro dispositivo la acaba de crear
  }
  ramaLista = true;
}

let tSubida = null, subiendo = false;
function programarSubida(ms = 2500) {
  clearTimeout(tSubida);
  tSubida = setTimeout(subirPendientes, ms);
  if (!subiendo) ponerEstado(navigator.onLine === false ? "sinred" : "pendiente");
}

async function subirPendientes() {
  if (subiendo || !CLAVE_CAJA || !TOKEN) return;
  const meses = Object.keys(caja.meses).filter((m) => caja.meses[m].pendiente);
  if (!meses.length) return ponerEstado("ok");
  subiendo = true;
  ponerEstado("guardando");
  try {
    await asegurarRama();
    for (const m of meses) {
      for (let intento = 0; ; intento++) {
        const M = mes(m), version = M.version;
        const remoto = await leerMes(m);
        const mezcla = mezclar(remoto.registros, M.registros);
        try {
          const r = await ghCaja(`contents/${rutaMes(m)}`, {
            metodo: "PUT",
            cuerpo: { message: `Caja: actualiza ${m}`, content: textoAB64(await cifrarMes(m, mezcla)), branch: RAMA_CAJA, ...(remoto.sha ? { sha: remoto.sha } : {}) },
          });
          M.sha = r.content.sha;
          M.registros = mezclar(mezcla, M.registros); // lo anotado mientras subía se conserva
          if (M.version === version) M.pendiente = false;
          M.leido = Date.now();
          guardarLocal();
          break;
        } catch (e) {
          if ((e.status === 409 || e.status === 422) && intento < 4) continue; // alguien guardó al mismo tiempo: volver a mezclar
          throw e;
        }
      }
    }
    subiendo = false;
    renderCaja();
    if (hayPendientes()) programarSubida(800); else ponerEstado("ok");
  } catch (e) {
    subiendo = false;
    console.error("Caja (subir):", e);
    ponerEstado(e.status === 0 ? "sinred" : "error", e);
    clearTimeout(tSubida);
    tSubida = setTimeout(subirPendientes, 30000);
  }
}

// Meses que hacen falta para lo que se ve en pantalla
function mesesVisibles() {
  const fechas = [fechaCaja, semanaCaja, sumarDias(semanaCaja, 6), sumarDias(semanaCaja, -7), sumarDias(semanaCaja, -1), hoy()];
  return [...new Set(fechas.map(mesDe))];
}

let bajando = false;
async function actualizarDesdeNube(meses = null, forzar = false) {
  if (!CLAVE_CAJA || !TOKEN || bajando) return;
  const tocan = (meses || mesesVisibles()).filter((m) => forzar || Date.now() - (mes(m).leido || 0) > 30000);
  if (!tocan.length) return;
  bajando = true;
  if (!subiendo) ponerEstado("cargando");
  try {
    for (const m of tocan) {
      const remoto = await leerMes(m);
      const M = mes(m);
      M.registros = mezclar(remoto.registros, M.registros);
      M.leido = Date.now();
      // Si aquí hay algo que en la nube no está (o es más nuevo), hay que subirlo
      if (Object.entries(M.registros).some(([id, r]) => (remoto.registros[id]?.t || 0) < (r.t || 0))) { M.pendiente = true; M.version = (M.version || 0) + 1; }
    }
    guardarLocal();
    bajando = false;
    renderCaja();
    if (hayPendientes()) programarSubida(500); else if (!subiendo) ponerEstado("ok");
  } catch (e) {
    bajando = false;
    console.error("Caja (bajar):", e);
    if (!subiendo) ponerEstado(e.status === 0 ? "sinred" : "error", e);
  }
}

const TEXTOS_NUBE = {
  ok: "☁️ Guardado en la nube",
  pendiente: "⏳ Por guardar…",
  guardando: "⏳ Guardando…",
  cargando: "🔄 Actualizando…",
  sinred: "📴 Sin internet · guardado aquí",
  error: "⚠️ No se pudo guardar · toca",
};
function ponerEstado(estado, error = null) {
  estadoNube = { estado, error };
  document.querySelectorAll("[data-nube]").forEach((el) => {
    el.textContent = TEXTOS_NUBE[estado];
    el.className = "nube nube-" + estado;
  });
}

document.addEventListener("click", (e) => {
  if (!e.target.closest("[data-nube]")) return;
  if (estadoNube.estado === "error")
    alerta("No se pudo guardar en la nube", (estadoNube.error ? mensajeError(estadoNube.error) : "") +
      "<br><br>Las ventas siguen guardadas en este dispositivo y se vuelve a intentar sola cada 30 segundos.", "⚠️");
  subirPendientes();
  actualizarDesdeNube(null, true);
});
window.addEventListener("online", () => { subirPendientes(); actualizarDesdeNube(null, true); });
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") { if (hayPendientes()) subirPendientes(); }
  else if (TABS_CAJA.includes(document.body.dataset.tab)) actualizarDesdeNube();
});
setInterval(() => {
  if (document.visibilityState === "visible" && TABS_CAJA.includes(document.body.dataset.tab)) actualizarDesdeNube();
}, 60000);

// Al salir del panel
async function cajaAntesDeSalir() {
  if (hayPendientes()) await subirPendientes();
  if (hayPendientes()) {
    const ok = await dialogo({
      icono: "📴", titulo: "Hay ventas sin subir",
      texto: "Algunas ventas o compras todavía no se guardan en la nube (¿sin internet?). Se quedan en este dispositivo y se subirán la próxima vez que entres.",
      si: "Salir de todos modos", no: "Quedarme",
    });
    return ok;
  }
  // Todo está en la nube: no dejar copia legible en este dispositivo
  localStorage.removeItem(CAJA_LOCAL);
  if (!cuenta.articulos.length) localStorage.removeItem(CUENTA_LOCAL);
  return true;
}

// =====================================================================
//  INTERFAZ GENERAL
// =====================================================================
function cajaMostrarTab(tab) {
  const esCaja = TABS_CAJA.includes(tab);
  renderBarraCuenta();
  if (!esCaja) return;
  renderCaja();
  actualizarDesdeNube();
}

function renderCaja() {
  const tab = document.body.dataset.tab;
  const bloqueada = !CLAVE_CAJA;
  document.querySelectorAll(".caja-bloqueo").forEach((el) => {
    el.hidden = !bloqueada;
    el.innerHTML = bloqueada ? `
      <div class="tarjeta bloqueo-caja">
        <div class="dialogo-icono">🔒</div>
        <h3>Entra con tu contraseña</h3>
        <p class="ayuda">Las ventas y compras van <b>cifradas</b>. Para verlas en este dispositivo, sal del panel y vuelve a entrar escribiendo la contraseña (puedes marcar «Recordarme»).</p>
        <button class="boton" data-reentrar>Entrar con contraseña</button>
      </div>` : "";
  });
  document.querySelectorAll(".caja-contenido").forEach((el) => (el.hidden = bloqueada));
  renderBarraCuenta();
  if (bloqueada) return;
  if (tab === "ventas") renderVentas();
  if (tab === "gastos") renderGastos();
  if (tab === "semana") renderSemana();
}

document.addEventListener("click", (e) => {
  if (!e.target.closest("[data-reentrar]")) return;
  cerrarSesionLocal();
  location.reload();
});

// Barra de fecha (Ventas y Compras)
function renderBarrasFecha() {
  const esHoy = fechaCaja === hoy();
  document.querySelectorAll("[data-barra-fecha]").forEach((el) => {
    el.innerHTML = `
      <button class="icono flecha" data-mover-dia="-1" aria-label="Día anterior">◀</button>
      <label class="fecha-centro">
        <strong>${esc(fechaLarga(fechaCaja))}</strong>
        <small>${esHoy ? "Hoy" : `<span class="otro-dia">Otro día</span>`}</small>
        <input type="date" data-elegir-fecha value="${fechaCaja}" max="${hoy()}" aria-label="Elegir fecha">
      </label>
      <button class="icono flecha" data-mover-dia="1" ${esHoy ? "disabled" : ""} aria-label="Día siguiente">▶</button>
      <div class="fecha-pie">
        ${esHoy ? "" : `<button class="enlace-hoy" data-ir-hoy>↩ Volver a hoy</button>`}
        <button class="nube" data-nube></button>
      </div>`;
  });
  ponerEstado(estadoNube.estado, estadoNube.error);
}

function cambiarFecha(f) {
  if (!f || f > hoy()) f = hoy();
  fechaCaja = f;
  gastoEditando = null;
  renderCaja();
  actualizarDesdeNube([mesDe(f)]);
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-mover-dia], [data-ir-hoy]");
  if (!b) return;
  cambiarFecha(b.dataset.irHoy !== undefined ? hoy() : sumarDias(fechaCaja, Number(b.dataset.moverDia)));
});
document.addEventListener("change", (e) => {
  if (e.target.matches("[data-elegir-fecha]")) cambiarFecha(e.target.value);
});

// =====================================================================
//  VENTAS
// =====================================================================
function resumenArticulos(articulos, max = 99) {
  const t = articulos.map((a) => `${a.cantidad > 1 ? a.cantidad + "× " : ""}${a.nombre}`);
  return t.length > max ? t.slice(0, max).join(", ") + ` y ${t.length - max} más` : t.join(", ");
}
function masVendidos(ventas) {
  const mapa = new Map();
  ventas.forEach((v) => v.articulos.forEach((a) => {
    const k = a.base || a.nombre;
    const x = mapa.get(k) || { nombre: k, cantidad: 0, dinero: 0 };
    x.cantidad += a.cantidad; x.dinero += a.precio * a.cantidad;
    mapa.set(k, x);
  }));
  return [...mapa.values()].sort((a, b) => b.cantidad - a.cantidad || b.dinero - a.dinero);
}
function porPago(ventas) {
  const mapa = {};
  ventas.forEach((v) => (mapa[v.pago || "Otro"] = redondo((mapa[v.pago || "Otro"] || 0) + v.total)));
  return mapa;
}

function renderVentas() {
  renderBarrasFecha();
  const d = totalesDia(fechaCaja);
  const n = d.v.length;
  const pagos = porPago(d.v);
  const top = masVendidos(d.v).slice(0, 4);
  $("corte-dia").innerHTML = `
    <div class="corte-principal">
      <span class="corte-etiqueta">${fechaCaja === hoy() ? "Vendido hoy" : "Vendido ese día"}</span>
      <strong class="corte-total">${dinero(d.ventas)}</strong>
      <span class="corte-sub">${n} pedido${n === 1 ? "" : "s"}${n ? ` · promedio ${dinero(d.ventas / n)}` : ""}</span>
    </div>
    ${n ? `<div class="corte-pagos">${Object.entries(pagos).map(([p, t]) => `<span><small>${esc(p)}</small>${dinero(t)}</span>`).join("")}</div>` : ""}
    <div class="corte-balance">
      <span>Compras del día <b>${dinero(d.compras)}</b></span>
      <span class="${d.ganancia < 0 ? "negativo" : "positivo"}">Ganancia <b>${dinero(d.ganancia)}</b></span>
    </div>
    ${top.length ? `<p class="corte-top">⭐ ${top.map((x) => `${esc(x.nombre)} <b>×${x.cantidad}</b>`).join(" · ")}</p>` : ""}`;

  renderProductos();

  $("lista-ventas").innerHTML = n ? [...d.v].reverse().map((v, i) => `
    <button class="fila fila-registro" data-editar-venta="${esc(v.id)}">
      <span class="num">#${n - i}</span>
      <span class="fila-texto">
        <span class="fila-nombre">${esc(resumenArticulos(v.articulos, 4))}</span>
        <span class="fila-detalle">${esc(v.hora || "")} · ${esc(v.pago || "")}${v.nota ? " · " + esc(v.nota) : ""}</span>
      </span>
      <strong class="monto">${dinero(v.total)}</strong>
    </button>`).join("") + `<div class="total-lista"><span>Total del día</span><strong>${dinero(d.ventas)}</strong></div>`
    : `<p class="vacio">Todavía no hay pedidos anotados ${fechaCaja === hoy() ? "hoy" : "ese día"}.</p>`;
}

// Precio que se muestra en el botón de cada producto
function opcionesConPrecio(p) {
  return (p.opciones || []).filter((o) => o.valores.some((v) => v.precio != null || v.extra));
}

function renderProductos() {
  const filtro = $("buscar-venta").value.trim().toLowerCase();
  const enCuenta = {};
  cuenta.articulos.forEach((a) => (enCuenta[a.id || a.nombre] = (enCuenta[a.id || a.nombre] || 0) + a.cantidad));
  const menu = PUBLICADO?.MENU || [];
  $("productos-venta").innerHTML = menu.map((c, ci) => {
    const tiles = c.platillos.map((p, pi) => {
      if (filtro && !(p.nombre + " " + c.categoria).toLowerCase().includes(filtro)) return "";
      const n = enCuenta[p.id];
      return `
        <button class="producto ${p.disponible === false ? "agotado" : ""}" data-vender="${ci}:${pi}">
          ${n ? `<span class="burbuja">${n}</span>` : ""}
          <span class="producto-nombre">${esc(p.nombre)}</span>
          <span class="producto-precio">${p.disponible === false ? "Agotado" : esc(precioTexto(p))}</span>
        </button>`;
    }).join("");
    return tiles ? `<div class="grupo-productos"><h3>${esc(c.categoria)}</h3><div class="productos">${tiles}</div></div>` : "";
  }).join("") + `
    <div class="grupo-productos"><div class="productos">
      <button class="producto producto-otro" data-vender-otro><span class="producto-nombre">＋ Otra cosa</span><span class="producto-precio">Monto libre</span></button>
    </div></div>`;
}
$("buscar-venta").addEventListener("input", renderProductos);

$("productos-venta").addEventListener("click", (e) => {
  const b = e.target.closest("[data-vender], [data-vender-otro]");
  if (!b) return;
  if (b.dataset.venderOtro !== undefined) return abrirElegir(null);
  const [ci, pi] = b.dataset.vender.split(":").map(Number);
  const p = PUBLICADO.MENU[ci].platillos[pi];
  if (p.consultar || p.precio == null || opcionesConPrecio(p).length) return abrirElegir(p);
  agregarArticulo({ id: p.id, base: p.nombre, nombre: p.nombre, precio: Number(p.precio) });
});

function agregarArticulo(a, cantidad = 1) {
  const igual = cuenta.articulos.find((x) => x.id === a.id && x.nombre === a.nombre && x.precio === a.precio);
  if (igual) igual.cantidad += cantidad;
  else cuenta.articulos.push({ ...a, cantidad });
  guardarCuenta();
  renderProductos();
  renderBarraCuenta(true);
  avisar(`＋ ${a.nombre}`);
}

// ---------- Ventanita para elegir tamaño / extras / precio ----------
let eligiendo = null;
function abrirElegir(p) {
  eligiendo = p;
  $("elegir-titulo").textContent = p ? p.nombre : "Otra cosa";
  let html = "";
  if (!p) {
    html = `
      <label class="campo">¿Qué se vendió? <input id="elegir-concepto" maxlength="60" placeholder="Ej. Agua embotellada"></label>
      <label class="campo">Precio <div class="precio-entrada" data-signo="$"><input class="entrada" id="elegir-precio" type="number" inputmode="decimal" min="0" step="0.5"></div></label>`;
  } else {
    opcionesConPrecio(p).forEach((o, gi) => {
      const fijo = o.valores.some((v) => v.precio != null);
      const primero = o.valores.findIndex((v) => v.disponible !== false);
      html += `<div class="elegir-grupo"><span class="elegir-grupo-nombre">${esc(o.nombre)}</span>` +
        o.valores.map((v, vi) => `
          <label class="elegir-opcion ${v.disponible === false ? "agotada" : ""}">
            <input type="${fijo ? "radio" : "checkbox"}" name="eg${gi}" data-g="${gi}" data-v="${vi}" ${fijo && vi === Math.max(primero, 0) ? "checked" : ""}>
            <span>${esc(v.nombre)}</span>
            <b>${v.precio != null ? dinero(v.precio) : v.extra ? "+" + dinero(v.extra) : ""}</b>
          </label>`).join("") + `</div>`;
    });
    const sinPrecio = p.consultar || (p.precio == null && !opcionesConPrecio(p).some((o) => o.valores.some((v) => v.precio != null)));
    if (sinPrecio) html += `<label class="campo">Precio cobrado <small>Este producto es «a consultar»: escribe cuánto se cobró.</small>
      <div class="precio-entrada" data-signo="$"><input class="entrada" id="elegir-precio" type="number" inputmode="decimal" min="0" step="0.5"></div></label>`;
  }
  html += `<div class="elegir-cantidad"><span>Cantidad</span><div class="cantidad">
      <button type="button" data-elegir-cant="-1">−</button><span id="elegir-cant">1</span><button type="button" data-elegir-cant="1">+</button></div></div>`;
  $("elegir-cuerpo").innerHTML = html;
  actualizarElegir();
  $("capa-elegir").classList.add("abierta");
  $("capa-elegir").setAttribute("aria-hidden", "false");
  setTimeout(() => ($("elegir-concepto") || $("elegir-precio") || $("elegir-si")).focus(), 60);
}
function cerrarElegir() {
  $("capa-elegir").classList.remove("abierta");
  $("capa-elegir").setAttribute("aria-hidden", "true");
  eligiendo = null;
}
function leerElegir() {
  const p = eligiendo, cantidad = Number($("elegir-cant").textContent) || 1;
  const precioEscrito = $("elegir-precio") ? $("elegir-precio").value : null;
  if (!p) {
    const nombre = $("elegir-concepto").value.trim();
    return { a: { id: null, base: nombre || "Otra cosa", nombre: nombre || "Otra cosa", precio: precioEscrito === "" ? null : Number(precioEscrito) }, cantidad };
  }
  let precio = p.precio != null ? Number(p.precio) : null, extras = 0;
  const partes = [], extrasTxt = [];
  opcionesConPrecio(p).forEach((o, gi) => {
    $("elegir-cuerpo").querySelectorAll(`[data-g="${gi}"]:checked`).forEach((inp) => {
      const v = o.valores[inp.dataset.v];
      if (v.precio != null) { precio = Number(v.precio); partes.push(v.nombre); }
      else if (v.extra) { extras += Number(v.extra); extrasTxt.push(v.nombre); }
    });
  });
  if (precioEscrito != null) precio = precioEscrito === "" ? null : Number(precioEscrito);
  if (precio != null) precio = redondo(precio + extras);
  const nombre = p.nombre + (partes.length ? ` · ${partes.join(", ")}` : "") + (extrasTxt.length ? ` + ${extrasTxt.join(", ")}` : "");
  return { a: { id: p.id, base: p.nombre, nombre, precio }, cantidad };
}
function actualizarElegir() {
  const { a, cantidad } = leerElegir();
  $("elegir-si").textContent = a.precio != null && !isNaN(a.precio) ? `Agregar · ${dinero(a.precio * cantidad)}` : "Agregar";
}
$("elegir-cuerpo").addEventListener("input", actualizarElegir);
$("elegir-cuerpo").addEventListener("change", actualizarElegir);
$("elegir-cuerpo").addEventListener("click", (e) => {
  const b = e.target.closest("[data-elegir-cant]");
  if (!b) return;
  $("elegir-cant").textContent = Math.max(1, Number($("elegir-cant").textContent) + Number(b.dataset.elegirCant));
  actualizarElegir();
});
$("elegir-cuerpo").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("elegir-si").click(); } });
$("elegir-no").addEventListener("click", cerrarElegir);
$("elegir-si").addEventListener("click", () => {
  const { a, cantidad } = leerElegir();
  if (a.precio == null || isNaN(a.precio) || a.precio < 0) { $("elegir-precio")?.focus(); return avisar("Escribe el precio"); }
  cerrarElegir();
  agregarArticulo(a, cantidad);
});

// ---------- Barra inferior y hoja de la cuenta ----------
const totalCuenta = () => sumar(cuenta.articulos, (a) => a.precio * a.cantidad);
function renderBarraCuenta(saltar = false) {
  const n = cuenta.articulos.reduce((s, a) => s + a.cantidad, 0);
  const visible = document.body.dataset.tab === "ventas" && !!CLAVE_CAJA && (n > 0 || !!cuenta.id);
  $("barra-cuenta").classList.toggle("visible", visible);
  document.body.classList.toggle("con-cuenta", visible);
  $("cuenta-num").textContent = n;
  $("cuenta-resumen").textContent = cuenta.id ? "Editando pedido" : resumenArticulos(cuenta.articulos, 2) || "Pedido nuevo";
  $("cuenta-total").textContent = dinero(totalCuenta());
  if (saltar) { $("barra-cuenta").classList.remove("salto"); void $("barra-cuenta").offsetWidth; $("barra-cuenta").classList.add("salto"); }
}

function abrirCuenta() {
  renderCuentaHoja();
  $("capa-cuenta").classList.add("abierta");
  $("capa-cuenta").setAttribute("aria-hidden", "false");
  document.body.classList.add("sin-scroll");
}
function cerrarCuenta() {
  $("capa-cuenta").classList.remove("abierta");
  $("capa-cuenta").setAttribute("aria-hidden", "true");
  document.body.classList.remove("sin-scroll");
}
$("abrir-cuenta").addEventListener("click", abrirCuenta);
$("cobrar").addEventListener("click", abrirCuenta);
$("cuenta-cerrar").addEventListener("click", async () => {
  if (cuenta.id) {
    // Cerrar sin guardar = dejar el pedido como estaba
    if (!(await dialogo({ icono: "✋", titulo: "¿Salir sin guardar?", texto: "Los cambios a este pedido no se guardarán.", si: "Salir sin guardar", no: "Seguir editando" }))) return;
    terminarEdicion();
  }
  cerrarCuenta();
  renderBarraCuenta();
});

function renderCuentaHoja() {
  const c = cuenta, f = c.fecha || fechaCaja, total = totalCuenta();
  $("cuenta-titulo").textContent = c.id ? "Editar pedido" : f === hoy() ? "Pedido nuevo" : `Pedido del ${fechaLarga(f).toLowerCase()}`;
  $("cuenta-cuerpo").innerHTML = `
    ${f !== hoy() && !c.id ? `<p class="aviso-fecha">📅 Se anotará el <b>${esc(fechaLarga(f).toLowerCase())}</b>, no hoy.</p>` : ""}
    <div class="lineas">
      ${c.articulos.map((a, i) => `
        <div class="linea">
          <div class="linea-texto">
            <b>${esc(a.nombre)}</b>
            <label class="precio-mini">$<input type="number" inputmode="decimal" min="0" step="0.5" data-precio="${i}" value="${a.precio}" aria-label="Precio de ${esc(a.nombre)}"> c/u</label>
          </div>
          <div class="cantidad">
            <button type="button" data-menos="${i}" aria-label="Uno menos">${a.cantidad === 1 ? "🗑" : "−"}</button>
            <span>${a.cantidad}</span>
            <button type="button" data-mas="${i}" aria-label="Uno más">+</button>
          </div>
          <span class="linea-sub">${dinero(a.precio * a.cantidad)}</span>
        </div>`).join("") || `<p class="vacio">No hay nada en este pedido.</p>`}
    </div>
    <button type="button" class="agregar-aqui" data-seguir>＋ Agregar más cosas</button>
    <div class="total-cuenta"><span>Total</span><strong>${dinero(total)}</strong></div>
    <div class="campo">Forma de pago
      <div class="chips-elegir">${formasDePago().map((p) => `<button type="button" class="${c.pago === p ? "elegido" : ""}" data-pago="${esc(p)}">${esc(p)}</button>`).join("")}</div>
    </div>
    <div class="dos dos-fijo">
      <label class="campo">Hora <small>${c.id ? "" : "Vacío = hora actual"}</small><input type="time" data-cuenta-hora value="${esc(c.hora || "")}"></label>
      <label class="campo">Nota <small>(opcional)</small><input data-cuenta-nota value="${esc(c.nota || "")}" maxlength="80" placeholder="Ej. para llevar, Juan"></label>
    </div>`;
  $("cuenta-borrar").hidden = !c.id;
  $("cuenta-registrar").textContent = `${c.id ? "Guardar cambios" : "Registrar venta"} · ${dinero(total)}`;
  $("cuenta-registrar").disabled = !c.articulos.length;
}

$("cuenta-cuerpo").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (d.seguir !== undefined) { cerrarCuenta(); setTimeout(() => $("productos-venta").scrollIntoView({ behavior: "smooth" }), 60); return; }
  if (d.pago) cuenta.pago = d.pago;
  if (d.mas) cuenta.articulos[d.mas].cantidad++;
  if (d.menos) {
    const a = cuenta.articulos[d.menos];
    if (--a.cantidad <= 0) cuenta.articulos.splice(Number(d.menos), 1);
  }
  guardarCuenta(); renderCuentaHoja(); renderBarraCuenta(); renderProductos();
});
$("cuenta-cuerpo").addEventListener("input", (e) => {
  const t = e.target;
  if (t.matches("[data-cuenta-nota]")) cuenta.nota = t.value;
  else if (t.matches("[data-cuenta-hora]")) cuenta.hora = t.value;
  else return;
  guardarCuenta();
});
$("cuenta-cuerpo").addEventListener("change", (e) => {
  const t = e.target;
  if (!t.matches("[data-precio]")) return;
  const v = Number(t.value);
  if (t.value === "" || isNaN(v) || v < 0) return renderCuentaHoja();
  cuenta.articulos[t.dataset.precio].precio = redondo(v);
  guardarCuenta(); renderCuentaHoja(); renderBarraCuenta();
});

$("cuenta-registrar").addEventListener("click", () => {
  if (!cuenta.articulos.length) return;
  const f = cuenta.fecha || fechaCaja;
  const r = {
    id: cuenta.id || nuevoId(), tipo: "venta", fecha: f,
    hora: cuenta.hora || (f === hoy() ? horaAhora() : "12:00"),
    articulos: cuenta.articulos.map(({ id, base, nombre, precio, cantidad }) => ({ id, base, nombre, precio, cantidad })),
    total: totalCuenta(), pago: cuenta.pago || formasDePago()[0], nota: (cuenta.nota || "").trim(),
  };
  const editado = !!cuenta.id;
  guardarRegistro(r);
  if (editado) terminarEdicion(); else { cuenta = cuentaVacia(); guardarCuenta(); }
  cerrarCuenta();
  renderCaja();
  avisar(editado ? "Pedido actualizado ✓" : `Venta anotada ✓ ${dinero(r.total)}`);
});

$("cuenta-borrar").addEventListener("click", async () => {
  const r = mes(mesDe(cuenta.fecha)).registros[cuenta.id];
  if (!r) return;
  if (!(await dialogo({ icono: "🗑️", titulo: "¿Borrar este pedido?", texto: `${esc(resumenArticulos(r.articulos, 5))} · <b>${dinero(r.total)}</b>`, si: "Sí, borrar", peligro: true }))) return;
  borrarRegistro(r);
  terminarEdicion();
  cerrarCuenta();
  renderCaja();
  avisar("Pedido borrado");
});

function terminarEdicion() {
  cuenta = cuentaEnEspera || cuentaVacia();
  cuentaEnEspera = null;
  guardarCuenta();
}

// Editar un pedido ya anotado
$("lista-ventas").addEventListener("click", (e) => {
  const b = e.target.closest("[data-editar-venta]");
  if (!b) return;
  const r = mes(mesDe(fechaCaja)).registros[b.dataset.editarVenta];
  if (!r) return;
  if (!cuenta.id) cuentaEnEspera = cuenta; // el pedido nuevo que se estaba armando no se pierde
  cuenta = { id: r.id, fecha: r.fecha, hora: r.hora, articulos: clonar(r.articulos), pago: r.pago, nota: r.nota || "" };
  guardarCuenta();
  abrirCuenta();
});

// =====================================================================
//  COMPRAS Y GASTOS
// =====================================================================
const categoria = (k) => CATEGORIAS_GASTO.find((c) => c[0] === k) || CATEGORIAS_GASTO[3];

function todosLosGastos() {
  return Object.values(caja.meses).flatMap((M) => Object.values(M.registros)).filter((r) => r.tipo === "gasto" && !r.borrado);
}

function renderGastos() {
  renderBarrasFecha();
  const d = totalesDia(fechaCaja);
  const lunes = lunesDe(fechaCaja);
  const semana = totales([0, 1, 2, 3, 4, 5, 6].map((i) => sumarDias(lunes, i)));
  const porCat = {};
  d.g.forEach((g) => (porCat[g.categoria] = redondo((porCat[g.categoria] || 0) + g.monto)));
  $("corte-gastos").innerHTML = `
    <div class="corte-principal">
      <span class="corte-etiqueta">${fechaCaja === hoy() ? "Gastado hoy" : "Gastado ese día"}</span>
      <strong class="corte-total gasto">${dinero(d.compras)}</strong>
      <span class="corte-sub">${d.g.length} compra${d.g.length === 1 ? "" : "s"} · en la semana ${dinero(semana.compras)}</span>
    </div>
    ${d.g.length ? `<div class="corte-pagos">${Object.entries(porCat).map(([k, t]) => `<span><small>${categoria(k)[1]} ${esc(categoria(k)[2])}</small>${dinero(t)}</span>`).join("")}</div>` : ""}`;

  // Compras frecuentes (un toque llena el concepto)
  const conteo = new Map();
  todosLosGastos().sort((a, b) => a.t - b.t).forEach((g) => {
    const k = g.concepto.trim().toLowerCase();
    const x = conteo.get(k) || { concepto: g.concepto.trim(), categoria: g.categoria, monto: g.monto, n: 0 };
    x.n++; x.monto = g.monto; x.categoria = g.categoria; conteo.set(k, x);
  });
  const frecuentes = [...conteo.values()].sort((a, b) => b.n - a.n).slice(0, 8);
  $("gastos-frecuentes").innerHTML = frecuentes.length && !gastoEditando
    ? `<span class="frecuentes-titulo">Lo de siempre:</span>` + frecuentes.map((x) => `<button type="button" class="chip-frecuente" data-frecuente="${esc(x.concepto)}">${categoria(x.categoria)[1]} ${esc(x.concepto)}</button>`).join("")
    : "";
  $("conceptos-gasto").innerHTML = [...conteo.values()].map((x) => `<option value="${esc(x.concepto)}">`).join("");

  // Formulario
  $("gasto-titulo").textContent = gastoEditando ? "Editar compra" : fechaCaja === hoy() ? "Anotar una compra" : `Anotar compra del ${fechaLarga(fechaCaja).toLowerCase()}`;
  $("gasto-categorias").innerHTML = CATEGORIAS_GASTO.map(([k, ic, t]) => `<button type="button" class="${categoriaGasto === k ? "elegido" : ""}" data-categoria="${k}">${ic} ${t}</button>`).join("");
  $("gasto-guardar").textContent = gastoEditando ? "Guardar cambios" : "＋ Anotar compra";
  $("gasto-cancelar").hidden = $("gasto-borrar").hidden = !gastoEditando;

  // Lista
  $("lista-gastos").innerHTML = d.g.length ? [...d.g].reverse().map((g) => `
    <button class="fila fila-registro ${gastoEditando?.id === g.id ? "editando" : ""}" data-editar-gasto="${esc(g.id)}">
      <span class="num">${categoria(g.categoria)[1]}</span>
      <span class="fila-texto">
        <span class="fila-nombre">${esc(g.concepto)}</span>
        <span class="fila-detalle">${esc(categoria(g.categoria)[2])} · ${esc(g.hora || "")}${g.nota ? " · " + esc(g.nota) : ""}</span>
      </span>
      <strong class="monto gasto">${dinero(g.monto)}</strong>
    </button>`).join("") + `<div class="total-lista"><span>Total gastado</span><strong>${dinero(d.compras)}</strong></div>`
    : `<p class="vacio">No hay compras anotadas ${fechaCaja === hoy() ? "hoy" : "ese día"}.</p>`;
}

function limpiarFormGasto() {
  gastoEditando = null;
  $("gasto-concepto").value = $("gasto-monto").value = $("gasto-nota").value = "";
  $("gasto-monto").placeholder = "";
}

$("form-gasto").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-categoria], button[data-frecuente]");
  if (!b) return;
  if (b.dataset.categoria) { categoriaGasto = b.dataset.categoria; renderGastos(); return; }
  const x = todosLosGastos().filter((g) => g.concepto.trim().toLowerCase() === b.dataset.frecuente.toLowerCase()).sort((a, c) => c.t - a.t)[0];
  $("gasto-concepto").value = b.dataset.frecuente;
  if (x) { categoriaGasto = x.categoria; $("gasto-monto").placeholder = `La vez pasada: ${x.monto}`; }
  renderGastos();
  $("gasto-monto").focus();
});
$("gasto-concepto").addEventListener("change", () => {
  const k = $("gasto-concepto").value.trim().toLowerCase();
  const x = todosLosGastos().filter((g) => g.concepto.trim().toLowerCase() === k).sort((a, c) => c.t - a.t)[0];
  if (x && !gastoEditando) { categoriaGasto = x.categoria; $("gasto-monto").placeholder = `La vez pasada: ${x.monto}`; renderGastos(); }
});

$("form-gasto").addEventListener("submit", (e) => {
  e.preventDefault();
  const concepto = $("gasto-concepto").value.trim(), monto = Number($("gasto-monto").value);
  if (!concepto) return $("gasto-concepto").focus();
  if ($("gasto-monto").value === "" || isNaN(monto) || monto < 0) return $("gasto-monto").focus();
  const r = {
    id: gastoEditando?.id || nuevoId(), tipo: "gasto", fecha: gastoEditando?.fecha || fechaCaja,
    hora: gastoEditando?.hora || (fechaCaja === hoy() ? horaAhora() : "12:00"),
    concepto, monto: redondo(monto), categoria: categoriaGasto, nota: $("gasto-nota").value.trim(),
  };
  const editado = !!gastoEditando;
  limpiarFormGasto();
  guardarRegistro(r);
  avisar(editado ? "Compra actualizada ✓" : `Compra anotada ✓ ${dinero(r.monto)}`);
});
$("gasto-cancelar").addEventListener("click", () => { limpiarFormGasto(); renderGastos(); });
$("gasto-borrar").addEventListener("click", async () => {
  const g = gastoEditando;
  if (!g || !(await dialogo({ icono: "🗑️", titulo: `¿Borrar «${g.concepto}»?`, texto: `Compra de <b>${dinero(g.monto)}</b>.`, si: "Sí, borrar", peligro: true }))) return;
  limpiarFormGasto();
  borrarRegistro(g);
  avisar("Compra borrada");
});
$("lista-gastos").addEventListener("click", (e) => {
  const b = e.target.closest("[data-editar-gasto]");
  if (!b) return;
  const g = mes(mesDe(fechaCaja)).registros[b.dataset.editarGasto];
  if (!g) return;
  gastoEditando = g;
  categoriaGasto = g.categoria;
  $("gasto-concepto").value = g.concepto;
  $("gasto-monto").value = g.monto;
  $("gasto-nota").value = g.nota || "";
  renderGastos();
  $("form-gasto").scrollIntoView({ behavior: "smooth", block: "start" });
});

// =====================================================================
//  SEMANA (tabla comparativa) Y MES
// =====================================================================
function diasDeSemana(lunes) {
  const abiertos = diasAbiertos();
  return [0, 1, 2, 3, 4, 5, 6].map((i) => sumarDias(lunes, i)).filter((f) => abiertos.includes(diaSemana(f)) || hayDatos(f));
}
const porcentaje = (a, b) => (b ? Math.round(((a - b) / Math.abs(b)) * 100) : null);
const flecha = (p) => (p == null ? "" : p > 0 ? `<span class="sube">▲ ${p}%</span>` : p < 0 ? `<span class="baja">▼ ${Math.abs(p)}%</span>` : `<span>= igual</span>`);

function renderSemana() {
  const hoyF = hoy(), esActual = semanaCaja === lunesDe(hoyF);
  const dias = diasDeSemana(semanaCaja);
  const s = totales(dias);
  $("barra-semana").innerHTML = `
    <button class="icono flecha" data-mover-semana="-7" aria-label="Semana anterior">◀</button>
    <div class="fecha-centro"><strong>Semana del ${esc(rango(dias.length ? dias : [semanaCaja]))}</strong>
      <small>${esActual ? "Esta semana" : `<span class="otro-dia">Otra semana</span>`}</small></div>
    <button class="icono flecha" data-mover-semana="7" ${esActual ? "disabled" : ""} aria-label="Semana siguiente">▶</button>
    <div class="fecha-pie">
      ${esActual ? "" : `<button class="enlace-hoy" data-semana-actual>↩ Esta semana</button>`}
      <button class="nube" data-nube></button>
    </div>`;
  ponerEstado(estadoNube.estado, estadoNube.error);

  $("semana-titulo").textContent = `Ventas – Semana ${rango(dias.length ? dias : [semanaCaja])}`;
  const celda = (n, futuro) => (futuro ? `<td class="futuro">—</td>` : `<td>${dinero(n)}</td>`);
  $("tabla-semana").innerHTML = `
    <thead><tr><th>Día</th><th>Ventas</th><th>Compras</th><th>Ganancia</th></tr></thead>
    <tbody>${s.dias.map((d) => {
      const futuro = d.f > hoyF;
      return `<tr data-ver-dia="${d.f}" class="${d.f === hoyF ? "es-hoy" : ""} ${futuro ? "fila-futuro" : ""}">
        <td>${esc(diaCorto(d.f))}${d.f === hoyF ? ` <span class="etiqueta-hoy">hoy</span>` : ""}</td>
        ${celda(d.ventas, futuro)}${celda(d.compras, futuro)}
        ${futuro ? `<td class="futuro">—</td>` : `<td class="${d.ganancia < 0 ? "negativo" : ""}">${dinero(d.ganancia)}</td>`}
      </tr>`;
    }).join("")}</tbody>
    <tfoot><tr><td>TOTAL</td><td>${dinero(s.ventas)}</td><td>${dinero(s.compras)}</td><td class="${s.ganancia < 0 ? "negativo" : ""}">${dinero(s.ganancia)}</td></tr></tfoot>`;

  // Tarjetas con datos útiles
  // En la semana en curso se compara contra los mismos días de la semana anterior (ej. lunes a jueves)
  const limite = esActual ? (diaSemana(hoyF) + 6) % 7 : 6;
  const anterior = totales(diasDeSemana(sumarDias(semanaCaja, -7)).filter((f) => (diaSemana(f) + 6) % 7 <= limite));
  const hastaTexto = esActual && limite < 6 ? `de lunes a ${DIAS_LARGO[diaSemana(hoyF)].toLowerCase()} ` : "";
  const conVentas = s.dias.filter((d) => d.ventas > 0);
  const mejor = [...conVentas].sort((a, b) => b.ventas - a.ventas)[0];
  const top = masVendidos(s.v).slice(0, 6);
  const maxTop = top[0]?.cantidad || 1;
  const porCat = {};
  s.g.forEach((g) => (porCat[g.categoria] = redondo((porCat[g.categoria] || 0) + g.monto)));
  const pagos = porPago(s.v);
  const margen = s.ventas ? Math.round((s.ganancia / s.ventas) * 100) : null;

  $("datos-semana").innerHTML = !s.v.length && !s.g.length ? `<p class="vacio">No hay ventas ni compras anotadas esta semana.</p>` : `
    <div class="tarjeta dato">
      <h3>📈 Contra la semana anterior</h3>
      ${hastaTexto ? `<p class="ayuda">Se compara ${hastaTexto}de las dos semanas, para que sea justo.</p>` : ""}
      ${anterior.ventas || anterior.compras ? `
      <ul class="lista-datos">
        <li><span>Ventas</span><b>${dinero(s.ventas)}</b>${flecha(porcentaje(s.ventas, anterior.ventas))}</li>
        <li><span>Compras</span><b>${dinero(s.compras)}</b>${flecha(porcentaje(s.compras, anterior.compras))}</li>
        <li><span>Ganancia</span><b>${dinero(s.ganancia)}</b>${flecha(porcentaje(s.ganancia, anterior.ganancia))}</li>
      </ul>
      <p class="ayuda">La semana anterior${hastaTexto ? " " + hastaTexto.trim() : ""}: ventas ${dinero(anterior.ventas)}, compras ${dinero(anterior.compras)}, ganancia ${dinero(anterior.ganancia)}.</p>`
      : `<p class="ayuda">Todavía no hay datos de la semana anterior para comparar.</p>`}
    </div>
    <div class="tarjeta dato">
      <h3>🧾 Pedidos</h3>
      <ul class="lista-datos">
        <li><span>Pedidos</span><b>${s.v.length}</b></li>
        <li><span>Promedio por pedido</span><b>${s.v.length ? dinero(s.ventas / s.v.length) : "—"}</b></li>
        ${mejor ? `<li><span>Mejor día</span><b>${esc(diaCorto(mejor.f))} · ${dinero(mejor.ventas)}</b></li>` : ""}
        ${margen != null ? `<li><span>De cada $100 vendidos quedan</span><b class="${margen < 0 ? "negativo" : ""}">${dinero(margen)}</b></li>` : ""}
        ${Object.entries(pagos).map(([p, t]) => `<li><span>${esc(p)}</span><b>${dinero(t)}</b></li>`).join("")}
      </ul>
    </div>
    ${top.length ? `
    <div class="tarjeta dato">
      <h3>⭐ Lo más vendido</h3>
      <ol class="ranking">${top.map((x) => `
        <li><span class="ranking-nombre">${esc(x.nombre)}</span><span class="ranking-barra"><i style="width:${Math.round((x.cantidad / maxTop) * 100)}%"></i></span><b>${x.cantidad}</b><small>${dinero(x.dinero)}</small></li>`).join("")}
      </ol>
    </div>` : ""}
    ${s.g.length ? `
    <div class="tarjeta dato">
      <h3>🛒 ¿En qué se gastó?</h3>
      <ul class="lista-datos">${Object.entries(porCat).sort((a, b) => b[1] - a[1]).map(([k, t]) =>
        `<li><span>${categoria(k)[1]} ${esc(categoria(k)[2])}</span><b>${dinero(t)}</b><small>${Math.round((t / s.compras) * 100)}%</small></li>`).join("")}
      </ul>
    </div>` : ""}`;

  renderMes();
}

function renderMes() {
  // Mes de la semana que se ve (el del jueves, para semanas entre dos meses)
  const m = mesDe(sumarDias(semanaCaja, 3));
  const [y, mm] = m.split("-").map(Number);
  const primero = `${m}-01`, ultimo = aFecha(new Date(y, mm, 0, 12));
  const hoyF = hoy(), abiertos = diasAbiertos();
  const semanas = [];
  for (let l = lunesDe(primero); l <= ultimo && l <= hoyF; l = sumarDias(l, 7)) {
    const fechas = [0, 1, 2, 3, 4, 5, 6].map((i) => sumarDias(l, i))
      .filter((f) => f >= primero && f <= ultimo && (abiertos.includes(diaSemana(f)) || hayDatos(f)));
    if (fechas.length) semanas.push({ lunes: l, fechas, ...totales(fechas) });
  }
  const t = { ventas: sumar(semanas, (x) => x.ventas), compras: sumar(semanas, (x) => x.compras) };
  t.ganancia = redondo(t.ventas - t.compras);
  $("mes-titulo").textContent = `📅 ${nombreMes(m)}`;
  $("tabla-mes").innerHTML = `
    <thead><tr><th>Semana</th><th>Ventas</th><th>Compras</th><th>Ganancia</th></tr></thead>
    <tbody>${semanas.map((x) => `
      <tr data-ver-semana="${x.lunes}" class="${x.lunes === semanaCaja ? "es-hoy" : ""}">
        <td>${esc(rangoCorto(x.fechas))}</td><td>${dinero(x.ventas)}</td><td>${dinero(x.compras)}</td>
        <td class="${x.ganancia < 0 ? "negativo" : ""}">${dinero(x.ganancia)}</td>
      </tr>`).join("") || `<tr><td colspan="4" class="futuro">Sin semanas todavía</td></tr>`}</tbody>
    <tfoot><tr><td>TOTAL</td><td>${dinero(t.ventas)}</td><td>${dinero(t.compras)}</td><td class="${t.ganancia < 0 ? "negativo" : ""}">${dinero(t.ganancia)}</td></tr></tfoot>`;
}

document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-mover-semana], [data-semana-actual], [data-ver-semana]");
  if (!b) return;
  if (b.dataset.verSemana) semanaCaja = b.dataset.verSemana;
  else if (b.dataset.semanaActual !== undefined) semanaCaja = lunesDe(hoy());
  else {
    const nueva = sumarDias(semanaCaja, Number(b.dataset.moverSemana));
    if (nueva > lunesDe(hoy())) return;
    semanaCaja = nueva;
  }
  renderSemana();
  if (b.dataset.verSemana) $("tab-semana").scrollIntoView({ behavior: "smooth" });
  actualizarDesdeNube();
});

// Detalle de un día de la tabla
let diaViendo = null;
$("tabla-semana").addEventListener("click", (e) => {
  const tr = e.target.closest("[data-ver-dia]");
  if (!tr || tr.dataset.verDia > hoy()) return;
  diaViendo = tr.dataset.verDia;
  const d = totalesDia(diaViendo);
  $("dia-titulo").textContent = fechaLarga(diaViendo);
  $("dia-cuerpo").innerHTML = `
    <div class="corte corte-mini">
      <div class="corte-balance">
        <span>Ventas <b>${dinero(d.ventas)}</b></span><span>Compras <b>${dinero(d.compras)}</b></span>
        <span class="${d.ganancia < 0 ? "negativo" : "positivo"}">Ganancia <b>${dinero(d.ganancia)}</b></span>
      </div>
    </div>
    <h3 class="sub-detalle">💰 Pedidos (${d.v.length})</h3>
    ${d.v.map((v) => `<div class="fila"><span class="fila-texto"><span class="fila-nombre">${esc(resumenArticulos(v.articulos))}</span>
      <span class="fila-detalle">${esc(v.hora || "")} · ${esc(v.pago || "")}${v.nota ? " · " + esc(v.nota) : ""}</span></span><strong class="monto">${dinero(v.total)}</strong></div>`).join("") || `<p class="vacio">Sin pedidos.</p>`}
    <h3 class="sub-detalle">🛒 Compras (${d.g.length})</h3>
    ${d.g.map((g) => `<div class="fila"><span class="fila-texto"><span class="fila-nombre">${esc(g.concepto)}</span>
      <span class="fila-detalle">${categoria(g.categoria)[1]} ${esc(categoria(g.categoria)[2])}${g.nota ? " · " + esc(g.nota) : ""}</span></span><strong class="monto gasto">${dinero(g.monto)}</strong></div>`).join("") || `<p class="vacio">Sin compras.</p>`}`;
  $("capa-dia").classList.add("abierta");
  $("capa-dia").setAttribute("aria-hidden", "false");
  document.body.classList.add("sin-scroll");
});
function cerrarDia() {
  $("capa-dia").classList.remove("abierta");
  $("capa-dia").setAttribute("aria-hidden", "true");
  document.body.classList.remove("sin-scroll");
}
$("dia-cerrar").addEventListener("click", cerrarDia);
$("dia-ir").addEventListener("click", () => { cerrarDia(); fechaCaja = diaViendo; mostrarTab("ventas"); });

// ---------- Exportar ----------
function datosSemanaTexto() {
  const dias = diasDeSemana(semanaCaja).filter((f) => f <= hoy());
  return { dias, s: totales(dias), titulo: `Semana del ${rango(dias.length ? dias : [semanaCaja])}` };
}

$("copiar-semana").addEventListener("click", async () => {
  const { s, titulo } = datosSemanaTexto();
  const nombre = PUBLICADO?.NEGOCIO?.nombre || "Catorce 81";
  const texto = [
    `*${nombre} — ${titulo}*`, "",
    ...s.dias.map((d) => `${diaCorto(d.f)}: ventas ${dinero(d.ventas)} · compras ${dinero(d.compras)} · ganancia ${dinero(d.ganancia)}`),
    "", `*TOTAL: ventas ${dinero(s.ventas)} · compras ${dinero(s.compras)} · ganancia ${dinero(s.ganancia)}*`,
  ].join("\n");
  try { await navigator.clipboard.writeText(texto); avisar("Copiado ✓ pégalo en WhatsApp"); }
  catch { await alerta("Copia este texto", `<textarea class="entrada" rows="9" readonly>${esc(texto)}</textarea>`, "📋"); }
});

$("excel-semana").addEventListener("click", () => {
  const { s, titulo } = datosSemanaTexto();
  const c = (x) => `"${String(x ?? "").replace(/"/g, '""')}"`;
  const n = (x) => redondo(x).toFixed(2);
  const filas = [
    [c(titulo)], [],
    ["Día", "Ventas", "Compras", "Ganancia"].map(c),
    ...s.dias.map((d) => [c(diaCorto(d.f)), n(d.ventas), n(d.compras), n(d.ganancia)]),
    [c("TOTAL"), n(s.ventas), n(s.compras), n(s.ganancia)],
    [], [c("PEDIDOS")],
    ["Fecha", "Hora", "Artículos", "Forma de pago", "Total", "Nota"].map(c),
    ...s.v.map((v) => [c(v.fecha), c(v.hora), c(resumenArticulos(v.articulos)), c(v.pago), n(v.total), c(v.nota)]),
    [], [c("COMPRAS")],
    ["Fecha", "Hora", "Concepto", "Tipo", "Monto", "Nota"].map(c),
    ...s.g.map((g) => [c(g.fecha), c(g.hora), c(g.concepto), c(categoria(g.categoria)[2]), n(g.monto), c(g.nota)]),
  ];
  const csv = "﻿" + filas.map((f) => f.join(",")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = `catorce81-semana-${semanaCaja}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  avisar("Archivo descargado ✓");
});

$("imprimir-semana").addEventListener("click", () => window.print());

// ---------- Teclas y arranque ----------
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || $("confirmar").classList.contains("abierta")) return;
  if ($("capa-elegir").classList.contains("abierta")) cerrarElegir();
  else if ($("capa-cuenta").classList.contains("abierta")) $("cuenta-cerrar").click();
  else if ($("capa-dia").classList.contains("abierta")) cerrarDia();
});

// Si el pedido guardado era una edición a medias (se recargó la página), se descarta la edición
if (cuenta.id) { cuenta = cuentaVacia(); guardarCuenta(); }
// A medianoche (o al volver otro día) la fecha de trabajo pasa a hoy
let ultimoHoy = hoy();
setInterval(() => {
  if (hoy() !== ultimoHoy) { if (fechaCaja === ultimoHoy) fechaCaja = hoy(); if (semanaCaja < lunesDe(hoy()) && semanaCaja === lunesDe(ultimoHoy)) semanaCaja = lunesDe(hoy()); ultimoHoy = hoy(); renderCaja(); }
}, 60000);

cajaMostrarTab(document.body.dataset.tab || "");
