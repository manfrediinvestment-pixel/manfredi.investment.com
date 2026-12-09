/* Muestra de Manfredi Pro: una presentación que se reproduce sola, con capturas reales de cada herramienta.
   - En la home reemplaza al video de la sección #membresia (<div data-muestra-inline>).
   - En pantalla completa la abre cualquier botón con [data-muestra] (cartel de pago, cartel de arriba,
     portada de Pro, etc.) o la dirección con ?muestra (la usan los informes: /?muestra#membresia).
   Las capturas están en assets/muestra/*.webp (tomadas del sitio real; el fair value siempre va borroso). */
(function () {
  if (window.miMuestra) return;
  var BASE = 'assets/muestra/';
  var IC = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>',
    pausa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5h3v14H8zM13 5h3v14h-3z"/></svg>',
    izq: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
    der: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    ir: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    ok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7"/></svg>',
    corona: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/></svg>'
  };

  /* Capítulos. Cada escena: img + dirección que se ve en la barra + movimiento de cámara
     (desde/hasta: escala y foco en %) + etiquetas que aparecen sobre la captura. */
  var CAPS = [
    { id: 'intro', k: 'Manfredi Pro', dur: 4800 },
    { id: 'inicio', n: '01', k: 'Tu tablero', t: 'Todo en <em>un solo lugar</em>',
      d: 'Entrás y tenés las empresas que seguimos, los informes nuevos y la Matriz, a un toque.',
      pts: ['Empresas de EE.UU. y Argentina', 'Lo último de cada informe', 'Warren siempre a mano'],
      esc: [{ img: 'pro-inicio.webp', url: 'manfredinvestment.com/#pro', dur: 6200, de: [1, 50, 20], a: [1.1, 55, 45],
        tags: [{ x: 40, y: 40, t: 'Tu acceso de socio', d: 900 }, { x: 74, y: 66, t: 'Números de cada empresa', d: 2600 }] }] },
    { id: 'informes', n: '02', k: 'Informes', t: 'Research <em>institucional</em>',
      d: 'Más de 60 empresas leídas de punta a punta, con el mismo método que usan los fondos.',
      pts: ['14 secciones y más de 15 páginas', 'Balances, comparables y riesgos', 'Fair value y escenarios'],
      esc: [{ img: 'informes.webp', url: 'manfredinvestment.com/#pro-informes', dur: 5600, de: [1, 50, 30], a: [1.12, 50, 70],
        tags: [{ x: 60, y: 58, t: 'Más de 60 informes', d: 1100 }] },
        { img: 'informe.webp', url: 'manfredinvestment.com/informes/nvda', hoja: 1, dur: 9500,
          tags: [{ x: 70, y: 22, t: 'El fair value lo ven los socios', d: 700, hasta: 3200 }, { x: 30, y: 70, t: 'Cada número con su fuente', d: 5200 }] }] },
    { id: 'warren', n: '03', k: 'Warren IA', t: 'Tu analista <em>con IA</em>',
      d: 'Preguntale por una empresa, un CEDEAR o tu cartera. Responde con números, fuentes y una conclusión.',
      pts: ['100 consultas por mes', 'Usa los informes de la casa', 'Lee tu Portfolio y datos en vivo'],
      esc: [{ img: 'warren.webp', url: 'manfredinvestment.com/#pro-warren', dur: 6600, de: [1, 55, 40], a: [1.16, 60, 62],
        tags: [{ x: 58, y: 47, t: '100 consultas por mes', d: 1000 }, { x: 70, y: 84, t: 'Análisis en un toque', d: 2900 }] }] },
    { id: 'pedido', n: '04', k: 'Informe a pedido', t: 'Vos elegís, <em>nosotros escribimos</em>',
      d: '¿Una empresa que todavía no está? Pedila y te llega el informe completo, del mismo nivel que el resto.',
      pts: ['1 informe por mes', 'Listo en 48 horas', 'Te avisamos por mail'],
      esc: [{ img: 'pedido.webp', url: 'manfredinvestment.com/#pro-informes', dur: 6000, de: [1.02, 34, 30], a: [1.3, 34, 32],
        tags: [{ x: 33, y: 62, t: 'Listo en 48 horas', d: 1300 }] }] },
    { id: 'matriz', n: '05', k: 'Matriz', pronto: 1, t: 'Todas las empresas, <em>en una tabla</em>',
      d: 'P/E, flujo de caja, ROIC, márgenes y deuda para comparar de un vistazo, con el fair value de cada una.',
      pts: ['Lentes: calidad, dividendo, crecimiento', 'Filtros por cualquier dato', 'El mapa de calidad contra precio'],
      esc: [{ img: 'matriz.webp', url: 'manfredinvestment.com/#pro-matriz', dur: 5800, de: [1, 40, 40], a: [1.14, 45, 62],
        tags: [{ x: 40, y: 30, t: 'Lentes de la casa', d: 900 }, { x: 84, y: 60, t: 'Fair value y score', d: 2600 }] },
        { img: 'matriz-mapa.webp', url: 'manfredinvestment.com/#pro-matriz', dur: 5600, de: [1, 55, 40], a: [1.18, 66, 30],
          tags: [{ x: 66, y: 22, t: 'Calidad a buen precio', d: 900 }] }] },
    { id: 'fin', k: 'Sumate', dur: 9000 }
  ];
  var ESC = []; // escenas en fila: [capítulo, escena]
  CAPS.forEach(function (c, i) { (c.esc || [null]).forEach(function (e, j) { ESC.push({ c: i, e: j }); }); });
  function durDe(p) { var c = CAPS[p.c]; return c.esc ? c.esc[p.e].dur : c.dur; }

  function promo() { var p = window.MI_PROMO; return p && p.on ? p : null; }
  function socio() { return window._isMiembro === true; }

  /* ---------- un reproductor (inline o en el modal) ---------- */
  function Player(root, modo) {
    this.root = root; this.modo = modo; this.i = 0; this.t = 0; this.on = false; this.visible = modo === 'modal'; this.ult = 0;
    root.classList.add('ms', 'ms--' + modo);
    root.setAttribute('role', 'region'); root.setAttribute('aria-roledescription', 'presentación'); root.setAttribute('aria-label', 'Muestra de Manfredi Pro');
    root.innerHTML = '<div class="ms__stage"><div class="ms__glow" aria-hidden="true"></div><div class="ms__capas"></div></div>' +
      '<div class="ms__ctl"><button type="button" class="ms__pp" data-ms-pp aria-label="Pausar">' + IC.pausa + '</button>' +
      '<div class="ms__caps" role="tablist">' + CAPS.map(function (c, i) { return '<button type="button" role="tab" class="ms__cap" data-ms-cap="' + i + '"><span class="ms__bar"><i></i></span><b>' + c.k + '</b></button>'; }).join('') + '</div>' +
      '<button type="button" class="ms__nav" data-ms-nav="-1" aria-label="Anterior">' + IC.izq + '</button><button type="button" class="ms__nav" data-ms-nav="1" aria-label="Siguiente">' + IC.der + '</button></div>';
    var self = this;
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-ms-pp],[data-ms-cap],[data-ms-nav],[data-ms-otra],[data-ms-pagar]'); if (!b) return;
      if (b.hasAttribute('data-ms-pp')) return self.on ? self.pausar(true) : self.play();
      if (b.hasAttribute('data-ms-cap')) { var c = +b.getAttribute('data-ms-cap'); self.ir(ESC.map(function (p) { return p.c; }).indexOf(c)); return self.play(); }
      if (b.hasAttribute('data-ms-nav')) { self.ir((self.i + +b.getAttribute('data-ms-nav') + ESC.length) % ESC.length); return self.play(); }
      if (b.hasAttribute('data-ms-otra')) { self.ir(0); return self.play(); }
      if (b.hasAttribute('data-ms-pagar')) { e.preventDefault(); cerrar(); if (typeof window.openPaymentModal === 'function') window.openPaymentModal(); else location.hash = 'membresia'; }
    });
    if (modo === 'inline') {
      root.addEventListener('mouseenter', function () { self.hover = true; });
      root.addEventListener('mouseleave', function () { self.hover = false; });
      if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { self.visible = en[0].isIntersecting; if (self.visible && !self.manual) self.play(); }, { threshold: .35 }).observe(root);
      else this.visible = true;
    }
    this.ir(0);
  }
  Player.prototype.ir = function (i) {
    this.i = i; this.t = 0;
    var p = ESC[i], c = CAPS[p.c], capas = this.root.querySelector('.ms__capas');
    var vieja = capas.querySelector('.ms__esc:not(.sale)');
    if (vieja) { vieja.classList.add('sale'); setTimeout(function () { vieja.remove(); }, 700); }
    var el = document.createElement('div'); el.className = 'ms__esc ms__esc--' + c.id; el.style.setProperty('--dur', durDe(p) + 'ms');
    el.innerHTML = escena(c, p.e, this.modo);
    capas.appendChild(el);
    var nueva = p.e === 0; // el texto del capítulo entra solo al cambiar de capítulo
    if (!nueva) el.classList.add('sigue');
    var img = el.querySelector('.ms__shot img');
    if (img) { var hecho = function () { el.classList.add('lista'); }; if (img.complete) hecho(); else { img.addEventListener('load', hecho); img.addEventListener('error', hecho); } }
    else el.classList.add('lista');
    // precargar la próxima captura
    var sig = ESC[(i + 1) % ESC.length], cs = CAPS[sig.c]; if (cs.esc) { var pre = new Image(); pre.src = BASE + cs.esc[sig.e].img; }
    var caps = this.root.querySelectorAll('.ms__cap');
    caps.forEach(function (b, k) { b.classList.toggle('on', k === p.c); b.classList.toggle('vista', k < p.c); b.setAttribute('aria-selected', k === p.c); });
    this.barra();
  };
  Player.prototype.barra = function () {
    var p = ESC[this.i], tot = 0, hecho = 0, self = this;
    ESC.forEach(function (q, k) { if (q.c !== p.c) return; var d = durDe(q); tot += d; if (k < self.i) hecho += d; });
    var f = (hecho + Math.min(this.t, durDe(p))) / tot;
    this.root.querySelectorAll('.ms__cap').forEach(function (b, k) { b.querySelector('i').style.transform = 'scaleX(' + (k < p.c ? 1 : k === p.c ? f : 0) + ')'; });
  };
  Player.prototype.play = function () {
    if (this.on) return; this.on = true; this.manual = false; this.root.classList.remove('pausa');
    var pp = this.root.querySelector('[data-ms-pp]'); pp.innerHTML = IC.pausa; pp.setAttribute('aria-label', 'Pausar');
    this.ult = performance.now(); var self = this;
    (function tick(now) {
      if (!self.on) return;
      var dt = now - self.ult; self.ult = now;
      var quieto = (self.modo === 'inline' && (!self.visible || self.hover)) || document.hidden;
      self.root.classList.toggle('quieta', quieto);
      if (!quieto) {
        self.t += dt;
        if (self.t >= durDe(ESC[self.i])) {
          var fin = self.i === ESC.length - 1;
          if (fin && self.modo === 'modal') { self.t = durDe(ESC[self.i]); self.barra(); self.pausar(false); return; }
          self.ir((self.i + 1) % ESC.length);
        }
        self.barra();
      }
      requestAnimationFrame(tick);
    })(this.ult);
  };
  Player.prototype.pausar = function (manual) {
    this.on = false; this.manual = !!manual; this.root.classList.add('pausa');
    var pp = this.root.querySelector('[data-ms-pp]'); pp.innerHTML = IC.play; pp.setAttribute('aria-label', 'Reproducir');
  };

  function tagsDe(e) {
    return (e.tags || []).map(function (g) {
      return '<span class="ms__tag" style="left:' + g.x + '%;top:' + g.y + '%;--d:' + g.d + 'ms' + (g.hasta ? ';--h:' + g.hasta + 'ms' : '') + '"' + (g.hasta ? ' data-h' : '') + '><i></i>' + g.t + '</span>';
    }).join('');
  }
  function escena(c, j, modo) {
    if (c.id === 'intro') {
      return '<div class="ms__intro"><span class="ms__k">' + IC.corona + 'La muestra</span>' +
        '<h3 class="ms__big">Manfredi <em>Pro</em></h3>' +
        '<p class="ms__sub">Todo lo que incluye la membresía, con las herramientas reales.</p>' +
        '<div class="ms__fan" aria-hidden="true">' + ['informes.webp', 'warren.webp', 'matriz.webp', 'pro-inicio.webp'].map(function (s, k) { return '<span style="--k:' + k + '"><img src="' + BASE + s + '" alt=""></span>'; }).join('') + '</div></div>';
    }
    if (c.id === 'fin') {
      var p = promo();
      var lista = ['Todos los informes, completos y con fair value', 'Warren IA: 100 consultas por mes', '1 informe a pedido por mes', 'Chats Pro con Ignacio y los socios', 'La Matriz de ratios, apenas salga'];
      return '<div class="ms__fin"><div class="ms__fin-l"><span class="ms__k">' + IC.corona + 'Un solo plan</span><h3 class="ms__big">Manfredi <em>Pro</em></h3>' +
        '<ul class="ms__ok">' + lista.map(function (t, k) { return '<li style="--k:' + k + '"><i>' + IC.ok + '</i>' + t + '</li>'; }).join('') + '</ul></div>' +
        '<div class="ms__fin-r"><div class="ms__precio">' + (p ? '<s>USD 15</s>' : '') + '<b>USD ' + (p ? p.usdTxt : '15') + '</b><small>por mes</small></div>' +
        (p ? '<span class="ms__promo"><b>' + p.off + '% OFF</b> hasta el ' + p.hasta + '</span>' : '') +
        (socio() ? '<a class="ms__cta" href="#pro"><span>Ir a Manfredi Pro</span><i>' + IC.ir + '</i></a>'
          : '<button type="button" class="ms__cta" data-ms-pagar><span>Sumarme a Manfredi Pro</span><i>' + IC.ir + '</i></button>') +
        '<small class="ms__mp">Mercado Pago · cancelás cuando quieras</small>' +
        '<button type="button" class="ms__otra" data-ms-otra>Volver a verla</button></div></div>';
    }
    var e = c.esc[j];
    var cam = e.hoja ? '' : '--s0:' + e.de[0] + ';--x0:' + e.de[1] + '%;--y0:' + e.de[2] + '%;--s1:' + e.a[0] + ';--x1:' + e.a[1] + '%;--y1:' + e.a[2] + '%';
    return '<div class="ms__txt"><span class="ms__n">' + c.n + '<i></i>' + c.k + (c.pronto ? '<em class="ms__pronto">Muy pronto</em>' : '') + '</span>' +
      '<h3 class="ms__t">' + c.t + '</h3><p class="ms__d">' + c.d + '</p>' +
      '<ul class="ms__pts">' + c.pts.map(function (t, k) { return '<li style="--k:' + k + '">' + t + '</li>'; }).join('') + '</ul></div>' +
      '<div class="ms__win' + (e.hoja ? ' ms__win--hoja' : '') + '"><div class="ms__chrome"><span class="ms__dots"><i></i><i></i><i></i></span><span class="ms__url">' + e.url + '</span></div>' +
      '<div class="ms__shot"' + (cam ? ' style="' + cam + '"' : '') + '><img src="' + BASE + e.img + '" alt="" draggable="false"></div>' + tagsDe(e) + '</div>';
  }

  /* ---------- inline (home) ---------- */
  function montarInline() {
    document.querySelectorAll('[data-muestra-inline]').forEach(function (el) {
      if (el._ms) return; el._ms = new Player(el, 'inline');
      if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) el._ms.pausar(true);
    });
  }

  /* ---------- modal ---------- */
  var modal, player, foco;
  function abrir() {
    foco = document.activeElement;
    if (!modal) {
      modal = document.createElement('div'); modal.className = 'ms-modal'; modal.setAttribute('data-tema-fijo', '');
      modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-label', 'Muestra de Manfredi Pro');
      modal.innerHTML = '<div class="ms-modal__fondo" data-ms-cerrar></div><div class="ms-modal__box">' +
        '<div class="ms-modal__h"><span class="ms-modal__marca">' + IC.corona + 'Manfredi <em>Pro</em><small>La muestra</small></span>' +
        '<button type="button" class="ms-modal__x" data-ms-cerrar aria-label="Cerrar la muestra">' + IC.x + '</button></div>' +
        '<div class="ms-modal__p"></div></div>';
      document.body.appendChild(modal);
      player = new Player(modal.querySelector('.ms-modal__p'), 'modal');
      modal.addEventListener('click', function (e) { if (e.target.closest('[data-ms-cerrar]')) cerrar(); });
      document.addEventListener('keydown', function (e) {
        if (!modal.classList.contains('on')) return;
        if (e.key === 'Escape') { e.stopPropagation(); cerrar(); }
        else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { player.ir((player.i + (e.key === 'ArrowRight' ? 1 : -1) + ESC.length) % ESC.length); player.play(); }
        else if (e.key === ' ' && !/BUTTON|A/.test(e.target.tagName)) { e.preventDefault(); player.on ? player.pausar(true) : player.play(); }
      }, true);
    }
    player.ir(0);
    modal.classList.add('on'); document.documentElement.classList.add('ms-abierta');
    requestAnimationFrame(function () { modal.classList.add('in'); });
    player.play();
    modal.querySelector('.ms-modal__x').focus({ preventScroll: true });
  }
  function cerrar() {
    if (!modal || !modal.classList.contains('on')) return;
    player.pausar(false); modal.classList.remove('in');
    setTimeout(function () { modal.classList.remove('on'); document.documentElement.classList.remove('ms-abierta'); }, 320);
    if (foco && foco.focus) try { foco.focus({ preventScroll: true }); } catch (e) {}
  }
  window.miMuestra = { abrir: abrir, cerrar: cerrar };

  // cualquier botón "Ver la muestra" del sitio (captura: gana sobre links y carteles que lo contienen)
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-muestra]'); if (!b) return;
    e.preventDefault(); e.stopPropagation(); abrir();
  }, true);
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('span[data-muestra]')) { e.preventDefault(); abrir(); }
  });

  function iniciar() {
    montarInline();
    if (/[?&]muestra\b/.test(location.search)) {
      try { history.replaceState(null, '', location.pathname + location.search.replace(/[?&]muestra(=[^&]*)?/, '').replace(/^&/, '?') + location.hash); } catch (e) {}
      setTimeout(abrir, 600);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
