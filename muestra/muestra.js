/* La muestra de Manfredi Pro (muestra/index.html).
   Tres pestañas arriba: Warren IA, Informes y Matriz Manfredi. Cada una abre la herramienta REAL del sitio
   en una ventana (iframe del mismo sitio): index.html?demo=warren|matriz (assets/muestra/demo.js) y el
   informe de Microsoft completo (informes/msft.html?muestra). Al costado, los pasos con el texto justo.
   ?tab=warren|informes|matriz elige la pestaña; ?embed la abre dentro del sitio (modal de assets/muestra/muestra.js). */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var Q = new URLSearchParams(location.search);
  var EMBED = Q.has('embed') && window.parent !== window;
  var ANCHO = 1000;                       // por debajo de este ancho la herramienta se achica para entrar entera
  var CEL = function () { return innerWidth <= 900; };
  var frames = {};

  /* ---------- pestañas ---------- */
  var tabs = $$('.mu-tabs [data-tab]'), luz = $('.mu-tabs__luz');
  function moverLuz() {
    var b = $('.mu-tabs [aria-selected="true"]');
    if (!b) return;
    luz.style.width = b.offsetWidth + 'px';
    luz.style.transform = 'translateX(' + b.offsetLeft + 'px)';
  }
  function elegir(t, foco) {
    tabs.forEach(function (b) { var on = b.dataset.tab === t; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; if (on && foco) b.focus(); });
    $$('.mu-panel').forEach(function (p) {
      var on = p.dataset.panel === t;
      if (on && p.hidden) { p.hidden = false; p.classList.remove('entra'); void p.offsetWidth; p.classList.add('entra'); }
      else if (!on) p.hidden = true;
    });
    moverLuz();
    if (t === 'warren') setTimeout(presentar, 450);
    var f = $('[data-frame="' + t + '"]');
    if (f && !f.hasAttribute('data-manual')) cargar(t);
    escalar();
    try { history.replaceState(null, '', location.pathname + '?' + (EMBED ? 'embed&' : '') + 'tab=' + t); } catch (e) {}
  }
  tabs.forEach(function (b, i) {
    b.addEventListener('click', function () { elegir(b.dataset.tab); });
    b.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      var n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      elegir(n.dataset.tab, true);
    });
  });

  /* ---------- ventanas ---------- */
  function cargar(t) {
    if (frames[t]) return frames[t];
    var f = $('[data-frame="' + t + '"]'), v = $('.mu-view', f);
    var ifr = document.createElement('iframe');
    ifr.title = f.dataset.url;
    ifr.src = f.dataset.src;
    ifr.setAttribute('loading', 'eager');
    v.appendChild(ifr);
    frames[t] = ifr;
    escalar();
    ifr.addEventListener('load', function () {
      if (t === 'informes') listo(t);
      else setTimeout(function () { if (!v.classList.contains('lista')) listo(t); }, 9000);   // por si el aviso no llega
    });
    return ifr;
  }
  function listo(t) {
    var ifr = frames[t];
    if (!ifr) return;
    ifr.classList.add('on');
    ifr.parentNode.classList.add('lista');
    if (t === 'warren') wListo = true, wHabilitar();
  }
  function escalar() {
    Object.keys(frames).forEach(function (t) {
      var ifr = frames[t], v = ifr.parentNode, w = v.clientWidth, h = v.clientHeight;
      if (!w) return;
      if (CEL()) { ifr.style.width = w + 'px'; ifr.style.height = h + 'px'; ifr.style.transform = 'none'; return; }
      var s = Math.min(1, w / ANCHO);
      ifr.style.width = (w / s) + 'px';
      ifr.style.height = (h / s) + 'px';
      ifr.style.transform = 'scale(' + s + ')';
    });
  }
  addEventListener('resize', function () { moverLuz(); escalar(); });
  function demo(t) { try { return frames[t].contentWindow.miDemo; } catch (e) { return null; } }

  /* ---------- Warren ---------- */
  // A la izquierda: qué es Warren, escrito letra por letra; Probar; después, lo que va haciendo, en pasado.
  var wSide = $('[data-w-side]'), intro = $('[data-intro]'), hizo = $('[data-hizo]'), hizoL = $('[data-hizo-l]'), hizoT = $('[data-hizo-t]');
  var baja = $('[data-baja]'), bajaT = $('[data-baja-t]');
  var bP = $('[data-accion="preguntar"]'), bOtra = $('[data-accion="otra"]');
  var wEstado = 'inicio', wListo = false, wTipeado = false, vistos = {};
  var PASADO = [
    [/^Armando el plan/i, 'Armó el plan del análisis'],
    [/^Leyendo el informe de Manfredi/i, 'Leyó el informe de Manfredi de NVIDIA'],
    [/^Trayendo precio/i, 'Trajo el precio y las métricas en vivo'],
    [/^Bajando el hist/i, 'Bajó el histórico de precios'],
    [/^Revisando la agenda/i, 'Revisó la agenda de la semana'],
    [/^Leyendo noticias sobre/i, 'Leyó las noticias sobre NVIDIA'],
    [/^Buscando:.*(treasury|tesoro|yield)/i, 'Buscó la tasa del Tesoro a 10 años'],
    [/^Buscando:/i, 'Buscó en la web lo último de la empresa'],
    [/^Cruzando los datos/i, 'Cruzó todos los datos y escribió el análisis']
  ];
  function pasado(l) { for (var i = 0; i < PASADO.length; i++) if (PASADO[i][0].test(l)) return PASADO[i][1]; return null; }
  function tipear(el, txt, vel) {
    return new Promise(function (ok) {
      var i = 0; el.textContent = ''; el.classList.add('tipeando');
      (function letra() {
        el.textContent = txt.slice(0, ++i);
        if (i < txt.length) setTimeout(letra, vel || 14); else { el.classList.remove('tipeando'); ok(); }
      })();
    });
  }
  function wHabilitar() { bP.disabled = !(wListo && wTipeado); }
  function presentar() {
    if (wTipeado || wSide.dataset.tipeo) return;
    wSide.dataset.tipeo = 1;
    var ps = $$('[data-tipeo]', intro), k = 0;
    (function sig() {
      if (k >= ps.length) { wTipeado = true; intro.classList.add('listo'); wHabilitar(); return; }
      var p = ps[k++]; p.parentNode.classList.add('on');
      setTimeout(function () { tipear(p, p.dataset.tipeo).then(function () { setTimeout(sig, 180); }); }, 220);
    })();
  }
  function agregar(txt) {
    if (vistos[txt]) {   // un paso que se repite (cruzar los datos) pasa al final
      var ya = $$('li', hizoL).filter(function (l) { return l.dataset.t === txt; })[0];
      if (ya && ya !== hizoL.lastElementChild) { var p0 = $('li.ahora', hizoL); if (p0) p0.className = 'hecho'; ya.className = 'ahora'; hizoL.appendChild(ya); }
      return;
    }
    vistos[txt] = 1;
    var prev = $('li.ahora', hizoL); if (prev) prev.className = 'hecho';
    var li = document.createElement('li'); li.className = 'ahora'; li.dataset.t = txt;
    li.innerHTML = '<i aria-hidden="true"></i><span></span>';
    hizoL.appendChild(li);
    tipear(li.lastChild, txt, 12);
  }
  bP.addEventListener('click', function () {
    var d = demo('warren');
    if (!d || wEstado !== 'inicio') return;
    wEstado = 'pregunta';
    intro.classList.add('fuera');
    setTimeout(function () { intro.hidden = true; hizo.hidden = false; hizo.classList.add('entra'); agregar('Le preguntaste: «Analizá la acción de NVDA y decime si debo comprarla»'); }, 380);
    d.preguntar();
  });
  bOtra.addEventListener('click', function () {
    var d = demo('warren');
    if (d) d.reiniciar();
    wEstado = 'inicio'; vistos = {}; hizoL.innerHTML = ''; baja.hidden = true; bOtra.hidden = true; hizo.classList.remove('fin');
    hizoT.textContent = 'Warren está trabajando'; hizo.hidden = true; intro.hidden = false; intro.classList.remove('fuera');
  });

  addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || !e.data.miDemo) return;
    var m = e.data;
    if (m.tipo === 'listo') listo(m.miDemo === 'warren' ? 'warren' : 'matriz');
    if (m.miDemo !== 'warren') return;
    if (m.tipo === 'pasos' && wEstado === 'pregunta') {
      var t = pasado(((m.dato || {}).ultimo || '').replace(/\s+/g, ' ').trim());
      if (t) agregar(t);
    }
    if (m.tipo === 'fin' && wEstado === 'pregunta') {
      wEstado = 'fin';
      var prev = $('li.ahora', hizoL); if (prev) prev.className = 'hecho';
      hizo.classList.add('fin');
      hizoT.textContent = 'Listo: así trabajó Warren';
      baja.hidden = false;
      tipear(bajaT, 'Te armó el análisis completo de NVIDIA, con tesis, números, valuación, escenarios y catalizadores.', 12);
      setTimeout(function () { bOtra.hidden = false; }, 900);
    }
  });

  /* ---------- Informes ---------- */
  var tapa = $('[data-tapa]'), indice = $$('[data-ir]');
  indice.forEach(function (b) { b.disabled = true; });
  function abrirInforme() {
    var ifr = cargar('informes');
    tapa.classList.add('fuera');
    var lado = $('.mu-side [data-accion="informe"]'); if (lado) lado.closest('.mu-acts').hidden = true;
    indice.forEach(function (b) { b.disabled = false; });
    return ifr;
  }
  $$('[data-accion="informe"]').forEach(function (b) { b.addEventListener('click', abrirInforme); });
  indice.forEach(function (b) {
    b.addEventListener('click', function () {
      var ifr = frames.informes || abrirInforme();
      indice.forEach(function (x) { x.classList.toggle('on', x === b); });
      var ir = function () {
        try {
          var w = ifr.contentWindow, doc = ifr.contentDocument;
          if (b.dataset.ir === 'top') { w.scrollTo({ top: 0, behavior: 'smooth' }); return; }
          var el = doc.getElementById(b.dataset.ir);
          if (el) w.scrollTo({ top: el.getBoundingClientRect().top + w.scrollY - 24, behavior: 'smooth' });
        } catch (e) {}
      };
      if (ifr.contentDocument && ifr.contentDocument.readyState === 'complete' && ifr.classList.contains('on')) ir(); else ifr.addEventListener('load', function () { setTimeout(ir, 300); }, { once: true });
    });
  });

  /* ---------- Matriz ---------- */
  var pm = $('[data-pasos="matriz"]');
  $$('[data-mz]', pm).forEach(function (b) {
    b.addEventListener('click', function () {
      var d = demo('matriz');
      if (!d) return;
      paso(pm, +b.closest('li').dataset.p);
      d[b.dataset.mz]();
    });
  });

  /* ---------- sumarse / cerrar ---------- */
  var promo = null;
  try { promo = EMBED && parent.MI_PROMO; } catch (e) {}
  if (Date.now() >= Date.parse('2026-12-26T03:00:00Z')) $$('[data-promo]').forEach(function (e) { e.remove(); });
  $$('[data-pagar]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (EMBED) { try { parent.miMuestra.cerrar(); parent.openPaymentModal(); return; } catch (e) {} }
      location.href = '/#membresia';
    });
  });
  if (EMBED) {
    var x = $('[data-cerrar]');
    x.hidden = false;
    x.addEventListener('click', function () { try { parent.miMuestra.cerrar(); } catch (e) {} });
    addEventListener('keydown', function (e) { if (e.key === 'Escape') { try { parent.miMuestra.cerrar(); } catch (er) {} } });
  }

  var t0 = Q.get('tab');
  elegir(/^(warren|informes|matriz)$/.test(t0) ? t0 : 'warren');
  requestAnimationFrame(moverLuz);
  if (document.fonts) document.fonts.ready.then(moverLuz);
})();
