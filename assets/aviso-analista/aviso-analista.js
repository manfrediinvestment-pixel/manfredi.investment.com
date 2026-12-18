/* Aviso "Nuevo análisis" al pie del menú lateral.
   - Toma el último análisis de un analista invitado (window.AnUltimo, lo arma assets/analistas/analistas.js
     al cargar, con su hora exacta de publicación) y lo muestra durante 12 h desde que se publicó.
   - Tapa del informe + título, y abajo la foto del analista con nombre y cargo. Puntito verde en "Analistas" (si ahí no están las caras de los autores).
   - La ✕ lo cierra para siempre en ese navegador; abrirlo también (ya lo leyó). Se guarda el id en localStorage.
   - Si el menú no entra entero, la tarjeta pasa a una versión más baja (misma info) y, si tampoco entra, a una línea: nunca tapa Asesoría. */
(function () {
  var DURA = 12 * 36e5, KEY = 'mi-aviso-analista';
  var el = null, actual = null, reloj = 0;
  var FL = '<svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h8M7.5 3.5L11 7l-3.5 3.5"/></svg>';
  var X = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7"/></svg>';
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function visto(id) { try { return localStorage.getItem(KEY) === id; } catch (e) { return false; } }
  function marcar(id) { try { localStorage.setItem(KEY, id); } catch (e) {} }
  function hace(t) {
    var m = Math.max(1, Math.round((Date.now() - t) / 6e4));
    return m < 60 ? 'hace ' + m + ' min' : 'hace ' + Math.floor(m / 60) + ' h';
  }

  function punto(on) {
    var b = document.querySelector('.ml-side [data-ml-go="analisis"]'); if (!b) return;
    var gh = b.closest('.ml-gh') || b.parentNode, d = gh.querySelector('.av-menu-dot');
    if (gh.querySelector('.ml-caras')) on = false; // ya muestra las caras de los autores
    if (on && !d) { d = document.createElement('i'); d.className = 'av-menu-dot'; d.setAttribute('aria-hidden', 'true'); gh.appendChild(d); }
    if (!on && d) d.remove();
  }
  function ajustar() {
    var l = document.querySelector('.ml-side .ml-list'); if (!el || !l) return;
    var sobra = function () { return l.scrollHeight > l.clientHeight + 1; };
    el.classList.remove('media', 'compacta');
    if (sobra()) el.classList.add('media');
    if (sobra()) { el.classList.remove('media'); el.classList.add('compacta'); }
  }
  function sacar() {
    clearInterval(reloj); punto(false);
    if (el) { el.remove(); el = null; }
  }
  function pintar() {
    var u = window.AnUltimo, foot = document.querySelector('.ml-side .ml-foot');
    if (u && !foot) { if ((pintar.n = (pintar.n || 0) + 1) < 20) setTimeout(pintar, 500); return; }
    if (!u || !u.t || Date.now() - u.t > DURA || visto(u.id)) { sacar(); return; }
    if (el && actual === u.id) return;
    sacar(); actual = u.id;
    var a = u.autor || {};
    var ava = a.foto ? '<img class="av-ava" src="' + esc(a.foto) + '" alt="" loading="lazy">' : '<span class="av-ava" style="--c:' + esc(a.color || '#e6cf9c') + '">' + esc(a.ini || '') + '</span>';
    el = document.createElement('a');
    el.className = 'av-side'; el.href = '#analisis';
    el.setAttribute('aria-label', 'Nuevo análisis de ' + (a.nombre || '') + ': ' + (u.titulo || ''));
    el.innerHTML = '<span class="av-side__top">' + (u.tapa ? '<img class="av-tapa" src="' + esc(u.tapa) + '" alt="" loading="lazy">' : '') +
      '<span class="av-side__info"><span class="av-side__hd"><span class="av-k">Nuevo análisis</span><em>' + hace(u.t) + '</em></span>' +
      '<span class="av-side__t">' + esc(u.titulo) + '</span></span></span>' +
      '<span class="av-side__who"><span class="av-ring">' + ava + '</span><span><b>' + esc(a.nombre) + '</b><small>' + esc(a.rol) + '</small></span><span class="av-go">' + FL + '</span></span>' +
      '<button type="button" class="av-x" aria-label="Cerrar aviso">' + X + '</button>';
    el.addEventListener('click', function (e) {
      e.preventDefault();
      marcar(u.id);
      if (e.target.closest('.av-x')) { el.style.transition = 'opacity .25s'; el.style.opacity = '0'; setTimeout(sacar, 250); return; }
      sacar();
      if (typeof window.AnAbrir === 'function') window.AnAbrir(u.id); else location.hash = 'analisis';
    });
    foot.parentNode.insertBefore(el, foot);
    punto(true);
    requestAnimationFrame(ajustar);
    // cada minuto: el "hace X" al día, y a las 12 h se va sola
    reloj = setInterval(function () {
      if (Date.now() - u.t > DURA) { sacar(); return; }
      var em = el && el.querySelector('.av-side__hd em'); if (em) em.textContent = hace(u.t);
    }, 6e4);
  }

  window.addEventListener('an:listo', function () { setTimeout(pintar, 0); });
  if (window.AnUltimo) setTimeout(pintar, 0);
  window.addEventListener('resize', function () { if (el) ajustar(); });
  document.addEventListener('click', function (e) { if (el && e.target.closest('.ml-side .ml-gh, .ml-side .ml-col')) setTimeout(ajustar, 380); });
  // el menú se redibuja solo (cambio de sección): volver a poner el puntito
  var obs = new MutationObserver(function () { if (el) punto(true); });
  function mirar() { var l = document.querySelector('.ml-side .ml-list'); if (l) obs.observe(l, { childList: true }); else setTimeout(mirar, 500); }
  mirar();
})();
