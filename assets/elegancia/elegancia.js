/* ELEGANCIA (feat/rediseno-elegancia) — las terminaciones que se mueven. Va con elegancia.css.
   1. Fondo vivo de la portada: un campo de cuadraditos que dibuja una curva de mercado y titila apenas.
   2. Indicador para bajar debajo de las cifras de la portada.
   3. Luz que sigue al mouse en las tarjetas.
   4. Despliegues al bajar: cada bloque entra de borroso a nítido, una sola vez, y no deja estilos puestos.
   Respeta "menos movimiento" del sistema. Si algo falla, el sitio queda igual que sin este archivo. */
(function () {
  'use strict';
  var quieto = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- 1 + 2. portada ---------------- */
  function portada() {
    var hero = document.querySelector('.htx-hero');
    if (!hero || hero.querySelector('.el-field')) return;
    var glow = document.createElement('div'); glow.className = 'el-glow-top'; glow.setAttribute('aria-hidden', 'true');
    var box = document.createElement('div'); box.className = 'el-field'; box.setAttribute('aria-hidden', 'true');
    var cv = document.createElement('canvas'); box.appendChild(cv);
    hero.insertBefore(box, hero.firstChild); hero.insertBefore(glow, hero.firstChild);

    var cue = document.createElement('a'); cue.className = 'el-cue'; cue.href = '#luFront';
    cue.innerHTML = 'Lo último<i></i>';
    cue.addEventListener('click', function (e) {
      var t = document.getElementById('luFront'); if (!t) return;
      e.preventDefault(); window.scrollTo({ top: t.getBoundingClientRect().top + scrollY - 110, behavior: quieto ? 'auto' : 'smooth' });
    });
    var lead = hero.querySelector('.htx-hero__lead'); if (lead) lead.appendChild(cue);

    var ctx = cv.getContext('2d'), W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    var CEL = 6, GAP = 3, cols = 0, rows = 0, linea = [], chispas = [], t0 = performance.now(), vivo = true, raf = 0;
    // curva de mercado fija (siempre la misma): sube con tropiezos, como un índice en el largo plazo
    function curva(n) {
      var s = 7, out = [], v = .62;
      function rnd() { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }
      for (var i = 0; i < n; i++) {
        v += (rnd() - .54) * .055 - .0045 + Math.sin(i / 9) * .006;
        if (i === Math.floor(n * .58)) v += .09; // una caída
        v = Math.max(.18, Math.min(.86, v));
        out.push(v);
      }
      return out;
    }
    function medir() {
      var r = box.getBoundingClientRect(); W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var paso = CEL + GAP; cols = Math.ceil(W / paso); rows = Math.ceil(H / paso);
      linea = curva(cols).map(function (v) { return Math.round(v * rows); });
      chispas = []; for (var i = 0; i < Math.round(cols * .9); i++) chispas.push({ c: Math.floor(Math.random() * cols), r: Math.floor(Math.random() * rows), f: Math.random() * 6.28, v: .4 + Math.random() * 1.2 });
    }
    function pintar(now) {
      var t = (now - t0) / 1000, paso = CEL + GAP;
      var avance = quieto ? cols : Math.min(cols, Math.floor(cols * Math.min(1, t / 2.4)));
      ctx.clearRect(0, 0, W, H);
      for (var c = 0; c < avance; c++) {
        var top = linea[c], x = c * paso;
        // la línea: dos cuadraditos crema
        ctx.fillStyle = 'rgba(239,230,210,.42)'; ctx.fillRect(x, top * paso, CEL, CEL);
        // el área debajo: se apaga hacia abajo
        for (var r = top + 1; r < rows; r += 1) {
          var a = .07 * (1 - (r - top) / (rows - top + 4));
          if (a < .01) break;
          if ((r + c) % 2) continue; // trama: un cuadradito sí y uno no
          ctx.fillStyle = 'rgba(230,207,156,' + a.toFixed(3) + ')'; ctx.fillRect(x, r * paso, CEL, CEL);
        }
      }
      // chispas: cuadraditos sueltos que titilan arriba de la curva
      for (var i = 0; i < chispas.length; i++) {
        var k = chispas[i]; if (k.c >= avance || k.r >= linea[k.c]) continue;
        var al = quieto ? .05 : (Math.sin(t * k.v + k.f) + 1) * .045;
        ctx.fillStyle = 'rgba(244,241,234,' + al.toFixed(3) + ')'; ctx.fillRect(k.c * paso, k.r * paso, CEL, CEL);
      }
      if (!quieto && vivo) raf = requestAnimationFrame(lento);
    }
    var ult = 0;
    function lento(now) { if (now - ult < 50) { raf = requestAnimationFrame(lento); return; } ult = now; pintar(now); }
    medir(); pintar(performance.now());
    if (!quieto) {
      raf = requestAnimationFrame(lento);
      if ('IntersectionObserver' in window) new IntersectionObserver(function (es) {
        var v = es[0].isIntersecting; if (v && !vivo) { vivo = true; raf = requestAnimationFrame(lento); } else if (!v) { vivo = false; cancelAnimationFrame(raf); }
      }).observe(box);
    }
    var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { medir(); pintar(performance.now()); }, 150); });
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


  /* ---------------- 5. la Cartera Manfredi en la portada (reemplaza las 4 cotizaciones) ----------------
     Solo rendimiento contra el S&P 500, nunca la composición. Usa la misma serie que la sección Portfolio
     (mfBuildPerformanceSeries) y el mismo número oficial (retorno Modified Dietz). */
  var MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  function pct(v, dec) { return (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(dec == null ? 1 : dec).replace('.', ',') + '%'; }
  function cartera() {
    var hero = document.querySelector('.htx-hero'), lead = hero && hero.querySelector('.htx-hero__lead');
    if (!lead || document.getElementById('elCartera')) return;
    var box = document.createElement('section'); box.className = 'el-cartera'; box.id = 'elCartera';
    box.setAttribute('aria-label', 'Rendimiento de la Cartera Manfredi Investment');
    box.innerHTML =
      '<div class="el-c__top">' +
        '<p class="el-c__k"><span class="el-c__dot"></span>Cartera Manfredi Investment · real, con plata propia</p>' +
        '<div class="el-c__tabs" role="tablist" aria-label="Período">' +
          '<button type="button" role="tab" data-w="1m">1 mes</button>' +
          '<button type="button" role="tab" data-w="ytd">En el año</button>' +
          '<button type="button" role="tab" data-w="ini" class="on" aria-selected="true">Desde el inicio</button>' +
        '</div>' +
      '</div>' +
      '<div class="el-c__body">' +
        '<div class="el-c__nums">' +
          '<b class="el-c__big" id="elCBig">—</b>' +
          '<p class="el-c__sub" id="elCSub">Cargando el rendimiento…</p>' +
          '<dl class="el-c__vs">' +
            '<div><dt>S&amp;P 500, mismo período</dt><dd id="elCSpx">—</dd></div>' +
            '<div><dt>Diferencia</dt><dd id="elCDif">—</dd></div>' +
          '</dl>' +
          '<div class="el-c__cta">' +
            '<a href="#portfolio" class="el-c__btn" data-el-mf>Ver la cartera completa<i aria-hidden="true">›</i></a>' +
            '<a href="#portfolio" class="el-c__lnk">Armá y medí la tuya</a>' +
          '</div>' +
        '</div>' +
        '<figure class="el-c__chart" aria-hidden="true"><svg id="elCSvg" preserveAspectRatio="none"></svg>' +
          '<figcaption><span class="el-c__lg el-c__lg--m">Cartera Manfredi</span><span class="el-c__lg el-c__lg--s">S&amp;P 500</span></figcaption></figure>' +
      '</div>';
    lead.appendChild(box);
    box.querySelector('[data-el-mf]').addEventListener('click', function (e) {
      e.preventDefault(); location.hash = '#portfolio';
      setTimeout(function () { if (typeof window.pfShowView === 'function') window.pfShowView('manfredi'); }, 250);
    });
    var tabs = box.querySelectorAll('.el-c__tabs button');
    tabs.forEach(function (b) {
      b.addEventListener('click', function () {
        tabs.forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-selected', on ? 'true' : 'false'); });
        cargar(b.getAttribute('data-w'));
      });
    });

    var memo = {}, visto = false, pedido = 'ini';
    function ventana(k) {
      if (typeof mfGetWindows !== 'function') return null;
      var ws = mfGetWindows(), w = null;
      ws.forEach(function (x) { if (x.key === (k === 'ini' ? '1y' : k)) w = x; });
      if (!w) return null;
      if (k === 'ini') { // desde el inicio: el S&P en el mismo tramo que la cartera
        w = { key: 'ini', portfolioDays: w.portfolioDays, benchDays: w.portfolioDays, granularity: 'month' };
      }
      return w;
    }
    function cargar(k) {
      pedido = k;
      if (memo[k]) return pintar(memo[k], k);
      var w = ventana(k);
      if (!w || typeof mfBuildPerformanceSeries !== 'function') return setTimeout(function () { cargar(k); }, 800);
      mfBuildPerformanceSeries(w.portfolioDays, w.benchDays, w.granularity).then(function (m) {
        if (!m || m.dataUnavailable) { document.getElementById('elCSub').textContent = 'El rendimiento se actualiza en unos minutos.'; return; }
        memo[k] = m; if (pedido === k) pintar(m, k);
      }).catch(function () {});
    }
    function pintar(m, k) {
      var P = m.portfolioPct, S = m.benchPct, D = m.dates || [];
      var i0 = 0; while (i0 < P.length && P[i0] == null) i0++;
      var p = P.slice(i0), sRaw = S.slice(i0), d0 = D[i0], d1 = D[D.length - 1];
      var sBase = sRaw[0] == null ? 0 : sRaw[0];
      var s = sRaw.map(function (v) { return v == null ? null : ((1 + v / 100) / (1 + sBase / 100) - 1) * 100; });
      var mine = isFinite(m.totalReturn) ? m.totalReturn : p[p.length - 1];
      var spx = s[s.length - 1];
      contar(document.getElementById('elCBig'), mine);
      var desde = d0 instanceof Date ? (d0.getDate() + ' de ' + MESES[d0.getMonth()] + (k === 'ini' ? ' de ' + d0.getFullYear() : '')) : '';
      document.getElementById('elCSub').textContent = 'desde el ' + desde + ', en dólares, con compras reales';
      document.getElementById('elCSpx').textContent = isFinite(spx) ? pct(spx) : '—';
      var dif = mine - spx;
      var dd = document.getElementById('elCDif');
      dd.textContent = isFinite(dif) ? (dif >= 0 ? '+' : '−') + Math.abs(dif).toFixed(1).replace('.', ',') + ' pp' : '—';
      dd.className = dif >= 0 ? 'up' : 'dn';
      grafico(p, s);
    }
    function contar(el, v) {
      if (!isFinite(v)) { el.textContent = '—'; return; }
      if (quieto) { el.textContent = pct(v); return; }
      var t0 = performance.now(), dur = 1300;
      (function paso(now) {
        var x = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - x, 4);
        el.textContent = pct(v * e); if (x < 1) requestAnimationFrame(paso);
      })(t0);
    }
    function suave(a, n) { // ~n puntos: promedio por tramo, así la curva se lee y no serrucha
      if (a.length <= n) return a;
      var out = [], k = a.length / n;
      for (var i = 0; i < n; i++) {
        var sl = a.slice(Math.floor(i * k), Math.max(Math.floor(i * k) + 1, Math.floor((i + 1) * k))).filter(function (v) { return v != null; });
        out.push(sl.length ? sl.reduce(function (x, y) { return x + y; }, 0) / sl.length : null);
      }
      out[out.length - 1] = a[a.length - 1];
      return out;
    }
    function grafico(p, s) {
      p = suave(p, 48); s = suave(s, 48);
      var svg = document.getElementById('elCSvg'), W = 1000, H = 320, pad = 10;
      var all = p.concat(s).filter(function (v) { return v != null && isFinite(v); });
      var lo = Math.min.apply(null, all.concat([0])), hi = Math.max.apply(null, all.concat([0]));
      var rg = (hi - lo) || 1; lo -= rg * .08; hi += rg * .08;
      function X(i, n) { return pad + i * (W - 2 * pad) / Math.max(1, n - 1); }
      function Y(v) { return H - pad - (v - lo) / (hi - lo) * (H - 2 * pad); }
      function path(a) { var d = '', n = a.length; a.forEach(function (v, i) { if (v == null) return; d += (d ? 'L' : 'M') + X(i, n).toFixed(1) + ' ' + Y(v).toFixed(1); }); return d; }
      var dp = path(p), ds = path(s), n = p.length;
      var area = dp + 'L' + X(n - 1, n).toFixed(1) + ' ' + (H - pad) + 'L' + X(0, n).toFixed(1) + ' ' + (H - pad) + 'Z';
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      svg.innerHTML =
        '<defs><linearGradient id="elCg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#efe6d2" stop-opacity=".22"/><stop offset="1" stop-color="#efe6d2" stop-opacity="0"/></linearGradient></defs>' +
        '<line x1="0" x2="' + W + '" y1="' + Y(0).toFixed(1) + '" y2="' + Y(0).toFixed(1) + '" class="el-c__zero"/>' +
        '<path d="' + area + '" fill="url(#elCg)" class="el-c__area"/>' +
        '<path d="' + ds + '" class="el-c__ls" pathLength="1"/>' +
        '<path d="' + dp + '" class="el-c__lm" pathLength="1"/>' +
        '<circle cx="' + X(n - 1, n).toFixed(1) + '" cy="' + Y(p[n - 1]).toFixed(1) + '" r="5" class="el-c__pt"/>';
      svg.classList.remove('dibuja'); void svg.getBoundingClientRect(); svg.classList.add('dibuja');
    }
    // se pide cuando la portada está a la vista (no frena la carga)
    function arrancar() { if (visto) return; visto = true; cargar('ini'); }
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); setTimeout(arrancar, 300); } });
      io.observe(box);
    } else setTimeout(arrancar, 1500);
  }

  function iniciar() {
    if (!document.documentElement.classList.contains('ml-on') && innerWidth >= 1100) { /* el menú todavía no se armó */ }
    try { portada(); } catch (e) {}
    try { cartera(); } catch (e) {}
    try { luz(); } catch (e) {}
    try { despliegues(); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
