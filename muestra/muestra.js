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
  var ANCHO = 1000, ANCHOS = { matriz: 1120 };   // la Matriz necesita más de 1100 para abrir el análisis al costado                       // por debajo de este ancho la herramienta se achica para entrar entera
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
    if (t === 'warren') setTimeout(W.presentar, 450);
    if (t === 'informes') setTimeout(I.presentar, 450);
    if (t === 'matriz') setTimeout(M.presentar, 450);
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
      setTimeout(function () { if (!v.classList.contains('lista')) listo(t); }, 9000);   // por si el aviso no llega
      if (t === 'informes' && informeAbierto()) { listo(t); if (I.estado === 'andando') setTimeout(recorrer, 600); }
    });
    return ifr;
  }
  function listo(t) {
    var ifr = frames[t];
    if (!ifr) return;
    ifr.classList.add('on');
    ifr.parentNode.classList.add('lista');
    if (t === 'warren') { W.listo = true; W.habilitar(); }
    if (t === 'informes') { I.listo = true; I.habilitar(); }
    if (t === 'matriz') { M.listo = true; M.habilitar(); }
  }
  function escalar() {
    Object.keys(frames).forEach(function (t) {
      var ifr = frames[t], v = ifr.parentNode, w = v.clientWidth, h = v.clientHeight;
      if (!w) return;
      if (CEL()) { ifr.style.width = w + 'px'; ifr.style.height = h + 'px'; ifr.style.transform = 'none'; return; }
      var s = Math.min(1, w / (ANCHOS[t] || ANCHO));
      ifr.style.width = (w / s) + 'px';
      ifr.style.height = (h / s) + 'px';
      ifr.style.transform = 'scale(' + s + ')';
    });
  }
  addEventListener('resize', function () { moverLuz(); escalar(); });
  function demo(t) { try { return frames[t].contentWindow.miDemo; } catch (e) { return null; } }

  /* ---------- relato de la izquierda (Warren e Informes) ---------- */
  // Qué es / qué hace / qué logra, escrito letra por letra; Probar; después, lo que va pasando; al final, "bajá".
  function tipear(el, txt, vel) {
    return new Promise(function (ok) {
      var i = 0; el.textContent = ''; el.classList.add('tipeando');
      (function letra() {
        el.textContent = txt.slice(0, ++i);
        if (i < txt.length) setTimeout(letra, vel || 14); else { el.classList.remove('tipeando'); ok(); }
      })();
    });
  }
  function Relato(side, titulo) {
    var r = {
      intro: $('[data-intro]', side), hizo: $('[data-hizo]', side), l: $('[data-hizo-l]', side), t: $('[data-hizo-t]', side),
      baja: $('[data-baja]', side), bajaT: $('[data-baja-t]', side), probar: $('.mu-btn--probar', side), otra: $('[data-accion="otra"]', side),
      listo: false, tipeado: false, estado: 'inicio', vistos: {}
    };
    r.habilitar = function () { r.probar.disabled = !(r.listo && r.tipeado); };
    r.presentar = function () {
      if (r.tipeado || side.dataset.tipeo) return;
      side.dataset.tipeo = 1;
      var ps = $$('[data-tipeo]', r.intro), k = 0;
      (function sig() {
        if (k >= ps.length) { r.tipeado = true; r.intro.classList.add('listo'); r.habilitar(); return; }
        var p = ps[k++]; p.parentNode.classList.add('on');
        setTimeout(function () { tipear(p, p.dataset.tipeo).then(function () { setTimeout(sig, 180); }); }, 220);
      })();
    };
    r.empezar = function (primero) {
      r.estado = 'andando';
      r.intro.classList.add('fuera');
      setTimeout(function () { r.intro.hidden = true; r.hizo.hidden = false; r.hizo.classList.add('entra'); if (primero) r.agregar(primero); }, 380);
    };
    r.agregar = function (txt, dato) {
      if (r.vistos[txt]) {   // un paso que se repite pasa al final
        var ya = $$('li', r.l).filter(function (x) { return x.dataset.t === txt; })[0];
        if (ya && ya !== r.l.lastElementChild) { var p0 = $('li.ahora', r.l); if (p0) p0.className = 'hecho'; ya.className = 'ahora'; r.l.appendChild(ya); }
        return;
      }
      r.vistos[txt] = 1;
      var prev = $('li.ahora', r.l); if (prev) prev.className = 'hecho';
      var li = document.createElement('li'); li.className = 'ahora'; li.dataset.t = txt;
      if (dato) li.dataset.ir = dato;
      li.innerHTML = '<i aria-hidden="true"></i><span></span>';
      r.l.appendChild(li);
      return tipear(li.lastChild, txt, 12);
    };
    r.cambiar = function (txt, dato) {   // reescribe el paso en curso (p. ej. "P/E ≤ 25x" → "P/E ≤ 25x · quedan 129")
      var li = $('li.ahora', r.l) || r.l.lastElementChild; if (!li) return;
      li.dataset.t = txt; if (dato) li.dataset.ir = dato; r.vistos[txt] = 1;
      tipear(li.lastChild, txt, 10);
    };
    r.verFinal = function (el) { setTimeout(function () { try { (el || r.baja).scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {} }, 250); };
    r.terminar = function (tit, txt) {
      r.estado = 'fin';
      var prev = $('li.ahora', r.l); if (prev) prev.className = 'hecho';
      r.hizo.classList.add('fin');
      r.t.textContent = tit;
      r.baja.hidden = false;
      tipear(r.bajaT, txt, 12).then(function () { r.verFinal(r.otra); });
      setTimeout(function () { r.otra.hidden = false; r.verFinal(r.otra); }, 900);
      r.verFinal();
    };
    r.reiniciar = function () {
      r.estado = 'inicio'; r.vistos = {}; r.l.innerHTML = ''; r.baja.hidden = true; r.otra.hidden = true; r.hizo.classList.remove('fin');
      r.t.textContent = titulo; r.hizo.hidden = true; r.intro.hidden = false; r.intro.classList.remove('fuera');
    };
    return r;
  }

  /* ---------- Warren ---------- */
  var W = Relato($('[data-w-side]'), 'Warren está trabajando');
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
  W.probar.addEventListener('click', function () {
    var d = demo('warren');
    if (!d || W.estado !== 'inicio') return;
    W.empezar('Le preguntaste: «Analizá la acción de NVDA y decime si debo comprarla»');
    d.preguntar();
  });
  W.otra.addEventListener('click', function () { var d = demo('warren'); if (d) d.reiniciar(); W.reiniciar(); });

  /* ---------- Informes ---------- */
  // La biblioteca real; Probar elige Microsoft y lo abre; el informe baja solo por sus secciones mientras la
  // izquierda cuenta qué tiene cada una. Al final, cada paso de la lista lleva a su sección.
  var I = Relato($('[data-i-side]'), 'Abriendo el informe');
  var RECORRIDO = [
    ['s01', 'Resumen ejecutivo: la tesis y el fair value en una página'],
    ['s03', 'Modelo de negocio: de dónde sale cada dólar'],
    ['s05', 'Estados financieros, línea por línea'],
    ['s07', 'Flujo de caja y en qué usa la plata'],
    ['s08', 'Comparables contra sus pares'],
    ['s10', 'Riesgos y catalizadores'],
    ['footballChart', 'Valuación: el precio que da cada método y el fair value']
  ];
  var recorriendo = false;
  function informeAbierto() { try { return /msft/i.test(frames.informes.contentWindow.location.pathname); } catch (e) { return false; } }
  function irA(id, suave) {
    try {
      var w = frames.informes.contentWindow, el = w.document.getElementById(id);
      if (id === 'top') { w.scrollTo({ top: 0, behavior: suave ? 'smooth' : 'auto' }); return; }
      if (!el) return;
      var caja = el.closest('.chartbox') || el, b = caja.getBoundingClientRect();
      // los gráficos quedan centrados en la ventana; las secciones, desde su título
      var y = caja !== el || el.tagName === 'CANVAS' ? b.top + w.scrollY - Math.max(24, (w.innerHeight - b.height) / 2) : b.top + w.scrollY - 24;
      w.scrollTo({ top: y, behavior: suave ? 'smooth' : 'auto' });
    } catch (e) {}
  }
  function recorrer() {
    if (recorriendo) return; recorriendo = true;
    I.agregar('Se abrió el informe de Microsoft: 14 secciones');
    var k = 0;
    setTimeout(function sig() {
      if (I.estado !== 'andando') { recorriendo = false; return; }
      if (k >= RECORRIDO.length) {
        recorriendo = false;
        irA('top', true);
        I.terminar('Listo: esto es un informe', 'Del negocio a la valuación, con el método de los fondos. Tocá cualquier paso de la lista para ir a esa sección.');
        return;
      }
      var p = RECORRIDO[k++];
      irA(p[0], true);
      I.agregar(p[1], p[0]);
      setTimeout(sig, p[0] === 'footballChart' ? 3300 : 1300);   // en la valuación se queda 2 s más
    }, 900);
  }
  I.probar.addEventListener('click', function () {
    var d = demo('informes');
    if (!d || I.estado !== 'inicio') return;
    I.empezar('Entraste a la biblioteca: más de 60 empresas, por sector');
    d.elegirMicrosoft();
  });
  I.l.addEventListener('click', function (e) {
    var li = e.target.closest('li[data-ir]');
    if (!li || I.estado !== 'fin') return;
    $$('li', I.l).forEach(function (x) { x.classList.toggle('sel', x === li); });
    irA(li.dataset.ir, true);
  });
  I.otra.addEventListener('click', function () {
    I.reiniciar(); recorriendo = false;
    try { frames.informes.contentWindow.location.href = '/?demo=informes'; } catch (e) {}
  });

  addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || !e.data.miDemo) return;
    var m = e.data;
    if (m.tipo === 'listo') listo(m.miDemo);
    if (m.miDemo === 'informes' && m.tipo === 'elegido' && I.estado === 'andando') I.agregar('Elegiste Microsoft, el informe destacado');
    if (m.miDemo !== 'warren') return;
    if (m.tipo === 'pasos' && W.estado === 'andando') {
      var t = pasado(((m.dato || {}).ultimo || '').replace(/\s+/g, ' ').trim());
      if (t) W.agregar(t);
    }
    if (m.tipo === 'fin' && W.estado === 'andando') W.terminar('Listo: así trabajó Warren', 'Te armó el análisis completo de NVIDIA, con tesis, números, valuación, escenarios y catalizadores.');
  });

  /* ---------- pasos de la Matriz ---------- */
  function paso(lista, n) {
    lista.setAttribute('data-estado', n);
    $$('li', lista).forEach(function (li) { var p = +li.dataset.p; li.classList.toggle('hecho', p < n); li.classList.toggle('ahora', p === n); });
  }

  /* ---------- Matriz ---------- */
  // Probar recorre la Matriz real: la tabla, Activos baratos, el análisis de una empresa, los fair values y el mapa.
  var M = Relato($('[data-m-side]'), 'Filtrando la Matriz');
  var NUM = function (n) { return String(n).replace('.', ','); };
  // Tres tramos con pausa: (1) filtros → 5 activos y el análisis del primero; (2) Activos baratos (ejemplo);
  // (3) el mapa de activos (ejemplo). Entre tramo y tramo la persona mira tranquila y sigue con el botón.
  var FILTROS = { pe: 'P/E ≤ 25x', roic: 'ROIC ≥ 25%', m: 'Margen neto ≥ 40%' }, NF = { pe: 1, roic: 2, m: 3 };
  var mSide = $('[data-m-side]'), mPausa = $('[data-pausa]', mSide), mSig = $('[data-accion="sig"]', mSide), mSigT = $('[data-sig-t]', mSide), tramo = 0;
  var vivoM = function () { return M.estado === 'andando'; };
  function pausa(txt, boton) {
    var prev = $('li.ahora', M.l); if (prev) prev.className = 'hecho';
    mPausa.hidden = false; tipear(mPausa, txt, 12);
    mSigT.textContent = boton;
    setTimeout(function () { if (vivoM()) { mSig.hidden = false; mSig.classList.remove('entra'); void mSig.offsetWidth; mSig.classList.add('entra'); M.verFinal(mSig); } }, 700);
  }
  function sinPausa() { mPausa.hidden = true; mSig.hidden = true; }
  function limpiarLado() { M.l.innerHTML = ''; M.vistos = {}; M.l.classList.remove('entra'); void M.l.offsetWidth; M.l.classList.add('entra'); }
  function tramo1() {
    var d = demo('matriz'); if (!d) return;
    tramo = 1; M.t.textContent = 'Filtrando la Matriz';
    M.agregar(FILTROS.pe);
    d.filtrar(function (k, n, total) {
      if (!vivoM()) return;
      if (k === 'm') { M.cambiar(FILTROS.m + ' · quedan ' + n + ' de ' + total, 'filtrar'); return; }
      M.cambiar(FILTROS[k] + ' · quedan ' + n);
      var sig = k === 'pe' ? 'roic' : 'm';
      setTimeout(function () { if (vivoM()) M.agregar(FILTROS[sig]); }, 500);
    }, function () {
      if (!vivoM()) return;
      setTimeout(function () {
        if (!vivoM()) return;
        var t = d.lado();
        M.agregar('La más barata contra su historia, ' + (t === 'NVDA' ? 'NVIDIA' : t) + ', abre su análisis al costado', 'lado');
        setTimeout(function () { if (vivoM()) { M.t.textContent = 'Tu turno'; pausa('Recorré las cinco empresas y el análisis de la derecha. Cuando quieras, seguimos.', 'Más herramientas'); } }, 1800);
      }, 900);
    });
  }
  function tramo2() {
    var d = demo('matriz'); if (!d) return;
    tramo = 2; sinPausa(); limpiarLado(); M.t.textContent = 'Activos baratos';
    M.agregar('¿No sabés cómo filtrar?');
    setTimeout(function () { if (vivoM()) M.agregar('Nosotros ya tenemos el filtro armado para encontrar activos baratos: tocás Activos baratos y listo', 'baratos'); }, 900);
    setTimeout(function () { if (vivoM()) d.baratos(); }, 1200);
    setTimeout(function () { if (vivoM()) { M.t.textContent = 'Tu turno'; pausa('Estas son las primeras cinco oportunidades. Las demás, con la membresía.', 'Mapa de activos'); } }, 5200);
  }
  function tramo3() {
    var d = demo('matriz'); if (!d) return;
    tramo = 3; sinPausa(); limpiarLado(); M.t.textContent = 'Mapa de activos';
    M.agregar('Además, tenemos un mapa para que veas dónde está tu activo según su potencial y sus números', 'mapa');
    setTimeout(function () { if (vivoM()) M.agregar('A la derecha, más calidad; arriba, más potencial al fair value. Las buenas y baratas quedan en la zona dorada'); }, 1400);
    d.mapa();
    setTimeout(function () { if (vivoM()) M.terminar('Listo: así se encuentra un activo barato', 'Filtros propios, oportunidades ya armadas y el mapa para ubicar cada empresa.'); }, 4200);
  }
  mSig.addEventListener('click', function () { if (!vivoM()) return; if (tramo === 1) tramo2(); else if (tramo === 2) tramo3(); });
  M.probar.addEventListener('click', function () {
    if (!demo('matriz') || M.estado !== 'inicio') return;
    M.empezar();
    setTimeout(tramo1, 420);
  });
  M.l.addEventListener('click', function (e) {
    var li = e.target.closest('li[data-ir]'), d = demo('matriz');
    if (!li || M.estado !== 'fin' || !d) return;
    $$('li', M.l).forEach(function (x) { x.classList.toggle('sel', x === li); });
    try { if (li.dataset.ir === 'filtrar') d.tabla(); else d[li.dataset.ir](); } catch (er) {}
  });
  M.otra.addEventListener('click', function () { var d = demo('matriz'); if (d) try { d.limpiar(); } catch (e) {} sinPausa(); tramo = 0; M.reiniciar(); });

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
