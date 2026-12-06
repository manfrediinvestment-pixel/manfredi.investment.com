/* DESAZUL (feat/rediseno-elegancia) — saca el azul de TODO el sitio, sin tocar sección por sección.
   El sitio nació azul marino (#0A0F1E, #0b1526, rgba(214,226,244,…)); el sistema nuevo es negro tinta,
   blanco cálido y champagne. Este archivo:
     1. recorre todas las hojas de estilo y, regla por regla, reescribe cualquier color azul:
        azules oscuros → negro tinta (misma luminosidad), azules claros/vivos → champagne o crema;
     2. hace lo mismo con los colores puestos en línea (style="…") y con fill/stroke de los SVG;
     3. intercepta los colores de TODOS los gráficos en canvas (Chart.js, lightweight-charts y los
        dibujados a mano), así que ningún gráfico vuelve a salir azul.
   Va en el <head>, sin defer, antes que las librerías de gráficos. Se apaga sacando una línea.
   No toca fotos, logos ni el video (no son colores de CSS). */
(function () {
  'use strict';
  var VER = 'dz4', KEY = 'el_desazul';
  var cache = new Map();

  /* ---------------- el conversor de un color ---------------- */
  function hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, h = 0, s = 0, d = mx - mn;
    if (d) {
      s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
      h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? ((b - r) / d + 2) : ((r - g) / d + 4);
      h *= 60;
    }
    return [h, s, l, d * 255];
  }
  function cl(v) { return Math.max(0, Math.min(255, Math.round(v))); }
  // devuelve null si el color no es azul (queda igual)
  function nuevo(r, g, b, a) {
    var H = hsl(r, g, b), h = H[0], s = H[1], l = H[2], d = H[3];
    if (!(h >= 178 && h <= 268) || s < .16 || d < 14) return null;
    var v = .3 * r + .59 * g + .11 * b; // luminosidad percibida
    var R, G, B;
    if (l < .32) {            // azul oscuro (fondos, tarjetas): negro tinta, apenas cálido
      R = v + 1.5; G = v + .5; B = v - 1.5;
    } else if (l > .82 && s < .7) { // celeste muy claro (fondos claros, textos muy claros): crema
      R = v + 6; G = v + 1; B = v - 14;
    } else {                  // azul vivo o claro (acentos, links, líneas de gráficos): champagne
      var f = Math.max(.55, Math.min(1.08, v / 175));
      R = 230 * f; G = 207 * f; B = 156 * f;
    }
    var out = [cl(R), cl(G), cl(B)];
    return a == null || a >= 1 ? 'rgb(' + out.join(', ') + ')' : 'rgba(' + out.join(', ') + ', ' + (+a.toFixed(3)) + ')';
  }
  function hex2(hx) {
    hx = hx.slice(1);
    if (hx.length <= 4) hx = hx.split('').map(function (c) { return c + c; }).join('');
    var r = parseInt(hx.slice(0, 2), 16), g = parseInt(hx.slice(2, 4), 16), b = parseInt(hx.slice(4, 6), 16);
    var a = hx.length === 8 ? parseInt(hx.slice(6, 8), 16) / 255 : null;
    return nuevo(r, g, b, a);
  }
  var RX = /(?<![\w(&-])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])|rgba?\(\s*[\d.]+%?\s*[, ]\s*[\d.]+%?\s*[, ]\s*[\d.]+%?\s*(?:[,/]\s*[\d.]+%?\s*)?\)/g;
  function rgbFn(t) {
    var n = t.match(/[\d.]+%?/g); if (!n || n.length < 3) return null;
    var p = n.map(function (x, i) { var f = parseFloat(x); return /%$/.test(x) ? (i < 3 ? f * 2.55 : f / 100) : f; });
    return nuevo(p[0], p[1], p[2], p.length > 3 ? p[3] : null);
  }
  // reescribe todos los colores azules de un valor de CSS; devuelve null si no cambió nada
  function valor(v) {
    if (!v || typeof v !== 'string') return null;
    if (cache.has(v)) return cache.get(v);
    var cambio = false;
    var out = v.replace(RX, function (m) {
      var n = m[0] === '#' ? hex2(m) : rgbFn(m);
      if (n) { cambio = true; return n; }
      return m;
    });
    var res = cambio ? out : null;
    if (cache.size < 4000) cache.set(v, res);
    return res;
  }
  // variables guardadas como tres números ("127, 176, 255") que después se usan en rgba(var(--c), .3)
  var TRI = /^\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*$/;
  function tripleta(v) {
    var m = TRI.exec(v || ''); if (!m) return null;
    var n = nuevo(+m[1], +m[2], +m[3], null); if (!n) return null;
    return n.replace(/^rgba?\(|\)$/g, '').split(',').slice(0, 3).map(function (x) { return x.trim(); }).join(', ');
  }
  function enLinea(st) { // style="…" completo: colores + variables de tres números
    var out = valor(st) || st, cambio = out !== st;
    out = out.replace(/(--[\w-]+\s*:\s*)([\d\s,]+?)(?=\s*(;|$))/g, function (m0, a, b) { var t = tripleta(b); if (t) { cambio = true; return a + t; } return m0; });
    return cambio ? out : null;
  }
  window.elDesazul = valor;

  /* ---------------- 3. gráficos en canvas: todo color que se pinta pasa por acá ---------------- */
  try {
    var C2 = CanvasRenderingContext2D.prototype;
    ['fillStyle', 'strokeStyle', 'shadowColor'].forEach(function (p) {
      var d = Object.getOwnPropertyDescriptor(C2, p); if (!d || !d.set) return;
      Object.defineProperty(C2, p, { configurable: true, enumerable: d.enumerable, get: d.get,
        set: function (x) { if (typeof x === 'string') { var n = valor(x); if (n) x = n; } d.set.call(this, x); } });
    });
    var stop = CanvasGradient.prototype.addColorStop;
    CanvasGradient.prototype.addColorStop = function (o, c) { var n = typeof c === 'string' ? valor(c) : null; return stop.call(this, o, n || c); };
  } catch (e) {}

  /* ---------------- 1. hojas de estilo ---------------- */
  var SKIP_SEL = /data-tema/; // modo claro lo maneja tema.js
  function reglas(list, out) {
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      if (r.cssRules && (r.media || r.conditionText)) { // @media / @supports
        var dentro = []; reglas(r.cssRules, dentro);
        if (dentro.length) out.push((r.media ? '@media ' + r.media.mediaText : '@supports ' + r.conditionText) + '{' + dentro.join('') + '}');
        continue;
      }
      if (!r.style || !r.selectorText || SKIP_SEL.test(r.selectorText)) continue;
      var st = r.style, decl = '';
      for (var j = 0; j < st.length; j++) {
        var p = st[j];
        if (!/color|background|shadow|fill|stroke|border|outline|^--/.test(p)) continue;
        var raw = st.getPropertyValue(p);
        var n = valor(raw) || (p.indexOf('--') === 0 ? tripleta(raw) : null);
        if (n) decl += p + ':' + n + (st.getPropertyPriority(p) ? ' !important' : '') + ';';
      }
      if (decl) out.push(r.selectorText + '{' + decl + '}');
    }
  }
  function firma() {
    var f = VER;
    for (var i = 0; i < document.styleSheets.length; i++) {
      var s = document.styleSheets[i];
      if (s.ownerNode && s.ownerNode.id === 'elDesazul') continue;
      f += '|' + (s.href ? s.href.replace(/^.*\/\/[^/]+/, '') : 'i' + (s.ownerNode && s.ownerNode.textContent.length));
    }
    return f;
  }
  function hoja(css) {
    var el = document.getElementById('elDesazul');
    if (!el) { el = document.createElement('style'); el.id = 'elDesazul'; }
    el.textContent = css;
    (document.body || document.head).appendChild(el); // siempre última
  }
  function generar() {
    var f = firma(), out = [];
    for (var i = 0; i < document.styleSheets.length; i++) {
      var s = document.styleSheets[i];
      if (s.ownerNode && (s.ownerNode.id === 'elDesazul' || /^(temaClaro|temaCache)$/.test(s.ownerNode.id))) continue;
      var rs; try { rs = s.cssRules; } catch (e) { continue; } // hojas de otro dominio (fuentes)
      if (rs) reglas(rs, out);
    }
    var css = out.join('\n');
    hoja(css);
    try { localStorage.setItem(KEY, JSON.stringify({ f: f, css: css })); } catch (e) {}
  }
  // del guardado: se aplica enseguida (sin parpadeo azul); después se confirma con la firma real
  try {
    var g = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (g && g.css && g.f && g.f.indexOf(VER) === 0) { hoja(g.css); window.__elDzF = g.f; }
  } catch (e) {}

  /* ---------------- 2. colores en línea y SVG ---------------- */
  var ATR = ['fill', 'stroke', 'stop-color', 'color'];
  function nodo(el) {
    if (el.nodeType !== 1) return;
    if (el.closest && el.closest('[data-tema-fijo]')) return;
    var s = el.getAttribute('style');
    if (s) { var n = enLinea(s); if (n) el.setAttribute('style', n); }
    for (var i = 0; i < ATR.length; i++) {
      var a = el.getAttribute(ATR[i]); if (!a) continue;
      var m = valor(a); if (m) el.setAttribute(ATR[i], m);
    }
  }
  function arbol(root) {
    if (root.nodeType !== 1) return;
    nodo(root);
    var l = root.querySelectorAll('[style], [fill], [stroke], [stop-color]');
    for (var i = 0; i < l.length; i++) nodo(l[i]);
  }
  var pendientes = [], prog = false;
  function vaciar() {
    prog = false; var l = pendientes; pendientes = [];
    for (var i = 0; i < l.length; i++) arbol(l[i]);
  }
  function observar() {
    arbol(document.body);
    new MutationObserver(function (ms) {
      var nuevaHoja = false;
      for (var i = 0; i < ms.length; i++) {
        var ad = ms[i].addedNodes;
        for (var j = 0; j < ad.length; j++) {
          var n = ad[j]; if (n.nodeType !== 1) continue;
          if ((n.tagName === 'STYLE' && n.id !== 'elDesazul' && !/^(temaClaro|temaCache)$/.test(n.id)) || (n.tagName === 'LINK' && n.rel === 'stylesheet')) nuevaHoja = true;
          else pendientes.push(n);
        }
      }
      if (pendientes.length && !prog) { prog = true; (window.requestAnimationFrame || setTimeout)(vaciar); }
      if (nuevaHoja) { clearTimeout(observar.t); observar.t = setTimeout(function () { generar(); }, 300); }
    }).observe(document.documentElement, { childList: true, subtree: true });
  }

  function listo() {
    if (!window.__elDzF) { generar(); window.__elDzF = firma(); } else hoja(document.getElementById('elDesazul').textContent);
    observar();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', listo); else listo();
  // las hojas con <link> terminan de cargar después: se rehace una vez con todo cargado
  window.addEventListener('load', function () {
    // solo si cambió alguna hoja desde la última vez (si no, la guardada ya está bien y no se traba nada)
    setTimeout(function () { if (window.__elDzF !== firma()) { (window.requestIdleCallback || setTimeout)(function () { generar(); window.__elDzF = firma(); }, 4000); } }, 3500);
  });
})();
