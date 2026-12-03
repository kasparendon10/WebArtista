/* =========================================================
   comun.js · Configuración y utilidades compartidas. Todo el contenido vive en Google Sheets (3 pestañas).
   Aquí solo editas CONFIG una vez.
   ========================================================= */
const CONFIG = {
  whatsapp: "573218370674",   // con indicativo, sin "+"
  artista: "Jhair Andres Diaz",
  intervalo: 6000,            // milisegundos entre videos (6000 = 6 s)
  // Reemplaza cada ruta por la URL CSV publicada de la pestaña (Archivo > Compartir > Publicar en la web > CSV)
  fuentes: {
    obras: "https://docs.google.com/spreadsheets/d/e/2PACX-1vTRnjJIukAxSW4GMVtek4aUIfZVHs4PEa5VxLP_LWO-7Fnc2mSJWpkM4ErA-D_CBclJKFB8PeTTF78X/pub?gid=0&single=true&output=csv",
    exposiciones: "https://docs.google.com/spreadsheets/d/e/2PACX-1vTRnjJIukAxSW4GMVtek4aUIfZVHs4PEa5VxLP_LWO-7Fnc2mSJWpkM4ErA-D_CBclJKFB8PeTTF78X/pub?gid=1824176779&single=true&output=csv",
    videos: "https://docs.google.com/spreadsheets/d/e/2PACX-1vTRnjJIukAxSW4GMVtek4aUIfZVHs4PEa5VxLP_LWO-7Fnc2mSJWpkM4ErA-D_CBclJKFB8PeTTF78X/pub?gid=748190895&single=true&output=csv"
  },
  // Portada que se muestra cuando NO hay exposición actual ni próxima
  portadaBase: {
    tag: "Pintura figurativa · Zona Cafetera",
    titulo: "Jhair Andres Diaz",
    sub: "Memoria, oficio y paisaje de la montaña cafetera.",
    img: "/img/jhairportada.jpg"
  }
};

/* ---------- Utilidades ---------- */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const FALLBACK = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000"><rect width="100%" height="100%" fill="#E8E1D3"/><text x="50%" y="50%" fill="#5C564E" font-family="Georgia" font-size="28" text-anchor="middle">Imagen pendiente</text></svg>');
const conRespaldo = i => i.addEventListener("error", () => { i.src = FALLBACK; }, { once: true });
const hoy = () => new Date().toLocaleDateString("sv-SE"); // AAAA-MM-DD en hora local
const fecha = s => new Date(s + "T00:00").toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" });
const wa = t => `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(t)}`;

/* Convierte un enlace de Google Drive en imagen visible. En Drive: Compartir > "Cualquier persona con el enlace" */
function img(u) {
  const m = u && u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?.*?id=)([\w-]+)/);
  return m ? `https://drive.google.com/thumbnail?id=${m[1]}&sz=w1400` : u;
}

/* Lector CSV (soporta comas, comillas y saltos de línea dentro de una celda) */
function parseCSV(t) {
  t = t.replace(/^\uFEFF/, ""); const filas = []; let f = "", fila = [], q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ",") { fila.push(f); f = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; fila.push(f); f = ""; filas.push(fila); fila = []; }
    else f += c;
  }
  if (f || fila.length) { fila.push(f); filas.push(fila); }
  const [cab, ...datos] = filas.filter(r => r.join("").trim());
  if (!cab) return [];
  const k = cab.map(s => s.trim().toLowerCase());
  return datos.map(r => Object.fromEntries(k.map((c, i) => [c, (r[i] || "").trim()])));
}
async function cargar(n) {
  try { const r = await fetch(CONFIG.fuentes[n]); if (!r.ok) throw 0; return parseCSV(await r.text()); }
  catch { console.warn("No se pudo leer la hoja:", n); return []; }
}

/* Incluye las secciones HTML separadas (secciones/*.html) */
async function incluir() {
  await Promise.all([...document.querySelectorAll("[data-include]")].map(async el => {
    try { el.innerHTML = await (await fetch(el.dataset.include)).text(); }
    catch { el.innerHTML = `<p>No se pudo cargar ${esc(el.dataset.include)}</p>`; }
  }));
}

/* Enlace del icono flotante de WhatsApp */
const flWa = document.getElementById("wa-flotante");
if (flWa) flWa.href = wa(`Hola ${CONFIG.artista}, quisiera más información sobre su obra.`);

/* Botón "Leer menos" al final de un texto desplegable */
document.addEventListener("click", e => {
  const b = e.target.closest("[data-cerrar-mas]");
  if (!b) return;
  const d = b.closest("details");
  d.open = false;
  d.scrollIntoView({ behavior: "smooth", block: "center" });
});