/* =========================================================
   app.js · Página principal. Usa CONFIG y utilidades de comun.js
   ========================================================= */

/* ---------- Seguridad de estilos: carga mejoras.css aunque falte el <link> en el HTML ---------- */
(function () {
  ["mejoras.css", "modal.css", "colecciones.css"].forEach(f => {
    if (!document.querySelector(`link[href*="${f}"]`)) {
      const l = document.createElement("link"); l.rel = "stylesheet"; l.href = f; document.head.append(l);
    }
  });
  // Estilos mínimos: el carrito nunca se ve suelto al final de la página
  const s = document.createElement("style");
  s.textContent = ".cart-over{position:fixed;inset:0;opacity:0;pointer-events:none}.cart-over.on{opacity:1;pointer-events:auto}.cart{position:fixed;top:0;right:0;height:100%;width:min(430px,100%);transform:translateX(105%);background:#F7F4EE;z-index:61;display:flex;flex-direction:column}.cart.on{transform:none}";
  document.head.prepend(s);
  // La página de galería (tiene #grid y no tiene slider) recibe su estilo propio
  if (document.querySelector("#grid") && !document.querySelector(".slider")) document.body.classList.add("pagina-galeria");
})();

/* ---------- Videos: enlaces de YouTube, Vimeo o Drive ---------- */
function limpiarFuente(v) {
  let f = v.fuente || "", tipo = (v.tipo || "").toLowerCase();
  if (/drive\.google\.com/.test(f)) {
    const m = f.match(/\/d\/([\w-]+)/) || f.match(/[?&]id=([\w-]+)/);
    if (m) { f = m[1]; tipo = "drive"; }
  } else if (tipo === "youtube") {
    const m = f.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/) || f.match(/^([\w-]{11})$/);
    if (m) f = m[1];
  } else if (tipo === "vimeo") {
    const m = f.match(/(\d{6,})/);
    if (m) f = m[1];
  }
  return { ...v, tipo, fuente: f };
}
const embed = v =>
  v.tipo === "youtube" ? `https://www.youtube-nocookie.com/embed/${v.fuente}?autoplay=1&rel=0`
  : v.tipo === "drive" ? `https://drive.google.com/file/d/${v.fuente}/preview`
  : `https://player.vimeo.com/video/${v.fuente}?autoplay=1`;
const poster = v =>
  v.tipo === "youtube" ? `https://i.ytimg.com/vi/${v.fuente}/hqdefault.jpg`
  : v.tipo === "drive" ? `https://drive.google.com/thumbnail?id=${v.fuente}&sz=w1200` : "";

/* ---------- Precios y copias seriadas ---------- */
const num = s => parseInt(String(s || "").replace(/\D/g, ""), 10) || 0;
const cop = n => n ? new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n) : "";
/* ---------- Tasa USD/COP automática (se guarda 12 h en el navegador) ---------- */
let TASA = 0; // pesos colombianos por 1 dólar
async function cargarTasa() {
  const K = "tasa_usd_cop";
  let c = null; try { c = JSON.parse(localStorage.getItem(K)); } catch {}
  if (c && c.t > 0 && Date.now() - c.ts < 12 * 3600e3) { TASA = c.t; return; }
  try {
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 4000);
    const r = await fetch("https://open.er-api.com/v6/latest/USD", { signal: ctl.signal }); clearTimeout(to);
    const j = await r.json(), t = j && j.rates && j.rates.COP;
    if (t > 0) { TASA = t; try { localStorage.setItem(K, JSON.stringify({ t, ts: Date.now() })); } catch {} return; }
  } catch {}
  TASA = c && c.t > 0 ? c.t : 0;  // si falla, usa la última tasa guardada; si no hay ninguna, no muestra USD
}
/* Dólares: usa la columna USD de la hoja si existe; si no, convierte desde COP */
const usd = (n, fijo) => {
  const v = num(fijo) || (TASA && n ? Math.round(n / TASA) : 0);
  return v ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(v) : "";
};
const dual = (n, fijo) => { const u = usd(n, fijo); return `${cop(n)} COP${u ? ` <em>≈ ${u}</em>` : ""}`; };
const claseEstado = e => /^disp/i.test(e) ? "st-disponible" : /^en ex/i.test(e) ? "st-exhibicion" : "st-vendida";
const vendida = e => /vendida|colecci/i.test(e);
function infoCopias(o) {
  const tirada = num(o.tirada), precio = num(o.precio_copia);
  return { hay: precio > 0 && tirada > 0, tirada, precio, quedan: Math.max(tirada - num(o.copias_vendidas), 0) };
}
function precioTarjeta(o) {
  const c = infoCopias(o), p = num(o.precio), l = [];
  const par = (n, u) => [cop(n) + " COP", usd(n, u)].filter(Boolean).join(" · ");
  if (!vendida(o.estado)) l.push(p ? `Original ${par(p, o.precio_usd)}` : "Original: precio a consultar");
  if (c.hay) l.push(c.quedan ? `Copia ${par(c.precio, o.precio_copia_usd)}` : "Copias agotadas");
  return l.map(t => `<p class="precio">${t}</p>`).join("");
}

/* ---------- Exposiciones: actual / próxima / historial por fechas ---------- */
function pintarExposiciones(lista) {
  const h = hoy();
  const ex = lista.filter(e => e.titulo && e.fecha_inicio && e.fecha_fin);
  const actual = ex.find(e => e.fecha_inicio <= h && h <= e.fecha_fin);
  const proxima = ex.filter(e => e.fecha_inicio > h).sort((a, b) => a.fecha_inicio.localeCompare(b.fecha_inicio))[0];
  const hist = ex.filter(e => e.fecha_fin < h).sort((a, b) => b.fecha_fin.localeCompare(a.fecha_fin));
  const d = actual || proxima;
  const B = CONFIG.portadaBase;

  $("#h-tag").textContent = d ? `${actual ? "Exposición actual" : "Próxima exposición"} · ${d.lugar}` : B.tag;
  $("#h-title").textContent = d ? d.titulo : B.titulo;
  $("#h-sub").textContent = d ? d.subtitulo : B.sub;
  const hi = $("#h-img"); hi.src = img(d && d.imagen) || B.img; hi.alt = d ? d.titulo : B.titulo; conRespaldo(hi);
  document.title = d ? `${d.titulo} · ${CONFIG.artista}` : `${CONFIG.artista} · Pintura figurativa`;

  $("#exposicion").hidden = !(d && d.texto);
  $("#nav-expo").hidden = $("#exposicion").hidden;
  if (d && d.texto) $("#c-text").innerHTML = d.texto.split(/\n+/).map(p => `<p>${esc(p)}</p>`).join("");

  $("#card").hidden = !d;
  if (d) {
    $("#k-tag").textContent = actual ? "Exposición actual" : "Próxima exposición";
    $("#k-title").textContent = d.titulo;
    $("#k-dl").innerHTML = `<div><dt>Fechas</dt><dd>${fecha(d.fecha_inicio)} al ${fecha(d.fecha_fin)}</dd></div>
      <div><dt>Lugar</dt><dd>${esc(d.lugar)}</dd></div>${d.horario ? `<div><dt>Horario</dt><dd>${esc(d.horario)}</dd></div>` : ""}`;
    $("#invite-btn").href = wa(`Hola ${CONFIG.artista}, me gustaría recibir una invitación a ${d.titulo}.`);
    $("#k-link").hidden = !d.slug; if (d.slug) $("#k-link").href = "expo/" + d.slug;
  }

  $("#historial").hidden = !hist.length;
  $("#hist").innerHTML = hist.map(e => `<li><span>${e.fecha_inicio.slice(0, 4)}</span> ${e.slug ? `<a href="expo/${esc(e.slug)}">${esc(e.titulo)}</a>` : esc(e.titulo)}<small>${esc(e.lugar)}</small></li>`).join("");
}

/* ---------- Obras ---------- */
let obras = [], categoria = "Todas", ultimoFoco = null;
const visibles = () => obras.filter(o => !o.coleccion);   // las de una colección salen solo en su franja

function pintarFiltros() {
  const c = $(".filters"); c.innerHTML = "";
  ["Todas", ...new Set(visibles().map(o => o.categoria).filter(Boolean))].forEach(k => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = k; b.setAttribute("aria-pressed", k === categoria);
    b.onclick = () => { categoria = k; pintarFiltros(); pintarObras(); }; c.append(b);
  });
}
function pintarObras() {
  const g = $("#grid"); g.innerHTML = "";
  visibles().filter(o => categoria === "Todas" || o.categoria === categoria).forEach((o, n) => {
    const b = document.createElement("button"); b.className = "card"; b.type = "button"; b.style.setProperty("--i", Math.min(n, 8));
    b.setAttribute("aria-label", `Ver detalle de ${o.titulo}`);
    b.innerHTML = `<div class="mat"><img loading="lazy" src="${esc(img(o.imagen))}" alt="${esc(o.titulo)}">${vendida(o.estado) ? '<span class="badge">Vendido</span>' : ""}</div><h3>${esc(o.titulo)}</h3>
      <p class="meta">${esc(o.tecnica)} · ${esc(o.medidas)} · ${esc(o.anio)}</p>${precioTarjeta(o)}<span class="status ${claseEstado(o.estado)}">${esc(o.estado)}</span>`;
    conRespaldo($("img", b)); b.onclick = () => abrirModal(o); g.append(b);
  });
}

/* Modal de obra */
const modal = $("#modal");
function abrirModal(o) {
  ultimoFoco = document.activeElement;
  const i = $("#m-img"); i.src = img(o.imagen); i.alt = `${o.titulo}, ${o.tecnica}`; conRespaldo(i);
  iniciarFotos(o);
  $("#m-title").textContent = o.titulo;
  const s = $("#m-status"); s.textContent = o.estado; s.className = "status " + claseEstado(o.estado);
  $("#m-specs").innerHTML = `<dt>Técnica</dt><dd>${esc(o.tecnica)}</dd><dt>Medidas</dt><dd>${esc(o.medidas)}</dd><dt>Año</dt><dd>${esc(o.anio)}</dd><dt>Código</dt><dd>${esc(o.id)}</dd><dt>Serie</dt><dd>${esc(o.categoria)}</dd>`;
  $("#m-note").textContent = o.nota ? `“${o.nota}”` : "";

  const orig = !vendida(o.estado), c = infoCopias(o), p = num(o.precio);
  const pr = $("#m-precios");
  if (pr) pr.innerHTML =
    `<div><span>Original · pieza única</span><strong>${orig ? (p ? dual(p, o.precio_usd) : "Precio a consultar") : "Vendida"}</strong></div>` +
    (c.hay ? `<div><span>Copia seriada · edición de ${c.tirada}</span><strong>${c.quedan ? dual(c.precio, o.precio_copia_usd) : "Agotada"}</strong>${c.quedan ? `<small>Quedan ${c.quedan}</small>` : ""}</div>` : "") +
    (TASA && (p || c.hay) ? `<p class="tasa-nota">USD aproximado según la tasa del día.</p>` : "");

  const b = $("#m-wa");
  if (orig) { b.textContent = "Consultar adquisición del original"; b.href = wa(`Hola ${CONFIG.artista}, me interesa la obra "${o.titulo}" (código ${o.id}, ${o.medidas})${p ? ", " + cop(p) : ""}. ¿Podría darme información sobre su adquisición?`); }
  else { b.textContent = "Consultar obras similares"; b.href = wa(`Hola ${CONFIG.artista}, vi la obra "${o.titulo}" (${o.id}), que ya no está disponible. ¿Tiene obras similares?`); }

  const bc = $("#m-wa-copia");
  if (bc) {
    bc.hidden = !(c.hay && c.quedan > 0);
    bc.textContent = "Consultar copia seriada por WhatsApp";
    bc.href = wa(`Hola ${CONFIG.artista}, me interesa una copia seriada de la obra "${o.titulo}" (código ${o.id}), ${cop(c.precio)}. ¿Cómo es el envío?`);
  }

  const bloque = $(".pago"), pay = $("#m-pay"), nota = $(".pago-nota");
  if (bloque && pay && nota) {
    bloque.hidden = !orig;
    const hayPago = /^https:\/\//.test(o.link_pago || "");
    pay.disabled = !hayPago;
    pay.textContent = hayPago ? "Pagar en línea" : "Pagar en línea · Próximamente";
    pay.onclick = hayPago ? () => window.open(o.link_pago, "_blank", "noopener") : null;
    nota.textContent = hayPago ? "Serás redirigido a la pasarela de pago." : "Próximamente: Nequi, PSE, tarjetas de crédito y débito y llaves (Bre-B).";
  }
  botonesCarrito(o, orig, c, p);
  modal.hidden = false; document.body.style.overflow = "hidden"; $(".modal-close").focus();
  history.pushState({ modal: true }, ""); modalHist = true;   // "atrás" en el celular cierra el modal
}
let modalHist = false;
function cerrarVista() { modal.hidden = true; document.body.style.overflow = ""; ultimoFoco && ultimoFoco.focus(); }
function cerrarModal() { if (modalHist) history.back(); else cerrarVista(); }
addEventListener("popstate", () => { if (!modal.hidden) { modalHist = false; cerrarVista(); } });
modal.addEventListener("click", e => { if (e.target === modal) cerrarModal(); });
$(".modal-close").onclick = cerrarModal;
document.addEventListener("keydown", e => {
  if (modal.hidden) return;
  if ($("#cart") && $("#cart").classList.contains("on")) return;   // con el carrito abierto, manda el carrito
  if (e.key === "Escape") cerrarModal();
  if (e.key === "Tab") {
    const f = [...modal.querySelectorAll("button:not([disabled]),a[href]")].filter(x => !x.hidden && x.offsetParent !== null);
    if (!f.length) return;
    const a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  }
});

/* ---------- Video de presentación (fila con portada = si) ---------- */
function presentacion(v) {
  const sec = $("#presentacion");
  if (!sec || !v) return;
  sec.hidden = false;
  $("#pres-titulo").textContent = v.titulo || "Conoce al artista";
  $("#pres-desc").textContent = v.descripcion || "";
  sec.classList.toggle("vertical", /^(si|sí|true)$/i.test(v.vertical));
  const f = $("#pres-frame"); f.innerHTML = "";
  if (v.tipo === "local") { f.innerHTML = `<video controls playsinline preload="metadata" src="${esc(v.fuente)}"></video>`; return; }
  const b = document.createElement("button"); b.className = "v-play"; b.type = "button"; b.innerHTML = "<span>Ver presentación</span>";
  const pz = poster(v); if (pz) b.style.backgroundImage = `url(${pz})`;
  b.onclick = () => { f.innerHTML = `<iframe src="${embed(v)}" title="${esc(v.titulo)}" allow="autoplay; fullscreen" allowfullscreen></iframe>`; };
  f.append(b);
}

/* ---------- Carrusel de videos ---------- */
function carrusel(videos) {
  const cont = $("#carousel");
  if (!videos.length) { cont.hidden = true; return; }
  let i = 0, pausa = false, jugando = false;
  const slides = videos.map(v => {
    const a = document.createElement("article");
    a.className = "video slide" + (/^(si|sí|true)$/i.test(v.vertical) ? " vertical" : "");
    a.innerHTML = `<div class="v-frame"></div><div><h3>${esc(v.titulo)}</h3><p>${esc(v.descripcion)}</p></div>`;
    cont.append(a); return a;
  });
  const ctrl = document.createElement("div"); ctrl.className = "c-ctrl";
  ctrl.innerHTML = `<button type="button" data-d="-1" aria-label="Anterior">‹</button><span class="dots"></span><button type="button" data-d="1" aria-label="Siguiente">›</button>`;
  cont.append(ctrl);
  const dots = $(".dots", ctrl);
  videos.forEach((_, n) => { const b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", "Video " + (n + 1)); b.onclick = () => ir(n); dots.append(b); });

  function ir(n) {
    i = (n + slides.length) % slides.length; jugando = false;
    slides.forEach((s, k) => s.classList.toggle("on", k === i));
    [...dots.children].forEach((d, k) => d.setAttribute("aria-current", k === i));
    const v = videos[i], f = slides[i].querySelector(".v-frame"); f.innerHTML = "";
    if (v.tipo === "local") {
      f.innerHTML = `<video controls playsinline preload="metadata" src="${esc(v.fuente)}"></video>`;
      f.firstChild.onplay = () => jugando = true; f.firstChild.onpause = () => jugando = false;
    } else {
      const b = document.createElement("button"); b.className = "v-play"; b.type = "button"; b.innerHTML = "<span>Reproducir</span>";
      const pz = poster(v); if (pz) b.style.backgroundImage = `url(${pz})`;
      b.onclick = () => { jugando = true; f.innerHTML = `<iframe src="${embed(v)}" title="${esc(v.titulo)}" allow="autoplay; fullscreen" allowfullscreen></iframe>`; };
      f.append(b);
    }
  }
  ctrl.onclick = e => { const d = e.target.dataset.d; if (d) ir(i + +d); };
  cont.onmouseenter = cont.onfocusin = () => pausa = true;
  cont.onmouseleave = cont.onfocusout = () => pausa = false;
  if (slides.length > 1 && !matchMedia("(prefers-reduced-motion: reduce)").matches)
    setInterval(() => { if (!pausa && !jugando && !document.hidden) ir(i + 1); }, CONFIG.intervalo);
  ir(0);
}

/* ---------- Slider de obras ---------- */
(function () {
  const g = $("#grid"), prev = $(".s-prev"), next = $(".s-next");
  if (!g || !prev || !next) return;
  const paso = () => g.clientWidth * 0.9;
  const estado = () => {
    prev.disabled = g.scrollLeft <= 4;
    next.disabled = g.scrollLeft + g.clientWidth >= g.scrollWidth - 4;
  };
  prev.onclick = () => g.scrollBy({ left: -paso(), behavior: "smooth" });
  next.onclick = () => g.scrollBy({ left: paso(), behavior: "smooth" });
  g.addEventListener("scroll", estado, { passive: true });
  addEventListener("resize", estado);
  new MutationObserver(() => { g.scrollTo({ left: 0, behavior: "instant" }); estado(); }).observe(g, { childList: true });
  estado();
})();

/* ---------- Varias fotos por obra (columna "galeria" de la hoja) ---------- */
let fotos = [], fIdx = 0, fAlt = "";
function mostrarFoto(n) {
  const z = $("#zoom"), im = $("#m-img");
  fIdx = (n + fotos.length) % fotos.length;
  im.src = fotos[fIdx]; conRespaldo(im);
  im.alt = fotos.length > 1 ? `${fAlt} (foto ${fIdx + 1} de ${fotos.length})` : fAlt;
  z.dispatchEvent(new Event("fotocambia"));
  z.querySelectorAll(".f-dots button").forEach((d, k) => d.setAttribute("aria-current", k === fIdx));
}
function iniciarFotos(o) {
  const z = $("#zoom"); if (!z) return;
  z.querySelectorAll(".f-nav,.f-dots").forEach(x => x.remove());
  // Las fotos extra se separan con coma, espacio o salto de línea
  // Fotos extra: columna "galeria" (varias en una celda) y/o columnas foto_2, foto_3, foto_4...
  const extra = String(o.galeria || "").split(/[\s,;|]+/);
  const orden = k => parseInt(k.replace(/\D/g, ""), 10);
  Object.keys(o).filter(k => /^foto_?\d+$/.test(k)).sort((x, y) => orden(x) - orden(y))
    .forEach(k => extra.push(...String(o[k] || "").split(/[\s,;|]+/)));
  fotos = [img(o.imagen), ...extra.filter(u => /^https?:\/\//.test(u)).map(img)];
  fAlt = `${o.titulo}, ${o.tecnica}`; fIdx = 0;
  if (fotos.length < 2) return;
  const nav = (cls, txt, lbl, d) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "f-nav " + cls; b.textContent = txt;
    b.setAttribute("aria-label", lbl); b.onclick = e => { e.stopPropagation(); mostrarFoto(fIdx + d); }; return b;
  };
  const dots = document.createElement("div"); dots.className = "f-dots";
  fotos.forEach((_, k) => {
    const b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", "Foto " + (k + 1));
    b.onclick = e => { e.stopPropagation(); mostrarFoto(k); }; dots.append(b);
  });
  z.append(nav("f-prev", "‹", "Foto anterior", -1), nav("f-next", "›", "Foto siguiente", 1), dots);
  mostrarFoto(0);
  fotos.slice(1).forEach(u => { const p = new Image(); p.src = u; });   // precarga las demás
}
(function () {
  const z = $("#zoom"); if (!z) return;
  let x0 = 0, y0 = 0;
  z.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  z.addEventListener("touchend", e => {            // deslizar con el dedo
    if (fotos.length < 2 || z.classList.contains("on")) return;
    const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) mostrarFoto(fIdx + (dx < 0 ? 1 : -1));
  }, { passive: true });
  addEventListener("keydown", e => {               // flechas del teclado
    if (modal.hidden || fotos.length < 2 || z.classList.contains("on")) return;
    if (e.key === "ArrowRight") mostrarFoto(fIdx + 1);
    if (e.key === "ArrowLeft") mostrarFoto(fIdx - 1);
  });
})();

/* ---------- Zoom en la imagen del modal (celular: pantalla completa) ---------- */
(function () {
  const z = $("#zoom"), im = $("#m-img"), box = $(".modal-box"), tip = $(".zoom-tip"), ESCALA = 2.5;
  if (!z || !im || !box) return;
  const movil = matchMedia("(max-width:799px)");
  let on = false, movido = false;
  const origen = (x, y) => {
    const r = z.getBoundingClientRect();
    im.style.transformOrigin = `${(x - r.left) / r.width * 100}% ${(y - r.top) / r.height * 100}%`;
  };
  const alternar = (x, y) => {
    on = !on; z.classList.toggle("on", on);
    if (on) { origen(x, y); im.style.transform = `scale(${ESCALA})`; }
    else im.style.transform = "";
  };
  const reiniciar = () => {
    on = false; z.classList.remove("on"); im.style.transform = "";
    box.classList.remove("full"); if (tip) tip.textContent = "Pulsa para ampliar";
  };
  z.addEventListener("click", e => {
    if (movil.matches) {
      const full = box.classList.toggle("full");
      if (tip) tip.textContent = full ? "Pulsa para volver" : "Pulsa para ampliar";
      box.scrollTop = 0;
      return;
    }
    if (movido) { movido = false; return; }
    alternar(e.clientX, e.clientY);
  });
  z.addEventListener("mousemove", e => { if (on) origen(e.clientX, e.clientY); });
  z.addEventListener("touchstart", () => { movido = false; }, { passive: true });
  z.addEventListener("touchmove", e => {
    if (!on) return; e.preventDefault(); movido = true;
    origen(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: false });
  z.addEventListener("keydown", e => {
    if (e.target !== z) return;
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    if (movil.matches) { z.click(); return; }
    const r = z.getBoundingClientRect(); alternar(r.left + r.width / 2, r.top + r.height / 2);
  });
  z.addEventListener("fotocambia", () => { on = false; z.classList.remove("on"); im.style.transform = ""; });
  new MutationObserver(reiniciar).observe(modal, { attributes: true, attributeFilter: ["hidden"] });
})();

/* ---------- Carrito de compras (se guarda en el navegador del visitante) ---------- */
const CK = "carrito_v1";
let carrito = []; try { carrito = JSON.parse(localStorage.getItem(CK)) || []; } catch {}
const guardarCarrito = () => { try { localStorage.setItem(CK, JSON.stringify(carrito)); } catch {} };
const usdNum = (n, fijo) => num(fijo) || (TASA && n ? n / TASA : 0);
const fmtUsd = v => v ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: v < 100 ? 2 : 0, maximumFractionDigits: v < 100 ? 2 : 0 }).format(v) : "";
const totalCarrito = () => carrito.reduce((s, it) => s + it.precio * it.cant, 0);
const totalUsd = () => carrito.reduce((s, it) => s + usdNum(it.precio, it.fijo) * it.cant, 0);

function toast(t) {
  let el = $(".toast"); if (!el) { el = document.createElement("div"); el.className = "toast"; el.setAttribute("role", "status"); document.body.append(el); }
  el.textContent = t; el.classList.add("on"); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove("on"), 2200);
}
function agregar(o, tipo) {
  const c = infoCopias(o), precio = tipo === "copia" ? c.precio : num(o.precio), max = tipo === "copia" ? c.quedan : 1;
  if (!precio || max < 1) return;
  const it = carrito.find(x => x.id === o.id && x.tipo === tipo);
  if (it) { if (it.cant >= max) { toast("Ya está en tu carrito"); return; } it.cant++; }
  else carrito.push({ id: o.id, tipo, titulo: o.titulo, precio, max, cant: 1, img: img(o.imagen), fijo: tipo === "copia" ? o.precio_copia_usd : o.precio_usd });
  guardarCarrito(); pintarCarrito(); toast("Añadido al carrito");
  const b = $(".cart-count"); if (b) { b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump"); }
}
/* Al cargar las obras: actualiza precios y quita lo que ya se vendió o se agotó */
function sincronizarCarrito() {
  if (obras.length) {
    carrito = carrito.filter(it => {
      const o = obras.find(x => x.id === it.id); if (!o) return false;
      const c = infoCopias(o), max = it.tipo === "copia" ? c.quedan : (vendida(o.estado) ? 0 : 1);
      const precio = it.tipo === "copia" ? c.precio : num(o.precio);
      if (max < 1 || !precio) return false;
      Object.assign(it, { titulo: o.titulo, precio, max, cant: Math.min(it.cant, max), img: img(o.imagen), fijo: it.tipo === "copia" ? o.precio_copia_usd : o.precio_usd });
      return true;
    });
    guardarCarrito();
  }
  pintarCarrito();
}
const paisCarrito = () => ($("#cart-pais") ? $("#cart-pais").value.trim() : "");
function pedidoWA() {
  const l = carrito.map(it => `• ${it.titulo} (${it.tipo === "copia" ? "copia seriada" : "original"})${it.cant > 1 ? " x" + it.cant : ""}: ${cop(it.precio * it.cant)} COP`);
  const u = fmtUsd(totalUsd());
  return wa(`Hola ${CONFIG.artista}, quisiera hacer este pedido:\n${l.join("\n")}\nTotal: ${cop(totalCarrito())} COP${u ? " (≈ " + u + ")" : ""}\nPaís de envío: ${paisCarrito()}\nQuedo atento al valor del envío y al método de pago.`);
}
function pintarCarrito() {
  const n = carrito.reduce((s, i) => s + i.cant, 0), bd = $(".cart-count");
  if (bd) { bd.textContent = n; bd.hidden = !n; }
  const lista = $("#cart-items"); if (!lista) return;
  lista.innerHTML = carrito.length ? carrito.map((it, k) => `<div class="cart-item"><img src="${esc(it.img)}" alt=""><div><h4>${esc(it.titulo)}</h4><small>${it.tipo === "copia" ? "Copia seriada" : "Original"} · ${cop(it.precio)} COP</small>${it.tipo === "copia" ? `<div class="qty"><button type="button" data-a="menos" data-k="${k}" aria-label="Quitar una">−</button><span>${it.cant}</span><button type="button" data-a="mas" data-k="${k}" aria-label="Agregar una">+</button></div>` : ""}</div><button class="cart-x" type="button" data-a="x" data-k="${k}" aria-label="Quitar del carrito">✕</button></div>`).join("")
    : '<p class="cart-vacio">Tu carrito está vacío.</p>';
  $("#cart-total").textContent = cop(totalCarrito()) + " COP";
  const u = fmtUsd(totalUsd()); $("#cart-usd").textContent = u ? "≈ " + u : "";
  const ps = paisCarrito(), imp = $("#cart-imp");
  if (imp) imp.textContent = !ps ? "Según tu país" : /colombia/i.test(ps) ? "Se confirman por WhatsApp" : "Pueden aplicar en tu país al recibir la obra";
  const w = $("#cart-wa"); w.href = pedidoWA(); w.hidden = !carrito.length;
}
function botonesCarrito(o, orig, c, p) {
  let box = $("#m-cart");
  if (!box) { box = document.createElement("div"); box.id = "m-cart"; box.className = "m-cart"; const ref = $(".pago") || $("#m-wa"); ref.parentNode.insertBefore(box, ref); }
  box.innerHTML = "";
  const add = (txt, tipo) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "btn btn-line"; b.textContent = txt; b.dataset.tipo = tipo;
    let hecho = false;
    b.onclick = () => {
      if (!hecho) { agregar(o, tipo); hecho = true; b.textContent = "Añadido ✓ · Ver carrito"; b.classList.add("ok"); }
      else abrirCarrito();
    };
    box.append(b);
  };
  if (orig && p) add("Agregar el original al carrito", "original");
  if (c.hay && c.quedan > 0) add("Agregar copia seriada al carrito", "copia");
  const w = $("#m-wa"); if (w) w.classList.toggle("sec", box.children.length > 0);
  barraCompra(o, orig, c, p, box);
}
function abrirCarrito() { $("#cart").classList.add("on"); $(".cart-over").classList.add("on"); document.body.style.overflow = "hidden"; $(".cart-close").focus(); }
function cerrarCarrito() { $("#cart").classList.remove("on"); $(".cart-over").classList.remove("on"); document.body.style.overflow = modal.hidden ? "" : "hidden"; }
(function crearCarritoUI() {
  const head = $(".site-header"); if (!head) return;
  const btn = document.createElement("button"); btn.type = "button"; btn.className = "cart-btn"; btn.setAttribute("aria-label", "Abrir carrito");
  btn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg><span class="cart-count" hidden>0</span>';
  btn.onclick = abrirCarrito; head.append(btn);
  document.body.insertAdjacentHTML("beforeend", `<div class="cart-over"></div>
    <aside id="cart" class="cart" role="dialog" aria-label="Carrito de compras">
      <div class="cart-head"><h3>Tu carrito</h3><button class="cart-close" type="button" aria-label="Cerrar carrito">✕</button></div>
      <div id="cart-items" class="cart-items"></div>
      <div class="cart-foot">
        <label class="cart-pais">País de envío<input id="cart-pais" type="text" placeholder="Ej. Colombia, España, Estados Unidos" autocomplete="country-name"></label>
        <div class="cart-total"><span>Subtotal de las obras</span><div><strong id="cart-total"></strong><small id="cart-usd"></small></div></div>
        <div class="cart-lineas"><div><span>Envío</span><em>Se confirma por WhatsApp antes de pagar</em></div><div><span>Impuestos y aranceles</span><em id="cart-imp">Según tu país</em></div></div>
        <a id="cart-wa" class="btn btn-solid" target="_blank" rel="noopener" hidden>Enviar pedido por WhatsApp</a>
        <button class="btn btn-line" type="button" disabled>Pagar en línea · Próximamente</button>
        <p class="cart-nota">USD aproximado según la tasa del día. Este sitio no guarda datos de pago: nunca compartas datos de tarjeta por chat y confirma los pagos solo por el WhatsApp de esta web.</p>
      </div></aside>`);
  $(".cart-over").onclick = cerrarCarrito; $(".cart-close").onclick = cerrarCarrito;
  addEventListener("keydown", e => { if (e.key === "Escape" && $("#cart").classList.contains("on")) cerrarCarrito(); });
  const pi = $("#cart-pais"); try { pi.value = localStorage.getItem("carrito_pais") || ""; } catch {}
  pi.oninput = () => { try { localStorage.setItem("carrito_pais", pi.value.trim()); } catch {} pintarCarrito(); };
  $("#cart-items").onclick = e => {
    const b = e.target.closest("[data-a]"); if (!b) return;
    const k = +b.dataset.k, it = carrito[k]; if (!it) return;
    if (b.dataset.a === "x") carrito.splice(k, 1);
    else if (b.dataset.a === "mas") { if (it.cant < it.max) it.cant++; else toast("No hay más copias disponibles"); }
    else { it.cant--; if (it.cant < 1) carrito.splice(k, 1); }
    guardarCarrito(); pintarCarrito();
  };
  pintarCarrito();
})();

/* ---------- Transiciones: aparición al desplazarse y encabezado con sombra ---------- */
(function () {
  const h = $(".site-header");
  if (h) addEventListener("scroll", () => h.classList.toggle("scrolled", scrollY > 8), { passive: true });
  if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.documentElement.classList.add("js");
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.06, rootMargin: "0px 0px -40px 0px" });
  document.querySelectorAll("main > section:not(.hero), .footer").forEach(s => { s.classList.add("rv"); io.observe(s); });
})();

/* ---------- Barra fija de compra (solo celular): precio + botón siempre a la vista ---------- */
let ioBarra = null;
function barraCompra(o, orig, c, p, box) {
  const bar = $("#m-bar"); if (!bar) return;
  const primero = box.firstElementChild;
  if (primero) {
    const t = primero.dataset.tipo, n = t === "copia" ? c.precio : p, u = usd(n, t === "copia" ? o.precio_copia_usd : o.precio_usd);
    bar.innerHTML = `<div class="b-precio"><strong>${cop(n)} COP</strong>${u ? `<small>≈ ${u}</small>` : ""}<span>${t === "copia" ? "Copia seriada" : "Original · pieza única"}</span></div><button type="button" class="btn btn-solid">${primero.classList.contains("ok") ? "Ver carrito" : "Agregar al carrito"}</button>`;
    const bb = $("button", bar);
    bb.onclick = () => { primero.click(); setTimeout(() => { bb.textContent = primero.classList.contains("ok") ? "Ver carrito" : "Agregar al carrito"; }, 0); };
  } else {
    const similar = !orig;
    bar.innerHTML = `<div class="b-precio"><strong>${similar ? "Vendida" : "Precio a consultar"}</strong></div><a class="btn btn-solid" target="_blank" rel="noopener" href="${esc($("#m-wa").href)}">${similar ? "Obras similares" : "Consultar por WhatsApp"}</a>`;
  }
  if (ioBarra) ioBarra.disconnect();
  ioBarra = new IntersectionObserver(([e]) => bar.classList.toggle("on", !e.isIntersecting), { root: $(".modal-box") });
  ioBarra.observe(primero || $("#m-wa"));
}

/* ---------- Orden de la ficha del modal: título, precios, compra, pago, consultas, detalles ---------- */
(function () {
  const info = $(".modal-info"); if (!info) return;
  let cart = $("#m-cart");
  if (!cart) { cart = document.createElement("div"); cart.id = "m-cart"; cart.className = "m-cart"; }
  const env = document.createElement("div"); env.id = "m-envios"; env.className = "m-envios"; env.hidden = true;
  [$("#m-title"), $("#m-status"), $("#m-precios"), cart, $(".pago"), $("#m-wa"), $("#m-wa-copia"), env, $("#m-specs"), $("#m-note")]
    .filter(Boolean).forEach((el, i) => { el.style.setProperty("--n", i); info.append(el); });
  const bar = document.createElement("div"); bar.id = "m-bar"; bar.className = "m-bar"; info.append(bar);
  // Envíos, pagos y garantía: se edita en secciones/envios.html
  fetch("secciones/envios.html").then(r => r.ok ? r.text() : "").then(t => { if (t.trim()) { env.innerHTML = t; env.hidden = false; } }).catch(() => {});
})();

/* ---------- Colecciones: franja de colores que se desliza sola (columna "coleccion" de la hoja Obras) ---------- */
const INTERVALO_COLECCION = 1300;   // milisegundos entre cada deslizamiento (1000 = 1 s, 1500 = 1,5 s)
function pintarColecciones() {
  const ref = $("#obras") || $(".gallery"); if (!ref) return;          // va debajo de las obras, en la principal y en la galería
  document.querySelectorAll(".aves").forEach(s => s.remove());
  const grupos = new Map();
  obras.filter(o => o.coleccion).forEach(o => { const k = o.coleccion.trim(); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(o); });
  let previa = ref;
  const plana = document.body.classList.contains("pagina-galeria");   // galería: cuadrícula normal con su título
  grupos.forEach((lista, nombre) => { previa = plana ? crearColeccionPlana(nombre, lista, previa) : crearColeccion(nombre, lista, previa); });
}
/* Galería completa: la colección se ve como las demás obras (cuadrícula), separada por su título */
function crearColeccionPlana(nombre, lista, despuesDe) {
  let titulo = /^colecci[oó]n/i.test(nombre) ? nombre : "Colección " + nombre;
  titulo = titulo[0].toUpperCase() + titulo.slice(1);
  const sec = document.createElement("section"); sec.className = "aves aves-plana";
  sec.innerHTML = `<h2>${esc(titulo)}</h2><div class="grid"></div>`;
  despuesDe.insertAdjacentElement("afterend", sec);
  const g = $(".grid", sec);
  lista.forEach((o, n) => {
    const b = document.createElement("button"); b.className = "card"; b.type = "button"; b.style.setProperty("--i", Math.min(n, 8));
    b.setAttribute("aria-label", `Ver detalle de ${o.titulo}`);
    b.innerHTML = `<div class="mat"><img loading="lazy" src="${esc(img(o.imagen))}" alt="${esc(o.titulo)}">${vendida(o.estado) ? '<span class="badge">Vendido</span>' : ""}</div><h3>${esc(o.titulo)}</h3>
      <p class="meta">${esc(o.tecnica)} · ${esc(o.medidas)} · ${esc(o.anio)}</p>${precioTarjeta(o)}<span class="status ${claseEstado(o.estado)}">${esc(o.estado)}</span>`;
    conRespaldo($("img", b)); b.onclick = () => abrirModal(o); g.append(b);
  });
  return sec;
}
function crearColeccion(nombre, lista, despuesDe) {
  let titulo = /^colecci[oó]n/i.test(nombre) ? nombre : "Colección " + nombre;
  titulo = titulo[0].toUpperCase() + titulo.slice(1);
  const sec = document.createElement("section"); sec.className = "aves";
  sec.innerHTML = `<h2>${esc(titulo)}</h2><div class="aves-banda"><button class="a-btn a-prev" type="button" aria-label="Anterior">‹</button><div class="aves-track" tabindex="0" role="region" aria-label="${esc(titulo)}"></div><button class="a-btn a-next" type="button" aria-label="Siguiente">›</button></div>`;
  despuesDe.insertAdjacentElement("afterend", sec);
  const track = $(".aves-track", sec);
  let paso = 0, setW = 0, base = 0, pausa = false, hasta = 0, visible = false, ancho = 0, raf = 0;

  const tarjeta = (o, clon) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "ave-card";
    b.innerHTML = `<div class="ave-img"><img loading="lazy" src="${esc(img(o.imagen))}" alt="${clon ? "" : esc(o.titulo)}">${vendida(o.estado) ? '<span class="badge">Vendido</span>' : ""}</div><h3>${esc(o.titulo)}</h3>${precioTarjeta(o)}`;
    conRespaldo($("img", b)); b.onclick = () => abrirModal(o);
    if (clon) { b.tabIndex = -1; b.setAttribute("aria-hidden", "true"); } else b.setAttribute("aria-label", `Ver detalle de ${o.titulo}`);
    return b;
  };

  /* Efecto abanico: la tarjeta del centro es la más alta; hacia los bordes se encogen, giran, bajan y se desvanecen.
     Ajusta aquí: 0.5 = tamaño en el borde, 0.9 = cuánto crece el centro (0.5+0.9 = 1.4x), 38 = giro en grados, 22 = caída en px */
  function efecto() {
    raf = 0;
    const W = track.clientWidth, c = track.scrollLeft + W / 2;
    for (const k of track.children) {
      const dx = (k.offsetLeft + k.offsetWidth / 2) - c, t = Math.min(1, Math.abs(dx) / (W * 0.55)), q = (1 - t) ** 1.8, sg = Math.sign(dx);
      k.style.transform = `translateY(${(t * t * 22).toFixed(1)}px) rotate(${(dx / W * 9).toFixed(2)}deg) rotateY(${(-sg * t * 38).toFixed(1)}deg) scale(${(0.5 + 0.9 * q).toFixed(3)})`;
      k.style.opacity = (0.45 + 0.55 * q).toFixed(2);
      k.style.zIndex = Math.round(100 * q);
    }
  }
  const pedir = () => { if (!raf) raf = requestAnimationFrame(efecto); };

  /* Se arman 3 juegos de tarjetas (copias a los lados) para que el deslizamiento nunca termine */
  function armar() {
    ancho = track.clientWidth; track.innerHTML = "";
    lista.forEach(o => track.append(tarjeta(o, false)));
    const k0 = track.children[0], k1 = track.children[1];
    paso = k1 ? k1.offsetLeft - k0.offsetLeft : k0.offsetWidth + 14;
    const rep = Math.max(1, Math.ceil(ancho / (lista.length * paso)));    // si hay pocas obras, se repiten
    setW = rep * lista.length * paso;
    track.innerHTML = "";
    for (let s = 0; s < 3; s++) for (let r = 0; r < rep; r++) lista.forEach(o => track.append(tarjeta(o, !(s === 1 && r === 0))));
    const real = track.children[rep * lista.length];                       // primera tarjeta real, en el juego central
    base = real.offsetLeft + real.offsetWidth / 2 - track.clientWidth / 2;  // posición que la deja justo en el centro
    track.scrollLeft = base;
    efecto();
  }
  armar();

  let t;   // al terminar de deslizar, si se salió del juego central, vuelve a él sin que se note
  track.addEventListener("scroll", () => {
    pedir(); clearTimeout(t);
    t = setTimeout(() => { const s = track.scrollLeft; if (s >= base + setW - 2) track.scrollLeft = s - setW; else if (s < base - 2) track.scrollLeft = s + setW; }, 140);
  }, { passive: true });

  const parar = ms => { hasta = Date.now() + ms; };
  const mover = d => { parar(4000); track.scrollBy({ left: d * paso, behavior: "smooth" }); };
  $(".a-prev", sec).onclick = () => mover(-1);
  $(".a-next", sec).onclick = () => mover(1);
  sec.addEventListener("mouseenter", () => pausa = true);
  sec.addEventListener("mouseleave", () => pausa = false);
  sec.addEventListener("focusin", () => pausa = true);
  sec.addEventListener("focusout", () => pausa = false);
  track.addEventListener("touchstart", () => parar(4000), { passive: true });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.1 }).observe(sec);
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
    setInterval(() => { if (!pausa && visible && !document.hidden && Date.now() > hasta) track.scrollBy({ left: paso, behavior: "smooth" }); }, INTERVALO_COLECCION);
  let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { if (track.clientWidth !== ancho) armar(); }, 250); });
  return sec;
}

/* ---------- Menú móvil e inicio ---------- */
const tg = $(".nav-toggle"), nav = $("#menu");
tg.onclick = () => tg.setAttribute("aria-expanded", nav.classList.toggle("open"));
nav.onclick = e => { if (e.target.tagName === "A") { nav.classList.remove("open"); tg.setAttribute("aria-expanded", false); } };

(async function iniciar() {
  const [, o, e, v] = await Promise.all([incluir(), cargar("obras"), cargar("exposiciones"), cargar("videos"), cargarTasa()]);
  const yr = $("#year"); if (yr) yr.textContent = new Date().getFullYear();
  const wg = $("#wa-general"); if (wg) wg.href = wa(`Hola ${CONFIG.artista}, quisiera más información sobre su obra.`);
  obras = o.filter(x => x.titulo);
  sincronizarCarrito();
  if ($("#h-tag")) pintarExposiciones(e);
  pintarFiltros(); pintarObras(); pintarColecciones();
  const vids = v.filter(x => x.fuente && !/^no$/i.test(x.activo)).map(limpiarFuente);
  const intro = vids.find(x => /^(si|sí|true)$/i.test(x.portada));
  presentacion(intro);
  if ($("#carousel")) carrusel(vids.filter(x => x !== intro));
})();