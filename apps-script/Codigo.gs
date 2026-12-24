/**
 * Velas de Mayan: conexión entre la página y la hoja "Pedidos Velas de Mayan".
 * Se pega en la hoja: Extensiones > Apps Script. Luego Implementar > Nueva implementación > App web.
 */

// Clave del taller: los dibujos que Mayan toca, en orden.
// Dibujos posibles: osito, corazon, estrella, luna. Puedes poner más de 4 para que sea más segura.
const CLAVE = "osito-corazon-estrella-luna";

const HOJA = "Pedidos";
const CARPETA_FOTOS = "Fotos Velas de Mayan";
const ZONA = "America/Bogota";
// Columnas de la hoja Pedidos (la H, Total, la calcula la hoja sola)
const C = {id:1, recibo:2, fecha:3, cliente:4, whatsapp:5, detalle:6, velas:7, total:8, pagado:9, entregado:10, origen:11, hechas:12, datos:13};

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.accion === "pedidos") {
    if (!claveOk(p.clave)) return salida({ok: false, error: "clave"});
    return salida({ok: true, pedidos: leer()});
  }
  return salida({ok: true, msg: "Velas de Mayan"});
}

function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return salida({ok: false, error: "json"}); }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const taller = d.clave != null && claveOk(d.clave);
    if (d.accion === "nuevo") return salida({ok: true, pedido: nuevo(d.pedido || {}, taller)});
    if (!taller) return salida({ok: false, error: "clave"});
    if (d.accion === "guardar") return salida({ok: true, pedido: guardar(d.pedido || {})});
    if (d.accion === "foto") return salida({ok: true, id: foto(d.base64)});
    if (d.accion === "borrar") return salida({ok: borrar(d.id)});
    return salida({ok: false, error: "accion"});
  } finally {
    lock.releaseLock();
  }
}

// Bloquea 10 minutos después de 10 intentos con clave equivocada
function claveOk(clave) {
  const cache = CacheService.getScriptCache();
  const fallos = Number(cache.get("fallos") || 0);
  if (fallos >= 10) return false;
  if (String(clave) === CLAVE) return true;
  cache.put("fallos", String(fallos + 1), 600);
  return false;
}

function hoja() { return SpreadsheetApp.getActive().getSheetByName(HOJA); }

function leer() {
  const sh = hoja(), n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, C.datos).getValues().filter(r => r[0]).map(r => {
    let o = {};
    try { o = JSON.parse(r[C.datos - 1]) || {}; } catch (err) {}
    // Lo que se cambie a mano en la hoja también cuenta
    o.id = String(r[C.id - 1]);
    o.numero = Number(String(r[C.recibo - 1]).replace(/\D/g, "")) || o.numero || 0;
    o.fecha = r[C.fecha - 1] instanceof Date ? Utilities.formatDate(r[C.fecha - 1], ZONA, "yyyy-MM-dd") : String(r[C.fecha - 1] || o.fecha || "");
    o.cliente = String(r[C.cliente - 1] || o.cliente || "");
    o.whatsapp = String(r[C.whatsapp - 1] || "");
    o.pagado = /^s/i.test(String(r[C.pagado - 1]));
    o.entregado = /^s/i.test(String(r[C.entregado - 1]));
    const origen = String(r[C.origen - 1] || "");
    o.confirmado = !/por confirmar/i.test(origen);
    o.origen = origen.replace(/\s*\(por confirmar\)/i, "");
    o.velas = Array.isArray(o.velas) ? o.velas : [];
    return o;
  });
}

function limpiar(p) {
  const t = (v, n) => String(v == null ? "" : v).slice(0, n);
  const velas = (Array.isArray(p.velas) ? p.velas : []).slice(0, 60).map(v => ({
    forma: v.forma === "corazon" ? "corazon" : "osito",
    c1: t(v.c1, 20), c2: v.c2 ? t(v.c2, 20) : null, esc: v.esc ? t(v.esc, 20) : null,
    aroma: v.aroma === "lavanda" ? "lavanda" : "vainilla",
    q: Math.max(1, Math.min(50, Number(v.q) || 1)),
    para: t(v.para, 60), hecha: !!v.hecha, foto: v.foto ? t(v.foto, 120) : undefined
  }));
  return {cliente: t(p.cliente, 80), whatsapp: t(p.whatsapp, 20).replace(/[^\d+ ]/g, ""), detalle: t(p.detalle, 2000), velas: velas};
}

function fila(o) {
  const cant = o.velas.reduce((a, v) => a + v.q, 0), hechas = o.velas.filter(v => v.hecha).reduce((a, v) => a + v.q, 0);
  return {
    izq: [o.id, "'" + String(o.numero).padStart(4, "0"), o.fecha, o.cliente, o.whatsapp, o.detalle, cant],
    der: [o.pagado ? "Sí" : "No", o.entregado ? "Sí" : "No", o.origen + (o.confirmado === false ? " (por confirmar)" : ""), hechas, JSON.stringify(o)]
  };
}

function escribir(r, o) {
  const sh = hoja(), f = fila(o);
  sh.getRange(r, 1, 1, 7).setValues([f.izq]);
  sh.getRange(r, C.pagado, 1, 5).setValues([f.der]);
}

function nuevo(p, taller) {
  const sh = hoja(), lista = leer();
  const usados = new Set(lista.map(o => o.numero));
  let numero = lista.reduce((m, o) => Math.max(m, o.numero || 0), 0) + 1;
  const pedido = Number(p.numero);
  if (taller && pedido > 0 && !usados.has(pedido)) numero = pedido;
  const o = Object.assign(limpiar(p), {
    id: "r" + String(numero).padStart(4, "0"), numero: numero,
    fecha: Utilities.formatDate(new Date(), ZONA, "yyyy-MM-dd"),
    pagado: taller ? !!p.pagado : false, entregado: false, origen: taller ? "Taller" : "Cliente", confirmado: taller, creado: Date.now()
  });
  if (!o.velas.length) throw new Error("sin velas");
  escribir(Math.max(sh.getLastRow(), 1) + 1, o);
  return o;
}

function guardar(p) {
  const sh = hoja(), n = sh.getLastRow();
  const ids = n > 1 ? sh.getRange(2, 1, n - 1, 1).getValues().map(r => String(r[0])) : [];
  const i = ids.indexOf(String(p.id));
  if (i < 0) throw new Error("no existe");
  const antes = leer().find(o => o.id === String(p.id)) || {};
  const o = Object.assign({}, antes, limpiar(Object.assign({}, antes, p)), {
    id: antes.id, numero: antes.numero, fecha: antes.fecha, origen: antes.origen, creado: antes.creado,
    pagado: !!p.pagado, entregado: !!p.entregado,
    confirmado: p.confirmado != null ? !!p.confirmado : antes.confirmado !== false
  });
  if (!o.detalle) o.detalle = antes.detalle || "";
  escribir(i + 2, o);
  return o;
}

function borrar(id) {
  const sh = hoja(), n = sh.getLastRow();
  if (n < 2) return false;
  const ids = sh.getRange(2, 1, n - 1, 1).getValues().map(r => String(r[0]));
  const i = ids.indexOf(String(id));
  if (i < 0) return false;
  sh.deleteRow(i + 2);
  return true;
}

function foto(base64) {
  if (!base64 || base64.length > 8000000) throw new Error("foto");
  const it = DriveApp.getFoldersByName(CARPETA_FOTOS);
  const carpeta = it.hasNext() ? it.next() : DriveApp.createFolder(CARPETA_FOTOS);
  const blob = Utilities.newBlob(Utilities.base64Decode(base64), "image/jpeg", "vela-" + Date.now() + ".jpg");
  const file = carpeta.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return file.getId();
}

function salida(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
