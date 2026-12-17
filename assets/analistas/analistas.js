/* Pestaña Noticias → sub-pestaña "Análisis e informes" (analistas invitados).
   - Arriba de Noticias: [Noticias | Análisis e informes]. El hash manda:
     #analisis abre la grilla, #analista-<slug> abre el perfil de un autor.
   - Los informes semanales (papers/manifest.json) entran como un autor más,
     "Manfredi Investment". Los autores invitados salen de data/analistas.json.
   - Dos formatos: PDF (la imagen es SIEMPRE la página 1, campo tapa) o texto
     (campo cuerpo, se lee en la página en #nota-<id>; la imagen es el logo).
   - En localhost se suman los autores ficticios de data/analistas-ejemplo.json
     para ver la sección con contenido; en el sitio en vivo no se cargan.
   Abre los PDF con el lector del sitio (window.openPdf, assets/lector/lector.js). */
(function () {
  var root = document.getElementById('anPanel');
  if (!root) return;
  var TZ = 'America/Argentina/Buenos_Aires';
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  // las categorías sin publicaciones no se muestran arriba; los autores pueden elegir cualquiera (assets/analistas/autor.js, workers/analistas)
  var CATS = [['semanal', 'Resúmenes semanales', '#e9d3a0'], ['acciones', 'Acciones', '#8fb4ff'], ['bonos', 'Bonos', '#7fd1ae'], ['macro', 'Macro', '#e9c46a'],
    ['politica', 'Política', '#c3a6f2'], ['geopolitica', 'Geopolítica', '#9fd3e6'], ['global', 'Mercados globales', '#8fb4ff'], ['commodities', 'Commodities', '#e9c46a'],
    ['cripto', 'Cripto', '#f2b880'], ['finanzas', 'Finanzas personales', '#7fd1ae'], ['trading', 'Trading', '#f29e8e']];
  var CAT = {}; CATS.forEach(function (c) { CAT[c[0]] = { n: c[1], c: c[2] }; });
  var MANFREDI = {
    slug: 'manfredi', nombre: 'Ignacio Manfredi', rol: 'Fundador de Manfredi Investment · Informes semanales y especiales', corto: 'Macro · Mercados',
    color: '#e9c46a', logo: 'assets/img/logo-mark-512.png', verificado: true, desde: '2026-05-18',
    // las redes son las personales de Ignacio, no las de la marca
    links: { instagram: 'https://www.instagram.com/nacho.finanzas/', tiktok: 'https://www.tiktok.com/@ignacio.manfredi', linkedin: 'https://www.linkedin.com/in/ignacio-manfredi-816468250/' },
    negocio: { nombre: 'Asesoría personalizada', desc: 'Agente Coproductor de Balanz · Idóneo CNV', url: 'https://manfredinvestment.com/#asesoria' }
  };
  var st = { autores: {}, orden: [], pubs: [], cat: 'todo', autor: 'todos', listo: false };
  // hasta que se publique el primer autor invitado se muestra la guía con el botón de postularse

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fecha(iso, largo) {
    var d = new Date(iso + 'T12:00:00-03:00');
    return d.toLocaleDateString('es-AR', largo ? { timeZone: TZ, day: '2-digit', month: 'short', year: 'numeric' } : { timeZone: TZ, day: '2-digit', month: 'short' }).replace(/\./g, '').replace(/ de /g, ' ').replace('-', ' ');
  }
  function miles(n) { return Number(n).toLocaleString('es-AR'); }
  function iniciales(n) { return n.split(' ').map(function (p) { return p[0]; }).slice(0, 2).join('').toUpperCase(); }
  function av(a, cls) {
    return '<span class="an-av' + (cls ? ' ' + cls : '') + '" style="--c:' + esc(a.color) + '">' +
      (a.logo || a.foto ? '<img src="' + esc(a.logo || a.foto) + '" alt="">' : esc(iniciales(a.nombre))) + '</span>';
  }
  var FLECHA = '<svg class="an-arr" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10h12M11 5l5 5-5 5"/></svg>';
  var TILDE = '<span class="an-verif" title="Autor verificado">✓</span>';
  // matrícula para asesorar (la carga el creador; Términos de colaboración, cl. 5)
  function registro(a, corto) {
    var r = a && a.registro;
    if (!r) return '';
    return '<span class="an-reg">' + (corto ? 'Asesor registrado · ' + esc(r.organismo) : 'Asesor registrado · ' + esc(r.organismo) + (r.categoria ? ' · ' + esc(r.categoria) : '') + ' · N.º ' + esc(r.numero)) + '</span>';
  }

  /* ------------------------------ datos ------------------------------ */
  function json(url) { return fetch(url, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(url + ' HTTP ' + r.status); return r.json(); }); }
  function sumar(d) {
    (d.autores || []).forEach(function (a) { if (!st.autores[a.slug]) { st.autores[a.slug] = a; st.orden.push(a.slug); } });
    (d.publicaciones || []).forEach(function (p) { if (st.autores[p.autor] && CAT[p.categoria]) st.pubs.push(p); });
  }
  function cargar() {
    var semanales = json('papers/manifest.json').then(function (list) {
      return {
        autores: [MANFREDI],
        publicaciones: (Array.isArray(list) ? list : []).map(function (p) {
          return {
            id: 'manfredi-' + p.num, autor: 'manfredi', categoria: 'semanal', etiqueta: p.tag, titulo: p.title,
            fecha: p.publishedAt || '', fechaTexto: p.date, resumen: String(p.abstract || '').split(' · ').slice(0, 3).join(' · '), pdf: 'papers/' + encodeURIComponent(p.file), tapa: p.cover || 'papers/covers/' + p.num + '.jpg'
          };
        })
      };
    });
    // lo que se publica desde el Panel sale del worker (workers/analistas)
    var worker = window.AnApi ? window.AnApi.get('/publicados').then(function (d) {
      (d.publicaciones || []).forEach(function (p) { if (p.pdf) p.pdf = window.AnApi.url(p.pdf); if (p.tapa) p.tapa = window.AnApi.url(p.tapa); });
      return d;
    }) : Promise.resolve({});
    var fuentes = [semanales, json('data/analistas.json'), worker];
    // en local se ven los autores de ejemplo; con ?ejemplos=0 se ve lo mismo que en el sitio en vivo
    if (LOCAL && new URLSearchParams(location.search).get('ejemplos') !== '0') fuentes.push(json('data/analistas-ejemplo.json'));
    return Promise.all(fuentes.map(function (f) { return f.catch(function (e) { console.warn('[analistas]', e.message); return {}; }); }))
      .then(function (ds) {
        ds.forEach(sumar);
        // sin fecha exacta (semanales viejos) se ordenan por la fecha escrita
        st.pubs.forEach(function (p) { p._t = p.fecha ? Date.parse(p.fecha) : Date.parse(fechaDeTexto(p.fechaTexto)) || 0; });
        st.pubs.sort(function (a, b) { return b._t - a._t; });
        st.listo = true;
      });
  }
  var MESES = { enero: 0, febrero: 1, marzo: 2, abril: 3, mayo: 4, junio: 5, julio: 6, agosto: 7, septiembre: 8, octubre: 9, noviembre: 10, diciembre: 11 };
  function fechaDeTexto(t) {
    var m = /(\d{1,2}) de (\w+) de (\d{4})/.exec(t || '');
    if (!m || MESES[m[2]] == null) return '';
    var d = new Date(Date.UTC(+m[3], MESES[m[2]], +m[1], 15));
    return d.toISOString().slice(0, 10);
  }
  function cuando(p, largo) { return p.fecha ? fecha(p.fecha, largo) : (p._t ? fecha(new Date(p._t).toISOString().slice(0, 10), largo) : esc(p.fechaTexto || '')); }
  function etiqueta(p) { return p.etiqueta || CAT[p.categoria].n; }
  function deAutor(slug) { return st.pubs.filter(function (p) { return p.autor === slug; }); }

  /* ------------------------------ formatos ------------------------------ */
  function esTexto(p) { return !!p.cuerpo; }
  function minutos(p) { return Math.max(1, Math.round(String(p.cuerpo).split(/\s+/).length / 200)); }
  // los textos no tienen página 1: llevan el logo de Manfredi
  function tapa(p) {
    // PDF sin tapa (no se pudo generar la página 1): va el logo, como los textos
    if (!esTexto(p) && p.tapa) return '<span class="an-row__cv"><img src="' + esc(p.tapa) + '" alt="" loading="lazy"></span>';
    return '<span class="an-row__cv an-row__cv--txt"><img src="assets/img/logo-mark-512.png" alt=""><small>Análisis</small></span>';
  }
  // cuerpo: párrafos separados por línea en blanco, "## " subtítulo, "- " lista, **negrita**
  function md(t) {
    var linea = function (x) { return esc(x).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>'); };
    return String(t || '').replace(/\r/g, '').split(/\n{2,}/).map(function (b) {
      b = b.trim();
      if (!b) return '';
      if (b.indexOf('## ') === 0) return '<h4>' + linea(b.slice(3)) + '</h4>';
      var ls = b.split('\n');
      if (ls.every(function (l) { return /^- /.test(l); })) return '<ul>' + ls.map(function (l) { return '<li>' + linea(l.slice(2)) + '</li>'; }).join('') + '</ul>';
      return '<p>' + ls.map(linea).join('<br>') + '</p>';
    }).join('');
  }
  function pintarNota(id) {
    var p = st.pubs.filter(function (x) { return x.id === id; })[0], box = $('anNota');
    if (!p || !esTexto(p)) { box.innerHTML = '<a class="an-back" href="#analisis">← Análisis e informes</a><p class="nt-empty">No encontramos esta publicación.</p>'; return; }
    var a = st.autores[p.autor];
    document.title = p.titulo + ' · ' + a.nombre + ' · Manfredi Investment';
    box.innerHTML = '<a class="an-back" href="#analisis">← Análisis e informes</a>' +
      '<article class="an-nota"><span class="an-row__k">' + esc(etiqueta(p)) + '<i></i>' + cuando(p, true) + '<i></i>' + minutos(p) + ' min de lectura</span>' +
      '<h3 class="an-nota__t">' + esc(p.titulo) + '</h3>' +
      (p.resumen ? '<p class="an-nota__s">' + esc(p.resumen) + '</p>' : '') +
      '<a class="an-nota__a" href="#analista-' + esc(a.slug) + '">' + av(a) + '<span><b>' + esc(a.nombre) + (a.verificado ? TILDE : '') + '</b><small>' + esc(a.rol || a.corto || '') + '</small>' + registro(a) + '</span></a>' +
      '<div class="an-nota__c">' + md(p.cuerpo) + '</div>' +
      (p.posiciones ? '<p class="an-disc an-disc--pos">Declaración del autor: ' + esc(p.posiciones) + '</p>' : '') +
      (p.autor === 'manfredi' ? '' : '<p class="an-disc">Contenido de autoría de ' + esc(a.nombre) + '. Las opiniones son del autor y no constituyen recomendación de inversión ni reflejan la posición de Manfredi Investment.</p>') +
      '<div class="an-nota__soc">' + social(p.id, true) + '</div>' +
      (window.AnSocial ? window.AnSocial.hilo(p.id) : '') +
      '</article>';
    montar([p]);
  }

  /* ------------------------------ lista ------------------------------ */
  function filtradas() {
    return st.pubs.filter(function (p) { return st.cat === 'todo' || p.categoria === st.cat; });
  }
  // una fila: autor (foto + nombre) · tapa chica · título y resumen · fecha
  function fila(p, sinAutor) {
    var a = st.autores[p.autor];
    var nuevo = p._t && Date.now() - p._t < 7 * 864e5;
    return '<div class="an-row' + (sinAutor ? ' an-row--solo' : '') + '" role="link" tabindex="0" data-id="' + esc(p.id) + '">' +
      (sinAutor ? '' : '<span class="an-row__a">' + av(a) + '<span><b>' + esc(a.nombre) + (a.verificado ? TILDE : '') + '</b><small>' + esc(a.corto || '') + '</small>' + registro(a, true) + '</span></span>') +
      tapa(p) +
      '<span class="an-row__b"><span class="an-row__k">' + (nuevo ? '<em>Nuevo</em>' : '') + esc(etiqueta(p)) + '<i></i>' + cuando(p) + (esTexto(p) ? '<i></i>' + minutos(p) + ' min' : '') + '</span>' +
      '<span class="an-row__t">' + esc(p.titulo) + '</span>' +
      (p.resumen ? '<span class="an-row__s">' + esc(p.resumen) + '</span>' : '') + posiciones(p) + social(p.id) + '</span>' +
      FLECHA + '</div>';
  }
  // declaración del autor sobre sus posiciones (Términos de colaboración, cláusula 5)
  function posiciones(p) { return p.posiciones ? '<span class="an-row__pos">Declaración del autor: ' + esc(p.posiciones) + '</span>' : ''; }
  function social(id, abierta) { return window.AnSocial ? window.AnSocial.barra(id, abierta) : ''; }
  function montar(lista) { if (window.AnSocial) window.AnSocial.montar(lista.map(function (p) { return p.id; })); }
  function pintarGrilla() {
    var lista = filtradas(), box = $('anList');
    if (!lista.length) { box.innerHTML = '<p class="nt-empty">Todavía no hay publicaciones en esta categoría.</p>'; return; }
    box.innerHTML = '<div class="an-rows">' + lista.map(function (p) { return fila(p); }).join('') + '</div>';
    montar(lista);
  }
  // índice de categorías: solo las que tienen publicaciones, con una línea champagne que se desliza
  function pintarBarra() {
    var hay = function (c) { return st.pubs.some(function (p) { return p.categoria === c; }); };
    $('anChips').innerHTML = [['todo', 'Todo']].concat(CATS.filter(function (c) { return hay(c[0]); })).map(function (c) {
      var on = st.cat === c[0];
      return '<button type="button" class="an-cat' + (on ? ' on' : '') + '" data-cat="' + c[0] + '" aria-pressed="' + on + '"><span>' + c[1] + '</span></button>';
    }).join('') + '<i class="an-cats__ind" aria-hidden="true"></i>';
    marcarCat();
  }
  function marcarCat() {
    var box = $('anChips'), on = box && box.querySelector('.an-cat.on'), ind = box && box.querySelector('.an-cats__ind');
    if (!on || !ind || !on.offsetWidth) return;
    var t = on.querySelector('span');
    ind.style.left = (on.offsetLeft + t.offsetLeft) + 'px'; ind.style.width = t.offsetWidth + 'px';
  }
  function elegirCat(cat) {
    st.cat = cat;
    $('anChips').querySelectorAll('.an-cat').forEach(function (b) { var on = b.dataset.cat === cat; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    marcarCat(); pintarGrilla();
    var rows = $('anList').firstElementChild;
    if (rows) { rows.classList.remove('an-rows--in'); void rows.offsetWidth; rows.classList.add('an-rows--in'); }
  }
  // cuadro de columnistas: el que publicó último va primero
  function pintarRail() {
    var info = st.orden.map(function (s) {
      var ps = deAutor(s);
      return { s: s, n: ps.length, t: ps.reduce(function (m, p) { return Math.max(m, p._t || 0); }, 0) };
    }).filter(function (x) { return x.n; }).sort(function (a, b) { return b.t - a.t; });
    var actual = (vista().slug || '');
    $('anAutores').innerHTML = '<div class="an-cols__h"><h3 class="an-panel__h">Columnistas</h3>' +
      '<span class="an-cols__c">' + info.length + (info.length === 1 ? ' analista' : ' analistas') + '</span></div>' +
      '<ul class="an-auths">' + info.map(function (x) {
        var a = st.autores[x.s], nuevo = x.t && Date.now() - x.t < 7 * 864e5;
        return '<li><a class="an-auth' + (x.s === actual ? ' on' : '') + '" href="#analista-' + esc(x.s) + '" style="--c:' + esc(a.color) + '">' + av(a, 'sm') +
          '<span class="an-auth__b"><b>' + esc(a.nombre) + (a.verificado ? TILDE : '') + '</b><small>' + esc(a.corto || '') + '</small></span>' +
          '<span class="an-auth__d"><strong>' + x.n + '</strong><small>' + (nuevo ? '<i></i>' : '') + (x.t ? fecha(new Date(x.t).toISOString().slice(0, 10)) : '') + '</small></span></a></li>';
      }).join('') + '</ul>';
  }
  function marcarSub() {
    var on = document.querySelector('[data-nt-sub].on'), ind = document.querySelector('.nt-switch__ind');
    if (!on || !ind || !on.offsetWidth) return;
    ind.style.left = on.offsetLeft + 'px'; ind.style.width = on.offsetWidth + 'px';
  }

  /* ------------------------------ perfil ------------------------------ */
  var ICONOS = {
    linkedin: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.5h4V21H3zM9.5 9.5h3.8v1.6h.06c.53-1 1.83-2.06 3.77-2.06 4.03 0 4.77 2.65 4.77 6.1V21h-4v-5.1c0-1.22-.02-2.78-1.7-2.78-1.7 0-1.96 1.32-1.96 2.69V21h-4z"/></svg>',
    instagram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.9 2H22l-7.2 8.2L23 22h-6.6l-5.2-6.8L5.3 22H2.2l7.7-8.8L1.6 2h6.8l4.7 6.2zm-1.1 18h1.7L7.3 3.9H5.5z"/></svg>',
    tiktok: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.6 2h-3.3v13.2a2.9 2.9 0 1 1-2.9-2.9c.3 0 .6 0 .9.1V9a6.3 6.3 0 1 0 5.3 6.2V8.6a7.9 7.9 0 0 0 4.4 1.3V6.6a4.5 4.5 0 0 1-4.4-4.6z"/></svg>',
    trabajo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6"/></svg>'
  };
  var NOMBRES = { linkedin: 'LinkedIn', instagram: 'Instagram', tiktok: 'TikTok', x: 'X' };
  function links(a) {
    var l = a.links || {};
    return ['linkedin', 'instagram', 'tiktok', 'x', 'trabajo'].filter(function (k) { return l[k]; }).map(function (k) {
      var url = k === 'trabajo' ? l[k].url : l[k], txt = k === 'trabajo' ? l[k].nombre : NOMBRES[k];
      return '<a href="' + esc(url) + '" target="_blank" rel="noopener nofollow">' + ICONOS[k] + esc(txt) + '</a>';
    }).join('');
  }
  // el negocio propio del autor (consultora, asesoría, estudio): Términos 1.1, cl. 9.3
  function negocio(a) {
    var n = a.negocio;
    if (!n || !n.nombre) return '';
    var cuerpo = '<small>Su negocio</small><b>' + esc(n.nombre) + '</b>' + (n.desc ? '<span>' + esc(n.desc) + '</span>' : '');
    return n.url ? '<a class="an-neg" href="' + esc(n.url) + '" target="_blank" rel="noopener nofollow">' + cuerpo + '<i aria-hidden="true">↗</i></a>'
      : '<div class="an-neg">' + cuerpo + '</div>';
  }
  // Avisos: la persona elige de qué analistas quiere enterarse (campanita del sitio, sin mail)
  var BELL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>';
  function seguirBtn(a) {
    var on = !!(window.miAvisosSigo && window.miAvisosSigo(a.slug));
    return '<button type="button" class="an-seguir" data-seguir="' + esc(a.slug) + '" aria-pressed="' + on + '">' + BELL +
      (on ? 'Avisos activados' : 'Activar avisos') + '</button>' +
      '<p class="an-seguir__n">' + (on ? 'Te avisamos en la campanita cuando ' + esc(a.nombre.split(' ')[0]) + ' publique.' : 'Te avisamos en la campanita cuando publique algo nuevo.') + '</p>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.an-seguir'); if (!b || !window.miAvisosSeguir) return;
    var a = st.autores[b.dataset.seguir]; if (!a) return;
    window.miAvisosSeguir(a.slug, a.nombre, b.getAttribute('aria-pressed') !== 'true');
  });
  window.addEventListener('mi:seguidos', function () { var w = vista(); if (w.v === 'perfil') pintarPerfil(w.slug); });
  function pintarPerfil(slug) {
    var a = st.autores[slug], box = $('anPerfil');
    if (!a) { box.innerHTML = '<a class="an-back" href="#analisis">← Análisis e informes</a><p class="nt-empty">No encontramos a este autor.</p>'; return; }
    var pubs = deAutor(slug), lect = pubs.reduce(function (s, p) { return s + (p.lecturas || 0); }, 0);
    var cats = pubs.map(function (p) { return p.categoria; }).filter(function (c, i, arr) { return arr.indexOf(c) === i; });
    var desde = a.desde ? new Date(a.desde + 'T12:00:00-03:00').toLocaleDateString('es-AR', { timeZone: TZ, month: 'short', year: 'numeric' }).replace('.', '').replace(' de ', ' ') : '';
    box.innerHTML = '<a class="an-back" href="#analisis">← Análisis e informes</a>' +
      '<section class="an-prof" style="--c:' + esc(a.color) + '">' + av(a, 'lg') +
      '<div><span class="an-tag">' + cats.map(function (c) { return CAT[c].n; }).join(' · ') + '</span>' +
      '<h3 class="an-prof__n">' + esc(a.nombre) + (a.verificado ? TILDE : '') + '</h3>' +
      '<div class="an-prof__r">' + esc(a.rol || '') + '</div>' + registro(a) + (a.bio ? '<p class="an-prof__bio">' + esc(a.bio) + '</p>' : '') + negocio(a) + '<div class="an-links">' + links(a) + '</div>' + seguirBtn(a) + '</div>' +
      '<div class="an-pstats"><span><strong>' + pubs.length + '</strong>publicaciones</span>' +
      (lect ? '<span><strong>' + miles(lect) + '</strong>lecturas</span>' : '') +
      (desde ? '<span><strong>' + esc(desde) + '</strong>desde</span>' : '') + '</div></section>' +
      '<div class="an-rows">' + pubs.map(function (p) { return fila(p, true); }).join('') + '</div>' +
      (slug === 'manfredi' ? '' : '<p class="an-disc">Contenido de autoría de ' + esc(a.nombre) + '. Las opiniones son del autor y no constituyen recomendación de inversión ni reflejan la posición de Manfredi Investment.</p>');
    montar(pubs);
  }

  /* ------------------------------ sub-pestañas ------------------------------ */
  function vista() {
    var h = (location.hash || '').replace('#', '');
    if (h === 'analisis') return { v: 'analisis' };
    if (h.indexOf('analista-') === 0) return { v: 'perfil', slug: h.slice(9) };
    if (h.indexOf('nota-') === 0) return { v: 'nota', id: h.slice(5) };
    if (h === 'autor') return { v: 'autor' };
    if (h === 'datos' || h.indexOf('datos-') === 0) return { v: 'datos', sec: h };
    return { v: 'noticias' };
  }
  function mostrar() {
    var w = vista(), datos = w.v === 'datos', an = w.v !== 'noticias' && !datos;
    document.querySelectorAll('[data-nt-sub]').forEach(function (b) {
      var on = b.dataset.ntSub === (datos ? 'datos' : an ? 'analisis' : 'noticias');
      b.classList.toggle('on', on); b.setAttribute('aria-selected', on);
    });
    $('ntPanel').hidden = an || datos; root.hidden = !an;
    $('ntDate').hidden = an || datos;
    // sub-pestaña "Argentina en datos" (assets/datos-ar/datos-ar.js)
    var ad = $('adPanel'); if (ad) ad.hidden = !datos;
    marcarSub();
    if (datos) { if (window.DatosAR) window.DatosAR.mostrar(w.sec); return; }
    if (!an) { window.dispatchEvent(new Event('resize')); return; }
    // sección abierta: el cartel de la convocatoria solo aparece si no hay ninguna publicación
    var guia = w.v === 'analisis' && st.listo && !st.pubs.length;
    $('anGuia').hidden = !guia;
    if (guia && !$('anGuiaBg').firstChild) $('anGuiaBg').innerHTML = '<div class="an-rows">' + st.pubs.slice(0, 5).map(function (p) { return fila(p); }).join('') + '</div>';
    $('anGrid').hidden = w.v !== 'analisis' || guia; $('anPerfil').hidden = w.v !== 'perfil'; $('anNota').hidden = w.v !== 'nota'; $('anAutor').hidden = w.v !== 'autor';
    if (w.v === 'autor') { if (window.AnAutor) window.AnAutor.mostrar(); else $('anAutor').innerHTML = '<a class="an-back" href="#analisis">← Análisis e informes</a><p class="nt-empty">Esta sección es para autores habilitados.</p>'; window.scrollTo(0, 0); }
    if (!st.listo) return;
    marcarCat();
    pintarRail();
    if (w.v === 'perfil') { pintarPerfil(w.slug); window.scrollTo(0, 0); }
    if (w.v === 'nota') { pintarNota(w.id); window.scrollTo(0, 0); }
  }

  document.querySelectorAll('[data-nt-sub]').forEach(function (b) {
    b.addEventListener('click', function () {
      var h = b.dataset.ntSub === 'analisis' ? '#analisis' : b.dataset.ntSub === 'datos' ? '#datos' : '#informes';
      if (location.hash !== h) history.replaceState(null, '', h);
      mostrar();
    });
  });
  root.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.an-row[data-id]')) { e.preventDefault(); e.target.click(); }
  });
  root.addEventListener('click', function (e) {
    if (e.target.closest('.an-soc, .an-hilo')) return;
    var it = e.target.closest('[data-id]');
    if (it) {
      var p = st.pubs.filter(function (x) { return x.id === it.dataset.id; })[0];
      if (p) abrir(p);
      return;
    }
    var c = e.target.closest('[data-cat]');
    if (c && c.dataset.cat !== st.cat) elegirCat(c.dataset.cat);
  });
  /* ------------- cartel "Análisis" en la columna de Noticias (debajo de Cotizaciones) ------------- */
  // el último análisis de un invitado destacado (con la página 1 del PDF) y los tres siguientes
  function abrir(p) {
    if (esTexto(p)) { location.hash = 'nota-' + p.id; return; }
    if (typeof window.openPdf === 'function') window.openPdf(p.pdf, p.titulo, { fecha: cuando(p, true), tapa: p.tapa, etiqueta: p.autor === 'manfredi' ? etiqueta(p) : st.autores[p.autor].nombre });
    else window.open(p.pdf, '_blank', 'noopener');
  }
  function naAv(a, s) {
    return '<span class="na-av" style="--c:' + esc(a.color) + (s ? ';--s:' + s + 'px' : '') + '">' +
      (a.foto || a.logo ? '<img src="' + esc(a.foto || a.logo) + '" alt="" loading="lazy">' : esc(iniciales(a.nombre))) + '</span>';
  }
  function naCat(p) { var c = CAT[p.categoria]; return '<span class="na-cat" style="--cc:' + c.c + '">' + esc(p.etiqueta || c.n) + '</span>'; }
  function pintarCartel() {
    var box = $('ntAnalisis');
    if (!box) return;
    var pubs = st.pubs.filter(function (p) { return p.autor !== 'manfredi'; });
    if (!pubs.length) { box.hidden = true; return; }
    var f = pubs[0], a = st.autores[f.autor];
    var hoja = !esTexto(f) && f.tapa ? '<span class="na-sheet"><img src="' + esc(f.tapa) + '" alt="" loading="lazy"></span>'
      : '<span class="na-sheet na-sheet--txt"><img src="assets/img/logo-mark-512.png" alt=""><small>Análisis</small></span>';
    var autores = st.orden.filter(function (s) { return s !== 'manfredi' && pubs.some(function (p) { return p.autor === s; }); });
    var FL = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
    box.innerHTML = '<h3 class="nt-card__h">Análisis<span class="na__n">De nuestros analistas</span></h3>' +
      '<span class="na__k">Firmados por estudiantes y profesionales invitados.</span>' +
      '<a class="na-feat" href="#analisis" data-id="' + esc(f.id) + '">' + hoja +
        '<span><span class="na-feat__top">' + naCat(f) + '<span class="na-when">' + cuando(f) + '</span></span>' +
        '<span class="na-feat__t">' + esc(f.titulo) + '</span>' +
        '<span class="na-by">' + naAv(a, 26) + '<span><b>' + esc(a.nombre) + '</b><small>' + esc(a.corto || a.rol || '') + '</small></span></span></span></a>' +
      (pubs.length > 1 ? '<ul class="na-list">' + pubs.slice(1, 4).map(function (p) {
        var x = st.autores[p.autor];
        return '<li><a class="na-row" href="#analisis" data-id="' + esc(p.id) + '">' + naAv(x) +
          '<span><span class="na-row__t">' + esc(p.titulo) + '</span><span class="na-row__m">' + esc(x.nombre) + '<i></i>' + naCat(p) + '<i></i>' + cuando(p) + '</span></span></a></li>';
      }).join('') + '</ul>' : '') +
      '<div class="na-foot"><span class="na-stack">' + autores.slice(0, 5).map(function (s) { return naAv(st.autores[s]); }).join('') +
        '<span>' + autores.length + (autores.length === 1 ? ' analista' : ' analistas') + '</span></span>' +
        '<a class="na-link" href="#analisis">Ver todos ' + FL + '</a></div>';
    box.hidden = false;
  }
  /* ------------- franja finita arriba de "Última hora" + caras para el menú lateral ------------- */
  // los autores invitados ordenados por su último análisis (el más reciente primero)
  function autoresRecientes() {
    var pubs = st.pubs.filter(function (p) { return p.autor !== 'manfredi'; }), vistos = {};
    return pubs.map(function (p) { return p.autor; }).filter(function (s) { if (vistos[s]) return false; vistos[s] = 1; return true; });
  }
  function publicarAutores() {
    window.AnAutores = autoresRecientes().map(function (s) {
      var a = st.autores[s]; return { slug: s, nombre: a.nombre, foto: a.foto || a.logo || '', color: a.color, ini: iniciales(a.nombre) };
    });
    window.dispatchEvent(new Event('an:listo'));
  }
  function pintarFranja() {
    var box = $('ntAnFranja');
    if (!box) return;
    var pubs = st.pubs.filter(function (p) { return p.autor !== 'manfredi'; });
    if (!pubs.length) { box.hidden = true; return; }
    var f = pubs[0], a = st.autores[f.autor], autores = autoresRecientes();
    var semana = Date.now() - 7 * 864e5, nuevos = pubs.filter(function (p) { return p._t && p._t >= semana; }).length;
    box.innerHTML =
      '<span class="na-stack">' + autores.slice(0, 4).map(function (s) { return naAv(st.autores[s]); }).join('') + '</span>' +
      '<a class="naf-txt" href="#analisis" data-id="' + esc(f.id) + '">' +
        '<span class="naf-k"><b>' + (nuevos > 1 ? nuevos + ' análisis nuevos esta semana' : 'Último análisis') + '</b><i></i>' + esc(a.nombre) + '</span>' +
        '<span class="naf-t">' + esc(f.titulo) + '</span></a>' +
      '<a class="naf-ver" href="#analisis">Ver todos <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>';
    box.hidden = false;
  }
  if ($('ntAnFranja')) $('ntAnFranja').addEventListener('click', function (e) {
    var it = e.target.closest('[data-id]');
    if (!it) return;
    var p = st.pubs.filter(function (x) { return x.id === it.dataset.id; })[0];
    if (!p) return;
    e.preventDefault();
    abrir(p);
  });
  if ($('ntAnalisis')) $('ntAnalisis').addEventListener('click', function (e) {
    var it = e.target.closest('[data-id]');
    if (!it) return;
    var p = st.pubs.filter(function (x) { return x.id === it.dataset.id; })[0];
    if (!p) return;
    e.preventDefault();
    abrir(p);
  });
  window.addEventListener('resize', function () { marcarSub(); marcarCat(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { marcarSub(); marcarCat(); });
  window.addEventListener('hashchange', mostrar);

  mostrar();
  cargar().then(function () { marcarSub(); pintarBarra(); pintarGrilla(); pintarRail(); pintarCartel(); pintarFranja(); publicarAutores(); mostrar(); });
})();
