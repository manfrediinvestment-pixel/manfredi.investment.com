/* Manfredi Pro · Matriz Manfredi (#pro-matriz) — la estructura de la propuesta del 29-nov, con datos reales.
   Barra (universo, buscador, CCL y riesgo país) · Activos baratos · Filtros · Warren arma el filtro · Lentes ·
   tabla por grupos (Valuación Manfredi, Múltiplos, Calidad, Crecimiento, Balance y dividendo, Mercado)
   con colores por percentil · detalle al costado (P/E de 5 años, pares, lectura de Warren) · mapa calidad
   contra precio.
   Datos: informes/matriz.json (scripts/matriz/sec.js + armar.js: balances SEC, 5 años de precios, ratio de
   cada CEDEAR, datos argentinos de cada informe) + precios en vivo del worker manfredi-mercados.
   Gratis: la tabla completa con todos los números. Socio: fair value, potencial y Score (informes/matriz-pro.json,
   solo se pide si es socio), Activos baratos, filtros, lentes y Warren. */
(function () {
  var box = document.getElementById('proMatriz');
  if (!box) return;
  var MERC = 'https://manfredi-mercados.nachito2502.workers.dev/mercados';
  // host de demostración para mostrar la vista de socio (solo previews de Cloudflare)
  // la Matriz todavía no se publica: en el sitio real muestra el cartel de "próximamente";
  // funciona completa solo en los hosts de prueba de Cloudflare (*.manfredinvestment-com.pages.dev) y en local
  var PRUEBA = /\.manfredinvestment-com\.pages\.dev$/.test(location.hostname) || /^(127\.0\.0\.1|localhost)$/.test(location.hostname); if (/[?&]pendiente/.test(location.search)) PRUEBA = false;
  // la muestra de Manfredi Pro (index.html?demo=matriz, assets/muestra/demo.js) la abre como socio, con el fair value difuminado
  var EN_MUESTRA = window.MI_DEMO === 'matriz';
  if (EN_MUESTRA) PRUEBA = true;
  var DEMO_SOCIO = EN_MUESTRA || /^matriz-(socio|amplia)\./.test(location.hostname);
  // muestra de la Matriz ampliada: suma empresas sin informe (informes/matriz-extra.json)
  var AMPLIA = !/[?&]solo/.test(location.search);
  var NOMBRES = { bigtech: 'Big Tech', software: 'Software', semis: 'Semiconductores', tecno: 'Tecnología', bancos: 'Bancos y finanzas', salud: 'Salud', defensivos: 'Defensivos', consumo: 'Consumo', energia: 'Energía', utilities: 'Utilities', materiales: 'Materiales y minería', industria: 'Industria', telecom: 'Telecom', inmobiliario: 'Inmobiliario', otros: 'Otros', argentina: 'Argentina' };
  var MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var BANCOS = ['JPM', 'BAC', 'WFC', 'C', 'GS', 'MS', 'AXP', 'GGAL', 'BMA', 'SUPV'];
  var LOCK = '<svg class="mz-lk" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  var IC = {
    lupa: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
    tag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12l-8 8-9-9V3h8z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>',
    fil: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>',
    ir: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/></svg>'
  };
  var st = { det: true, d: null, cat: {}, vivo: {}, logo: {}, ced: {}, ccl: null, pro: null, socio: false, u: 'all', q: '', f: {}, secs: [], sort: 'cap', dir: -1, lim: 60, sel: null, open: false, lens: null, my: 'pe', favs: leerFavs(), soloFav: false, sug: [], sugI: -1 };
  function leerFavs() { try { return JSON.parse(localStorage.getItem('mz_favs') || '[]') || []; } catch (e) { return []; } }
  function guardarFavs() { try { localStorage.setItem('mz_favs', JSON.stringify(st.favs)); } catch (e) {} }
  function esFav(t) { return st.favs.indexOf(t) >= 0; }
  function estrella(t, cls) { var on = esFav(t); return '<button type="button" class="' + (cls || 'mz-star') + '" data-fav="' + esc(t) + '" aria-pressed="' + on + '" aria-label="' + (on ? 'Sacar ' : 'Guardar ') + esc(t) + ' de favoritos" title="' + (on ? 'Sacar de favoritos' : 'Guardar en favoritos') + '">' + IC.star + '</button>'; }

  /* ---------- utilidades ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function corto(n) { return String(n || '').replace(/,? Inc\.?$|,? Inc\.,? | Corporation$| Incorporated$| plc$| N\.V\.$| S\.A\.$| SE$|,? &? ?Co\.?$| Company$| Holdings?$/g, '').replace(/^The /, '').replace(/\s+(and|&)$/i, '').trim(); }
  function fmt(x, d) { if (x == null || !isFinite(x)) return '—'; return Number(x).toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function sgn(x, d) { return (x > 0 ? '+' : x < 0 ? '−' : '') + fmt(Math.abs(x), d == null ? 1 : d); }
  function usd(x) { return x == null ? '—' : 'US$ ' + fmt(x, x >= 1000 ? 0 : 2); }
  function bil(x) { if (x == null) return '—'; var a = Math.abs(x); return (x < 0 ? '−' : '') + (a >= 1000 ? fmt(a / 1000, 2) + ' T' : fmt(a, a >= 100 ? 0 : 1) + ' B'); }
  function fecha(iso) { if (!iso) return ''; var p = iso.split('-'); return +p[2] + '-' + MES[+p[1] - 1]; }
  function socio() { if (DEMO_SOCIO) return true; try { return typeof window._miIsMember === 'function' && !!window._miIsMember(); } catch (e) { return false; } }
  function pagar() { if (typeof window.openPaymentModal === 'function') window.openPaymentModal(); }
  function q$(s) { return box.querySelector(s); }

  /* ---------- empresas: las pick-card de #inversiones ---------- */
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

  /* ---------- filas con todos los ratios ---------- */
  var D = [];
  function armar() {
    D = Object.keys(EMP).map(function (t) {
      var e = EMP[t], x = (st.d.e[t]) || {}, ar = !!x.ar, usdOk = !x.mon || x.mon === 'USD', banco = BANCOS.indexOf(t) >= 0 || !!x.bk;
      var p = st.vivo[t] || x.pxy || x.px0 || null;
      // acciones equivalentes al papel que cotiza (Yahoo); si no, ganancia / ganancia por acción
      var acc = x.sh || (usdOk && x.eps > 0 && x.ni > 0 && t !== 'BRK.B' ? x.ni / x.eps : null);
      var cap = p && acc ? p * acc : null;
      var a = { t: t, n: e.n, sec: e.sec, s: NOMBRES[e.sec] || '', logo: e.logo || st.logo[t] || '', href: e.href, sin: !!e.sin, ar: ar, banco: banco, x: x, p: p, cap: cap, ext: x.mon === 'EXT' };
      a.pe = usdOk && p && x.eps > 0 ? p / x.eps : usdOk && cap && x.ni > 0 ? cap / x.ni : null;
      a.pe5 = x.pe5 || null; a.rel = a.pe && a.pe5 ? a.pe / a.pe5 : null;
      var nd = x.debt != null && x.cash != null ? x.debt - x.cash : null;
      a.ev = ar ? (x.arg || {}).ev : cap != null && nd != null && x.ebitda > 0 ? (cap + nd) / x.ebitda : null;
      a.fcf = usdOk && cap && x.fcf != null ? x.fcf / cap * 100 : null;
      if (ar) a.roic = (x.arg || {}).roe;
      else if (banco || x.op == null || nd == null) a.roic = x.roe;
      else { var ic = x.eq + nd; a.roic = ic > 0 ? x.op * 0.79 / ic * 100 : x.roe; }
      a.m = x.mn; a.g = x.crec;
      a.d = ar ? (x.arg || {}).d : banco ? null : nd != null && x.ebitda > 0 ? nd / x.ebitda : null;
      a.dy = ar && (x.arg || {}).dy != null ? x.arg.dy : x.dps > 0 && p ? x.dps / p * 100 : 0;
      var h = x.h || []; a.mo = h.length >= 13 && p ? (p / h[h.length - 13] - 1) * 100 : null;
      a.ratio = x.ratio || null; a.rpi = ar ? (x.arg || {}).rpi : null; a.pb = ar ? (x.arg || {}).pb : null;
      var c = st.ced[{ DIS: 'DISN', 'BRK.B': 'BRKB' }[t] || t] || st.ced[t.replace('.', '')];
      a.gap = a.ratio && c && st.ccl && p ? (c * a.ratio / p / st.ccl - 1) * 100 : null;
      var pr = st.pro && st.pro[t];
      if (pr && pr.fv) { a.fv = pr.fv; a.pot = p ? (pr.fv / p - 1) * 100 : pr.pot; a.postura = pr.postura; }
      return a;
    });
    // Score Manfredi: cinco factores por percentil contra el resto (30/25/20/15/10)
    D.forEach(function (a) {
      var V = media([pct('pot', a.pot), pct('rel', a.rel, true), pct('fcf', a.fcf)]), C = media([pct('roic', a.roic), pct('m', a.m)]),
        G = pct('g', a.g), S = a.banco ? 0.6 : pct('d', a.d, true), M = pct('mo', a.mo);
      a.f = [V, C, G, S, M].map(function (z) { return Math.round((z == null ? 0.5 : z) * 100); });
      a.sc = a.fv ? Math.round(.3 * a.f[0] + .25 * a.f[1] + .2 * a.f[2] + .15 * a.f[3] + .1 * a.f[4]) : null;
    });
    if (!st.sel || !D.some(function (a) { return a.t === st.sel; })) st.sel = D.some(function (a) { return a.t === 'NVDA'; }) ? 'NVDA' : (D[0] || {}).t;
  }
  if (EN_MUESTRA) window.mzMuestra = { datos: function () { return D; }, ejemplo: null, mapa: function () { mapa(); } };   // la muestra lee las filas (assets/muestra/demo.js)
  function media(xs) { xs = xs.filter(function (z) { return z != null; }); return xs.length ? xs.reduce(function (s, z) { return s + z; }, 0) / xs.length : null; }
  function pct(k, v, inv) {
    if (v == null) return null;
    var xs = D.map(function (a) { return a[k]; }).filter(function (z) { return z != null; });
    if (xs.length < 3) return null;
    var b = xs.filter(function (z) { return z < v; }).length, e = xs.filter(function (z) { return z === v; }).length, q = (b + e / 2) / xs.length;
    return inv ? 1 - q : q;
  }

  /* ---------- filtros, lentes y Warren ---------- */
  var F = [
    { k: 'pe', l: 'P/E (12 meses)', op: '≤', min: 0, max: 60, st: 1, u: 'x', def: 25 },
    { k: 'rel', l: 'P/E vs. su promedio de 5 años', op: '≤', min: .4, max: 1.6, st: .05, u: '', d: 2, def: 1 },
    { k: 'ev', l: 'EV / EBITDA', op: '≤', min: 0, max: 40, st: 1, u: 'x', def: 15 },
    { k: 'fcf', l: 'Rendimiento de caja (FCF)', op: '≥', min: -5, max: 12, st: .5, u: '%', d: 1, def: 3 },
    { k: 'roic', l: 'ROIC (ROE en bancos)', op: '≥', min: 0, max: 80, st: 1, u: '%', def: 15 },
    { k: 'm', l: 'Margen neto', op: '≥', min: 0, max: 60, st: 1, u: '%', def: 10 },
    { k: 'g', l: 'Crecimiento de ventas', op: '≥', min: -10, max: 80, st: 1, u: '%', def: 8 },
    { k: 'd', l: 'Deuda neta / EBITDA', op: '≤', min: -3, max: 4, st: .1, u: 'x', d: 1, def: 1.5 },
    { k: 'dy', l: 'Dividendo en dólares', op: '≥', min: 0, max: 8, st: .1, u: '%', d: 1, def: 2 },
    { k: 'mo', l: 'Variación 12 meses', op: '≥', min: -50, max: 100, st: 1, u: '%', def: 0 },
    { k: 'pot', l: 'Potencial contra fair value', op: '≥', min: -50, max: 100, st: 5, u: '%', def: 15, mf: 1 },
    { k: 'sc', l: 'Score Manfredi', op: '≥', min: 0, max: 100, st: 5, u: '', def: 60, mf: 1 }
  ];
  var FBY = {}; F.forEach(function (f) { FBY[f.k] = f; });
  var LENS = [
    { id: 'cal', l: 'Calidad a buen precio', f: { roic: 15, rel: 1 } },
    { id: 'div', l: 'Dividendo en dólares', f: { dy: 2, d: 3 } },
    { id: 'garp', l: 'Crecimiento razonable', f: { g: 10, pe: 30 } },
    { id: 'hierro', l: 'Balance de hierro', f: { d: 0.5 } },
    { id: 'pais', l: 'Descuento país', f: { pot: 15 }, u: 'AR' }
  ];
  var NL = [[/dividend|renta|cobrar/i, 'div'], [/argentin|pa[ií]s|merval/i, 'pais'], [/crec/i, 'garp'], [/deuda|balance|s[oó]lid/i, 'hierro'], [/calidad|barat|historia|precio/i, 'cal']];
  // en la muestra, "Activos baratos" usa una lista fija de tickers (sin bajar los fair values de todos)
  function listaMuestra() { return EN_MUESTRA && window.mzMuestra && window.mzMuestra.baratos; }
  function pasa(a, k, v) { if (k === 'pot' && listaMuestra()) return listaMuestra().indexOf(a.t) >= 0; var z = a[k]; if (z == null) return false; return FBY[k].op === '≤' ? z <= v : z >= v; }
  function filas() {
    var q = st.q.trim().toLowerCase();
    var r = D.filter(function (a) {
      if (st.u === 'US' && a.ar) return false; if (st.u === 'AR' && !a.ar) return false;
      if (q && (a.t + ' ' + a.n).toLowerCase().indexOf(q) < 0) return false;
      if (st.secs.length && st.secs.indexOf(a.sec) < 0) return false;
      if (st.soloFav && !esFav(a.t)) return false;
      for (var k in st.f) if (!pasa(a, k, st.f[k])) return false;
      return true;
    });
    var k = st.sort, dir = st.dir;
    r.sort(function (x, y) {
      if (st.f.pot != null && listaMuestra()) return listaMuestra().indexOf(x.t) - listaMuestra().indexOf(y.t);
      var a = k === 'ced' ? (x.gap != null ? x.gap : x.rpi) : x[k], b = k === 'ced' ? (y.gap != null ? y.gap : y.rpi) : y[k];
      if (a == null && b == null) return 0; if (a == null) return 1; if (b == null) return -1;
      return (typeof a === 'string' ? a.localeCompare(b) : a - b) * dir;
    });
    return r;
  }

  /* ---------- celdas ---------- */
  var GRP = [['', 1], ['Múltiplos', 4], ['Calidad', 2], ['Crecimiento', 1], ['Balance y dividendo', 2], ['Mercado', 2], ['Valuación Manfredi', 3, 'mf']];
  var COLS = [
    { k: 't', l: 'Activo', h: 'ticker · sector' },
    { k: 'pe', l: 'P/E', h: '12 meses', c: -1, f: function (a) { return a.pe == null ? null : fmt(a.pe, 1) + 'x'; }, nil: function (a) { return a.ar ? 'ver informe' : a.ext ? 'otra moneda' : 'n/s'; } },
    { k: 'rel', l: 'P/E vs 5A', h: '1 = promedio', c: -1, f: function (a) { return a.rel == null ? null : fmt(a.rel, 2); }, nil: function () { return '—'; } },
    { k: 'ev', l: 'EV/EBITDA', h: '', c: -1, f: function (a) { return a.ev == null ? null : fmt(a.ev, 1) + 'x'; }, nil: function (a) { return a.banco ? 'banco' : '—'; } },
    { k: 'fcf', l: 'FCF', h: 'rendimiento', c: 1, f: function (a) { return a.fcf == null ? null : fmt(a.fcf, 1) + '%'; }, nil: function (a) { return a.banco ? 'banco' : '—'; } },
    { k: 'roic', l: 'ROIC', h: 'ROE en bancos', c: 1, f: function (a) { return a.roic == null ? null : fmt(a.roic, 0) + '%'; }, nil: function () { return '—'; } },
    { k: 'm', l: 'Margen', h: 'neto', c: 1, f: function (a) { return a.m == null ? null : fmt(a.m, 1) + '%'; }, nil: function () { return '—'; } },
    { k: 'g', l: 'Ventas', h: '12 meses', c: 1, f: function (a) { return a.g == null ? null : sgn(a.g, 0) + '%'; }, nil: function () { return '—'; } },
    { k: 'd', l: 'Deuda neta', h: '/ EBITDA', c: -1, f: function (a) { return a.d == null ? null : (a.d < 0 ? 'caja' : fmt(a.d, 1) + 'x'); }, nil: function (a) { return a.banco ? 'banco' : '—'; } },
    { k: 'dy', l: 'Dividendo', h: 'en USD', c: 1, f: function (a) { return a.dy ? fmt(a.dy, 1) + '%' : null; }, nil: function () { return 'no paga'; } },
    { k: 'ced', l: 'CEDEAR / país', h: 'CCL o riesgo implícito' },
    { k: 'mo', l: '12 meses', h: 'precio en USD' },
    { k: 'fv', l: 'Fair value', h: 'US$', mf: 1 }, { k: 'pot', l: 'Potencial', h: 'contra el precio', mf: 1 }, { k: 'sc', l: 'Score', h: '0 a 100', mf: 1 }
  ];
  function heat(c, a) {
    var q = pct(c.k, a[c.k], c.c < 0); if (q == null) return '';
    var al = Math.abs(q - .5) * 2, col = q >= .5 ? '86,200,151' : '236,111,96';
    return 'background:rgba(' + col + ',' + (al * .22).toFixed(3) + ');border-color:rgba(' + col + ',' + (al * .35).toFixed(3) + ')';
  }
  function spark(a, W, H) {
    var h = (a.x.h || []).slice(-13); if (h.length < 2) return '';
    if (a.p) h[h.length - 1] = a.p;
    W = W || 112; H = H || 38;
    var mn = Math.min.apply(0, h), mx = Math.max.apply(0, h), Y = function (v) { return H - 3 - (v - mn) / (mx - mn || 1) * (H - 8); };
    var dd = h.map(function (v, i) { return (i ? 'L' : 'M') + (i * (W - 4) / (h.length - 1)).toFixed(1) + ' ' + Y(v).toFixed(1); }).join(' ');
    var c = a.mo >= 0 ? '#56c897' : '#ec6f60', id = 'mzs' + a.t.replace('.', '');
    return '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true"><defs><linearGradient id="' + id + '" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="' + c + '" stop-opacity=".35"/><stop offset="1" stop-color="' + c + '" stop-opacity="0"/></linearGradient></defs>' +
      '<path d="' + dd + ' L' + (W - 4) + ' ' + H + ' L0 ' + H + 'Z" fill="url(#' + id + ')"/><path d="' + dd + '" fill="none" stroke="' + c + '" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<circle cx="' + (W - 4) + '" cy="' + Y(h[h.length - 1]).toFixed(1) + '" r="3" fill="' + c + '" stroke="#0a0b0f" stroke-width="1.5"/></svg>';
  }
  function ring(v, sz) {
    sz = sz || 50; var r = sz / 2 - 4, C = 2 * Math.PI * r;
    return '<span class="mz-ring" style="width:' + sz + 'px;height:' + sz + 'px"><svg width="' + sz + '" height="' + sz + '" viewBox="0 0 ' + sz + ' ' + sz + '"><defs><linearGradient id="mzrg" x1="0" x2="1"><stop offset="0" stop-color="#c9a24f"/><stop offset="1" stop-color="#f6e2ae"/></linearGradient></defs>' +
      '<circle cx="' + sz / 2 + '" cy="' + sz / 2 + '" r="' + r + '" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="3.5"/><circle cx="' + sz / 2 + '" cy="' + sz / 2 + '" r="' + r + '" fill="none" stroke="url(#mzrg)" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="' + (C * v / 100).toFixed(1) + ' ' + C.toFixed(1) + '"/></svg><b>' + v + '</b></span>';
  }
  function rng(a, full) {
    var lo = Math.min(a.p, a.fv) * 0.85, hi = Math.max(a.p, a.fv) * 1.08, X = function (v) { return (v - lo) / (hi - lo) * 100; };
    var x1 = X(Math.min(a.p, a.fv)), x2 = X(Math.max(a.p, a.fv)), c = a.pot >= 0 ? '#56c897' : '#ec6f60';
    return '<span class="mz-rng"' + (full ? ' style="width:100%"' : '') + '><i style="left:' + x1.toFixed(0) + '%;width:' + (x2 - x1).toFixed(0) + '%;background:linear-gradient(90deg,' + c + '55,' + c + ')"></i>' +
      '<b style="left:calc(' + X(a.p).toFixed(0) + '% - 1px);background:#f4f1ea"></b><b style="left:calc(' + X(a.fv).toFixed(0) + '% - 1px);background:#e9d3a0"></b></span>';
  }
  function lockCell() { return '<span class="mz-lock" data-pay>' + LOCK + 'Socio</span>'; }
  function cell(c, a) {
    var mfc = c.mf ? ' class="mz-mfc"' : '';
    if (c.k === 't') return '<th scope="row"><div class="mz-tk">' + estrella(a.t) + '<span class="mz-lg">' + (a.logo ? '<img src="' + esc(a.logo) + '" alt="" width="46" height="46" loading="lazy">' : '<i class="mz-mono">' + esc(a.t.charAt(0)) + '</i>') + '</span><div><b>' + esc(a.t) +
      '<span class="mz-fl ' + (a.ar ? 'ar' : 'us') + '">' + (a.ar ? 'ADR AR' : a.ratio ? 'CEDEAR ' + a.ratio + ':1' : 'EE.UU.') + '</span>' + (a.sin ? '<span class="mz-fl sin">sin informe</span>' : '') + '</b><small>' + esc(a.n) + ' · ' + esc(a.s) + '</small></div></div></th>';
    if (c.mf && a.sin) return '<td class="mz-mfc">' + (c.k === 'fv' ? '<button type="button" class="mz-ped" data-ped="' + esc(a.t) + '">Pedí el informe</button>' : '<span class="mz-v nil">sin informe</span>') + '</td>';
    if (c.mf && (!st.socio || (EN_MUESTRA && a.t !== 'NVDA'))) return '<td' + mfc + '>' + lockCell() + '</td>';   // en la muestra, solo NVDA a la vista
    if (c.mf && !st.pro) return '<td' + mfc + '><span class="mz-v nil">…</span></td>';
    if (c.k === 'fv') return '<td' + mfc + '>' + (a.fv ? '<span class="mz-fvv"><b>' + usd(a.fv) + '</b><small>informe de la casa</small></span>' : '<span class="mz-v nil">—</span>') + '</td>';
    if (c.k === 'pot') return '<td' + mfc + '>' + (a.fv ? '<span class="mz-potc"><span class="mz-v ' + (a.pot >= 0 ? 'up' : 'dn') + '" style="' + heat({ k: 'pot', c: 1 }, a) + '">' + sgn(a.pot) + '%</span>' + rng(a) + '</span>' : '<span class="mz-v nil">—</span>') + '</td>';
    if (c.k === 'sc') return '<td' + mfc + '>' + (a.sc != null ? ring(a.sc) : '<span class="mz-v nil">—</span>') + '</td>';
    if (c.k === 'ced') {
      if (!a.ar && a.gap != null) return '<td><span class="mz-ced"><span class="rt">CCL ' + fmt(st.ccl * (1 + a.gap / 100), 0) + '</span><em class="' + (a.gap <= 0 ? 'up' : 'dn') + '">' + (a.gap <= 0 ? 'barato ' : 'caro ') + sgn(a.gap) + '%</em></span></td>';
      if (a.ar && a.rpi) return '<td><span class="mz-ced"><span class="rt">RP ' + fmt(a.rpi, 0) + '</span><em class="' + (a.rpi > st.d.rp ? 'up' : 'dn') + '">' + sgn(a.rpi - st.d.rp, 0) + ' pb vs hoy</em></span></td>';
      return '<td><span class="mz-v nil">—</span></td>';
    }
    if (c.k === 'mo') return '<td><div class="mz-mo"><span class="' + (a.mo >= 0 ? 'up' : 'dn') + '">' + (a.mo == null ? '—' : sgn(a.mo, 0) + '%') + '</span>' + spark(a) + '</div></td>';
    var v = c.f(a);
    if (v == null) return '<td><span class="mz-v nil">' + c.nil(a) + '</span></td>';
    return '<td><span class="mz-v" style="' + heat(c, a) + '">' + v + '</span></td>';
  }

  /* ---------- detalle ---------- */
  function peChart(a) {
    var x = a.x, serie = x.peH && a.pe ? x.peH.slice() : null, esPE = !!serie, W = 320, H = 150, L = 36, R = 10, T = 12, B = 24;
    if (esPE) serie[serie.length - 1] = a.pe; else { serie = (x.h || []).slice(); if (a.p && serie.length) serie[serie.length - 1] = a.p; }
    var pts = serie.map(function (v, i) { return [i, v]; }).filter(function (p) { return p[1] != null; });
    if (pts.length < 6) return '<p class="mz-nodata">Sin historia suficiente.</p>';
    var vals = pts.map(function (p) { return p[1]; }), lo = Math.min.apply(0, vals) * .92, hi = Math.max.apply(0, vals) * 1.05, n = serie.length;
    var X = function (i) { return L + i * (W - L - R) / (n - 1); }, Y = function (v) { return T + (hi - v) / (hi - lo) * (H - T - B); };
    var dd = pts.map(function (p, i) { return (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1); }).join(' ');
    var g = '', lab = function (v) { return esPE ? fmt(v, 0) + 'x' : fmt(v, v >= 100 ? 0 : 1); };
    [lo, (lo + hi) / 2, hi].forEach(function (v) { g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="rgba(255,255,255,.07)"/><text x="' + (L - 6) + '" y="' + (Y(v) + 3.5) + '" text-anchor="end" font-size="9.5" fill="#f3e3bd">' + lab(v) + '</text>'; });
    g += '<text x="' + L + '" y="' + (H - 6) + '" font-size="9.5" fill="#f3e3bd">hace 5 años</text><text x="' + (W - R) + '" y="' + (H - 6) + '" text-anchor="end" font-size="9.5" fill="#f3e3bd">hoy</text>';
    var last = pts[pts.length - 1], avg = esPE ? a.pe5 : null;
    if (avg) g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(avg) + '" y2="' + Y(avg) + '" stroke="#f6e2ae" stroke-dasharray="4 4" stroke-width="1.1" opacity=".7"/><text x="' + (L + 4) + '" y="' + (Y(avg) - 5) + '" font-size="9.5" fill="#f6e2ae" paint-order="stroke" stroke="#0a0b0f" stroke-width="4">promedio ' + fmt(avg, 1) + 'x</text>';
    return '<svg class="mz-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + (esPE ? 'P/E' : 'Precio') + ' de los últimos 5 años"><defs><linearGradient id="mzpf" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#e9d3a0" stop-opacity=".28"/><stop offset="1" stop-color="#e9d3a0" stop-opacity="0"/></linearGradient></defs>' + g +
      '<path d="' + dd + ' L' + X(last[0]) + ' ' + Y(lo) + ' L' + X(pts[0][0]) + ' ' + Y(lo) + 'Z" fill="url(#mzpf)"/><path d="' + dd + '" fill="none" stroke="#e9d3a0" stroke-width="2" stroke-linejoin="round"/>' +
      '<circle cx="' + X(last[0]) + '" cy="' + Y(last[1]) + '" r="7" fill="#e9d3a0" opacity=".25"/><circle cx="' + X(last[0]) + '" cy="' + Y(last[1]) + '" r="3.5" fill="#f6e2ae"/>' +
      '<text x="' + (X(last[0]) - 8) + '" y="' + (Y(last[1]) + (Y(last[1]) < 40 ? 18 : -10)) + '" text-anchor="end" font-size="10.5" font-weight="600" fill="#f6e2ae" paint-order="stroke" stroke="#0a0b0f" stroke-width="4">hoy ' + lab(last[1]) + '</text></svg>';
  }
  function radar(a) {
    var N = ['Valor', 'Calidad', 'Crecim.', 'Solidez', 'Moment.'], cx = 160, cy = 104, R = 74, pt = function (i, v) { var an = -Math.PI / 2 + i * 2 * Math.PI / 5; return [cx + Math.cos(an) * R * v, cy + Math.sin(an) * R * v]; }, g = '';
    [.25, .5, .75, 1].forEach(function (s) { g += '<polygon points="' + N.map(function (_, i) { return pt(i, s).join(','); }).join(' ') + '" fill="none" stroke="rgba(255,255,255,' + (s === 1 ? .18 : .07) + ')"/>'; });
    N.forEach(function (nm, i) { var e = pt(i, 1), l = pt(i, 1.24); g += '<line x1="' + cx + '" y1="' + cy + '" x2="' + e[0] + '" y2="' + e[1] + '" stroke="rgba(255,255,255,.07)"/><text x="' + l[0] + '" y="' + (l[1] + 4) + '" text-anchor="middle" font-size="10" fill="#f3e3bd">' + nm + ' ' + a.f[i] + '</text>'; });
    return '<svg class="mz-chart" viewBox="0 0 320 210" role="img" aria-label="Score por factor"><defs><radialGradient id="mzrf"><stop offset="0" stop-color="#f6e2ae" stop-opacity=".55"/><stop offset="1" stop-color="#c9a24f" stop-opacity=".18"/></radialGradient></defs>' + g +
      '<polygon points="' + a.f.map(function (v, i) { return pt(i, v / 100).join(','); }).join(' ') + '" fill="url(#mzrf)" stroke="#e9d3a0" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  }
  function pares(a) {
    var k = a.ar ? 'ev' : 'pe', ps = D.filter(function (z) { return z.sec === a.sec && z[k] != null && z[k] > 0; });
    if (ps.length < 2) return '<p class="mz-nodata">Sin pares comparables.</p>';
    ps.sort(function (x, y) { return x[k] - y[k]; }); ps = ps.slice(0, 8);
    var mx = Math.max.apply(0, ps.map(function (z) { return Math.min(z[k], 120); }));
    return '<p class="mz-cap">' + (a.ar ? 'EV / EBITDA' : 'P/E de 12 meses') + ', de menor a mayor</p>' + ps.map(function (z) {
      var me = z.t === a.t;
      return '<div class="mz-par' + (me ? ' me' : '') + '"><b>' + esc(z.t) + '</b><span><i style="width:' + (Math.min(z[k], 120) / mx * 100).toFixed(0) + '%"></i></span><em>' + fmt(z[k], 1) + 'x</em></div>';
    }).join('');
  }
  function lectura(a) {
    var s = [];
    if (a.fv) s.push(a.pot >= 0 ? 'Cotiza ' + fmt(a.pot, 1) + '% debajo del fair value de la casa (' + usd(a.fv) + ').' : 'Está ' + fmt(-a.pot, 1) + '% arriba del fair value de la casa (' + usd(a.fv) + '): el precio ya paga lo bueno.');
    if (a.rel != null) s.push(a.rel < 0.85 ? 'El P/E de ' + fmt(a.pe, 1) + 'x está bien debajo de su promedio de 5 años (' + fmt(a.pe5, 0) + 'x).' : a.rel > 1.15 ? 'El P/E de ' + fmt(a.pe, 1) + 'x está arriba de su promedio de 5 años (' + fmt(a.pe5, 0) + 'x).' : 'El P/E está cerca de su promedio de 5 años.');
    if (a.roic != null && a.roic >= 30) s.push('Gana ' + fmt(a.roic, 0) + '% sobre su capital, de lo mejor de la matriz.');
    if (a.g != null && a.g >= 25) s.push('Las ventas crecen ' + fmt(a.g, 0) + '% en 12 meses.');
    if (a.d != null && a.d >= 2.5) s.push('Ojo con la deuda: ' + fmt(a.d, 1) + ' veces el EBITDA.');
    if (a.gap != null && Math.abs(a.gap) >= 2) s.push('El CEDEAR cotiza ' + (a.gap < 0 ? 'barato' : 'caro') + ': su CCL implícito está ' + sgn(a.gap) + '% contra el del día.');
    if (a.ar && a.rpi) s.push('El precio descuenta un riesgo país de ' + fmt(a.rpi, 0) + ' pb, contra ' + fmt(st.d.rp, 0) + ' de hoy.');
    if (a.postura) s.push('Postura del informe: ' + a.postura.toLowerCase() + '.');
    return s.join(' ');
  }
  function dot(k, a, inv) { var q = pct(k, a[k], inv); return q == null ? 'var(--mz-ch)' : q >= .5 ? '#56c897' : '#ec6f60'; }
  function vistaDet() { var b = q$('.mz-body'); if (!b) return; b.classList.toggle('sin-det', !st.det); q$('[data-abrir]').hidden = st.det; }
  function detalle() {
    var a = D.filter(function (z) { return z.t === st.sel; })[0], el = q$('.mz-det'); if (!a || !el) return;
    var SOC = st.socio && (!EN_MUESTRA || a.t === 'NVDA');
    var mf = a.sin
      ? '<div class="mz-card mfk"><h4>Valuación Manfredi</h4><p class="mz-nodata">Todavía no tenemos informe de ' + esc(a.n) + ': por eso no hay fair value, potencial ni Score. Los números de abajo salen de su balance oficial.</p><button type="button" class="mz-btn-g" data-ped="' + esc(a.t) + '">Pedí el informe de ' + esc(a.t) + '</button></div>'
      : !SOC
      ? '<div class="mz-card mfk"><h4>Valuación Manfredi <span class="mz-soc">' + LOCK + 'Socio</span></h4><div class="mz-lockrow"><div><small>Fair value</small>' + LOCK + '</div><div><small>Potencial</small>' + LOCK + '</div><div><small>Score</small>' + LOCK + '</div></div><button type="button" class="mz-btn-g" data-pay>Ver el fair value de todos</button></div>'
      : a.fv ? '<div class="mz-card mfk"><h4>Valuación Manfredi</h4><div class="mz-k3"><div><small>Fair value</small><b>' + usd(a.fv) + '</b></div><div><small>Potencial</small><b class="' + (a.pot >= 0 ? 'up' : 'dn') + '">' + sgn(a.pot) + '%</b></div><div><small>Score</small><b>' + a.sc + '</b></div></div>' +
        '<div style="margin-top:12px">' + rng(a, true) + '</div><div class="mz-rngl"><span>precio ' + usd(a.p) + '</span><span>fair value ' + usd(a.fv) + '</span></div></div><div class="mz-card"><h4>Score por factor</h4>' + radar(a) + '</div>' : '';
    var es = a.ar
      ? [['EV/EBITDA', 'ev', a.ev == null ? '—' : fmt(a.ev, 2) + 'x', 1], ['P/BV', 'pb', a.pb == null ? '—' : fmt(a.pb, 2) + 'x', 1], ['ROE', 'roic', a.roic == null ? '—' : fmt(a.roic, 1) + '%', 0], ['Deuda/EBITDA', 'd', a.d == null ? '—' : fmt(a.d, 2) + 'x', 1], ['Dividendo', 'dy', a.dy ? fmt(a.dy, 1) + '%' : '—', 0], ['Riesgo implícito', 'rpi', a.rpi ? fmt(a.rpi, 0) + ' pb' : '—', 0]]
      : [['P/E', 'pe', a.pe == null ? '—' : fmt(a.pe, 1) + 'x', 1], ['ROIC', 'roic', a.roic == null ? '—' : fmt(a.roic, 0) + '%', 0], ['Margen', 'm', a.m == null ? '—' : fmt(a.m, 1) + '%', 0], ['Ventas', 'g', a.g == null ? '—' : sgn(a.g, 0) + '%', 0], ['Deuda', 'd', a.banco ? 'banco' : a.d == null ? '—' : a.d < 0 ? 'caja neta' : fmt(a.d, 1) + 'x', 1], ['Dividendo', 'dy', a.dy ? fmt(a.dy, 1) + '%' : 'no paga', 0]];
    var bal = a.x.fin ? 'Balance ' + (a.x.anual ? 'anual ' : '') + 'al ' + fecha(a.x.fin) + (a.x.monO ? ' · ' + a.x.monO + ' → USD' : ' (SEC)') : a.ar ? 'Datos del informe del ' + fecha(a.x.f) : 'Sin balance en la SEC: ver el informe';
    el.innerHTML = '<button type="button" class="mz-x" data-cerrar aria-label="Cerrar el detalle" title="Cerrar el detalle"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div class="mz-dh">' + estrella(a.t, 'mz-star mz-star-d') + '<span class="mz-lg">' + (a.logo ? '<img src="' + esc(a.logo) + '" alt="" width="54" height="54">' : '<i class="mz-mono">' + esc(a.t.charAt(0)) + '</i>') + '</span><div><h3>' + esc(a.n) + '</h3><small>' + esc(a.t) + ' · ' + esc(a.s) + ' · ' + (a.ar ? 'ADR argentino' : a.ratio ? 'CEDEAR ' + a.ratio + ':1' : 'EE.UU.') + '</small></div></div>' +
      '<div class="mz-px"><b>' + usd(a.p) + '</b>' + (a.mo != null ? '<span class="' + (a.mo >= 0 ? 'up' : 'dn') + '">' + sgn(a.mo, 0) + '% 12m</span>' : '') + (a.cap ? '<small>valor ' + bil(a.cap) + '</small>' : '') + '</div>' + mf +
      '<div class="mz-card"><h4>Lo esencial <small>' + esc(bal) + '</small></h4><div class="mz-es">' + es.map(function (e) { return '<div><small><i style="background:' + (a[e[1]] == null || !a[e[1]] ? 'var(--mz-ch)' : dot(e[1], a, e[3])) + '"></i>' + e[0] + '</small><b>' + e[2] + '</b></div>'; }).join('') + '</div></div>' +
      '<div class="mz-card"><h4>' + (a.x.peH && a.pe ? 'P/E de los últimos 5 años' : 'Precio de los últimos 5 años') + '</h4>' + peChart(a) + '</div>' +
      '<div class="mz-card"><h4>Contra sus pares</h4>' + pares(a) + '</div>' +
      '<div class="mz-card mfk mz-wr"><div class="w"><i></i>Lectura de Warren' + (SOC ? '' : ' <span class="mz-soc">' + LOCK + 'Socio</span>') + '</div>' +
        (SOC ? esc(lectura(a)) : 'Warren te explica si ' + esc(a.n) + ' está cara o barata contra su fair value y qué mirar. <a href="#" data-pay>Ver con la membresía</a>') + '</div>' +
      '<div class="mz-dacts">' + (a.sin ? '<button type="button" class="mz-btn" data-ped="' + esc(a.t) + '"><span>Pedir este informe</span><i>' + IC.ir + '</i></button>' : '<a class="mz-btn" href="' + esc(a.href) + '" target="_blank" rel="noopener"><span>Abrir el informe completo</span><i>' + IC.ir + '</i></a>') +
        (SOC ? '<a class="mz-btn-o" href="#pro-warren">Preguntarle a Warren</a>' : '<button type="button" class="mz-btn-o" data-pay>Hacerme socio</button>') + '</div>';
  }

  /* ---------- mapa: calidad contra precio ---------- */
  function mapa() {
    var el = q$('.mz-map svg'); if (!el) return;
    var EJ = EN_MUESTRA && window.mzMuestra && window.mzMuestra.ejemplo;   // la muestra dibuja empresas inventadas
    var pot = EJ || (st.my === 'pot' && st.socio && st.pro), W = 800, H = 460, L = 54, R = 22, T = 30, B = 40;
    var sx = function (v) { return L + Math.max(0, Math.min(v, 80)) / 80 * (W - L - R); }, yl, yh, sy;
    if (pot) { yl = -50; yh = 100; sy = function (v) { return T + (yh - Math.max(yl, Math.min(v, yh))) / (yh - yl) * (H - T - B); }; }
    else { yl = 0; yh = 70; sy = function (v) { return T + (Math.max(yl, Math.min(v, yh)) - yl) / (yh - yl) * (H - T - B); }; }
    // definiciones: oro metálico que se mueve (como los títulos de la web), brillo de la zona, sombra de las burbujas
    var g = '<defs>' +
      '<linearGradient id="mzoro" x1="0" x2="1" gradientUnits="objectBoundingBox"><stop offset="0" stop-color="#c9a24f"/><stop offset=".45" stop-color="#f6e2ae"/><stop offset=".8" stop-color="#c9a24f"/>' +
        '<animateTransform attributeName="gradientTransform" type="translate" values="-0.6 0;0.6 0;-0.6 0" dur="7s" repeatCount="indefinite"/></linearGradient>' +
      '<linearGradient id="mzzf" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6cb8a" stop-opacity=".2"/><stop offset=".55" stop-color="#c9a24f" stop-opacity=".06"/><stop offset="1" stop-color="#c9a24f" stop-opacity="0"/></linearGradient>' +
      '<linearGradient id="mzzs" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6e2ae" stop-opacity=".95"/><stop offset=".5" stop-color="#c9a24f" stop-opacity=".45"/><stop offset="1" stop-color="#c9a24f" stop-opacity=".08"/></linearGradient>' +
      '<radialGradient id="mzzg" cx="1" cy="0" r=".9"><stop offset="0" stop-color="#f6e2ae" stop-opacity=".28"/><stop offset="1" stop-color="#f6e2ae" stop-opacity="0"/></radialGradient>' +
      '<filter id="mzglow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>' +
      '<filter id="mzsh" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="3" stdDeviation="3.5" flood-color="#000" flood-opacity=".55"/></filter></defs>';
    // grilla: solo líneas horizontales finas
    (pot ? [-50, -25, 0, 25, 50, 75, 100] : [0, 10, 20, 30, 40, 50, 60, 70]).forEach(function (v) {
      g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + sy(v) + '" y2="' + sy(v) + '" stroke="' + (pot && v === 0 ? 'rgba(246,226,174,.35)' : 'rgba(255,255,255,.045)') + '" stroke-dasharray="' + (pot && v === 0 ? '0' : '2 6') + '"/>' +
        '<text x="' + (L - 12) + '" y="' + (sy(v) + 3.5) + '" text-anchor="end" fill="#f4f1ea" font-size="9.5" letter-spacing=".04em">' + (pot ? (v > 0 ? '+' : '') + v + '%' : v + 'x') + '</text>';
    });
    [0, 20, 40, 60, 80].forEach(function (v) { g += '<text x="' + sx(v) + '" y="' + (H - B + 22) + '" text-anchor="middle" fill="#f4f1ea" font-size="9.5" letter-spacing=".04em">' + v + '%</text>'; });
    g += '<text x="' + (W - R) + '" y="' + (H - 4) + '" text-anchor="end" fill="#f4f1ea" font-size="9" letter-spacing=".14em">ROIC</text>' +
      '<text x="' + L + '" y="14" fill="#f4f1ea" font-size="9" letter-spacing=".14em">' + (pot ? 'POTENCIAL' : 'P/E') + '</text>';
    // la zona "calidad a buen precio": brillo en la esquina, borde dorado que se apaga, título en oro que se mueve
    var zx = sx(20), zy = pot ? sy(100) : sy(0), zw = sx(80) - zx, zh = pot ? sy(0) - sy(100) : sy(22) - sy(0);
    g += '<g class="mz-zona" pointer-events="none"><rect x="' + zx + '" y="' + zy + '" width="' + zw + '" height="' + zh + '" rx="14" fill="url(#mzzf)"/>' +
      '<rect x="' + zx + '" y="' + zy + '" width="' + zw + '" height="' + zh + '" rx="14" fill="url(#mzzg)"/>' +
      '<rect x="' + (zx + .5) + '" y="' + (zy + .5) + '" width="' + (zw - 1) + '" height="' + (zh - 1) + '" rx="14" fill="none" stroke="url(#mzzs)" stroke-width="1"/>' +
      '<rect class="mz-zona-luz" x="' + (zx + .5) + '" y="' + (zy + .5) + '" width="' + (zw - 1) + '" height="' + (zh - 1) + '" rx="14" fill="none" stroke="#fff6dc" stroke-opacity=".75" stroke-width="1.1" stroke-linecap="round" pathLength="100" stroke-dasharray="7 93"/>' +
      '<circle cx="' + (zx + zw - 16) + '" cy="' + (zy + 17) + '" r="2.6" fill="#f6e2ae"><animate attributeName="opacity" values="1;.25;1" dur="2.6s" repeatCount="indefinite"/></circle>' +
      '<text x="' + (zx + zw - 26) + '" y="' + (zy + 22) + '" text-anchor="end" fill="url(#mzoro)" font-family="Instrument Serif,Georgia,serif" font-size="19" font-style="italic">' + (pot ? 'Calidad con descuento' : 'Calidad a buen precio') + '</text></g>';
    var vis = filas().map(function (a) { return a.t; });
    // con todo el universo, el mapa muestra solo lo que está en la tabla: las 60 más grandes (y la elegida)
    var MAXB = 60, nB = 0, cajas = [];
    function etiqueta(x, y, t, forzar) {
      var w = t.length * 5.2 + 4, b = [x - w / 2, y - 8, x + w / 2, y + 2];
      var choca = cajas.some(function (c) { return c[4] !== t && b[0] < c[2] && b[2] > c[0] && b[1] < c[3] && b[3] > c[1]; });
      if (choca && !forzar) return false; cajas.push(b); return true;
    }
    var BB = EJ ? EJ.map(function (a) { return { a: a, r: Math.min(7 + Math.sqrt(a.cap || 50) / 9, 16), cx: sx(a.roic), cy: sy(a.pot) }; }) : D.filter(function (a) { return a.roic != null && (pot ? a.pot != null : a.pe != null); }).sort(function (a, b) { return (b.cap || 0) - (a.cap || 0); }).filter(function (a) {
      if (a.t === st.sel) return true; if (vis.indexOf(a.t) < 0 || nB >= MAXB) return false; nB++; return true;
    }).map(function (a) { return { a: a, r: Math.min(7 + Math.sqrt(a.cap || 50) / 9, 16), cx: sx(a.roic), cy: sy(pot ? a.pot : a.pe) }; });
    BB.forEach(function (b) { cajas.push([b.cx - b.r - 2, b.cy - b.r - 2, b.cx + b.r + 2, b.cy + b.r + 2, b.a.t]); });
    cajas.push([L - 20, H - B + 10, W - R + 20, H]); cajas.push([zx + zw - 200, zy + 4, zx + zw, zy + 30]);
    // la elegida va al final (queda arriba de todas)
    BB.sort(function (x, y) { return (x.a.t === st.sel) - (y.a.t === st.sel); });
    BB.forEach(function (bb) {
      var a = bb.a, r = bb.r, sel = a.t === st.sel, cx = bb.cx, cy = bb.cy, id = 'mzc' + a.t.replace('.', '');
      var enZona = cx >= zx && cx <= zx + zw && cy >= zy && cy <= zy + zh;
      g += '<g class="mz-b' + (sel ? ' sel' : '') + '" data-t="' + esc(a.t) + '" tabindex="0" role="button" aria-label="' + esc(a.n) + '">' +
        '<g class="bub" style="transform-origin:' + cx.toFixed(1) + 'px ' + cy.toFixed(1) + 'px">' +
        (sel ? '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r + 7) + '" fill="#e9d3a0" opacity=".45" filter="url(#mzglow)"/>' : '') +
        '<clipPath id="' + id + '"><circle cx="' + cx + '" cy="' + cy + '" r="' + r.toFixed(1) + '"/></clipPath>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + r.toFixed(1) + '" fill="#fff" filter="url(#mzsh)"/>' +
        (a.logo ? '<image href="' + esc(a.logo) + '" x="' + (cx - r * .72) + '" y="' + (cy - r * .72) + '" width="' + 1.44 * r + '" height="' + 1.44 * r + '" clip-path="url(#' + id + ')" preserveAspectRatio="xMidYMid meet"/>'
          : '<text x="' + cx + '" y="' + (cy + r * .36) + '" text-anchor="middle" fill="#14100a" font-family="Instrument Serif,Georgia,serif" font-size="' + (r * 1.05).toFixed(1) + '">' + esc(a.t.charAt(0)) + '</text>') +
        '<circle class="aro" cx="' + cx + '" cy="' + cy + '" r="' + (r + 1.6).toFixed(1) + '" fill="none" stroke="' + (sel || enZona ? 'url(#mzoro)' : 'rgba(233,211,160,.35)') + '" stroke-width="' + (sel ? 1.8 : 1.1) + '"/></g>' +
        (etiqueta(cx, cy + r + 11, a.t, sel) ? '<text class="nm" x="' + cx + '" y="' + (cy + r + 11) + '" text-anchor="middle" fill="#f4f1ea" font-size="8.5" font-weight="500" letter-spacing=".05em">' + esc(a.t) + '</text>' : '') + '</g>';
    });
    el.innerHTML = g;
    box.querySelectorAll('[data-y]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.y === (pot ? 'pot' : 'pe')); });
  }
  // al pasar por arriba: la burbuja se agranda, sube al frente y aparece una tarjeta con la acción
  function tipMapa(gb) {
    var tip = q$('.mz-tip'), mp = q$('.mz-map'); if (!tip || !mp) return;
    if (!gb) { tip.hidden = true; return; }
    var a = D.filter(function (z) { return z.t === gb.dataset.t; })[0]; if (!a) return;
    gb.parentNode.appendChild(gb);
    var pot = st.my === 'pot' && st.socio && st.pro;
    tip.innerHTML = '<span class="lg">' + (a.logo ? '<img src="' + esc(a.logo) + '" alt="">' : '<i>' + esc(a.t.charAt(0)) + '</i>') + '</span><div><b>' + esc(a.t) + '</b><em>' + esc(a.n) + '</em>' +
      '<span class="k"><span>' + (pot ? 'Potencial ' + sgn(a.pot) + '%' : 'P/E ' + fmt(a.pe, 1) + 'x') + '</span><span>ROIC ' + fmt(a.roic, 0) + '%</span></span><small>Tocá para ver el detalle</small></div>';
    tip.hidden = false;
    var rb = gb.querySelector('.bub').getBoundingClientRect(), rm = mp.getBoundingClientRect();
    var x = rb.left + rb.width / 2 - rm.left + mp.scrollLeft, y = rb.top - rm.top;
    var w = tip.offsetWidth, h = tip.offsetHeight, izq = Math.max(10, Math.min(x - w / 2, mp.scrollWidth - w - 10));
    tip.style.left = izq + 'px'; tip.style.top = (y - h - 14 < 6 ? rb.bottom - rm.top + 14 : y - h - 14) + 'px';
  }


  /* ---------- pintar ---------- */
  function filtrosPanel(r) {
    var GR = [['Precio', ['pe', 'rel', 'ev', 'fcf']], ['Calidad y crecimiento', ['roic', 'm', 'g', 'mo']], ['Balance y dividendo', ['d', 'dy']], ['Valuación Manfredi', ['pot', 'sc'], 'mf']];
    return '<div class="mz-fp-h"><b>Filtrá por cualquier dato</b><span class="r">' + r.length + ' activos cumplen</span><button type="button" class="mz-btn-o" data-clear>Limpiar</button></div>' +
      GR.map(function (g) {
        return '<div class="mz-fg' + (g[2] ? ' mf' : '') + '"><h5>' + g[0] + '</h5><div class="mz-fgrid">' + g[1].map(function (k) {
          var f = FBY[k], on = f.k in st.f, v = on ? st.f[f.k] : f.def;
          return '<div class="mz-fc' + (on ? ' on' : '') + (f.mf ? ' mf' : '') + '"><label class="mz-fc-t"><input type="checkbox" data-ck="' + f.k + '"' + (on ? ' checked' : '') + '><span>' + f.l + '</span></label>' +
            '<div class="mz-fc-r"><input type="range" data-rk="' + f.k + '" min="' + f.min + '" max="' + f.max + '" step="' + f.st + '" value="' + v + '" aria-label="' + f.l + '"><output data-o="' + f.k + '">' + f.op + ' ' + fmt(v, f.d || 0) + f.u + '</output></div></div>';
        }).join('') + '</div></div>';
      }).join('');
  }
  function sectores() {
    var base = D.filter(function (a) { return st.u === 'all' || (st.u === 'AR') === a.ar; });
    var secs = Object.keys(NOMBRES).map(function (k) { return [k, base.filter(function (a) { return a.sec === k; }).length]; }).filter(function (x) { return x[1]; });
    return '<button type="button" class="mz-sc" data-sec="" aria-pressed="' + !st.secs.length + '">Todos<span>' + base.length + '</span></button>' +
      secs.map(function (x) { return '<button type="button" class="mz-sc" data-sec="' + x[0] + '" aria-pressed="' + (st.secs.indexOf(x[0]) >= 0) + '">' + NOMBRES[x[0]] + '<span>' + x[1] + '</span></button>'; }).join('');
  }
  function sugerir(q) {
    q = q.trim().toLowerCase(); if (!q) return [];
    var out = [];
    D.forEach(function (a) {
      var t = a.t.toLowerCase(), n = corto(a.n).toLowerCase(), r = t === q ? 0 : t.indexOf(q) === 0 ? 1 : n.indexOf(q) === 0 ? 2 : (' ' + n).indexOf(' ' + q) >= 0 ? 3 : (t + ' ' + n).indexOf(q) >= 0 ? 4 : -1;
      if (r >= 0) out.push([r, -(a.cap || 0), a]);
    });
    return out.sort(function (x, y) { return x[0] - y[0] || x[1] - y[1]; }).slice(0, 7).map(function (x) { return x[2]; });
  }
  function pintarSug() {
    var el = q$('.mz-sug'), inp = q$('.mz-search input');
    if (!st.sug.length) { el.hidden = true; el.innerHTML = ''; inp.setAttribute('aria-expanded', 'false'); return; }
    var q = inp.value.trim(), re = new RegExp('(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'i');
    el.innerHTML = st.sug.map(function (a, i) {
      return '<li role="option" id="mzsug' + i + '" data-sug="' + esc(a.t) + '" aria-selected="' + (i === st.sugI) + '"><span class="mz-lg">' + (a.logo ? '<img src="' + esc(a.logo) + '" alt="" width="30" height="30">' : '<i class="mz-mono">' + esc(a.t.charAt(0)) + '</i>') + '</span>' +
        '<span class="tx"><b>' + esc(a.t).replace(re, '<mark>$1</mark>') + (esFav(a.t) ? '<i class="fv">' + IC.star + '</i>' : '') + '</b><small>' + esc(corto(a.n)).replace(re, '<mark>$1</mark>') + ' · ' + esc(a.s) + '</small></span>' +
        '<span class="pe">' + (a.pe != null ? fmt(a.pe, 1) + 'x <small>P/E</small>' : '') + '</span></li>';
    }).join('') + '<li class="mz-sug-f" aria-hidden="true"><kbd>↑</kbd><kbd>↓</kbd> moverse · <kbd>Enter</kbd> abrir · <kbd>Esc</kbd> cerrar</li>';
    el.hidden = false; inp.setAttribute('aria-expanded', 'true');
    if (st.sugI >= 0) inp.setAttribute('aria-activedescendant', 'mzsug' + st.sugI); else inp.removeAttribute('aria-activedescendant');
  }
  function irA(t) {
    st.q = ''; st.sug = []; st.sugI = -1; var inp = q$('.mz-search input'); inp.value = ''; pintarSug();
    var r = filas(), i = r.map(function (a) { return a.t; }).indexOf(t);
    if (i < 0) { st.secs = []; st.f = {}; st.lens = null; st.soloFav = false; st.u = 'all'; r = filas(); i = r.map(function (a) { return a.t; }).indexOf(t); }
    if (i >= st.lim) st.lim = Math.ceil((i + 1) / 60) * 60;
    st.sel = t; st.det = true; pintar();
    var tw = q$('.mz-tblw'), tr = box.querySelector('#mzTbl tr[data-t="' + t + '"]'), th = q$('#mzTbl thead');
    if (tr && tw) tw.scrollTop = tr.offsetTop - (th ? th.offsetHeight : 0) - 8;
    q$('.mz-body').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function tabla(r) {
    var head = '<thead><tr class="g">' + GRP.map(function (g) { return '<th colspan="' + g[1] + '" class="' + (g[2] || '') + '">' + (g[0] ? '<span>' + g[0] + (g[2] && !st.socio ? ' · socio' : '') + '</span>' : '') + '</th>'; }).join('') +
      '</tr><tr class="c">' + COLS.map(function (c) { return '<th scope="col" data-k="' + c.k + '" class="' + (st.sort === c.k ? 'on' : '') + (c.mf ? ' mf' : '') + '" data-dir="' + (st.dir < 0 ? '↓' : '↑') + '">' + c.l + '<small>' + (c.h || '&nbsp;') + '</small></th>'; }).join('') + '</tr></thead>';
    var resto = r.length - st.lim; r = r.slice(0, st.lim);
    var body = r.length ? r.map(function (a) { return '<tr data-t="' + esc(a.t) + '" tabindex="0" class="' + (a.t === st.sel ? 'sel' : '') + '">' + COLS.map(function (c) { return cell(c, a); }).join('') + '</tr>'; }).join('') + (resto > 0 ? '<tr class="mz-mas"><td colspan="' + COLS.length + '"><button type="button" class="mz-masb" data-mas>Ver ' + Math.min(resto, 60) + ' más <small>quedan ' + resto + '</small></button></td></tr>' : '')
      : '<tr class="mz-empty"><td colspan="' + COLS.length + '">' + (st.soloFav && !st.favs.length ? 'Todavía no guardaste favoritos. Tocá la estrella de cualquier activo y va a quedar acá.' : 'Ningún activo cumple estos filtros. Aflojá alguno o tocá “Limpiar”.') + '</td></tr>';
    return head + '<tbody>' + body + '</tbody>';
  }
  function pintar() {
    if (!st.d) return;
    if (!q$('.mz-app')) esqueleto();
    var r = filas();
    cnt(r.length);
    q$('.mz-secs').innerHTML = sectores();
    var fb = q$('.mz-favb'); fb.setAttribute('aria-pressed', st.soloFav); fb.querySelector('.n').textContent = st.favs.length;
    q$('#mzTbl').innerHTML = tabla(r);
    var baratos = D.filter(function (a) { return a.pot >= 15 && (st.u === 'all' || (st.u === 'AR') === a.ar); }).length;
    var nCh = q$('.mz-cheap .n'); nCh.textContent = st.socio && st.pro ? baratos : ''; nCh.hidden = !(st.socio && st.pro);
    box.querySelectorAll('.mz-soc-x').forEach(function (s) { s.hidden = st.socio; });
    q$('.mz-cheap').setAttribute('aria-pressed', st.socio && st.f.pot >= 15 && st.sort === 'pot');
    var nf = Object.keys(st.f).length, fN = q$('.mz-fbtn .n'); fN.textContent = nf; fN.hidden = !st.socio || !nf;
    q$('.mz-lenses').innerHTML = LENS.map(function (l) { return '<button type="button" class="mz-lens" data-l="' + l.id + '" aria-pressed="' + (st.lens === l.id) + '">' + (st.socio ? '' : LOCK) + l.l + '</button>'; }).join('');
    var ch = '';
    for (var k in st.f) { var f = FBY[k]; ch += '<button type="button" class="mz-chip" data-rm="' + k + '">' + f.l + ' <i>' + f.op + '</i> ' + fmt(st.f[k], f.d || 0) + f.u + ' ✕</button>'; }
        if (ch) ch += '<button type="button" class="mz-chip mz-chip-x" data-clear>Limpiar todo</button>';
    var chips = q$('.mz-chips'); chips.innerHTML = ch; chips.hidden = !ch;
    var fp = q$('.mz-fp'); fp.hidden = !(st.open && st.socio); if (!fp.hidden) fp.innerHTML = filtrosPanel(r);
    q$('.mz-fbtn').setAttribute('aria-expanded', st.open && st.socio);
    box.querySelectorAll('[data-u]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.u === st.u); });
    if (r.length && !r.some(function (a) { return a.t === st.sel; })) st.sel = r[0].t;
    detalle(); vistaDet(); mapa(); flechas(); sinFoco();
  }
  function sinFoco() { if (!st.socio) box.querySelectorAll('.mz-map-lock .mz-b').forEach(function (g) { g.setAttribute('tabindex', '-1'); }); }
  function candado() {
    var P = window.MI_PROMO && window.MI_PROMO.on ? window.MI_PROMO : null;
    return '<div class="mz-mlk"><div class="mz-mlk-c"><span class="mz-mlk-tag">' + LOCK + 'Manfredi Pro</span>' +
      '<h4>El mapa de las <em>oportunidades</em></h4>' +
      '<p>Cada empresa ubicada por su calidad y su precio, para ver de un vistazo cuáles valen más de lo que cuestan.</p>' +
      '<button type="button" class="mz-mlk-b" data-pay>Desbloquear el mapa<i>' + IC.ir + '</i></button>' +
      '<button type="button" class="mi-muestra-b mz-mlk-ms" data-muestra><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg></i>Ver la muestra</button>' +
      (P ? '<small><b>' + P.off + '% OFF</b> hasta el ' + P.hasta + '</small>' : '') + '</div></div>';
  }
  function flechas() {
    box.querySelectorAll('.mz-scr').forEach(function (w) {
      var el = w.querySelector('.mz-lenses,.mz-secs'), max = el.scrollWidth - el.clientWidth;
      var iz = el.scrollLeft > 4, de = el.scrollLeft < max - 4;
      w.querySelector('.izq').hidden = !iz; w.querySelector('.der').hidden = !de;
      w.classList.toggle('m-izq', iz); w.classList.toggle('m-der', de);
    });
  }
  function cnt(n) { q$('.mz-cnt').innerHTML = '<b>' + n + '</b><span>' + (n === D.length ? 'activos' : 'de ' + D.length + ' activos') + '</span>'; }
  function esqueleto() {
    box.innerHTML = '<div class="mz">' +
      '<header class="mz-hero"><div><h2 class="mz-title">Matriz <em>Manfredi</em></h2><p class="mz-lead">' + (AMPLIA ? 'Las ' + D.filter(function (a) { return !a.sin; }).length + ' empresas que analizamos y ' + D.filter(function (a) { return a.sin; }).length + ' CEDEARs más,' : 'Las ' + D.length + ' empresas que analizamos, de EE.UU. y Argentina,') + ' con sus números en una sola tabla y en dólares. Los balances salen de los reportes oficiales; los precios, en vivo.</p></div>' +
        '<div class="mz-ref"><span>CCL <b>' + fmt(st.ccl || st.d.ccl, 0) + '</b></span><span>Riesgo país <b>' + fmt(st.d.rp, 0) + ' pb</b></span><span>Balances al <b>' + fecha(st.d.act) + '</b></span></div></header>' +
      '<div class="mz-app">' +
        '<div class="mz-bar"><div class="mz-brand"><span class="mk">M</span><div><b>Matriz</b><small>FUNDAMENTALES</small></div></div>' +
          '<div class="mz-seg" role="group" aria-label="Universo"><button type="button" data-u="all" aria-pressed="true">Todo</button><button type="button" data-u="US" aria-pressed="false">EE.UU. y CEDEARs</button><button type="button" data-u="AR" aria-pressed="false">Argentina</button></div>' +
          '<div class="mz-search">' + IC.lupa + '<input type="search" placeholder="Buscá un ticker o una empresa" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="mzSug" aria-label="Buscar ticker o empresa"><ul class="mz-sug" id="mzSug" role="listbox" hidden></ul></div>' +
          '<button type="button" class="mz-favb" aria-pressed="false" title="Ver solo tus favoritos">' + IC.star + 'Favoritos<span class="n">0</span></button>' +
          (st.socio ? '<span class="mz-socio-on">Vista de socio</span>' : '') + '</div>' +
        '<form class="mz-warren"><span class="wv" aria-hidden="true"></span><input autocomplete="off" aria-label="Preguntale a Warren qué buscar" value="Quiero empresas de calidad que estén baratas contra su historia"><button type="submit" data-prem>Armar filtro<span class="mz-soc mz-soc-x">' + LOCK + 'Socio</span></button></form>' +
        '<div class="mz-rows">' +
          '<div class="mz-row"><span class="lbl">Lentes</span><div class="mz-scr"><button type="button" class="mz-arr izq" data-scr="-1" aria-label="Ver los anteriores" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></button><div class="mz-lenses"></div><button type="button" class="mz-arr der" data-scr="1" aria-label="Ver más" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button></div></div>' +
          '<div class="mz-row"><span class="lbl">Sectores</span><div class="mz-scr"><button type="button" class="mz-arr izq" data-scr="-1" aria-label="Ver los anteriores" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></button><div class="mz-secs"></div><button type="button" class="mz-arr der" data-scr="1" aria-label="Ver más" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button></div></div>' +
        '</div>' +
        '<div class="mz-acts"><button type="button" class="mz-cheap" data-prem aria-pressed="false">' + IC.tag + 'Activos baratos<span class="n" hidden></span><span class="mz-soc mz-soc-x">' + LOCK + 'Socio</span></button>' +
          '<button type="button" class="mz-fbtn" data-prem aria-expanded="false">' + IC.fil + 'Filtros<span class="n" hidden></span><span class="mz-soc mz-soc-x">' + LOCK + 'Socio</span></button><div class="mz-chips" hidden></div><span class="sp"></span><span class="mz-cnt"></span></div>' +
        '<div class="mz-fp" hidden></div>' +
        '<div class="mz-body"><div class="mz-tw"><div class="mz-tool"><span>Tocá una fila para ver el detalle · tocá un título para ordenar</span><button type="button" class="mz-abrir" data-abrir hidden>Mostrar el detalle</button></div><div class="mz-tblw"><table class="mz-t" id="mzTbl"></table></div></div><aside class="mz-det" aria-live="polite"></aside></div>' +
      '</div>' +
      '<section class="mz-sec"><div class="mz-sec-h"><div><h3>Calidad contra <em>precio</em></h3></div>' +
        '<div class="mz-seg" role="group" aria-label="Eje vertical"><button type="button" data-y="pe" aria-pressed="true">Contra su P/E</button><button type="button" data-y="pot" aria-pressed="false">Contra el fair value' + (st.socio ? '' : ' ' + LOCK) + '</button></div></div>' +
        '<div class="mz-map' + (st.socio ? '' : ' mz-map-lock') + '"><svg viewBox="0 0 800 460" role="img" aria-label="Mapa de calidad contra precio"' + (st.socio ? '' : ' aria-hidden="true"') + '></svg><div class="mz-tip" hidden></div>' + (st.socio ? '' : candado()) + '</div></section>' +
      '</div>';
  }

  /* ---------- eventos ---------- */
  box.addEventListener('click', function (e) {
    var sg = e.target.closest('[data-sug]'); if (sg && box.contains(sg)) { irA(sg.dataset.sug); return; }
    var t = e.target.closest('[data-ped],button,[data-pay],tr[data-t],g.mz-b,th[data-k],a[data-pay]'); if (!t || !box.contains(t)) return;
    if (t.dataset.fav) { e.stopPropagation(); var tf = t.dataset.fav, fi = st.favs.indexOf(tf); if (fi < 0) st.favs.push(tf); else st.favs.splice(fi, 1); guardarFavs(); if (st.soloFav) { st.lim = 60; pintar(); return; } box.querySelectorAll('[data-fav="' + tf + '"]').forEach(function (b) { var on = esFav(tf); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', (on ? 'Sacar ' : 'Guardar ') + tf + ' de favoritos'); b.title = on ? 'Sacar de favoritos' : 'Guardar en favoritos'; }); q$('.mz-favb .n').textContent = st.favs.length; return; }
    if (t.classList.contains('mz-favb')) { st.soloFav = !st.soloFav; st.lim = 60; pintar(); return; }
    if (t.dataset.scr) { var sc = t.parentNode.querySelector('.mz-lenses,.mz-secs'); sc.scrollBy({ left: +t.dataset.scr * Math.max(160, sc.clientWidth * .7), behavior: 'smooth' }); return; }
    if (t.hasAttribute('data-mas')) { st.lim += 60; var tw = q$('.mz-tblw'), y = tw.scrollTop; q$('#mzTbl').innerHTML = tabla(filas()); tw.scrollTop = y; return; }
    if (t.dataset.ped) { e.preventDefault(); e.stopPropagation(); if (typeof window.miOpenPedirInforme === 'function') window.miOpenPedirInforme(t.dataset.ped); else pagar(); return; }
    var prem = t.hasAttribute('data-pay') || t.hasAttribute('data-prem') || t.dataset.l || t.dataset.y === 'pot' || (t.matches('th[data-k]') && ['fv', 'pot', 'sc'].indexOf(t.dataset.k) >= 0);
    if (!st.socio && prem) { e.preventDefault(); pagar(); return; }
    if (t.hasAttribute('data-pay')) { e.preventDefault(); pagar(); return; }
    if (t.type === 'submit') return;
    if (t.dataset.u) { st.u = t.dataset.u; }
    else if (t.classList.contains('mz-cheap')) { if (st.f.pot >= 15 && st.sort === 'pot') { delete st.f.pot; st.sort = 'cap'; st.dir = -1; } else { st.f.pot = 15; st.sort = 'pot'; st.dir = -1; } st.lens = null; }
    else if (t.classList.contains('mz-fbtn')) { st.open = !st.open; }
    else if (t.dataset.l) { var L = LENS.filter(function (l) { return l.id === t.dataset.l; })[0]; if (st.lens === L.id) { st.lens = null; st.f = {}; st.u = 'all'; } else { st.lens = L.id; st.f = JSON.parse(JSON.stringify(L.f)); st.u = L.u || 'all'; if (L.f.pot != null) { st.sort = 'pot'; st.dir = -1; } } }
    else if (t.dataset.y) { st.my = t.dataset.y; mapa(); sinFoco(); return; }
    else if (t.dataset.rm) { delete st.f[t.dataset.rm]; st.lens = null; }
    else if (t.dataset.rms) { st.secs = st.secs.filter(function (s) { return s !== t.dataset.rms; }); }
    else if (t.hasAttribute('data-clear')) { st.f = {}; st.secs = []; st.lens = null; }
    else if (t.dataset.sec != null) { if (!t.dataset.sec) st.secs = []; else { var i = st.secs.indexOf(t.dataset.sec); if (i < 0) st.secs.push(t.dataset.sec); else st.secs.splice(i, 1); } }
    else if (t.matches('th[data-k]')) { var k = t.dataset.k; st.dir = st.sort === k ? -st.dir : (k === 't' ? 1 : -1); st.sort = k; }
    else if (t.hasAttribute('data-cerrar')) { st.det = false; vistaDet(); return; }
    else if (t.hasAttribute('data-abrir')) { st.det = true; vistaDet(); return; }
    else if (t.dataset.t) {
      st.sel = t.dataset.t; if (!st.det) { st.det = true; vistaDet(); }
      box.querySelectorAll('#mzTbl tr.sel').forEach(function (x) { x.classList.remove('sel'); });
      var tr = box.querySelector('#mzTbl tr[data-t="' + st.sel + '"]'); if (tr) tr.classList.add('sel');
      detalle(); mapa();
      if (window.matchMedia('(max-width:1100px)').matches || t.matches('g.mz-b')) q$('.mz-det').scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    else return;
    st.lim = 60; pintar();
  });
  box.addEventListener('submit', function (e) {
    e.preventDefault(); if (!st.socio) { pagar(); return; }
    var v = q$('.mz-warren input').value, hit = NL.filter(function (n) { return n[0].test(v); })[0], L = hit && LENS.filter(function (l) { return l.id === hit[1]; })[0];
    if (L) { st.lens = L.id; st.f = JSON.parse(JSON.stringify(L.f)); st.u = L.u || 'all'; if (L.f.pot != null) { st.sort = 'pot'; st.dir = -1; } pintar(); }
  });
  box.addEventListener('change', function (e) { var k = e.target.dataset && e.target.dataset.ck; if (!k) return; if (e.target.checked) st.f[k] = +box.querySelector('[data-rk="' + k + '"]').value; else delete st.f[k]; st.lens = null; pintar(); });
  var tRango;
  box.addEventListener('input', function (e) {
    var k = e.target.dataset && e.target.dataset.rk;
    if (k) {
      var f = FBY[k], v = +e.target.value; st.f[k] = v; st.lens = null;
      var o = box.querySelector('[data-o="' + k + '"]'); if (o) o.textContent = f.op + ' ' + fmt(v, f.d || 0) + f.u;
      var ck = box.querySelector('[data-ck="' + k + '"]'); if (ck) { ck.checked = true; ck.closest('.mz-fc').classList.add('on'); }
      clearTimeout(tRango); tRango = setTimeout(function () { var r = filas(); q$('#mzTbl').innerHTML = tabla(r); cnt(r.length); var n = q$('.mz-fp-h .r'); if (n) n.textContent = r.length + ' activos cumplen'; mapa(); }, 90);
      return;
    }
    if (e.target.matches('.mz-search input')) { st.q = e.target.value; st.lim = 60; st.sug = sugerir(st.q); st.sugI = -1; pintar(); pintarSug(); }
  });
  box.addEventListener('scroll', function (e) { if (e.target.matches && e.target.matches('.mz-lenses,.mz-secs')) flechas(); }, true);
  window.addEventListener('resize', function () { if (q$('.mz-scr')) flechas(); });
  box.addEventListener('mouseover', function (e) { var gb = e.target.closest && e.target.closest('g.mz-b'); if (gb && gb !== st.hov) { st.hov = gb; tipMapa(gb); } });
  box.addEventListener('mouseout', function (e) { var gb = e.target.closest && e.target.closest('g.mz-b'); if (gb && !(e.relatedTarget && gb.contains(e.relatedTarget))) { st.hov = null; tipMapa(null); } });
  box.addEventListener('focusin', function (e) { if (e.target.matches && e.target.matches('g.mz-b')) tipMapa(e.target); });
  box.addEventListener('focusout', function (e) { if (e.target.matches && e.target.matches('g.mz-b')) tipMapa(null); });
  box.addEventListener('keydown', function (e) {
    if (e.target.matches && e.target.matches('.mz-search input')) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!st.sug.length) return; e.preventDefault(); st.sugI = (st.sugI + (e.key === 'ArrowDown' ? 1 : -1) + st.sug.length + 1) % (st.sug.length + 1); if (st.sugI === st.sug.length) st.sugI = -1; pintarSug(); return; }
      if (e.key === 'Enter') { e.preventDefault(); var a = st.sug[st.sugI >= 0 ? st.sugI : 0]; if (a) irA(a.t); return; }
      if (e.key === 'Escape') { st.sug = []; st.sugI = -1; pintarSug(); return; }
    }
  });
  box.addEventListener('focusin', function (e) { if (e.target.matches && e.target.matches('.mz-search input') && e.target.value.trim()) { st.sug = sugerir(e.target.value); pintarSug(); } });
  document.addEventListener('click', function (e) { if (st.sug.length && !e.target.closest('.mz-search')) { st.sug = []; st.sugI = -1; pintarSug(); } });
  box.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.matches && e.target.matches('tr[data-t],g.mz-b')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });

  /* ---------- cartel de "próximamente" (sitio real) ---------- */
  function pendiente() {
    var filas = [['AAPL', '31,2x', '92%', '+15%'], ['MSFT', '24,9x', '29%', '+16%'], ['NVDA', '16,5x', '81%', '+83%'], ['GOOGL', '14,9x', '23%', '+22%'], ['META', '22,6x', '23%', '+26%'], ['KO', '24,1x', '41%', '+3%']];
    box.innerHTML = '<div class="mz mz-pend"><header class="mz-hero"><div><h2 class="mz-title">Matriz <em>Manfredi</em></h2>' +
      '<p class="mz-lead">Las empresas que analizamos, con todos sus números en una sola tabla y en dólares.</p></div></header>' +
      '<div class="mz-app mz-wall"><div class="mz-wall-fondo" aria-hidden="true"><table class="mz-t"><tbody>' +
        filas.map(function (f) { return '<tr><th><div class="mz-tk"><span class="mz-lg"></span><div><b>' + f[0] + '</b><small>Big Tech</small></div></div></th><td><span class="mz-v">' + f[1] + '</span></td><td><span class="mz-v">' + f[2] + '</span></td><td><span class="mz-v">' + f[3] + '</span></td><td><span class="mz-v">—</span></td><td><span class="mz-v">—</span></td></tr>'; }).join('') +
      '</tbody></table></div><div class="mz-wall-c"><span class="mz-wall-tag">Próximamente</span><h3>Estamos terminando la <em>Matriz</em></h3>' +
        '<p>P/E, flujo de caja, ROIC, márgenes, deuda, dividendo y el CCL de cada CEDEAR, para comparar todas las empresas de un vistazo. Muy pronto, dentro de Manfredi Pro.</p>' +
        '<a class="mz-btn" href="#inversiones"><span>Mientras tanto, ver los informes</span><i>' + IC.ir + '</i></a></div></div></div>';
  }

  /* ---------- carga ---------- */
  function cargarPro() {
    if (st.pro || !st.socio) return;
    fetch(EN_MUESTRA ? 'informes/matriz-muestra.json' : 'informes/matriz-pro.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (j) { st.pro = j; armar(); pintar(); }).catch(function () {});
  }
  var cargado = false;
  function arrancar() {
    if (cargado) return; cargado = true;
    if (!PRUEBA) { pendiente(); return; }
    box.innerHTML = '<div class="mz"><p class="mz-nodata" style="padding:60px 0;text-align:center">Cargando la matriz…</p></div>';
    st.socio = socio();
    Promise.all([
      fetch('informes/matriz.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }),
      fetch('informes/catalogo.json').then(function (r) { return r.json(); }).catch(function () { return {}; })
      , AMPLIA ? fetch('informes/matriz-extra.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).catch(function () { return {}; }) : Promise.resolve({})
    ]).then(function (v) {
      st.d = v[0]; st.cat = v[1]; st.ccl = st.d.ccl;
      Object.keys(v[2]).forEach(function (t) { var x = v[2][t]; if (EMP[t]) return; st.d.e[t] = x; EMP[t] = { t: t, n: x.n, sec: x.sec, href: '', logo: '', sin: 1 }; });
      armar(); box.innerHTML = ''; pintar(); cargarPro();
    })
      .catch(function () { box.innerHTML = '<div class="mz"><p class="mz-nodata">No pudimos cargar la matriz. Probá de nuevo en un rato.</p></div>'; });
    fetch(MERC).then(function (r) { return r.json(); }).then(function (m) {
      var c = m.categorias || {};
      [].concat((c.usa_stocks || {}).items || [], (c.usa_adrs || {}).items || []).forEach(function (i) { var t = i.symbol === 'BRKB' ? 'BRK.B' : i.symbol; if (i.price > 0 && !st.vivo[t]) st.vivo[t] = i.price; if (i.logo && !st.logo[t]) st.logo[t] = i.logo; });
      ((c.arg_cedears || {}).items || []).forEach(function (i) { if (i.price > 0 && !st.ced[i.symbol]) st.ced[i.symbol] = i.price; if (i.logo && !st.logo[i.symbol]) st.logo[i.symbol] = i.logo; });
      var ccl = ((c.dolares || {}).items || []).filter(function (i) { return i.symbol === 'CONTADOCONLIQUI'; })[0];
      if (ccl && ccl.price) st.ccl = ccl.price;
      if (st.d) { armar(); pintar(); }
    }).catch(function () {});
  }
  function revisar() {
    var sec = document.getElementById('inversiones');
    if (sec && sec.classList.contains('pro-v-matriz')) {
      arrancar();
      if (st.d && !st.socio && socio()) { st.socio = true; box.innerHTML = ''; pintar(); cargarPro(); }
    }
  }
  window.addEventListener('hashchange', function () { setTimeout(revisar, 60); });
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-pro-tab="matriz"]')) setTimeout(revisar, 60); });
  setTimeout(revisar, 300);
  setInterval(revisar, 2500);
})();
