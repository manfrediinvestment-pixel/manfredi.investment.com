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
      var c = JSON.parse(localStorage.getItem('el_curva') || 'null');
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
          try { localStorage.setItem('el_curva', JSON.stringify(out)); } catch (e) {}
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
     respira en diagonal y chispas sueltas suben despacio. Se pausa fuera de pantalla. */
  var realce = 0; // sube cuando el mouse está sobre el botón "Manfredi Portfolio"
  function campo(box, serie, band) {
    var cv = document.createElement('canvas'); box.appendChild(cv);
    var punto = document.createElement('span'); punto.className = 'el-punto'; box.appendChild(punto);
    var ctx = cv.getContext('2d'), W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    var puntas = [], arranco = false;
    var CEL = 6, GAP = 3, PASO = CEL + GAP, cols = 0, rows = 0, linea = [], chispas = [], t0 = performance.now(), vivo = true, raf = 0, r0 = 0;
    function nuevaChispa(c) { return { c: c == null ? Math.floor(Math.random() * cols) : c, y: 0, v: .25 + Math.random() * .5, f: Math.random() * 6.28, vida: 0, dur: 3 + Math.random() * 4 }; }
    function medir() {
      var r = box.getBoundingClientRect(); W = r.width; H = r.height; if (!W || !H) return;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(W / PASO); rows = Math.ceil(H / PASO);
      var v = remuestrear(serie.d, cols, 2), lo = Math.min.apply(null, v), hi = Math.max.apply(null, v), rg = (hi - lo) || 1;
      linea = v.map(function (x) { return Math.round((band[1] - (x - lo) / rg * (band[1] - band[0])) * rows); });
      chispas = []; for (var i = 0; i < Math.round(cols * .45); i++) { var k = nuevaChispa(); k.y = linea[k.c] - Math.random() * linea[k.c]; k.vida = Math.random() * k.dur; chispas.push(k); }
      var lc = cols - 1; punto.style.left = Math.min(lc * PASO + CEL / 2, W - 10) + 'px'; punto.style.top = (linea[lc] * PASO + CEL / 2) + 'px';
    }
    function ease(x) { return x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3); }
    function pintar(now) {
      if (!cols) return;
      var t = quieto ? 99 : (now - t0) / 1000, dt = Math.min(.1, (now - (pintar.u || now)) / 1000); pintar.u = now;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#e6cf9c';
      var ola = ((t - 3.2) % 7.5) / 7.5 * (cols + 40) - 20; // posición de la ola de luz (en columnas)
      realce += ((pintar.hover ? 1 : 0) - realce) * .08;
      for (var c = 0; c < cols; c++) {
        var top = linea[c], x = c * PASO, alto = rows - top;
        var p = ease((t - .15 - c * .011) / 1.1);       // cuánto se levantó esta columna
        if (p <= 0) continue;
        var dOla = (c - ola) / 7, luzOla = t > 3.2 ? Math.exp(-dOla * dOla) : 0;
        var tope = rows - Math.ceil(alto * p);           // hasta dónde llegó desde abajo
        for (var r = Math.max(top + 1, tope); r < rows; r++) {
          if ((r + c) % 2) continue;
          var prof = (r - top) / (alto + 4);
          var a = .085 * (1 - prof);
          if (a < .008) break;
          a *= 1 + .35 * Math.sin(t * .9 - c * .18 + r * .32);        // la trama respira en diagonal
          a += luzOla * .09 * (1 - prof * 1.6) + realce * .05 * (1 - prof);
          if (a <= .006) continue;
          ctx.globalAlpha = Math.min(.4, a); ctx.fillRect(x, r * PASO, CEL, CEL);
        }
        if (p >= .98) {                                   // la punta de la curva: destella al llegar
          var llego = t - (.15 + c * .011 + 1.1), flash = Math.max(0, 1 - llego / .7);
          var al = .46 + flash * .5 + luzOla * .5 + realce * .35;
          puntas.push(x, top, Math.min(1, al), Math.max(luzOla, flash));
        }
      }
      // la curva va arriba de la trama, en blanco cálido
      ctx.fillStyle = '#f4f1ea';
      for (var q = 0; q < puntas.length; q += 4) {
        ctx.globalAlpha = puntas[q + 2]; ctx.fillRect(puntas[q], puntas[q + 1] * PASO, CEL, CEL);
        if (puntas[q + 3] > .3) { ctx.globalAlpha = puntas[q + 3] * .14; ctx.fillRect(puntas[q], (puntas[q + 1] - 1) * PASO, CEL, CEL); }
      }
      puntas.length = 0;
      // chispas: nacen sobre la curva y suben despacio mientras se apagan
      for (var i = 0; i < chispas.length; i++) {
        var k = chispas[i]; k.vida += dt; k.y -= k.v * dt * 2.2;
        if (k.vida > k.dur || k.y < 0) { chispas[i] = k = nuevaChispa(); k.y = linea[k.c] - 1; }
        var pc = ease((t - .15 - k.c * .011) / 1.1); if (pc < 1) continue;
        var vida = k.vida / k.dur, al2 = Math.sin(vida * Math.PI) * .16 * (.6 + .4 * Math.sin(t * 2 + k.f));
        if (al2 <= .01) continue;
        ctx.globalAlpha = al2; ctx.fillRect(k.c * PASO, Math.round(k.y) * PASO, CEL, CEL);
      }
      ctx.globalAlpha = 1;
      if (t > .15 + cols * .011 + 1.1) punto.classList.add('on');
      if (!quieto && vivo) raf = requestAnimationFrame(lento);
    }
    var ult = 0;
    var finEntrada = 0;
    function lento(now) {
      var lim = now < finEntrada ? 0 : 33; // entrada a 60 cuadros por segundo; después alcanza con 30
      if (now - ult < lim) { raf = requestAnimationFrame(lento); return; } ult = now; pintar(now);
    }
    campo.hover = function (v) { pintar.hover = v; };
    medir();
    function arrancar() {
      if (arranco) return; arranco = true;
      t0 = performance.now(); finEntrada = t0 + (.15 + cols * .011 + 1.1 + .8) * 1000; pintar.u = t0;
      raf = requestAnimationFrame(lento);
    }
    if (quieto) pintar(performance.now());
    else {
      // espera a que la página quede quieta: ~0,5 s seguidos sin cuadros largos (y con las letras cargadas);
      // así la entrada nunca compite con el armado de la página. Tope: 3,5 s.
      var listo = function () {
        var inicio = performance.now(), prev = inicio, calmos = 0, letras = false;
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { letras = true; }); else letras = true;
        (function mirar(now) {
          if (arranco) return;
          calmos = (now - prev < 25) ? calmos + 1 : 0; prev = now;
          if ((calmos >= 28 && letras) || now - inicio > 3500) return arrancar();
          requestAnimationFrame(mirar);
        })(inicio);
      };
      if (document.readyState === 'complete') listo(); else window.addEventListener('load', listo, { once: true });
      if ('IntersectionObserver' in window) new IntersectionObserver(function (es) {
        var v = es[0].isIntersecting; if (v && !vivo && arranco) { vivo = true; raf = requestAnimationFrame(lento); } else if (!v) { vivo = false; cancelAnimationFrame(raf); }
      }).observe(box);
      document.addEventListener('visibilitychange', function () { if (document.hidden) { vivo = false; cancelAnimationFrame(raf); } else if (arranco) { vivo = true; raf = requestAnimationFrame(lento); } });
    }
    if (quieto) punto.classList.add('on');
    var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { medir(); if (arranco || quieto) pintar(performance.now()); }, 150); });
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
