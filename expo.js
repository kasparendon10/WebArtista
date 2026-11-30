/* expo.js · Página de una exposición. Se abre como /expo/mi-slug (o exposicion.html?e=mi-slug).
   Lee las mismas hojas que la página principal (ver CONFIG en comun.js). */
(async function () {
  const slug = new URLSearchParams(location.search).get("e") || decodeURIComponent(location.pathname.split("/").filter(Boolean).pop() || "");
  const [, ex, ob] = await Promise.all([incluir(), cargar("exposiciones"), cargar("obras")]);
  $("#year").textContent = new Date().getFullYear();
  $("#wa-general").href = wa(`Hola ${CONFIG.artista}, quisiera más información sobre su obra.`);
  const tg = $(".nav-toggle"), nav = $("#menu");
  tg.onclick = () => tg.setAttribute("aria-expanded", nav.classList.toggle("open"));

  const e = ex.find(x => x.slug === slug);
  if (!e) { $("#nf").hidden = false; return; }

  const h = hoy();
  const estado = h < e.fecha_inicio ? "Próxima exposición" : h <= e.fecha_fin ? "Exposición actual" : "Exposición finalizada";
  document.title = `${e.titulo} · ${CONFIG.artista}`;
  $("#contenido").hidden = false;
  $("#h-tag").textContent = `${estado}${e.lugar ? " · " + e.lugar : ""}`;
  $("#h-title").textContent = e.titulo;
  $("#h-sub").textContent = e.subtitulo;
  $("#h-fechas").textContent = `${fecha(e.fecha_inicio)} al ${fecha(e.fecha_fin)}${e.horario ? " · " + e.horario : ""}`;
  const hi = $("#h-img"); hi.src = img(e.imagen) || CONFIG.portadaBase.img; hi.alt = e.titulo; conRespaldo(hi);
  if (h <= e.fecha_fin) { const b = $("#invite-btn"); b.hidden = false; b.href = wa(`Hola ${CONFIG.artista}, me gustaría recibir una invitación a ${e.titulo}.`); }
  if (e.texto) { $("#cur").hidden = false; $("#c-text").innerHTML = e.texto.split(/\n+/).map(p => `<p>${esc(p)}</p>`).join(""); }

  /* Obras de esta muestra: columna "exposicion" de la hoja Obras = slug */
  const obras = ob.filter(o => o.titulo && o.exposicion === slug);
  $("#obras-sec").hidden = false; $("#vacio").hidden = obras.length > 0;
  $("#grid").innerHTML = "";
  obras.forEach(o => {
    const vend = /vendida|colecci/i.test(o.estado);
    const a = document.createElement("article"); a.className = "card";
    a.innerHTML = `<div class="mat"><img loading="lazy" src="${esc(img(o.imagen))}" alt="${esc(o.titulo)}"></div><h3>${esc(o.titulo)}</h3>
      <p class="meta">${esc(o.tecnica)} · ${esc(o.medidas)} · ${esc(o.anio)}</p><span class="status ${/^disp/i.test(o.estado) ? "st-disponible" : /^en ex/i.test(o.estado) ? "st-exhibicion" : "st-vendida"}">${esc(o.estado)}</span>
      ${o.nota ? `<p class="note">“${esc(o.nota)}”</p>` : ""}
      <a class="btn btn-line" target="_blank" rel="noopener" href="${wa(vend ? `Hola ${CONFIG.artista}, vi la obra "${o.titulo}" (${o.id}). ¿Tiene obras similares?` : `Hola ${CONFIG.artista}, me interesa la obra "${o.titulo}" (código ${o.id}, ${o.medidas}).`)}">${vend ? "Consultar obras similares" : "Consultar adquisición"}</a>`;
    conRespaldo($("img", a)); $("#grid").append(a);
  });
})();