/* Manfredi Pro · Portada (#pro).
   Lo primero que ve quien entra a Pro: la marca como botón grande, la cinta de logos, las cuatro
   herramientas (cada una con su pieza: papers, matriz con números, Warren como el real y la Comunidad
   gratis con los resúmenes reales) y el plan. Además deja el botón "Manfredi Pro" arriba a la derecha
   en la barra del sitio. Datos: informes/catalogo.json, worker manfredi-comunidad (/chat/gratis),
   window._miIsMember, window.MI_PROMO, window.MI_WA_COMUNIDAD, openPaymentModal. */
(function () {
  var root = document.getElementById('proInicio');
  var COMUNIDAD = 'https://manfredi-comunidad.nachito2502.workers.dev';

  var NOMBRES = {
    AAPL: 'Apple', ABBV: 'AbbVie', ADBE: 'Adobe', AMD: 'AMD', AMZN: 'Amazon', ANT: 'Anthropic', ARM: 'Arm', ASML: 'ASML', AVGO: 'Broadcom',
    AXP: 'American Express', BAC: 'Bank of America', BMA: 'Banco Macro', 'BRK.B': 'Berkshire Hathaway', C: 'Citigroup', CEPU: 'Central Puerto',
    COST: 'Costco', CRESY: 'Cresud', CRM: 'Salesforce', CRWD: 'CrowdStrike', DIS: 'Disney', GGAL: 'Grupo Galicia', GOOGL: 'Alphabet',
    GS: 'Goldman Sachs', INTC: 'Intel', INTU: 'Intuit', JNJ: 'Johnson & Johnson', JPM: 'JPMorgan', KO: 'Coca-Cola', LLY: 'Eli Lilly',
    LOMA: 'Loma Negra', MA: 'Mastercard', MELI: 'Mercado Libre', META: 'Meta', MS: 'Morgan Stanley', MSFT: 'Microsoft', MU: 'Micron',
    NFLX: 'Netflix', NOW: 'ServiceNow', NVDA: 'NVIDIA', ORCL: 'Oracle', PAM: 'Pampa Energía', PEP: 'PepsiCo', PFE: 'Pfizer',
    PG: 'Procter & Gamble', PLTR: 'Palantir', QCOM: 'Qualcomm', SAP: 'SAP', SHOP: 'Shopify', SNOW: 'Snowflake', SPOT: 'Spotify',
    SUPV: 'Supervielle', TSLA: 'Tesla', TSM: 'TSMC', TXN: 'Texas Instruments', UBER: 'Uber', UNH: 'UnitedHealth', V: 'Visa',
    VIST: 'Vista Energy', WFC: 'Wells Fargo', WMT: 'Walmart', YPF: 'YPF'
  };
  var NO_EMPRESA = { FOMC: 1 };
  // Papers de la tarjeta Informes: tres empresas de EE.UU. que todos conocen
  var PAPERS = [
    { t: 'AAPL', n: 'Apple Inc.', s: 'Hardware · Servicios' },
    { t: 'MSFT', n: 'Microsoft Corp.', s: 'Software · Nube' },
    { t: 'NVDA', n: 'NVIDIA Corp.', s: 'Semiconductores' }
  ];
  // Muestra de la Matriz (gratis): ratios de la portada de cada informe; el fair value es solo para socios
  var MATRIZ = [
    { t: 'NVDA', ing: 361.81, crec: 103, mg: 66.1, caja: 65.4 },
    { t: 'MSFT', ing: 346.4, crec: 18.8, mg: 47.1, caja: 29.0 },
    { t: 'META', ing: 241.6, crec: 26, mg: 38.4, caja: null },
    { t: 'GOOGL', ing: 471.1, crec: 24.7, mg: 33.3, caja: 140.0 },
    { t: 'MELI', ing: 38.52, crec: 45.1, mg: 7.42, caja: -5.82 }
  ];

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function logo(t) { return 'assets/logos/' + t.toLowerCase().replace('.', '-') + '.png'; }
  function socio() { return !!(window._miIsMember && window._miIsMember()); }
  function pagar() { if (typeof window.openPaymentModal === 'function') window.openPaymentModal(); else location.hash = 'membresia'; }
  function usd(v) { return 'US$ ' + v.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function pct(v) { return (v > 0 ? '+' : '') + v.toFixed(1).replace('.', ',') + '%'; }
  function fechaLarga(iso) { return new Date(iso + 'T12:00:00-03:00').toLocaleDateString('es-AR', { day: 'numeric', month: 'long' }); }
  function hora(ms) { return new Date(ms).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Argentina/Buenos_Aires' }); }
  function promo() { var p = window.MI_PROMO; return p && p.on ? p : null; }
  function precioTxt() { var p = window.MI_PROMO; return 'USD ' + (p ? p.usdTxt : '15'); }

  var IC = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>',
    flecha: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    ir: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    corona: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/></svg>',
    subir: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
    ticks: '<svg viewBox="0 0 16 11" aria-hidden="true"><path d="M1 5.6 4 8.6 10.6 2M6 8.6 7.2 9.8 14.6 2.4"/></svg>',
    web: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12z"/></svg>',
    wa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="f" d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21c5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm0 18.15a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.23 8.23 0 1 1 6.98 3.86Zm4.52-6.16c-.25-.12-1.47-.72-1.7-.81-.23-.08-.39-.12-.56.13-.16.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.13-.15.17-.25.25-.42.08-.16.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.22-.16-.47-.28Z"/></svg>'
  };

  var st = { cat: null, resumenes: null };

  /* ---------- botón "Manfredi Pro" en la barra del sitio (arriba a la derecha) ---------- */
  /* ---------- cartel a lo ancho, arriba de todo (no socios) ---------- */
  function cartel() {
    var c = document.getElementById('ppCartel');
    if (socio()) { if (c) c.remove(); document.documentElement.classList.remove('pp-cartel-on'); return false; }
    var t = document.getElementById('ppTop'); if (t) t.remove();
    if (c) return true;
    var p = promo();
    c = document.createElement('div');
    c.id = 'ppCartel'; c.className = 'pp-cartel'; c.setAttribute('data-tema-fijo', ''); c.setAttribute('role', 'region'); c.setAttribute('aria-label', 'Manfredi Pro');
    c.innerHTML = '<a class="pp-cartel__in" href="#pro" data-tab-target="inversiones">' +
      '<span class="pp-cartel__marca"><span class="pp-cartel__ic">' + IC.corona + '</span>Manfredi <em>Pro</em></span>' +
      '<span class="pp-cartel__sep" aria-hidden="true"></span>' +
      '<span class="pp-cartel__t">Encontr&aacute; oportunidades de inversi&oacute;n <i>y us&aacute; un agente de IA</i></span>' +
      '<span class="pp-cartel__m">Oportunidades<span class="pp-cartel__mx"> de inversi&oacute;n</span> <i>+ IA</i></span>' +
      '<span class="pp-cartel__der">' +
        '<span class="pp-cartel__ms" data-muestra role="button" tabindex="0" aria-label="Cómo funciona Manfredi Pro"><i>' + IC.play + '</i><span>Cómo funciona</span></span>' +
        (p ? '<span class="pp-cartel__off">50% OFF</span>' : '') +
        '<span class="pp-cartel__go" data-pp-cartel-pagar>Sumarme ' + IC.flecha + '</span>' +
      '</span></a>';
    c.querySelector('[data-pp-cartel-pagar]').addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); pagar(); });
    lugarCartel(c);
    document.documentElement.classList.add('pp-cartel-on');
    return true;
  }
  // En compu va adentro de la barra de arriba, a lo largo (donde estaba el botón);
  // en celular, como franja a lo ancho debajo de la barra.
  var ANCHO = window.matchMedia('(min-width: 1101px)');
  function lugarCartel(c) {
    c = c || document.getElementById('ppCartel'); if (!c) return;
    var crumb = document.querySelector('.nav-inner .ml-crumb'), area = document.getElementById('navUserArea');
    if (ANCHO.matches && crumb && getComputedStyle(crumb).display !== 'none') {
      if (c.previousElementSibling !== crumb) crumb.insertAdjacentElement('afterend', c);
      c.classList.add('pp-cartel--barra');
    } else {
      var antes = document.querySelector('#mainContent > .ticker-bar') || document.querySelector('.navbar');
      if (!antes) { if (area) area.parentNode.insertBefore(c, area); return; }
      if (c.nextElementSibling !== antes) antes.parentNode.insertBefore(c, antes);
      c.classList.remove('pp-cartel--barra');
    }
  }
  if (ANCHO.addEventListener) ANCHO.addEventListener('change', function () { lugarCartel(); });

  function botonBarra() {
    if (cartel()) { lugarCartel(); return; }
    var area = document.getElementById('navUserArea');
    if (!area || document.getElementById('ppTop')) return;
    var a = document.createElement('a');
    a.id = 'ppTop'; a.className = 'pp-top'; a.href = '#pro'; a.setAttribute('data-tab-target', 'inversiones');
    a.innerHTML = '<span class="pp-top__ic">' + IC.corona + '</span><span class="pp-top__t">Manfredi <b>Pro</b></span>';
    area.parentNode.insertBefore(a, area);
  }

  /* ---------- hero ---------- */
  function hero(tks) {
    var s = socio(), p = promo();
    var marca = '<button type="button" class="pp-marca" data-pp-marca>' +
      '<span class="pp-marca__ic">' + IC.corona + '</span>' +
      '<span class="pp-marca__t">Manfredi <em>Pro</em></span>' +
      '<i class="pp-marca__go">' + IC.flecha + '</i></button>';
    var linea = s
      ? '<p class="pp-linea"><span class="pp-sello">Socio</span>Tenés todo Manfredi Pro abierto.</p>'
      : '<p class="pp-linea">' + (p ? '<span class="pp-sello">−' + p.off + '%</span>' + esc(p.motivo) + ' · ' + esc(precioTxt()) + ' por mes hasta el ' + esc(p.hasta) : esc(precioTxt()) + ' por mes · cancelás cuando quieras') + '</p>';
    return '<header class="pp-hero">' + marca + linea + '</header>' + cinta(tks);
  }

  function cinta(tks) {
    if (!tks.length) return '';
    var mitad = Math.ceil(tks.length / 2);
    function fila(arr, dir) {
      var items = arr.map(function (t) {
        return '<a class="pp-lg" href="informes/' + t.toLowerCase() + '.html" target="_blank" rel="noopener">' +
          '<img src="' + logo(t) + '" alt="" width="30" height="30" loading="lazy" onerror="this.parentNode.remove()"><span>' + esc(NOMBRES[t] || t) + '</span></a>';
      }).join('');
      return '<div class="pp-cinta__f pp-cinta__f--' + dir + '"><div class="pp-cinta__in">' + items + items + '</div></div>';
    }
    return '<div class="pp-cinta" aria-label="Empresas con informe">' + fila(tks.slice(0, mitad), 'izq') + fila(tks.slice(mitad), 'der') + '</div>';
  }

  /* ---------- piezas de cada herramienta ---------- */
  function papers() {
    return '<div class="pp-papers" aria-hidden="true">' + PAPERS.map(function (x, i) {
      return '<div class="pp-paper pp-paper--' + i + '">' +
        '<div class="pp-paper__top"><img src="' + logo(x.t) + '" alt="" width="22" height="22"><span>Manfredi · Equity Research</span></div>' +
        '<b class="pp-paper__tk">' + esc(x.t) + '</b><span class="pp-paper__n">' + esc(x.n) + '</span><span class="pp-paper__s">' + esc(x.s) + '</span>' +
        '<span class="pp-paper__rule"></span>' +
        '<span class="pp-paper__l"></span><span class="pp-paper__l"></span><span class="pp-paper__l pp-paper__l--c"></span>' +
        '<svg class="pp-paper__ch" viewBox="0 0 100 34" preserveAspectRatio="none"><path d="M0 28 L14 24 L26 26 L40 17 L54 19 L68 10 L82 12 L100 4"/></svg>' +
        '<span class="pp-paper__l"></span><span class="pp-paper__l pp-paper__l--c"></span>' +
        '</div>';
    }).join('') + '</div>';
  }
  // la Matriz se publica más adelante: en el sitio real lleva "Próximamente" (en los hosts de prueba, "Nuevo")
  var MATRIZ_LISTA = /\.manfredinvestment-com\.pages\.dev$/.test(location.hostname) || /^(127\.0\.0\.1|localhost)$/.test(location.hostname) && !/[?&]pendiente/.test(location.search);
  function matriz() {
    var max = Math.max.apply(null, MATRIZ.map(function (r) { return r.crec; }));
    var num = function (v, d) { return v.toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d }); };
    var bn = function (v) { return (v < 0 ? '−' : '') + num(Math.abs(v), 1) + ' B'; };
    return '<div class="pp-mx" aria-hidden="true"><div class="pp-mx__h"><span>US$</span><span>Ingresos</span><span>Crec.</span><span>Margen</span><span>Caja neta</span></div>' +
      MATRIZ.map(function (r) {
        return '<div class="pp-mx__r"><span class="pp-mx__e"><img src="' + logo(r.t) + '" alt="" width="22" height="22"><b>' + esc(r.t) + '</b></span>' +
          '<span class="pp-mx__n">' + bn(r.ing) + '</span>' +
          '<span class="pp-mx__p"><i style="width:' + Math.max(8, r.crec / max * 100).toFixed(0) + '%"></i><b>+' + num(r.crec, r.crec % 1 ? 1 : 0) + '%</b></span>' +
          '<span class="pp-mx__n pp-mx__fv">' + num(r.mg, 1) + '%</span>' +
          '<span class="pp-mx__n' + (r.caja != null && r.caja < 0 ? ' pp-mx__neg' : '') + '">' + (r.caja == null ? '—' : (r.caja > 0 ? '+' : '') + bn(r.caja)) + '</span></div>';
      }).join('') + '</div>';
  }
  function warren() {
    return '<div class="pp-wv" aria-hidden="true">' +
      '<span class="pp-wv__mark">W</span>' +
      '<span class="pp-wv__h">¿Qué <em>analizamos</em> hoy?</span>' +
      '<div class="pp-wv__comp"><span class="pp-wv__ph">¿Apple o Microsoft: cuál está más cara?</span>' +
        '<span class="pp-wv__row"><span class="pp-wv__chip">Mi cartera</span><span class="pp-wv__modos"><b>Auto</b><span>Rápida</span><span>Profunda</span></span><i class="pp-wv__send">' + IC.subir + '</i></span></div>' +
      '<div class="pp-wv__sug"><span class="pp-wv__lgs"><img src="' + logo('NVDA') + '" alt="" width="22" height="22"></span><span><b>¿NVIDIA está cara o barata después del 3T?</b><small>Resultados, valuación y lo que tiene que pasar</small></span></div>' +
      '</div>';
  }
  function comunidad() {
    var lista = st.resumenes;
    var msgs = lista && lista.length ? lista.map(function (m) {
      var r = m.datos || {};
      return '<div class="pp-ch__m"><b>' + (r.momento === 'apertura' ? 'Apertura del mercado' : 'Cierre del mercado') + '</b>' +
        '<p>' + esc(r.clave || String(r.intro || '').split('. ')[0]) + '</p><em>' + hora(m.creado) + IC.ticks + '</em></div>';
    }).join('') : '<div class="pp-ch__m"><b>Apertura del mercado</b><p>Qué se mueve hoy en Wall Street y en el Merval, con dólares y bonos.</p><em>11:31' + IC.ticks + '</em></div>' +
      '<div class="pp-ch__m"><b>Cierre del mercado</b><p>Cómo terminó el día, qué subió, qué bajó y por qué.</p><em>18:30' + IC.ticks + '</em></div>';
    return '<div class="pp-ch">' + msgs + '</div>';
  }

  function herramientas() {
    var wa = window.MI_WA_COMUNIDAD;
    function card(cls, href, titulo, frase, pieza, extra, pie) {
      var tag = href ? 'a' : 'div';
      return '<' + tag + ' class="pp-tool ' + cls + '"' + (href ? ' href="' + href + '"' : '') + '>' +
        '<span class="pp-tool__h"><span class="pp-tool__t">' + titulo + '</span>' + (extra || '') + '</span>' +
        '<span class="pp-tool__f">' + esc(frase) + '</span>' + pieza +
        (pie || '<span class="pp-tool__go">Abrir<i>' + IC.ir + '</i></span>') + '</' + tag + '>';
    }
    var pieCom = '<span class="pp-tool__bs">' +
      '<a class="pp-b pp-b--lleno" href="#pro-chat">' + IC.web + 'Entrar a la comunidad</a>' +
      (wa ? '<a class="pp-b pp-b--wa" href="' + esc(wa) + '" target="_blank" rel="noopener">' + IC.wa + 'Canal de WhatsApp</a>' : '') +
      '</span>';
    return '<section class="pp-tools" aria-label="Qué incluye Manfredi Pro">' +
      card('pp-tool--inf', '#inversiones', 'Informes', 'Research completo de cada empresa: negocio, balances, riesgos y valuación.', papers()) +
      card('pp-tool--mx', '#pro-matriz', 'Matriz de ratios', 'Las 60 empresas que analizamos en una tabla: P/E, crecimiento, márgenes y flujo de caja, para compararlas de un vistazo.', matriz(), '<em class="pp-tag">' + (MATRIZ_LISTA ? 'Nuevo' : 'Próximamente') + '</em>') +
      card('pp-tool--wr', '#pro-warren', 'Warren <em>IA</em>', 'Tu analista: responde con los informes, tu cartera y datos en vivo.', warren()) +
      card('pp-tool--ch', '', 'Comunidad', 'Resumen del mercado antes de la apertura y al cierre, todos los días hábiles.', comunidad(), '<em class="pp-gratis">Gratis</em>', pieCom) +
      '</section>';
  }

  function ultimo() {
    if (!st.cat) return '';
    var t = Object.keys(st.cat).filter(function (k) { return !NO_EMPRESA[k]; })
      .sort(function (a, b) { return (st.cat[b].f || '').localeCompare(st.cat[a].f || ''); })[0];
    if (!t) return '';
    var d = st.cat[t];
    return '<a class="pp-ult" href="' + esc(d.href) + '" target="_blank" rel="noopener">' +
      '<span class="pp-ult__k">Último informe</span>' +
      '<img src="' + logo(t) + '" alt="" width="46" height="46" loading="lazy">' +
      '<span class="pp-ult__t"><b>' + esc(NOMBRES[t] || t) + '</b><i>' + esc(d.tesis) + '</i></span>' +
      '<span class="pp-ult__f">' + esc(d.q) + ' · ' + esc(fechaLarga(d.f)) + '</span>' +
      '<span class="pp-ult__go">' + IC.ir + '</span></a>';
  }

  function plan() {
    if (socio()) return '<section class="pp-plan pp-plan--socio"><p>¿Querés que armemos tu cartera juntos?</p><a class="pp-b" href="#asesoria">Asesoría personalizada en Balanz<i>' + IC.ir + '</i></a></section>';
    var p = promo();
    return '<section class="pp-plan">' +
      '<div class="pp-plan__izq">' +
        '<span class="pp-plan__k">' + IC.corona + 'Un solo plan</span>' +
        '<h3>Manfredi <em>Pro</em></h3>' +
        '<ul><li>Todos los informes, completos</li><li>Matriz de ratios con fair value' + (MATRIZ_LISTA ? '' : ' (muy pronto)') + '</li><li>Warren IA, 100 consultas por mes</li><li>Pedí el informe que quieras</li></ul>' +
      '</div>' +
      '<div class="pp-plan__der">' +
        '<span class="pp-plan__precio">' + (p ? '<s>USD ' + p.fmt(p.antes) + '</s>' : '') + '<b>' + esc(precioTxt()) + '</b><small>por mes</small></span>' +
        (p ? '<span class="pp-plan__promo"><span class="pp-sello">−' + p.off + '%</span>hasta el ' + esc(p.hasta) + '</span>' : '') +
        '<button type="button" class="pp-cta" data-pp-pagar><span>Sumarme a Pro</span><i>' + IC.flecha + '</i></button>' +
        '<button type="button" class="mi-muestra-b" data-muestra><i>' + IC.play + '</i>Cómo funciona</button>' +
        '<small class="pp-plan__mp">Mercado Pago · cancelás cuando quieras</small>' +
      '</div></section>';
  }

  /* ---------- pintar ---------- */
  function tickers() {
    var base = (st.cat ? Object.keys(st.cat) : Object.keys(NOMBRES)).filter(function (t) { return !NO_EMPRESA[t]; });
    if (st.cat) base.sort(function (a, b) { return (st.cat[b].f || '').localeCompare(st.cat[a].f || ''); });
    return base;
  }
  function pintar() {
    if (!root) return;
    root.innerHTML = '<div class="pp">' + hero(tickers()) + herramientas() + ultimo() + plan() + '</div>';
  }
  // luz que sigue al mouse en las tarjetas (como las sugerencias de Warren)
  function luz(e) {
    var c = e.target.closest && e.target.closest('.pp-tool, .pp-plan');
    if (!c) return;
    var r = c.getBoundingClientRect();
    c.style.setProperty('--mx', (e.clientX - r.left) + 'px');
    c.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }

  botonBarra();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', botonBarra);
  // la barra se rearma al iniciar/cerrar sesión: volvemos a poner el botón
  setInterval(botonBarra, 2000);
  if (!root) return;

  root.addEventListener('click', function (e) {
    if (e.target.closest('[data-pp-pagar]')) { e.preventDefault(); pagar(); return; }
    if (e.target.closest('[data-pp-marca]')) { e.preventDefault(); if (socio()) location.hash = 'inversiones'; else pagar(); }
  });
  root.addEventListener('pointermove', luz);

  pintar();
  fetch('informes/catalogo.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; })
    .then(function (c) { if (c) { st.cat = c; pintar(); } }).catch(function () {});
  fetch(COMUNIDAD + '/chat/gratis').then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    var res = ((d && d.mensajes) || []).filter(function (m) { return m.tipo === 'resumen' && !m.borrado; }).slice(-2);
    res.forEach(function (m) { if (typeof m.datos === 'string') { try { m.datos = JSON.parse(m.datos); } catch (e) { m.datos = {}; } } });
    if (res.length) { st.resumenes = res; pintar(); }
  }).catch(function () {});
  var ultimoEstado = socio();
  setInterval(function () { var s = socio(); if (s !== ultimoEstado) { ultimoEstado = s; pintar(); } }, 1500);
  window.ProPortada = { pintar: pintar };
})();
