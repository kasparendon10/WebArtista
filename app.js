/* ---------- Exposiciones: actual / próxima / historial se calculan por fechas ---------- */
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
const claseEstado = e => /^disp/i.test(e) ? "st-disponible" : /^en ex/i.test(e) ? "st-exhibicion" : "st-vendida";
const vendida = e => /vendida|colecci/i.test(e);

function pintarFiltros() {
  const c = $(".filters"); c.innerHTML = "";
  ["Todas", ...new Set(obras.map(o => o.categoria).filter(Boolean))].forEach(k => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = k; b.setAttribute("aria-pressed", k === categoria);
    b.onclick = () => { categoria = k; pintarFiltros(); pintarObras(); }; c.append(b);
  });
}
function pintarObras() {
  const g = $("#grid"); g.innerHTML = "";
  obras.filter(o => categoria === "Todas" || o.categoria === categoria).forEach(o => {
    const b = document.createElement("button"); b.className = "card"; b.type = "button";
    b.setAttribute("aria-label", `Ver detalle de ${o.titulo}`);
    b.innerHTML = `<div class="mat"><img loading="lazy" src="${esc(img(o.imagen))}" alt="${esc(o.titulo)}"></div><h3>${esc(o.titulo)}</h3>
      <p class="meta">${esc(o.tecnica)} · ${esc(o.medidas)} · ${esc(o.anio)}</p><span class="status ${claseEstado(o.estado)}">${esc(o.estado)}</span>`;
    conRespaldo($("img", b)); b.onclick = () => abrirModal(o); g.append(b);
  });
}

/* Modal de obra */
const modal = $("#modal");
function abrirModal(o) {
  ultimoFoco = document.activeElement;
  const i = $("#m-img"); i.src = img(o.imagen); i.alt = `${o.titulo}, ${o.tecnica}`; conRespaldo(i);
  $("#m-title").textContent = o.titulo;
  const s = $("#m-status"); s.textContent = o.estado; s.className = "status " + claseEstado(o.estado);
  $("#m-specs").innerHTML = `<dt>Técnica</dt><dd>${esc(o.tecnica)}</dd><dt>Medidas</dt><dd>${esc(o.medidas)}</dd><dt>Año</dt><dd>${esc(o.anio)}</dd><dt>Código</dt><dd>${esc(o.id)}</dd><dt>Serie</dt><dd>${esc(o.categoria)}</dd>`;
  $("#m-note").textContent = o.nota ? `“${o.nota}”` : "";
  const b = $("#m-wa");
    // Pago en línea: se activa solo si la obra tiene "link_pago" en la hoja
  const p = $("#m-pay"), nota = $(".pago-nota");
  $(".pago").hidden = vendida(o.estado);
  const hayPago = /^https:\/\//.test(o.link_pago || "");
  p.disabled = !hayPago;
  p.textContent = hayPago ? "Pagar en línea" : "Pagar en línea · Próximamente";
  p.onclick = hayPago ? () => window.open(o.link_pago, "_blank", "noopener") : null;
  nota.textContent = hayPago ? "Serás redirigido a la pasarela de pago." : "Próximamente: Nequi, PSE, tarjetas de crédito y débito y llaves (Bre-B).";
  if (vendida(o.estado)) { b.textContent = "Consultar obras similares"; b.href = wa(`Hola ${CONFIG.artista}, vi la obra "${o.titulo}" (${o.id}), que ya no está disponible. ¿Tiene obras similares?`); }
  else { b.textContent = "Consultar adquisición por WhatsApp"; b.href = wa(`Hola ${CONFIG.artista}, me interesa la obra "${o.titulo}" (código ${o.id}, ${o.medidas}). ¿Podría darme información sobre su adquisición?`); }
  modal.hidden = false; document.body.style.overflow = "hidden"; $(".modal-close").focus();
};
function cerrarModal() { modal.hidden = true; document.body.style.overflow = ""; ultimoFoco && ultimoFoco.focus(); }
modal.addEventListener("click", e => { if (e.target === modal) cerrarModal(); });
$(".modal-close").onclick = cerrarModal;
document.addEventListener("keydown", e => {
  if (modal.hidden) return;
  if (e.key === "Escape") cerrarModal();
  if (e.key === "Tab") {
    const f = [...modal.querySelectorAll("button,a[href]")], a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  }
});

/* ---------- Carrusel de videos (cambia solo cada CONFIG.intervalo) ---------- */
const embed = v => v.tipo === "youtube" ? `https://www.youtube-nocookie.com/embed/${v.fuente}?autoplay=1&rel=0` : `https://player.vimeo.com/video/${v.fuente}?autoplay=1`;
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
      if (v.tipo === "youtube") b.style.backgroundImage = `url(https://i.ytimg.com/vi/${esc(v.fuente)}/hqdefault.jpg)`;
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

/* ---------- Menú móvil e inicio ---------- */
const tg = $(".nav-toggle"), nav = $("#menu");
tg.onclick = () => tg.setAttribute("aria-expanded", nav.classList.toggle("open"));
nav.onclick = e => { if (e.target.tagName === "A") { nav.classList.remove("open"); tg.setAttribute("aria-expanded", false); } };

(async function iniciar() {
  const [, o, e, v] = await Promise.all([incluir(), cargar("obras"), cargar("exposiciones"), cargar("videos")]);
  $("#year").textContent = new Date().getFullYear();
  $("#wa-general").href = wa(`Hola ${CONFIG.artista}, quisiera más información sobre su obra.`);
  obras = o.filter(x => x.titulo);
  pintarExposiciones(e); pintarFiltros(); pintarObras();
  carrusel(v.filter(x => x.fuente && !/^no$/i.test(x.activo)));
})();

/* ---------- Slider de obras: botones, estado y reinicio al filtrar ---------- */
(function () {
  const g = $("#grid"), prev = $(".s-prev"), next = $(".s-next");
  if (!g || !prev) return;
  const paso = () => g.clientWidth * 0.9;
  const estado = () => {
    prev.disabled = g.scrollLeft <= 4;
    next.disabled = g.scrollLeft + g.clientWidth >= g.scrollWidth - 4;
  };
  prev.onclick = () => g.scrollBy({ left: -paso(), behavior: "smooth" });
  next.onclick = () => g.scrollBy({ left: paso(), behavior: "smooth" });
  g.addEventListener("scroll", estado, { passive: true });
  addEventListener("resize", estado);
  // Cada vez que se cambia de categoría, vuelve al inicio de la fila
  new MutationObserver(() => { g.scrollTo({ left: 0, behavior: "instant" }); estado(); })
    .observe(g, { childList: true });
  estado();
})();

/* ---------- Zoom en la imagen del modal ----------
   Computador/tablet: zoom con el mouse. Celular: la foto ocupa todo el modal. */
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
    if (movil.matches) {                       // CELULAR: pantalla completa dentro del modal
      const full = box.classList.toggle("full");
      if (tip) tip.textContent = full ? "Pulsa para volver" : "Pulsa para ampliar";
      box.scrollTop = 0;
      return;
    }
    if (movido) { movido = false; return; }    // computador/tablet
    alternar(e.clientX, e.clientY);
  });
  z.addEventListener("mousemove", e => { if (on) origen(e.clientX, e.clientY); });
  z.addEventListener("touchstart", () => { movido = false; }, { passive: true });
  z.addEventListener("touchmove", e => {
    if (!on) return; e.preventDefault(); movido = true;
    origen(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: false });
  z.addEventListener("keydown", e => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    if (movil.matches) { z.click(); return; }
    const r = z.getBoundingClientRect(); alternar(r.left + r.width / 2, r.top + r.height / 2);
  });
  // Al abrir o cerrar el modal, todo vuelve a su estado normal
  new MutationObserver(reiniciar).observe(modal, { attributes: true, attributeFilter: ["hidden"] });
})();