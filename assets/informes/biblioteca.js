/* Pestaña Informes: "la biblioteca de papers" (reemplaza al atril y los lomos, dic-2026).
   Arriba, el destacado: el informe como una pila de hojas crema (el grosor de la pila es su
   largo real), con el logo en color, la tesis y el botón para leerlo. Abajo, todos los informes
   como papers agrupados por sector; tocar uno lo pasa al destacado.
   Datos: las pick-card ocultas de #inversiones (las actualizan las skills de informes: un informe
   nuevo aparece solo, en su sector) + informes/catalogo.json (scripts/catalogo-informes.mjs).
   Sin cifras sueltas: logos, nombres, tesis y el largo. */
(function () {
  var root = document.getElementById('est');
  if (!root) return;
  var MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var ORDEN = ['bigtech', 'software', 'semis', 'bancos', 'defensivos', 'argentina'];
  var NOMBRES = { semis: 'Semiconductores', software: 'Software', bigtech: 'Big Tech', bancos: 'Bancos y pagos', defensivos: 'Defensivos', argentina: 'Argentina' };
  var FRASE = {
    bigtech: 'Las empresas más grandes del mundo, leídas de punta a punta.',
    software: 'Nube, inteligencia artificial y suscripciones.',
    semis: 'Los chips detrás de la inteligencia artificial.',
    bancos: 'Bancos, tarjetas y medios de pago.',
    defensivos: 'Consumo, salud y dividendos para dormir tranquilo.',
    argentina: 'Bancos, energía y real estate argentinos, en dólares.'
  };
  // informes abiertos a todos (sin _preview-gate.js): llevan el sello "Gratis" y abren el destacado
  var GRATIS = ['MSFT'];
  // dentro de cada sector, primero las que todos conocen; después, las demás por fecha
  var CONOCIDAS = ['AAPL', 'MSFT', 'NVDA', 'GOOGL', 'AMZN', 'META', 'TSLA', 'NFLX', 'MELI', 'KO', 'JPM', 'V', 'MA', 'DIS', 'WMT', 'COST', 'PG', 'PEP', 'JNJ', 'BRK.B',
    'AMD', 'TSM', 'AVGO', 'INTC', 'ORCL', 'CRM', 'ADBE', 'PLTR', 'UBER', 'SPOT', 'SHOP', 'BAC', 'GS', 'YPF', 'GGAL', 'VIST', 'PAM', 'BMA'];
  var PALABRAS_POR_PAGINA = 450;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var IC_IR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function corto(n) { return String(n || '').replace(/,? Inc\.?$|,? Inc\.,? | Corporation$| Incorporated$| plc$| N\.V\.$| S\.A\.$| SE$|,? &? ?Co\.?$| Company$| Holdings?$/g, '').replace(/\s*&\s*$/, '').replace(/^The /, '').trim(); }
  function trimestre(q) {
    q = String(q || '');
    var a = q.match(/20\d\d/), n = q.match(/\b[QT]\s*([1-4])\b|\b([1-4])\s*[QT]/i);
    if (!a) return q.trim();
    return n ? (n[1] || n[2]) + 'T ' + a[0] : 'Año ' + a[0];
  }
  function fmtF(iso) { if (!iso) return ''; var p = iso.split('-'); return +p[2] + ' de ' + ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][+p[1] - 1]; }
  function mesAnio(iso) { if (!iso) return ''; var p = iso.split('-'); return MES[+p[1] - 1].replace(/^./, function (x) { return x.toUpperCase(); }) + ' ' + p[0]; }
  function hoyISO() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function nuevo(iso) { return iso && (new Date(hoyISO()) - new Date(iso)) / 864e5 <= 10; }
  function paginas(w) { var p = Math.round((+w || 0) / PALABRAS_POR_PAGINA); return p || 0; }
  function paginasTxt(w) { var p = paginas(w); if (!p) return ''; return (p >= 10 ? 'Más de ' + Math.floor(p / 5) * 5 : p) + ' páginas'; }

  // 1) las pick-card: una por empresa, en su sector
  var sectores = [], todos = [];
  document.querySelectorAll('#inversiones .inv-panel[data-sector-panel]').forEach(function (panel) {
    var key = panel.getAttribute('data-sector-panel');
    var tab = document.querySelector('#invTabs [data-sector="' + key + '"]');
    var sec = { key: key, nombre: NOMBRES[key] || (tab ? tab.textContent.trim() : key), libros: [] };
    panel.querySelectorAll('.pick-card').forEach(function (card) {
      var tk = ((card.querySelector('.pick-ticker') || {}).textContent || '').trim();
      var btn = card.querySelector('a.pick-btn[href]');
      var href = btn && btn.getAttribute('href');
      var img = card.querySelector('img.pick-logo');
      if (!tk) return;
      var it = { t: tk, n: ((card.querySelector('.pick-name') || {}).textContent || '').trim(), sec: key,
        href: href && href !== '#' ? href : '', logo: img ? img.getAttribute('src') : '',
        soon: card.classList.contains('pick-card--soon') || !href || href === '#' };
      sec.libros.push(it); todos.push(it);
    });
    if (sec.libros.length) sectores.push(sec);
  });
  sectores.sort(function (a, b) { var ia = ORDEN.indexOf(a.key), ib = ORDEN.indexOf(b.key); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
  var CAT = {}, sel = null, W = [2000, 14000];
  function gratis(d) { return GRATIS.indexOf(d.t) >= 0; }
  function medir() {
    var ws = todos.filter(function (d) { return !d.soon && CAT[d.t]; }).map(function (d) { return +CAT[d.t].w || 0; }).filter(Boolean);
    if (ws.length) W = [Math.min.apply(0, ws), Math.max.apply(0, ws)];
  }
  // hojas de la pila: de 3 a 9 según el largo real del informe
  function hojas(d) { var w = +(CAT[d.t] || {}).w; if (!w) return 3; return Math.round(3 + (w - W[0]) / Math.max(1, W[1] - W[0]) * 6); }

  /* ---------- el paper (tapa) ---------- */
  function paper(d, grande) {
    var c = CAT[d.t] || {};
    var sello = d.soon ? '<em class="bp-sello bp-sello--pronto">Próximamente</em>'
      : gratis(d) ? '<em class="bp-sello bp-sello--gratis">Gratis</em>'
      : nuevo(c.f) ? '<em class="bp-sello">Nuevo</em>' : '';
    var pila = '';
    for (var i = hojas(d); i > 0; i--) pila += '<i style="--k:' + i + '"></i>';
    return '<span class="bp' + (grande ? ' bp--g' : '') + (d.soon ? ' bp--pronto' : '') + '">' +
      '<span class="bp__pila" aria-hidden="true">' + pila + '</span>' +
      '<span class="bp__hoja">' +
        '<span class="bp__top"><span>Manfredi · Equity Research</span>' + sello + '</span>' +
        '<span class="bp__logo">' + (d.logo ? '<img src="' + esc(d.logo) + '" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'">' : '') + '</span>' +
        '<b class="bp__tk">' + esc(d.t) + '</b>' +
        '<span class="bp__n">' + esc(corto(d.n)) + '</span>' +
        '<i class="bp__rule"></i>' +
        '<span class="bp__l"></span><span class="bp__l"></span><span class="bp__l bp__l--c"></span>' +
        (grande ? '<svg class="bp__ch" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path d="M0 26 L12 22 L24 24 L36 15 L50 17 L62 10 L76 12 L88 6 L100 3"/></svg><span class="bp__l"></span><span class="bp__l bp__l--c"></span>' : '') +
        '<span class="bp__pie">' + (d.soon ? 'Pedilo' : esc(trimestre(c.q) || mesAnio(c.f))) + '</span>' +
      '</span></span>';
  }

  /* ---------- el destacado ---------- */
  var lec = document.getElementById('estLec');
  var ETQ = { 'Ingresos TTM': 'Ingresos 12 meses', 'Ingresos FY2026 (TTM)': 'Ingresos 12 meses', 'Var. ingresos (últ. trim.)': 'Crecimiento del trimestre',
    'Margen bruto TTM': 'Margen bruto', 'Margen operativo TTM': 'Margen operativo', 'Posición de caja neta': 'Caja neta', 'Posición de deuda neta': 'Deuda neta',
    'FCF TTM': 'Flujo de caja libre', 'Rend. dividendo': 'Dividendo', 'P/E forward (12 meses)': 'P/E a 12 meses' };
  function etiqueta(k) { return ETQ[k] || String(k).replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s*TTM$/, '').replace(/\s+/g, ' ').trim(); }
  function tono(v) { v = String(v); return /^[+]/.test(v) ? 'up' : /^[-−]/.test(v) ? 'dn' : ''; }
  var IC = {
    sec: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
    graf: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19V5M4 19h16M8 15l4-5 3 3 5-6"/></svg>',
    pag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h8l4 4v14H7z"/><path d="M15 3v4h4"/></svg>'
  };
  function pintarDestacado(d) {
    var c = CAT[d.t] || {};
    var meta = [NOMBRES[d.sec], trimestre(c.q) || mesAnio(c.f), fmtF(c.f)].filter(Boolean).map(esc).join('<i>·</i>');
    var stats = (c.stats || []).slice(0, 4);
    var mx = stats.length ? '<div class="bd__mx">' + stats.map(function (st) {
      return '<div class="bd__r"><span>' + esc(etiqueta(st[0])) + '</span><b class="' + tono(st[1]) + '">' + esc(st[1]) + '</b></div>';
    }).join('') + '</div>' : '';
    var chips = [c.secs ? [IC.sec, c.secs + ' secciones'] : null, c.ch ? [IC.graf, c.ch + ' gráficos'] : null, paginasTxt(c.w) ? [IC.pag, paginasTxt(c.w)] : null].filter(Boolean);
    lec.innerHTML =
      '<div class="bd">' +
      '<div class="bd__stage">' + paper(d, true) + '<div class="bd__luz"></div></div>' +
      '<div class="bd__txt">' +
        (gratis(d) ? '<span class="bd__k"><em class="bp-sello bp-sello--gratis">Gratis</em>Leelo completo, sin ser socio</span>' : '<span class="bd__k"><em class="bp-sello">Pro</em>Informe completo para socios</span>') +
        '<div class="bd__id">' + (d.logo ? '<img src="' + esc(d.logo) + '" alt="" width="54" height="54">' : '') + '<h2 class="bd__name">' + esc(corto(d.n)) + '</h2></div>' +
        '<p class="bd__meta">' + meta + '</p>' +
        (c.tesis ? '<p class="bd__tesis">' + esc(c.tesis) + '</p>' : '') +
        (mx ? '<span class="bd__mxk">Los números del informe</span>' + mx : '') +
        '<div class="bd__cta"><a class="bd__btn" href="' + esc(d.href) + '" target="_blank" rel="noopener"><span>' + (gratis(d) ? 'Leer gratis' : 'Leer el informe') + '</span><i>' + IC_IR + '</i></a>' +
        (chips.length ? '<span class="bd__chips">' + chips.map(function (x) { return '<span>' + x[0] + esc(x[1]) + '</span>'; }).join('') + '</span>' : '') + '</div>' +
      '</div></div>';
  }

  /* ---------- la colección por sector ---------- */
  var shelves = document.getElementById('estShelves');
  function ordenar(l) {
    return l.slice().sort(function (a, b) {
      if (a.soon !== b.soon) return a.soon ? 1 : -1;
      var ia = CONOCIDAS.indexOf(a.t), ib = CONOCIDAS.indexOf(b.t);
      if (ia !== ib) return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
      return String((CAT[b.t] || {}).f || '').localeCompare(String((CAT[a.t] || {}).f || ''));
    });
  }
  function pintarColeccion() {
    var pub = todos.filter(function (d) { return !d.soon; }).length;
    var cnt = document.getElementById('estCnt');
    if (cnt) cnt.innerHTML = 'Más de ' + Math.floor(pub / 10) * 10 + ' informes de empresas de Estados Unidos y Argentina, de unas 20 páginas cada uno.';
    shelves.innerHTML = sectores.map(function (s) {
      var l = ordenar(s.libros), n = l.filter(function (d) { return !d.soon; }).length;
      return '<section class="bs" data-sec="' + esc(s.key) + '">' +
        '<header class="bs__h"><h3>' + esc(s.nombre) + '</h3><span class="bs__f">' + esc(FRASE[s.key] || '') + '</span><span class="bs__n">' + n + (n === 1 ? ' informe' : ' informes') + '</span></header>' +
        '<div class="bs__grid" style="--n:' + l.length + '">' + l.map(function (d, i) {
          return '<button type="button" class="bs__it' + (sel && sel.t === d.t ? ' on' : '') + '" style="--i:' + i + '" data-t="' + esc(d.t) + '"' + (d.soon ? ' data-pedir="' + esc(d.t) + '"' : '') +
            ' aria-label="' + esc(corto(d.n)) + (d.soon ? ', en preparación: pedilo' : '') + '">' + paper(d) + '</button>';
        }).join('') + '</div></section>';
    }).join('');
  }

  var cambiando = null;
  function elegir(t, scroll) {
    var d = todos.filter(function (x) { return x.t === t && !x.soon; })[0];
    if (!d || (sel && sel.t === t)) return;
    sel = d;
    shelves.querySelectorAll('.bs__it').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-t') === t); });
    if (scroll && lec.getBoundingClientRect().top < -40) lec.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    if (reduce || !lec.firstChild) { pintarDestacado(d); return; }
    clearTimeout(cambiando);
    lec.classList.add('sale');
    cambiando = setTimeout(function () {
      pintarDestacado(d); lec.classList.remove('sale'); lec.classList.add('entra');
      requestAnimationFrame(function () { requestAnimationFrame(function () { lec.classList.remove('entra'); }); });
    }, 320);
  }
  shelves.addEventListener('click', function (e) {
    var b = e.target.closest('.bs__it'); if (!b) return;
    if (b.hasAttribute('data-pedir')) { if (typeof miOpenPedirInforme === 'function') miOpenPedirInforme(b.getAttribute('data-pedir')); return; }
    elegir(b.getAttribute('data-t'), true);
  });

  function arrancar() {
    medir(); var prev = sel; sel = null;
    var pub = todos.filter(function (d) { return !d.soon; });
    var primero = prev || pub.filter(gratis)[0] || pub.slice().sort(function (a, b) { return String((CAT[b.t] || {}).f || '').localeCompare(String((CAT[a.t] || {}).f || '')); })[0];
    sel = primero || null;
    pintarColeccion();
    if (primero) pintarDestacado(primero);
  }
  root.classList.add('bib');
  // variante de papers claros (crema) para comparar: ?papel=claro
  if (/[?&]papel=claro/.test(location.search) || /^biblioteca-blanca./.test(location.hostname)) root.classList.add('claro');
  arrancar();
  fetch('informes/catalogo.json?d=' + hoyISO(), { signal: AbortSignal.timeout(8000) })
    .then(function (r) { if (!r.ok) throw new Error('status ' + r.status); return r.json(); })
    .then(function (cat) { CAT = cat || {}; sel = null; arrancar(); })
    .catch(function (e) { console.warn('[MI] Informes catálogo:', e.message); });
})();
