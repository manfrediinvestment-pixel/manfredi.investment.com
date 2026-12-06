/* ELEGANCIA (feat/rediseno-elegancia) — las terminaciones que se mueven. Va con elegancia.css.
   1. Fondo vivo de la portada: un campo de cuadraditos que dibuja una curva de mercado y titila apenas.
   2. Indicador para bajar debajo de las cifras de la portada.
   3. Luz que sigue al mouse en las tarjetas.
   4. Despliegues al bajar: cada bloque entra de borroso a nítido, una sola vez, y no deja estilos puestos.
   Respeta "menos movimiento" del sistema. Si algo falla, el sitio queda igual que sin este archivo. */
(function () {
  'use strict';
  var quieto = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- 1 + 2. portada ----------------
     La curva del fondo es la CARTERA MANFREDI real (misma serie que Portfolio), firmada con discreción.
     Tres versiones para elegir (?portada=a|b|c): a = editorial centrada con campo de cuadraditos,
     b = línea de luz a todo el ancho, c = dividida (título + curva a la izquierda, Lo último a la derecha). */
  var VARIANTES = { a: 1, b: 1, c: 1 };
  function variante() {
    var q = (location.search.match(/[?&]portada=([abc])/) || [])[1];
    try { if (q) sessionStorage.setItem('el_portada', q); else q = sessionStorage.getItem('el_portada'); } catch (e) {}
    return VARIANTES[q] ? q : 'a';
  }
  var PORTADA = variante();
  document.documentElement.setAttribute('data-portada', PORTADA);

  // serie de la cartera: % acumulado desde el inicio (con caché de 6 h para no recalcular en cada visita)
  function serieCartera() {
    try {
      var c = JSON.parse(localStorage.getItem('el_curva3') || 'null');
      if (c && c.d && c.d.length > 8 && Date.now() - c.t < 6 * 3600e3) return Promise.resolve(c);
    } catch (e) {}
    return new Promise(function (ok) {
      var intentos = 0;
      (function ir() {
        if (typeof mfGetWindows !== 'function' || typeof mfBuildPerformanceSeries !== 'function') { if (++intentos < 20) setTimeout(ir, 500); else ok(null); return; }
        var w = null; mfGetWindows().forEach(function (x) { if (x.key === '1y') w = x; });
        if (!w) return ok(null);
        mfBuildPerformanceSeries(w.portfolioDays, w.portfolioDays, 'month').then(function (m) {
          if (!m || m.dataUnavailable) return ok(null);
          var P = m.portfolioPct, D = m.dates || [], i0 = 0; while (i0 < P.length && P[i0] == null) i0++;
          var d0 = D[i0], out = { t: Date.now(), d: P.slice(i0).map(function (v) { return +(+v).toFixed(2); }),
            desde: d0 instanceof Date ? d0.getTime() : null };
          try { localStorage.setItem('el_curva3', JSON.stringify(out)); } catch (e) {}
          ok(out);
        }).catch(function () { ok(null); });
      })();
    });
  }
  // remuestrea a n puntos (interpolación lineal) y suaviza con promedio móvil corto
  function remuestrear(a, n, ven) {
    var out = [];
    for (var i = 0; i < n; i++) {
      var x = i * (a.length - 1) / Math.max(1, n - 1), j = Math.floor(x), f = x - j;
      out.push(a[j] + ((a[j + 1] != null ? a[j + 1] : a[j]) - a[j]) * f);
    }
    if (!ven) return out;
    return out.map(function (v, i) { var s = 0, k = 0; for (var d = -ven; d <= ven; d++) { var y = out[i + d]; if (y != null) { s += y; k++; } } return s / k; });
  }
  var MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  function firma(serie) {
    var el = document.createElement('a'); el.className = 'el-firma'; el.href = '#portfolio';
    var d = serie && serie.desde ? new Date(serie.desde) : null;
    el.innerHTML = '<i></i><span>Cartera Manfredi</span><small>la curva del fondo es real' + (d ? ', desde ' + MES[d.getMonth()] + ' ' + d.getFullYear() : '') + '</small>';
    el.addEventListener('click', function (e) {
      e.preventDefault(); location.hash = '#portfolio';
      setTimeout(function () { if (typeof window.pfShowView === 'function') window.pfShowView('manfredi'); }, 250);
    });
    return el;
  }

  /* campo de cuadraditos que dibuja la curva (versiones a y c)
     Entrada: cada columna se levanta desde abajo, en escalera de izquierda a derecha, y la punta de la
     curva destella al llegar. Después nunca queda quieto: una ola de luz recorre la curva, la trama
     respira en diagonal y chispas sueltas suben despacio.
     El dibujo corre en un hilo aparte (OffscreenCanvas + worker): aunque la página esté ocupada
     armándose (gráficos, noticias, cotizaciones), la animación no se traba. Si el navegador no lo
     permite, el mismo motor corre en la página. Se pausa fuera de pantalla o con la pestaña oculta. */
  function MOTOR(canal) {
    var ctx, W = 0, H = 0, cols = 0, rows = 0, linea = [], chispas = [], t0 = 0, raf = 0, ult = 0, prevT = 0;
    var vivo = false, quieto = false, hover = false, realce = 0, aviso = false, puntas = [];
    var CEL = 6, PASO = 9, ENTRA = 0, FIN = 0;
    var pedir = (typeof requestAnimationFrame === 'function') ? function (f) { return requestAnimationFrame(f); } : function (f) { return setTimeout(function () { f(performance.now()); }, 16); };
    var soltar = (typeof cancelAnimationFrame === 'function') ? cancelAnimationFrame : clearTimeout;
    function ease(x) { return x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3); }
    function chispa(c) { return { c: c == null ? Math.floor(Math.random() * cols) : c, y: 0, v: .25 + Math.random() * .5, f: Math.random() * 6.28, vida: 0, dur: 3 + Math.random() * 4 }; }
    function sembrar() {
      chispas = [];
      for (var i = 0; i < Math.round(cols * .45); i++) { var k = chispa(); k.y = linea[k.c] - Math.random() * linea[k.c]; k.vida = Math.random() * k.dur; chispas.push(k); }
    }
    function pintar(now) {
      if (!cols || !ctx) return;
      var t = quieto ? 99 : (now - t0) / 1000, dt = Math.min(.1, Math.max(0, (now - (prevT || now)) / 1000)); prevT = now;
      ctx.clearRect(0, 0, W, H);
      var ola = ((t - FIN) % 7.5) / 7.5 * (cols + 40) - 20;
      realce += ((hover ? 1 : 0) - realce) * .08;
      ctx.fillStyle = '#e6cf9c';
      for (var c = 0; c < cols; c++) {
        var top = linea[c], x = c * PASO, alto = rows - top;
        var p = ease((t - ENTRA - c * .011) / 1.1);
        if (p <= 0) continue;
        var dOla = (c - ola) / 7, luzOla = t > FIN ? Math.exp(-dOla * dOla) : 0;
        var tope = rows - Math.ceil(alto * p);
        for (var r = Math.max(top + 1, tope); r < rows; r++) {
          if ((r + c) % 2) continue;
          var prof = (r - top) / (alto + 4), a = .085 * (1 - prof);
          if (a < .008) break;
          a *= 1 + .35 * Math.sin(t * .9 - c * .18 + r * .32);
          a += luzOla * .09 * (1 - prof * 1.6) + realce * .05 * (1 - prof);
          if (a <= .006) continue;
          ctx.globalAlpha = Math.min(.4, a); ctx.fillRect(x, r * PASO, CEL, CEL);
        }
        if (p >= .98) {
          var flash = Math.max(0, 1 - (t - (ENTRA + c * .011 + 1.1)) / .7);
          puntas.push(x, top, Math.min(1, .46 + flash * .5 + luzOla * .5 + realce * .35), Math.max(luzOla, flash));
        }
      }
      ctx.fillStyle = '#f4f1ea';
      for (var q = 0; q < puntas.length; q += 4) {
        ctx.globalAlpha = puntas[q + 2]; ctx.fillRect(puntas[q], puntas[q + 1] * PASO, CEL, CEL);
        if (puntas[q + 3] > .3) { ctx.globalAlpha = puntas[q + 3] * .14; ctx.fillRect(puntas[q], (puntas[q + 1] - 1) * PASO, CEL, CEL); }
      }
      puntas.length = 0;
      for (var i = 0; i < chispas.length; i++) {
        var k = chispas[i]; k.vida += dt; k.y -= k.v * dt * 2.2;
        if (k.vida > k.dur || k.y < 0) { chispas[i] = k = chispa(); k.y = linea[k.c] - 1; }
        if (ease((t - ENTRA - k.c * .011) / 1.1) < 1) continue;
        var al = Math.sin(k.vida / k.dur * Math.PI) * .16 * (.6 + .4 * Math.sin(t * 2 + k.f));
        if (al <= .01) continue;
        ctx.globalAlpha = al; ctx.fillRect(k.c * PASO, Math.round(k.y) * PASO, CEL, CEL);
      }
      ctx.globalAlpha = 1;
      if (!aviso && t > FIN) { aviso = true; canal.postMessage({ tipo: 'llego' }); }
    }
    function cuadro(now) {
      if (!vivo) return;
      raf = pedir(cuadro);
      // la entrada va a 60 cuadros por segundo; el movimiento de después alcanza con 30
      if ((now - t0) / 1000 > FIN + .5 && now - ult < 32) return;
      ult = now; pintar(now);
    }
    canal.onmessage = function (e) {
      var m = e.data;
      if (m.canvas) ctx = m.canvas.getContext('2d');
      if (m.tipo === 'tam' || m.tipo === 'ini') {
        W = m.W; H = m.H; cols = m.cols; rows = m.rows; linea = m.linea;
        ctx.canvas.width = Math.round(W * m.dpr); ctx.canvas.height = Math.round(H * m.dpr); ctx.setTransform(m.dpr, 0, 0, m.dpr, 0, 0);
        ENTRA = .1; FIN = ENTRA + cols * .011 + 1.1;
        sembrar();
      }
      if (m.tipo === 'ini') { quieto = m.quieto; if (quieto) { pintar(performance.now()); canal.postMessage({ tipo: 'llego' }); } else { t0 = performance.now(); prevT = 0; } }
      if (m.tipo === 'tam' && (quieto || !vivo)) pintar(performance.now());
      if (m.tipo === 'hover') hover = m.v;
      if (m.tipo === 'sigue' && !quieto && !vivo) { vivo = true; prevT = 0; raf = pedir(cuadro); }
      if (m.tipo === 'pausa') { vivo = false; soltar(raf); }
    };
  }
  function campo(box, serie, band) {
    var cv = document.createElement('canvas'); box.appendChild(cv);
    var punto = document.createElement('span'); punto.className = 'el-punto'; box.appendChild(punto);
    var dpr = Math.min(window.devicePixelRatio || 1, 2), PASO = 9, canal;
    // hilo aparte si se puede; si no, el mismo motor en la página
    try {
      if (!cv.transferControlToOffscreen || !window.Worker) throw 0;
      var url = URL.createObjectURL(new Blob(['(' + MOTOR.toString() + ')(self);'], { type: 'text/javascript' }));
      canal = new Worker(url);
      var off = cv.transferControlToOffscreen();
      canal.postMessage({ tipo: 'canvas', canvas: off }, [off]);
    } catch (e) {
      cv = box.querySelector('canvas'); if (!cv) { cv = document.createElement('canvas'); box.insertBefore(cv, punto); }
      var porLado = { postMessage: function (m) { setTimeout(function () { canal.onmessage && canal.onmessage({ data: m }); }, 0); } };
      canal = { onmessage: null, postMessage: function (m) { setTimeout(function () { porLado.onmessage && porLado.onmessage({ data: m }); }, 0); } };
      MOTOR(porLado); canal.postMessage({ tipo: 'canvas', canvas: cv });
    }
    canal.onmessage = function (e) { if (e.data && e.data.tipo === 'llego') punto.classList.add('on'); };
    function medidas(tipo) {
      var r = box.getBoundingClientRect(), W = r.width, H = r.height; if (!W || !H) return null;
      var cols = Math.ceil(W / PASO), rows = Math.ceil(H / PASO);
      var v = remuestrear(serie.d, cols, 2), lo = Math.min.apply(null, v), hi = Math.max.apply(null, v), rg = (hi - lo) || 1;
      var linea = v.map(function (x) { return Math.round((band[1] - (x - lo) / rg * (band[1] - band[0])) * rows); });
      var lc = cols - 1; punto.style.left = Math.min(lc * PASO + 3, W - 10) + 'px'; punto.style.top = (linea[lc] * PASO + 3) + 'px';
      return { tipo: tipo, W: W, H: H, dpr: dpr, cols: cols, rows: rows, linea: linea, quieto: quieto };
    }
    campo.hover = function (v) { canal.postMessage({ tipo: 'hover', v: v }); };
    // la entrada arranca con la página ya pintada (el hilo aparte la hace fluida aunque la página siga ocupada)
    function arrancar() {
      var m = medidas('ini'); if (!m) return;
      canal.postMessage(m);
      if (!quieto) {
      var enPantalla = true;
      var mover = function () { canal.postMessage({ tipo: (enPantalla && !document.hidden) ? 'sigue' : 'pausa' }); };
      mover();
      if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { enPantalla = es[0].isIntersecting; mover(); }).observe(box);
      document.addEventListener('visibilitychange', mover);
      }
    }
    if (document.readyState === 'complete') setTimeout(arrancar, 60);
    else window.addEventListener('load', function () { setTimeout(arrancar, 60); }, { once: true });
    var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { var n = medidas('tam'); if (n) canal.postMessage(n); }, 150); });
  }

  /* línea de luz (versión b): curva suave, con brillo y área que se apaga */
  function lineaLuz(box, serie) {
    var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('preserveAspectRatio', 'none'); box.appendChild(svg);
    var tag = firma(serie); box.appendChild(tag);
    function dibujar() {
      var r = box.getBoundingClientRect(), W = r.width, H = r.height; if (!W || !H) return;
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      var n = 90, v = remuestrear(serie.d, n, 3), lo = Math.min.apply(null, v), hi = Math.max.apply(null, v), rg = (hi - lo) || 1;
      var pts = v.map(function (x, i) { return [i * W / (n - 1), H * (.9 - (x - lo) / rg * .42)]; });
      var d = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
      for (var i = 0; i < pts.length - 1; i++) { // Catmull-Rom → Bézier
        var p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
        d += 'C' + (p1[0] + (p2[0] - p0[0]) / 6).toFixed(1) + ' ' + (p1[1] + (p2[1] - p0[1]) / 6).toFixed(1) + ',' +
          (p2[0] - (p3[0] - p1[0]) / 6).toFixed(1) + ' ' + (p2[1] - (p3[1] - p1[1]) / 6).toFixed(1) + ',' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1);
      }
      var e = pts[pts.length - 1];
      svg.innerHTML = '<defs><linearGradient id="elLz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#efe6d2" stop-opacity=".16"/><stop offset="1" stop-color="#efe6d2" stop-opacity="0"/></linearGradient>' +
        '<linearGradient id="elLzS" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#efe6d2" stop-opacity="0"/><stop offset=".18" stop-color="#efe6d2" stop-opacity=".9"/><stop offset="1" stop-color="#fff8e8"/></linearGradient></defs>' +
        '<path class="el-lz__a" d="' + d + 'L' + W + ' ' + H + 'L0 ' + H + 'Z" fill="url(#elLz)"/>' +
        '<path class="el-lz__g" d="' + d + '" pathLength="1"/>' +
        '<path class="el-lz__l" d="' + d + '" pathLength="1" stroke="url(#elLzS)"/>' +
        '<circle class="el-lz__p" cx="' + e[0].toFixed(1) + '" cy="' + e[1].toFixed(1) + '" r="4"/>';
      tag.style.left = (W - 4) + 'px'; tag.style.top = e[1] + 'px';
      svg.classList.remove('dibuja'); void svg.getBoundingClientRect(); svg.classList.add('dibuja');
      setTimeout(function () { tag.classList.add('on'); }, quieto ? 0 : 2200);
    }
    dibujar();
    var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(dibujar, 200); });
  }

  function portada() {
    var hero = document.querySelector('.htx-hero');
    if (!hero || hero.querySelector('.el-field')) return;
    var lead = hero.querySelector('.htx-hero__lead');
    var desk = window.matchMedia && matchMedia('(min-width: 1100px)').matches;
    var glow = document.createElement('div'); glow.className = 'el-glow-top'; glow.setAttribute('aria-hidden', 'true');
    hero.insertBefore(glow, hero.firstChild);
    var box = document.createElement('div');
    if (PORTADA === 'c' && desk) { box.className = 'el-curvebox'; if (lead) lead.appendChild(box); }
    else { box.className = 'el-field el-field--' + PORTADA; hero.insertBefore(box, glow.nextSibling); }

    if (PORTADA === 'a' && lead) {
      var bt = document.createElement('a'); bt.className = 'el-mp'; bt.href = '#portfolio';
      bt.innerHTML = '<span class="el-mp__dot" aria-hidden="true"></span><span class="el-mp__t">Manfredi Portfolio</span><i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></i>';
      bt.addEventListener('click', function (e) {
        e.preventDefault(); location.hash = '#portfolio';
        setTimeout(function () { if (typeof window.pfShowView === 'function') window.pfShowView('manfredi'); }, 250);
      });
      bt.addEventListener('pointerenter', function () { if (campo.hover) campo.hover(true); });
      bt.addEventListener('pointerleave', function () { if (campo.hover) campo.hover(false); });
      lead.appendChild(bt);
    }
    if (PORTADA !== 'c') {
      var cue = document.createElement('a'); cue.className = 'el-cue'; cue.href = '#luFront';
      cue.innerHTML = 'Lo último<i></i>';
      cue.addEventListener('click', function (e) {
        var t = document.getElementById('luFront'); if (!t) return;
        e.preventDefault(); window.scrollTo({ top: t.getBoundingClientRect().top + scrollY - 110, behavior: quieto ? 'auto' : 'smooth' });
      });
      if (lead) lead.appendChild(cue);
    }
    serieCartera().then(function (s) {
      if (!s) return; // sin datos: queda el fondo limpio, sin curva inventada
      box.classList.add('con-curva');
      if (PORTADA === 'b' && desk) lineaLuz(box, s); else campo(box, s, PORTADA === 'c' && desk ? [.12, .78] : [.46, .9]);
    });
    if (/[?&]portada=/.test(location.search)) selector();
  }
  // selector para comparar las tres versiones (solo aparece si se entra con ?portada=)
  function selector() {
    var n = document.createElement('nav'); n.className = 'el-sel'; n.setAttribute('aria-label', 'Versiones de la portada');
    n.innerHTML = '<span>Portada</span>' + ['a', 'b', 'c'].map(function (k) {
      var nom = { a: 'A<b> · Editorial</b>', b: 'B<b> · Línea de luz</b>', c: 'C<b> · Dividida</b>' }[k];
      return '<a href="?portada=' + k + '#inicio"' + (k === PORTADA ? ' class="on" aria-current="true"' : '') + '>' + nom + '</a>';
    }).join('');
    document.body.appendChild(n);
  }

  /* ---------------- 3. luz que sigue al mouse ---------------- */
  var LUZ = '.mb-plan, .mt-card, .mt-body, .cal-card, .lu-wa, .pf-view-panel, .as-offer, .as-form, .mf-access, .hp-band, .lu-sec';
  function luz() {
    if (!window.matchMedia || !matchMedia('(hover: hover)').matches) return;
    document.addEventListener('pointermove', function (e) {
      var el = e.target.closest && e.target.closest(LUZ); if (!el) return;
      if (!el.classList.contains('el-luz')) el.classList.add('el-luz');
      var r = el.getBoundingClientRect();
      el.style.setProperty('--mx', (e.clientX - r.left) + 'px'); el.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });
  }

  /* ---------------- 4. despliegues al bajar ---------------- */
  var RV = ['.mbr__head', '.mbr__film', '.mb-plan', '#luFront .lu-sec', '#htxSpx', '.mb-foot, .mbr__foot',
    'footer .footer-grid > *', 'footer [class*="footer-col"]', '.as-offer', '.as-panel', '.as-hold', '.as-bzk__card', '.cal-card'];
  function despliegues() {
    if (quieto || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target; io.unobserve(el);
        el.classList.add('el-in');
        setTimeout(function () { el.classList.remove('el-rv', 'el-rv--film', 'el-in'); el.style.removeProperty('--el-d'); }, 1400 + (parseInt(el.style.getPropertyValue('--el-d')) || 0));
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: .08 });
    var vistos = new Set();
    function armar() {
      RV.forEach(function (sel) {
        var grupo = {};
        document.querySelectorAll(sel).forEach(function (el) {
          if (vistos.has(el)) return; vistos.add(el);
          var r = el.getBoundingClientRect();
          if (!r.width || r.top < innerHeight * .92) return; // lo que ya se ve no se toca
          var p = el.parentNode, n = grupo[p && p.className] = (grupo[p && p.className] || 0) + 1;
          el.classList.add('el-rv'); if (el.classList.contains('mbr__film')) el.classList.add('el-rv--film');
          el.style.setProperty('--el-d', Math.min(n - 1, 4) * 90 + 'ms');
          io.observe(el);
        });
      });
    }
    armar(); setTimeout(armar, 1500); window.addEventListener('hashchange', function () { setTimeout(armar, 400); });
  }


  function iniciar() {
    if (!document.documentElement.classList.contains('ml-on') && innerWidth >= 1100) { /* el menú todavía no se armó */ }
    try { portada(); } catch (e) {}
    try { luz(); } catch (e) {}
    try { despliegues(); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
