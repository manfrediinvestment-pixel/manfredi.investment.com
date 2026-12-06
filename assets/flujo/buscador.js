/* Buscador universal (feat/numeros-y-buscador).
   Idea tomada de "Command Palette" (Ashish Sharma / Caliper UI, MIT) vista en 21st.dev, rehecha en JS puro:
   Ctrl K (⌘K en Mac) o "/" abre un panel que busca en todo el sitio a la vez — los 2.300+ activos de
   Mercados con su precio en vivo, los informes y las secciones — con resultados agrupados, un resaltado
   que se desliza entre filas y manejo completo con teclado. Al final siempre ofrece preguntarle a Warren.
   Usa los datos que el sitio ya cargó (MERCADOS, informes/manifest.json): no agrega pedidos a los workers.
   Se apaga sacando una línea del index. */
(function () {
  'use strict';
  if (window.__miBuscador) return; window.__miBuscador = true;

  var MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  var K_REC = 'mi_buscador_recientes';
  var IC = {
    lupa: '<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.2-4.2"/>',
    inicio: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>',
    mercados: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    moneda: '<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .8-3 2s1.3 1.7 3 2 3 .8 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5M12 6v2M12 16v2"/>',
    datos: '<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-8"/><path d="M22 20H2"/>',
    noticias: '<rect x="3" y="4" width="14" height="16" rx="2"/><path d="M17 8h3a1 1 0 0 1 1 1v9a2 2 0 0 1-2 2"/><path d="M7 8h6M7 12h6M7 16h4"/>',
    calendario: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    portfolio: '<path d="M21 12A9 9 0 1 1 12 3v9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>',
    pro: '<path d="m3 8 4 4 5-7 5 7 4-4-2 11H5z"/>',
    libro: '<path d="M4 4h6a3 3 0 0 1 2 1 3 3 0 0 1 2-1h6v15h-6a2 2 0 0 0-2 2 2 2 0 0 0-2-2H4z"/><path d="M12 5v16"/>',
    chispa: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
    billetera: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M16 13h2M3 10h18M6 6l9-3 1 3"/>',
    calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/>',
    birrete: '<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5M22 9v6"/>',
    persona: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    reloj: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
  };
  function svg(k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[k] || IC.lupa) + '</svg>'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  // resalta la parte que coincide (sin acentos), devolviendo HTML seguro
  function marcar(txt, q) {
    if (!q) return esc(txt);
    var i = norm(txt).indexOf(norm(q));
    if (i < 0) return esc(txt);
    return esc(txt.slice(0, i)) + '<mark>' + esc(txt.slice(i, i + q.length)) + '</mark>' + esc(txt.slice(i + q.length));
  }
  function ir(hash) { if (location.hash === hash) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = hash; }

  // ───────── Fuentes ─────────
  var SECCIONES = [
    { t: 'Inicio', s: 'La portada', ic: 'inicio', k: 'home portada', fn: function () { ir('#'); } },
    { t: 'Mercados', s: 'Cotizaciones de Argentina y el mundo', ic: 'mercados', k: 'cotizaciones precios acciones cedears bonos', fn: function () { ir('#mercados'); } },
    { t: 'Dólar hoy', s: 'MEP, CCL, blue, oficial y brechas', ic: 'moneda', k: 'dolar mep ccl blue oficial brecha', fn: function () { location.href = '/dolar-hoy'; } },
    { t: 'Argentina en datos', s: 'Inflación, actividad, empleo y más del INDEC', ic: 'datos', k: 'indec inflacion ipc pbi desempleo', fn: function () { ir('#datos'); } },
    { t: 'Noticias', s: 'Reportes del día y noticias', ic: 'noticias', k: 'reportes news resumen', fn: function () { ir('#reportes'); } },
    { t: 'Calendario', s: 'Eventos, resultados y dividendos de la semana', ic: 'calendario', k: 'eventos earnings resultados dividendos', fn: function () { ir('#calendario'); } },
    { t: 'Portfolio', s: 'Tu cartera medida contra el mercado', ic: 'portfolio', k: 'cartera tenencias rendimiento', fn: function () { ir('#portfolio'); } },
    { t: 'Manfredi Pro', s: 'Informes completos con fair value', ic: 'pro', k: 'membresia informes fair value', fn: function () { ir('#pro'); } },
    { t: 'Warren IA', s: 'Tu analista con IA', ic: 'chispa', k: 'ia chat asistente', fn: function () { abrirWarren(''); } },
    { t: 'Gastos del mes', s: 'En qué se te va la plata', ic: 'billetera', k: 'finanzas personales gastos', fn: function () { if (window.miOpenFinView) window.miOpenFinView('gastos'); else ir('#finanzas'); } },
    { t: 'Calculadora de objetivos', s: 'Cuánto ahorrar por mes para una meta', ic: 'calc', k: 'ahorro meta objetivo', fn: function () { if (window.miOpenFinView) window.miOpenFinView('calculadora'); else ir('#finanzas'); } },
    { t: 'University', s: 'Cursos para aprender a invertir', ic: 'birrete', k: 'cursos aprender', fn: function () { ir('#university'); } },
    { t: 'Asesoría personalizada', s: 'Tu cartera, uno a uno', ic: 'persona', k: 'asesor balanz', fn: function () { ir('#asesoria'); } }
  ];
  var CAT = { arg_stocks: 'Acción AR', arg_cedears: 'CEDEAR', usa_stocks: 'Acción USA', usa_adrs: 'ADR', arg_bonds: 'Bono', cripto: 'Cripto', commodities: 'Commodity', dolares: 'Dólar' };
  var CAT_ORDEN = { arg_stocks: 0, usa_stocks: 1, arg_cedears: 2, usa_adrs: 3, cripto: 4, arg_bonds: 5, dolares: 6, commodities: 7 };

  var informes = null;
  function cargarInformes() {
    if (informes) return;
    informes = [];
    fetch('informes/manifest.json').then(function (r) { return r.ok ? r.json() : []; }).then(function (lista) {
      var vistos = {};
      (lista || []).filter(function (x) { return x && x.ticker && x.href; })
        .sort(function (a, b) { return String(b.publishedAt || '').localeCompare(String(a.publishedAt || '')); })
        .forEach(function (x) {
          var tk = String(x.ticker).toUpperCase(); if (vistos[tk]) return; vistos[tk] = 1;
          var m = String(x.title || '').match(/:\s*([^—(]+?)\s*\(/);
          informes.push({ tk: tk, nombre: m ? m[1].trim() : tk, href: x.href, fecha: x.date || '' });
        });
      if (abierto) pintar();
    }).catch(function () {});
  }
  function activos() {
    try { return (typeof MERCADOS !== 'undefined' && MERCADOS && MERCADOS.categorias) ? MERCADOS.categorias : null; } catch (e) { return null; }
  }
  function fmtPx(p, cur) {
    if (p == null || isNaN(p)) return '';
    var n = Number(p), d = n >= 1000 ? 0 : n >= 1 ? 2 : 4;
    return (cur === 'USD' ? 'US$ ' : '$ ') + n.toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function fmtCh(c) { if (c == null || isNaN(c)) return ''; var n = Number(c); return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%'; }

  // ───────── Búsqueda ─────────
  function puntaje(q, tk, nombre, extra) {
    var t = norm(tk), n = norm(nombre);
    if (t === q) return 0;
    if (t.indexOf(q) === 0) return 1 + (t.length - q.length) * .01;
    if (n.indexOf(q) === 0) return 2;
    if (q.length > 1 && (' ' + n).indexOf(' ' + q) > -1) return 3;
    if (q.length > 2 && n.indexOf(q) > -1) return 4;
    if (extra && q.length > 2 && norm(extra).indexOf(q) > -1) return 5;
    return -1;
  }
  function resultados(qRaw) {
    var q = norm(qRaw.trim()), grupos = [];
    if (!q) {
      var rec = recientes();
      if (rec.length) grupos.push({ g: 'Recientes', items: rec.map(function (r) { return revivir(r); }).filter(Boolean) });
      if (informes && informes.length) grupos.push({ g: 'Últimos informes', items: informes.slice(0, 3).map(function (x) { return itInforme(x, ''); }) });
      grupos.push({ g: 'Secciones', items: SECCIONES.slice(1, 9).map(function (s) { return itSeccion(s, ''); }) });
      return grupos;
    }
    // activos
    var cats = activos(), act = [];
    if (cats) Object.keys(cats).forEach(function (k) {
      (cats[k].items || []).forEach(function (it) {
        var p = puntaje(q, it.symbol, it.name || '');
        if (p > -1) act.push({ p: p + (CAT_ORDEN[k] == null ? 9 : CAT_ORDEN[k]) * .05, it: it, k: k, cur: cats[k].currency });
      });
    });
    act.sort(function (a, b) { return a.p - b.p || (b.it.volume || 0) - (a.it.volume || 0); });
    if (act.length) grupos.push({ g: 'Activos', items: act.slice(0, 6).map(function (a) { return itActivo(a.it, a.k, a.cur, qRaw.trim()); }) });
    // informes
    var inf = (informes || []).map(function (x) { return { p: puntaje(q, x.tk, x.nombre), x: x }; }).filter(function (o) { return o.p > -1; })
      .sort(function (a, b) { return a.p - b.p; });
    if (inf.length) grupos.push({ g: 'Informes', items: inf.slice(0, 4).map(function (o) { return itInforme(o.x, qRaw.trim()); }) });
    // secciones
    var sec = SECCIONES.map(function (s) { return { p: puntaje(q, s.t, s.s, s.k), s: s }; }).filter(function (o) { return o.p > -1; })
      .sort(function (a, b) { return a.p - b.p; });
    if (sec.length) grupos.push({ g: 'Secciones', items: sec.slice(0, 4).map(function (o) { return itSeccion(o.s, qRaw.trim()); }) });
    grupos.push({ g: 'Preguntar', items: [{
      id: 'w:' + qRaw, ic: svg('chispa'), t: 'Preguntale a Warren: “' + esc(qRaw.trim()) + '”', s: 'Tu analista con IA', fn: function () { abrirWarren(qRaw.trim()); }
    }] });
    return grupos;
  }
  function itSeccion(s, q) { return { id: 's:' + s.t, ic: svg(s.ic), t: marcar(s.t, q), s: marcar(s.s, q), fn: s.fn, guardar: { tipo: 's', t: s.t } }; }
  function itInforme(x, q) {
    return { id: 'i:' + x.tk, ic: svg('libro'), t: marcar(x.tk, q) + (norm(x.nombre) !== norm(x.tk) ? ' · ' + marcar(x.nombre, q) : ''), s: 'Informe' + (x.fecha ? ' del ' + esc(x.fecha) : ''),
      der: '<span class="cp-tag">Abrir informe</span>', fn: function () { window.open(x.href, '_blank', 'noopener'); }, guardar: { tipo: 'i', tk: x.tk } };
  }
  function itActivo(it, k, cur, q) {
    var logo = '';
    try { if (typeof mktLogoHTML === 'function') logo = mktLogoHTML(it); } catch (e) {}
    var ch = Number(it.change);
    return {
      id: 'a:' + k + ':' + it.symbol, ic: logo || svg('mercados'),
      t: marcar(it.symbol, q), s: marcar(it.name && it.name !== it.symbol ? it.name : '', q) + (it.name && it.name !== it.symbol ? ' · ' : '') + (CAT[k] || ''),
      der: '<span class="cp-px">' + esc(fmtPx(it.price, cur)) + '</span><span class="cp-ch ' + (ch > 0 ? 'up' : ch < 0 ? 'dn' : '') + '">' + esc(fmtCh(it.change)) + '</span>',
      fn: function () { if (window.mktAbrirActivo) window.mktAbrirActivo(it.symbol, k); else ir('#mercados'); },
      guardar: { tipo: 'a', sym: it.symbol, k: k }
    };
  }
  function abrirWarren(q) {
    if (typeof window.toggleWarren !== 'function') return;
    if (!document.documentElement.classList.contains('wv-open')) window.toggleWarren();
    if (!q) return;
    setTimeout(function () {
      var ta = Array.prototype.filter.call(document.querySelectorAll('#warrenPanel textarea'), function (t) { return t.offsetParent; })[0];
      if (ta) { ta.value = q; ta.dispatchEvent(new Event('input', { bubbles: true })); ta.focus(); }
    }, 260);
  }

  // recientes: se guarda qué se eligió (no lo que se escribió)
  function recientes() { try { return JSON.parse(localStorage.getItem(K_REC) || '[]').slice(0, 4); } catch (e) { return []; } }
  function recordar(g) {
    if (!g) return;
    var l = recientes().filter(function (r) { return JSON.stringify(r) !== JSON.stringify(g); });
    l.unshift(g); try { localStorage.setItem(K_REC, JSON.stringify(l.slice(0, 4))); } catch (e) {}
  }
  function revivir(r) {
    if (r.tipo === 's') { var s = SECCIONES.filter(function (x) { return x.t === r.t; })[0]; return s && itSeccion(s, ''); }
    if (r.tipo === 'i') { var x = (informes || []).filter(function (y) { return y.tk === r.tk; })[0]; return x && itInforme(x, ''); }
    if (r.tipo === 'a') { var c = activos(), cat = c && c[r.k], it = cat && cat.items.filter(function (y) { return y.symbol === r.sym; })[0]; return it && itActivo(it, r.k, cat.currency, ''); }
    return null;
  }

  // ───────── Panel ─────────
  var velo, panel, input, lista, hl, abierto = false, items = [], activo = 0, trigger = null, volverA = null;

  function montar() {
    velo = document.createElement('div');
    velo.className = 'cp-velo'; velo.hidden = true;
    velo.innerHTML =
      '<div class="cp" role="dialog" aria-modal="true" aria-label="Buscar en Manfredi">' +
        '<div class="cp-in">' + svg('lupa') +
          '<input type="search" id="cpInput" role="combobox" aria-expanded="true" aria-controls="cpLista" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="Buscá un activo, un informe o una sección">' +
          '<span class="cp-kbd">Esc</span></div>' +
        '<div class="cp-list" id="cpLista" role="listbox" aria-label="Resultados"><div class="cp-hl" aria-hidden="true"></div></div>' +
        '<div class="cp-pie"><span><i class="cp-kbd">↑</i><i class="cp-kbd">↓</i> moverte</span><span><i class="cp-kbd">Enter</i> abrir</span><span class="cp-der">Precios en vivo de Mercados</span></div>' +
      '</div>';
    document.body.appendChild(velo);
    panel = velo.querySelector('.cp'); input = velo.querySelector('input'); lista = velo.querySelector('.cp-list'); hl = velo.querySelector('.cp-hl');

    velo.addEventListener('mousedown', function (e) { if (e.target === velo) cerrar(); });
    input.addEventListener('input', function () { pintar(); });
    input.addEventListener('keydown', teclas);
    lista.addEventListener('mousemove', function (e) {
      var b = e.target.closest('.cp-it'); if (!b) return;
      var i = +b.dataset.i; if (i !== activo) mover(i, false);
    });
    lista.addEventListener('click', function (e) { var b = e.target.closest('.cp-it'); if (b) elegir(+b.dataset.i); });
    lista.addEventListener('scroll', function () { posHl(); }, { passive: true });
  }

  function pintar() {
    var grupos = resultados(input.value);
    items = [];
    var html = '';
    grupos.forEach(function (g) {
      if (!g.items.length) return;
      var gid = 'cpg-' + g.g.replace(/\W/g, '');
      html += '<div class="cp-g" id="' + gid + '">' + esc(g.g) + '</div><div role="group" aria-labelledby="' + gid + '">';
      g.items.forEach(function (it) {
        var i = items.length; items.push(it);
        html += '<button type="button" class="cp-it" role="option" id="cpo-' + i + '" data-i="' + i + '" aria-selected="false" tabindex="-1">' +
          '<span class="cp-ic">' + it.ic + '</span>' +
          '<span class="cp-tx"><span class="cp-t">' + it.t + '</span>' + (it.s ? '<span class="cp-s">' + it.s + '</span>' : '') + '</span>' +
          (it.der ? '<span class="cp-r">' + it.der + '</span>' : '') + '</button>';
      });
      html += '</div>';
    });
    if (!items.length) html = '<div class="cp-vacio">Cargando…</div>';
    lista.innerHTML = html;
    lista.insertBefore(hl, lista.firstChild);
    hl.style.transition = 'none';
    mover(0, true);
    void hl.offsetWidth; hl.style.transition = '';
  }

  function mover(i, scroll) {
    if (!items.length) { hl.classList.remove('on'); return; }
    activo = (i + items.length) % items.length;
    var bs = lista.querySelectorAll('.cp-it');
    bs.forEach(function (b, j) { b.setAttribute('aria-selected', j === activo ? 'true' : 'false'); });
    input.setAttribute('aria-activedescendant', 'cpo-' + activo);
    var b = bs[activo];
    if (scroll && b) {
      var top = b.offsetTop, bot = top + b.offsetHeight;
      if (activo === 0) lista.scrollTop = 0;
      else if (top - 30 < lista.scrollTop) lista.scrollTop = top - 30;
      else if (bot + 8 > lista.scrollTop + lista.clientHeight) lista.scrollTop = bot + 8 - lista.clientHeight;
    }
    posHl();
  }
  function posHl() {
    var b = lista.querySelectorAll('.cp-it')[activo]; if (!b) return;
    hl.style.transform = 'translateY(' + b.offsetTop + 'px)';
    hl.style.height = b.offsetHeight + 'px';
    hl.classList.add('on');
  }

  function teclas(e) {
    var k = e.key;
    if (k === 'ArrowDown' || (e.ctrlKey && k === 'n')) { e.preventDefault(); mover(activo + 1, true); }
    else if (k === 'ArrowUp' || (e.ctrlKey && k === 'p')) { e.preventDefault(); mover(activo - 1, true); }
    else if (k === 'Home' && !input.value) { e.preventDefault(); mover(0, true); }
    else if (k === 'End' && !input.value) { e.preventDefault(); mover(items.length - 1, true); }
    else if (k === 'Enter') { e.preventDefault(); elegir(activo); }
    else if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); if (input.value) { input.value = ''; pintar(); } else cerrar(); }
    else if (k === 'Tab') { e.preventDefault(); mover(activo + (e.shiftKey ? -1 : 1), true); }
  }
  function elegir(i) {
    var it = items[i]; if (!it) return;
    recordar(it.guardar);
    cerrar(true);
    setTimeout(it.fn, 30);
  }

  function abrir() {
    if (abierto) return;
    if (!velo) montar();
    cargarInformes();
    abierto = true; volverA = document.activeElement;
    input.value = '';
    velo.hidden = false;
    document.documentElement.style.overflow = 'hidden';
    pintar();
    requestAnimationFrame(function () { velo.classList.add('cp-on'); input.focus({ preventScroll: true }); });
  }
  function cerrar(sinFoco) {
    if (!abierto) return;
    abierto = false;
    velo.classList.remove('cp-on');
    document.documentElement.style.overflow = '';
    setTimeout(function () { if (!abierto) velo.hidden = true; }, 170);
    if (!sinFoco && volverA && volverA.focus) volverA.focus({ preventScroll: true });
  }

  // ───────── Disparadores ─────────
  function ponerBoton() {
    var inner = document.querySelector('.navbar .nav-inner');
    if (!inner || inner.querySelector('.cp-trig')) return;
    trigger = document.createElement('button');
    trigger.type = 'button'; trigger.className = 'cp-trig';
    trigger.setAttribute('aria-label', 'Buscar activos, informes y secciones');
    trigger.setAttribute('aria-keyshortcuts', MAC ? 'Meta+K' : 'Control+K');
    trigger.innerHTML = svg('lupa') + '<span>Buscar</span><i class="cp-kbd">' + (MAC ? '⌘ K' : 'Ctrl K') + '</i>';
    trigger.addEventListener('click', abrir);
    var antes = inner.querySelector('#miTema') || inner.querySelector('#navUserArea');
    inner.insertBefore(trigger, antes);
  }

  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault(); abierto ? cerrar() : abrir(); return;
    }
    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !abierto) {
      var t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      var mkt = document.getElementById('mktSearchInput');
      if (mkt && mkt.offsetParent) return;      // en Mercados "/" sigue yendo a su buscador
      e.preventDefault(); abrir();
    }
  });
  window.miBuscador = { abrir: abrir, cerrar: cerrar };

  function arrancar() {
    ponerBoton();
    // el menú lateral rearma la barra de arriba: volver a poner el botón si se pierde
    new MutationObserver(function () { if (!document.querySelector('.navbar .nav-inner .cp-trig')) ponerBoton(); })
      .observe(document.querySelector('.navbar') || document.body, { childList: true, subtree: true });
  }
  if (document.readyState !== 'loading') arrancar(); else document.addEventListener('DOMContentLoaded', arrancar);
})();
