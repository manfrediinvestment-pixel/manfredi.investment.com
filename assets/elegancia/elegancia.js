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

  function iniciar() {
    if (!document.documentElement.classList.contains('ml-on') && innerWidth >= 1100) { /* el menú todavía no se armó */ }
    try { portada(); } catch (e) {}
    try { luz(); } catch (e) {}
    try { despliegues(); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
