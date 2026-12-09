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
  var ANCHO = 1180;                       // ancho al que se dibuja el sitio dentro de la ventana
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
  $$('.mu-frame').forEach(function (f) { $('.mu-url', f).textContent = f.dataset.url; });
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
    if (t === 'warren') $('[data-accion="preguntar"]').disabled = false;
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
  var pw = $('[data-pasos="warren"]'), vivo = $('[data-vivo]', pw), vivo0 = vivo.textContent;
  var bP = $('[data-accion="preguntar"]'), bOtra = $('[data-accion="otra"]'), wEstado = 'inicio';
  function paso(lista, n) {
    lista.setAttribute('data-estado', n);
    $$('li', lista).forEach(function (li) {
      var p = +li.dataset.p;
      li.classList.toggle('hecho', p < n);
      li.classList.toggle('ahora', p === n);
    });
  }
  function btn(b, txt) { $('span', b).textContent = txt; }
  bP.addEventListener('click', function () {
    var d = demo('warren');
    if (!d) return;
    if (wEstado === 'inicio') {
      wEstado = 'pregunta'; bP.disabled = true; btn(bP, 'Warren está trabajando…');
      paso(pw, 1);
      d.preguntar();
    } else if (wEstado === 'fin') {
      d.abrirAnalisis(); paso(pw, 5);
    }
  });
  bOtra.addEventListener('click', function () {
    var d = demo('warren');
    if (d) d.reiniciar();
    wEstado = 'inicio'; pw.removeAttribute('data-estado'); $$('li', pw).forEach(function (li) { li.className = ''; });
    vivo.textContent = vivo0; btn(bP, 'Hacerle la pregunta'); bP.disabled = false; bOtra.hidden = true;
  });

  addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || !e.data.miDemo) return;
    var m = e.data;
    if (m.tipo === 'listo') listo(m.miDemo === 'warren' ? 'warren' : 'matriz');
    if (m.miDemo !== 'warren') return;
    if (m.tipo === 'pasos' && wEstado === 'pregunta') {
      var l = m.dato || {};
      if (l.ultimo) vivo.textContent = l.ultimo.replace(/\s+/g, ' ').trim();
      paso(pw, /escribiendo/i.test(l.ultimo || '') ? 3 : 2);
    }
    if (m.tipo === 'fin') {
      wEstado = 'fin'; vivo.textContent = vivo0;
      paso(pw, 4); bP.disabled = false; btn(bP, 'Leer el análisis completo'); bOtra.hidden = false;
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
