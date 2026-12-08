/* Manfredi Pro · Matriz de ratios (#pro-matriz).
   Todas las empresas con informe en una tabla para comparar de un vistazo.
   Datos:
   - informes/matriz.json: balances oficiales de la SEC (12 meses) + precio del día del informe
     (lo arman scripts/matriz/sec.js y scripts/matriz/armar.js).
   - Precio en vivo: worker manfredi-mercados (/mercados); si no está, queda el del informe.
   - Sector, nombre, logo y link: las pick-card ocultas de #inversiones (igual que la biblioteca).
   - informes/matriz-pro.json (fair value, potencial y postura): SOLO se pide para socios. Un no socio
     ve esas columnas tapadas, sin datos reales, y la ficha lo lleva al informe. */
(function () {
  var box = document.getElementById('proMatriz');
  if (!box) return;
  var MERC = 'https://manfredi-mercados.nachito2502.workers.dev/mercados';
  var ORDEN = ['bigtech', 'software', 'semis', 'bancos', 'defensivos', 'argentina'];
  var NOMBRES = { todas: 'Todas', bigtech: 'Big Tech', software: 'Software', semis: 'Semiconductores', bancos: 'Bancos y pagos', defensivos: 'Defensivos', argentina: 'Argentina' };
  var MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var COLS = [
    { k: 'px', l: 'Precio', f: 'px', d: 'Precio en vivo (o el del día del informe).' },
    { k: 'cap', l: 'Valor de mercado', f: 'B', d: 'Precio × acciones.' },
    { k: 'pe', l: 'P/E', f: 'x', d: 'Precio sobre ganancia por acción de los últimos 12 meses.' },
    { k: 'ps', l: 'P/Ventas', f: 'x', d: 'Valor de mercado sobre ingresos de 12 meses.' },
    { k: 'crec', l: 'Crec. ingresos', f: 's', bar: 'crec', d: 'Ingresos de 12 meses contra los 12 meses anteriores.' },
    { k: 'mb', l: 'Margen bruto', f: '%', bar: 'm' },
    { k: 'mo', l: 'Margen operativo', f: '%', bar: 'm' },
    { k: 'mn', l: 'Margen neto', f: '%', bar: 'm' },
    { k: 'roe', l: 'ROE', f: '%', bar: 'm', d: 'Ganancia sobre patrimonio.' },
    { k: 'fcf', l: 'Flujo de caja libre', f: 'B', d: 'Caja operativa menos inversiones en activos, 12 meses.' }
  ];
  var IC = {
    lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    ir: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    lupa: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg>',
    flecha: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 10l4-4 4 4M8 14l4 4 4-4"/></svg>'
  };
  var st = { datos: null, cat: {}, vivos: {}, pro: null, sec: 'todas', q: '', ok: 'cap', dir: -1, abierta: null, socio: false };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function corto(n) { return String(n || '').replace(/,? Inc\.?$|,? Inc\.,? | Corporation$| Incorporated$| plc$| N\.V\.$| S\.A\.$| SE$|,? &? ?Co\.?$| Company$| Holdings?$/g, '').replace(/^The /, '').replace(/\s+(and|&)$/i, '').trim(); }
  function fecha(iso) { if (!iso) return ''; var p = iso.split('-'); return +p[2] + ' ' + MES[+p[1] - 1] + ' ' + p[0]; }
  function socio() { try { return typeof window._miIsMember === 'function' && !!window._miIsMember(); } catch (e) { return false; } }
  function n1(v, dec) { return Number(v).toLocaleString('es-AR', { minimumFractionDigits: dec, maximumFractionDigits: dec }); }
  function fmt(v, f) {
    if (v == null || !isFinite(v)) return '<span class="mx-nd">—</span>';
    if (f === 'px') return 'US$ ' + n1(v, v >= 1000 ? 0 : 2);
    if (f === 'B') { var a = Math.abs(v), s = v < 0 ? '−' : ''; return s + (a >= 1000 ? n1(a / 1000, 2) + ' T' : n1(a, a >= 100 ? 0 : 1) + ' B'); }
    if (f === 'x') return v <= 0 ? '<span class="mx-nd">n/s</span>' : n1(v, 1) + 'x';
    if (f === 's') return (v > 0 ? '+' : v < 0 ? '−' : '') + n1(Math.abs(v), 1) + '%';
    if (f === '%') return (v < 0 ? '−' : '') + n1(Math.abs(v), 1) + '%';
    return esc(v);
  }

  // empresas: las pick-card de #inversiones
  var EMP = {};
  document.querySelectorAll('#inversiones .inv-panel[data-sector-panel]').forEach(function (panel) {
    var key = panel.getAttribute('data-sector-panel');
    panel.querySelectorAll('.pick-card').forEach(function (card) {
      var t = ((card.querySelector('.pick-ticker') || {}).textContent || '').trim();
      var a = card.querySelector('a.pick-btn[href]'), img = card.querySelector('img.pick-logo');
      var href = a && a.getAttribute('href');
      if (!t || !href || href === '#' || EMP[t]) return;
      EMP[t] = { t: t, n: corto(((card.querySelector('.pick-name') || {}).textContent || '').trim()), sec: key, href: href, logo: img ? img.getAttribute('src') : '' };
    });
  });

  function fila(t) {
    var e = EMP[t], d = (st.datos && st.datos.e[t]) || {}, usd = !d.mon || d.mon === 'USD';
    var px = st.vivos[t] || d.px0 || null;
    var acc = usd && d.eps > 0 && d.ni > 0 ? d.ni / d.eps : null; // miles de millones de acciones
    var cap = px && acc && t !== 'BRK.B' ? px * acc : null;
    var r = { t: t, e: e, d: d, px: px, vivo: !!st.vivos[t], cap: cap,
      pe: usd && px && d.eps ? (d.eps > 0 ? px / d.eps : -1) : null,
      ps: cap && d.ing ? cap / d.ing : null,
      crec: d.crec, mb: d.mb, mo: d.mo, mn: d.mn, roe: d.roe, fcf: usd ? d.fcf : null };
    var p = st.pro && st.pro[t];
    if (p) { r.fv = p.fv; r.pot = px && p.fv ? (p.fv / px - 1) * 100 : p.pot; r.postura = p.postura; }
    return r;
  }
  function filas() {
    var q = st.q.trim().toLowerCase();
    var l = Object.keys(EMP).filter(function (t) {
      var e = EMP[t];
      // en "todas" entran las que tienen balance en la SEC (MELI sí, los ADR argentinos no)
      if (st.sec === 'todas' ? e.sec === 'argentina' && !(st.datos.e[t] || {}).fin : e.sec !== st.sec) return false;
      return !q || t.toLowerCase().indexOf(q) >= 0 || e.n.toLowerCase().indexOf(q) >= 0;
    }).map(fila);
    var k = st.ok, dir = st.dir;
    l.sort(function (a, b) {
      var x = k === 't' ? a.t : a[k], y = k === 't' ? b.t : b[k];
      if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1;
      return (x < y ? -1 : x > y ? 1 : 0) * dir;
    });
    return l;
  }
  function barra(c, v) {
    if (!c.bar || v == null) return '';
    var w = c.bar === 'crec' ? Math.min(Math.abs(v), 60) / 60 * 100 : Math.max(0, Math.min(v, 100));
    return '<i class="mx-bar' + (c.bar === 'crec' ? (v < 0 ? ' dn' : ' up') : '') + '" style="--w:' + w.toFixed(0) + '"></i>';
  }
  function tono(v) { return v == null ? '' : v > 0 ? ' up' : v < 0 ? ' dn' : ''; }
  function postura(p) {
    if (!p) return '<span class="mx-nd">—</span>';
    var c = /CONSTRUCTIV|OPTIMIST/.test(p) && !/CAUTEL|BAJISTA/.test(p) ? 'up' : /BAJISTA|EXIGENTE|CAUTEL/.test(p) ? 'dn' : '';
    var txt = p.toLowerCase().replace(/^./, function (x) { return x.toUpperCase(); });
    return '<span class="mx-post ' + c + '" title="' + esc(txt) + '">' + esc(txt.split(',')[0]) + '</span>';
  }
  function celdasPro(r) {
    if (!st.socio) return '<td class="mx-pro mx-tapa" colspan="3"><button type="button" data-socio aria-label="Fair value, potencial y postura: solo socios"><span class="mx-blur" aria-hidden="true">US$ 000,00 · +00,0% · Postura</span>' + IC.lock + '</button></td>';
    if (!st.pro) return '<td class="mx-pro" colspan="3"><span class="mx-nd">Cargando…</span></td>';
    return '<td class="mx-pro"><b>' + fmt(r.fv, 'px') + '</b></td><td class="mx-pro' + tono(r.pot) + '"><b>' + fmt(r.pot, 's') + '</b></td><td class="mx-pro">' + postura(r.postura) + '</td>';
  }
  function ficha(r, span) {
    var c = st.cat[r.t] || {}, d = r.d;
    var bal = d.fin ? (d.anual ? 'Balance anual (20-F) al ' : 'Balance al ') + fecha(d.fin) : 'Sin balance trimestral en la SEC: los números son los del informe';
    var stats = (c.stats || []).map(function (s) { return '<span><em>' + esc(s[0]) + '</em><b>' + esc(s[1]) + '</b></span>'; }).join('');
    return '<tr class="mx-ficha"><td colspan="' + span + '"><div class="mx-f">' +
      '<div class="mx-f__id">' + (r.e.logo ? '<img src="' + esc(r.e.logo) + '" alt="" width="44" height="44" loading="lazy">' : '') +
        '<div><strong>' + esc(r.e.n) + '</strong><span>' + esc(NOMBRES[r.e.sec] || '') + ' · ' + esc(bal) + '</span></div></div>' +
      (c.tesis ? '<p class="mx-f__tesis">' + esc(c.tesis) + '</p>' : '') +
      (stats ? '<div class="mx-f__stats"><small>Del informe</small>' + stats + '</div>' : '') +
      '<div class="mx-f__cta"><a class="mx-btn" href="' + esc(r.e.href) + '" target="_blank" rel="noopener"><span>Leer el informe</span><i>' + IC.ir + '</i></a>' +
        (st.socio ? '' : '<button type="button" class="mx-btn2" data-socio>' + IC.lock + 'Ver fair value y potencial</button>') + '</div>' +
      '</div></td></tr>';
  }
  function chips() {
    var cuenta = {}; Object.keys(EMP).forEach(function (t) { var s = EMP[t].sec; cuenta[s] = (cuenta[s] || 0) + 1; if (s !== 'argentina' || (st.datos.e[t] || {}).fin) cuenta.todas = (cuenta.todas || 0) + 1; });
    return ['todas'].concat(ORDEN).filter(function (k) { return cuenta[k]; }).map(function (k) {
      return '<button type="button" class="mx-chip' + (st.sec === k ? ' on' : '') + '" data-sec="' + k + '">' + esc(k === 'todas' ? 'EE.UU. y el mundo' : NOMBRES[k]) + '<em>' + cuenta[k] + '</em></button>';
    }).join('');
  }
  function thead(arg) {
    var cols = arg ? [{ k: 'px', l: 'Precio' }] : COLS;
    var h = '<th class="mx-emp" data-k="t">Empresa</th>' + cols.map(function (c) {
      return '<th data-k="' + c.k + '"' + (c.d ? ' title="' + esc(c.d) + '"' : '') + ' class="' + (st.ok === c.k ? 'on' : '') + '">' + esc(c.l) + (st.ok === c.k ? '<i class="mx-dir">' + (st.dir < 0 ? '↓' : '↑') + '</i>' : '') + '</th>';
    }).join('');
    if (arg) h += '<th colspan="4" class="mx-argh">Los datos clave de cada informe</th>';
    h += '<th class="mx-proh" colspan="3">' + (st.socio ? 'Fair value · Potencial · Postura' : '<button type="button" data-socio>Fair value · Potencial · Postura<em>Solo socios</em></button>') + '</th>';
    return '<thead><tr>' + h + '</tr></thead>';
  }
  function tabla() {
    var arg = st.sec === 'argentina', l = filas(), span = 1 + (arg ? 5 : COLS.length) + 3;
    if (!l.length) return '<p class="mx-vacio">No hay empresas con “' + esc(st.q) + '”.</p>';
    var body = l.map(function (r) {
      var celdas = arg
        ? '<td>' + fmt(r.px, 'px') + '</td>' + [0, 1, 2, 3].map(function (i) { var s = ((st.cat[r.t] || {}).stats || [])[i]; return '<td class="mx-arg">' + (s ? '<em>' + esc(s[0]) + '</em><b>' + esc(s[1]) + '</b>' : '') + '</td>'; }).join('')
        : COLS.map(function (c) { var v = r[c.k]; return '<td class="' + (c.k === 'crec' ? tono(v).trim() : '') + '">' + fmt(v, c.f) + barra(c, v) + '</td>'; }).join('');
      var abierta = st.abierta === r.t;
      return '<tr class="mx-row' + (abierta ? ' on' : '') + '" data-t="' + esc(r.t) + '" tabindex="0" aria-expanded="' + abierta + '">' +
        '<th scope="row" class="mx-emp"><span class="mx-id">' + (r.e.logo ? '<img src="' + esc(r.e.logo) + '" alt="" width="30" height="30" loading="lazy">' : '') +
        '<span><b>' + esc(r.t) + '</b><small>' + esc(r.e.n) + '</small></span><i class="mx-mas">' + IC.flecha + '</i></span></th>' + celdas + celdasPro(r) + '</tr>' +
        (abierta ? ficha(r, span) : '');
    }).join('');
    return '<div class="mx-scroll"><table class="mx-t' + (arg ? ' mx-t--arg' : '') + '">' + thead(arg) + '<tbody>' + body + '</tbody></table></div>';
  }
  function pintar() {
    if (!st.datos) { box.innerHTML = '<div class="mx"><p class="mx-vacio">Cargando la matriz…</p></div>'; return; }
    var n = Object.keys(EMP).length;
    var vivos = Object.keys(st.vivos).length;
    var cab = box.querySelector('.mx-head');
    if (!cab) {
      box.innerHTML = '<div class="mx">' +
        '<header class="mx-head"><div><h2 class="mx-title">La <em>matriz</em></h2>' +
        '<p class="mx-sub">Las ' + n + ' empresas que analizamos, con los números de sus balances oficiales. Tocá una columna para ordenar y una empresa para ver su ficha.</p></div>' +
        '<label class="mx-search">' + IC.lupa + '<input type="search" placeholder="Buscar empresa o ticker" aria-label="Buscar empresa o ticker"></label></header>' +
        '<div class="mx-chips" role="tablist"></div><div class="mx-body"></div><p class="mx-pie"></p></div>';
      box.querySelector('.mx-search input').addEventListener('input', function (e) { st.q = e.target.value; st.abierta = null; cuerpo(); });
    }
    box.querySelector('.mx-chips').innerHTML = chips();
    cuerpo();
    box.querySelector('.mx-pie').innerHTML = 'Fuente: balances oficiales presentados en la SEC (10-K, 10-Q y 20-F), últimos 12 meses' +
      (st.datos.act ? ', actualizados el ' + fecha(st.datos.act) : '') + '. ' + (vivos ? 'Precios en vivo.' : 'Precio del día de cada informe.') +
      ' Para Argentina, los datos clave salen de cada informe. Información educativa, no es una recomendación de compra o venta.';
  }
  function cuerpo() { var b = box.querySelector('.mx-body'); if (b) b.innerHTML = tabla(); }

  box.addEventListener('click', function (e) {
    var s = e.target.closest('[data-socio]');
    if (s) { e.stopPropagation(); if (typeof window.openPaymentModal === 'function') window.openPaymentModal(); return; }
    var c = e.target.closest('[data-sec]');
    if (c) { st.sec = c.dataset.sec; st.abierta = null; if (st.sec === 'argentina' && st.ok !== 't' && st.ok !== 'px') { st.ok = 'px'; st.dir = -1; } pintar(); return; }
    var h = e.target.closest('th[data-k]');
    if (h) { var k = h.dataset.k; if (st.ok === k) st.dir = -st.dir; else { st.ok = k; st.dir = k === 't' ? 1 : -1; } cuerpo(); return; }
    if (e.target.closest('.mx-ficha a')) return;
    var r = e.target.closest('tr.mx-row');
    if (r) { st.abierta = st.abierta === r.dataset.t ? null : r.dataset.t; cuerpo(); }
  });
  box.addEventListener('keydown', function (e) {
    var r = e.target.closest && e.target.closest('tr.mx-row');
    if (r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); r.click(); }
  });

  function cargarPro() {
    if (st.pro || !socio()) return;
    st.socio = true;
    fetch('informes/matriz-pro.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (j) { st.pro = j; cuerpo(); }).catch(function () {});
  }
  var cargado = false;
  function arrancar() {
    if (cargado) return; cargado = true;
    pintar();
    Promise.all([
      fetch('informes/matriz.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }),
      fetch('informes/catalogo.json').then(function (r) { return r.json(); }).catch(function () { return {}; })
    ]).then(function (v) { st.datos = v[0]; st.cat = v[1]; st.socio = socio(); box.innerHTML = ''; pintar(); cargarPro(); })
      .catch(function () { box.innerHTML = '<div class="mx"><p class="mx-vacio">No pudimos cargar la matriz. Probá de nuevo en un rato.</p></div>'; });
    fetch(MERC).then(function (r) { return r.json(); }).then(function (m) {
      var c = m.categorias || {};
      [].concat((c.usa_stocks || {}).items || [], (c.usa_adrs || {}).items || []).forEach(function (i) {
        var t = i.symbol === 'BRKB' ? 'BRK.B' : i.symbol;
        if (EMP[t] && i.price > 0 && !st.vivos[t]) st.vivos[t] = i.price;
      });
      if (st.datos) pintar();
    }).catch(function () {});
  }
  // se arma la primera vez que se abre la pestaña; el estado de socio se revisa al volver
  function revisar() {
    var sec = document.getElementById('inversiones');
    if (sec && sec.classList.contains('pro-v-matriz')) {
      arrancar();
      if (!st.socio && socio()) { st.socio = true; cargarPro(); if (st.datos) pintar(); }
    }
  }
  window.addEventListener('hashchange', function () { setTimeout(revisar, 60); });
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-pro-tab="matriz"]')) setTimeout(revisar, 60); });
  setTimeout(revisar, 300);
  setInterval(revisar, 2500);
})();
