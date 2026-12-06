/* Números que ruedan (feat/numeros-y-buscador).
   Idea tomada de "Number Flow" (Maxwell Barvian, MIT) vista en 21st.dev, rehecha en JS puro:
   cuando un precio cambia, solo los dígitos que cambiaron giran como un rodillo hasta el valor nuevo
   (hacia arriba si sube, hacia abajo si baja) y se tiñen un instante de verde o rojo.
   No toca ninguna función del sitio: mira el DOM, recuerda el último texto de cada precio y, cuando
   el sitio lo reemplaza por otro, anima la diferencia. El textContent final queda idéntico al que
   puso el sitio (las columnas de dígitos son ::after), así que nada de lo que lee esos textos se rompe.
   Se apaga sacando una línea del index. Respeta "reducir movimiento". */
(function () {
  'use strict';
  if (window.__miNumeros) return; window.__miNumeros = true;

  var SEL = [
    '.mr-price', '.mr-chg .mt-chip',          // tabla de Mercados
    '.t-price', '.t-change',                  // cinta de precios
    '.mt-card > b', '.mt-card .mt-c-pill',    // tarjetas destacadas
    '.mt-d-px > b', '.mt-d-hoy',              // panel del activo elegido
    '.lu-q em',                               // home: % del día (el valor grande ya cuenta solo, lo-ultimo.js)
    '[id^="htx-"][id$="-price"]', '[id^="htx-"][id$="-chg"]' // home
  ].join(',');
  var DUR = 900;
  var quieto = window.matchMedia('(prefers-reduced-motion: reduce)');
  var ultimo = new Map();      // clave -> último texto visto
  var pend = false;

  function clave(el) {
    var ancla = el.closest('[data-symbol]');
    var id = ancla ? 's:' + ancla.getAttribute('data-symbol') + ':' + (ancla.getAttribute('data-category') || '') : '';
    if (!id) { var c = el.closest('[id]'); id = c ? '#' + c.id : 'body'; ancla = c || document.body; }
    // si hay varios iguales dentro del mismo ancla (cinta duplicada, tarjetas), el orden los distingue
    var hermanos = ancla.querySelectorAll('.' + (el.classList[0] || 'x'));
    var i = Array.prototype.indexOf.call(hermanos, el);
    var etiqueta = '';
    var item = el.closest('.ticker-item, .mt-card');
    // el rótulo del ítem ("BITCOIN", "Oro") sin sus números, que también cambian
    if (item) etiqueta = (item.firstElementChild && item.firstElementChild !== el ? item.firstElementChild.textContent : '').replace(/[\d.,%+−\-]/g, '').trim();
    // rótulo + posición: la cinta repite cada ítem dos veces (loop) y cada copia tiene que tener su propia clave,
    // si no se pisan entre sí y animan sin parar
    return id + '|' + (el.classList[0] || el.tagName) + '|' + etiqueta + '#' + i;
  }
  function soloTexto(el) {
    for (var n = el.firstChild; n; n = n.nextSibling) if (n.nodeType !== 3) return el.querySelector('.nf-d, .nf-in') ? 'nf' : false;
    return true;
  }
  function esDigito(ch) { return ch >= '0' && ch <= '9'; }

  // primera posición (alineando a la derecha) donde cambia un dígito: decide si subió o bajó
  function sentido(a, b) {
    if (a.replace(/\D/g, '').length !== b.replace(/\D/g, '').length) return b.replace(/\D/g, '').length > a.replace(/\D/g, '').length ? 1 : -1;
    var da = a.replace(/\D/g, ''), db = b.replace(/\D/g, '');
    var neg = /[−-]/.test(b.charAt(0)) || /^[^\d]*[−-]/.test(b);
    for (var i = 0; i < db.length; i++) if (da[i] !== db[i]) return (db[i] > da[i] ? 1 : -1) * (neg ? -1 : 1);
    return 0;
  }

  function animar(el, antes, ahora) {
    var dir = sentido(antes, ahora);
    var col = getComputedStyle(el).color;
    var frag = document.createDocumentFragment();
    var off = antes.length - ahora.length;
    var buf = '';
    function volcar() { if (buf) { frag.appendChild(document.createTextNode(buf)); buf = ''; } }
    for (var i = 0; i < ahora.length; i++) {
      var ch = ahora[i], prev = antes[i + off];
      if (esDigito(ch) && prev !== ch) {
        volcar();
        var s = document.createElement('span');
        s.textContent = ch;
        if (esDigito(prev)) {
          s.className = 'nf-d ' + (dir >= 0 ? 'nf-up' : 'nf-dn');
          s.style.setProperty('--f', prev); s.style.setProperty('--t', ch);
        } else {
          s.className = 'nf-in ' + (dir >= 0 ? 'nf-up' : 'nf-dn');
        }
        frag.appendChild(s);
      } else buf += ch;
    }
    volcar();
    el.style.setProperty('--nf-c', col);
    el.textContent = '';
    el.appendChild(frag);
    void el.offsetWidth;                       // arranca desde el dígito viejo
    el.classList.add('nf-go');
    clearTimeout(el._nfT);
    el._nfT = setTimeout(function () {
      el.classList.remove('nf-go');
      if (el.textContent === ahora && el.querySelector('.nf-d, .nf-in')) el.textContent = ahora;
    }, DUR + 60);
  }

  function revisar() {
    pend = false;
    var els = document.querySelectorAll(SEL);
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var st = soloTexto(el); if (!st) continue;
      var txt = el.textContent;
      var k = clave(el);
      var prev = ultimo.get(k);
      ultimo.set(k, txt);
      if (st === 'nf' || prev == null || prev === txt) continue;
      if (!/\d/.test(prev) || !/\d/.test(txt) || txt.length > 24) continue;
      if (quieto.matches || document.hidden || !el.offsetParent) continue;
      animar(el, prev, txt);
    }
  }
  function pedir() { if (!pend) { pend = true; requestAnimationFrame(revisar); } }

  function arrancar() {
    revisar();
    new MutationObserver(pedir).observe(document.body, { childList: true, subtree: true, characterData: true });
    // ?numeros=demo (solo para revisar en un host): mueve algunos precios visibles cada 2,5 s
    if (/[?&]numeros=demo\b/.test(location.search)) setInterval(demo, 2500);
  }

  function demo() {
    var els = Array.prototype.filter.call(document.querySelectorAll(SEL), function (e) { return e.offsetParent && soloTexto(e) === true && /\d/.test(e.textContent); });
    els.sort(function () { return Math.random() - .5; }).slice(0, 6).forEach(function (el) {
      el.textContent = el.textContent.replace(/(\d)([^\d]*)(\d)([^\d]*)$/, function (m, a, s1, b, s2) {
        var n = (parseInt(a + b, 10) + (Math.random() < .5 ? -7 : 13) + 100) % 100;
        var t = (n < 10 ? '0' : '') + n;
        return t[0] + s1 + t[1] + s2;
      });
    });
  }

  if (document.readyState !== 'loading') arrancar(); else document.addEventListener('DOMContentLoaded', arrancar);
})();
