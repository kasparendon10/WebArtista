/* =========================================================
   certificado.js · Verificación de certificados de autenticidad
   Lee la pestaña "Certificados" de Google Sheets (gviz) y muestra la ficha.
   Enlace directo: certificado.html?id=JD-2026-O01  (también ?cert=...)
   ========================================================= */
const SHEET_ID = "https://docs.google.com/spreadsheets/d/e/2PACX-1vTRnjJIukAxSW4GMVtek4aUIfZVHs4PEa5VxLP_LWO-7Fnc2mSJWpkM4ErA-D_CBclJKFB8PeTTF78X/pub?gid=155708808&single=true&output=csv";   // ← el ID de tu hoja (texto largo entre /d/ y /edit en su dirección)
const HOJA = "Certificados";      // nombre exacto de la pestaña

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
/* Normaliza un código: sin espacios, mayúsculas y guiones unificados */
const norm = s => String(s || "").replace(/[\u2010-\u2015\u2212]/g, "-").replace(/\s+/g, "").toUpperCase();

/*TEST_START*/
/* Convierte la respuesta de gviz en una lista de objetos { codigo, titulo, ... } */
function parseGviz(txt) {
  const j = JSON.parse(txt.slice(txt.indexOf("{"), txt.lastIndexOf("}") + 1));
  if (j.status === "error") throw new Error("gviz");
  const val = c => !c ? "" : typeof c.v === "number" ? String(c.v) : String(c.f ?? c.v ?? "");
  let cols = j.table.cols.map(c => (c.label || "").trim().toLowerCase());
  const rows = j.table.rows.map(r => r.c.map(val));
  if (!cols.some(Boolean)) cols = (rows.shift() || []).map(s => s.trim().toLowerCase());   // si no detectó encabezados
  return rows.map(r => Object.fromEntries(cols.map((k, i) => [k, (r[i] || "").trim()]))).filter(o => o.codigo);
}
/*TEST_END*/

/* Enlaces de Drive → imagen visible (solo https) */
function imagen(u) {
  u = (u || "").trim();
  const m = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?.*?id=)([\w-]+)/);
  if (m) return `https://drive.google.com/thumbnail?id=${m[1]}&sz=w1600`;
  return /^https:\/\//.test(u) ? u : "";
}

let datos = null;
async function cargar() {
  if (datos) return datos;
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&headers=1&sheet=${encodeURIComponent(HOJA)}`;
  const r = await fetch(url);
  if (!r.ok) throw new Error("http " + r.status);
  datos = parseGviz(await r.text());
  return datos;
}

/* Mensajes de estado */
function mensaje(html, mal) {
  const e = $("#estado"); e.innerHTML = html; e.className = "estado" + (mal ? " mal" : ""); e.hidden = false;
  $("#ficha").hidden = true;
}
function ocultarMensaje() { $("#estado").hidden = true; }

function insignia(estado) {
  const t = (estado || "").toLowerCase();
  if (/anul|revoc/.test(t)) return { c: "no", txt: "Certificado anulado" };
  if (/autent/.test(t)) return { c: "ok", txt: estado };
  return { c: "reg", txt: estado || "Registrada" };
}
const fila = (k, v) => v ? `<dt>${k}</dt><dd>${esc(v)}</dd>` : "";
const parrafos = t => String(t || "").split(/\n+/).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join("");

function pintar(o) {
  const b = insignia(o.estado), src = imagen(o.imagen_url);
  const expos = String(o.exposiciones || "").split(";").map(s => s.trim()).filter(Boolean);
  const ficha = $("#ficha");
  ficha.innerHTML = `
    ${src ? `<figure class="foto"><img src="${esc(src)}" alt="${esc(o.titulo)}"></figure>` : ""}
    <div class="datos">
      <p class="badge ${b.c}"><span aria-hidden="true">${b.c === "no" ? "✕" : "✓"}</span> ${esc(b.txt)}</p>
      <p class="codigo">Código ${esc(o.codigo)}</p>
      <h2>${esc(o.titulo)}</h2>
      <p class="artista">${esc(o.artista)}${o.anio ? " · " + esc(o.anio) : ""}</p>
      <dl>
        ${fila("Título", o.titulo)}${fila("Artista", o.artista)}${fila("Año", o.anio)}${fila("Técnica", o.tecnica)}
        ${fila("Dimensiones", o.medidas)}${fila("Edición", o.edicion)}${fila("Fecha de emisión", o.fecha_emision)}${fila("Radicado DNDA", o.dnda)}
      </dl>
    </div>
    ${o.descripcion || expos.length ? `<div class="extra">
      ${o.descripcion ? `<section class="bloque"><h3>Memoria de la obra</h3>${parrafos(o.descripcion)}</section>` : ""}
      ${expos.length ? `<section class="bloque"><h3>Historial de exposiciones</h3><ul class="expos">${expos.map(x => `<li>${esc(x)}</li>`).join("")}</ul></section>` : ""}
    </div>` : ""}`;
  const im = $("img", ficha); if (im) im.onerror = () => im.closest(".foto").remove();
  ocultarMensaje(); ficha.hidden = false;
}

async function consultar(codigo, actualizarURL = true) {
  const q = norm(codigo);
  if (!q) return;
  mensaje('<span class="spin"></span>Consultando el registro…');
  try {
    const o = (await cargar()).find(x => norm(x.codigo) === q);
    if (!o) return mensaje(`No encontramos el código <strong>${esc(codigo.trim())}</strong>. Revisa que esté escrito igual que en el certificado.`, true);
    pintar(o);
    if (actualizarURL) history.replaceState(null, "", "?id=" + encodeURIComponent(o.codigo));
    document.title = `${o.titulo} · Certificado ${o.codigo}`;
  } catch (e) {
    console.error("Certificados:", e);
    mensaje("No pudimos conectar con el registro en este momento. Inténtalo de nuevo en unos minutos.", true);
  }
}

$("#year").textContent = new Date().getFullYear();
$("#form").addEventListener("submit", e => { e.preventDefault(); consultar($("#codigo").value); });
const p = new URLSearchParams(location.search), inicial = p.get("id") || p.get("cert");
if (inicial) { $("#codigo").value = inicial; consultar(inicial, false); }