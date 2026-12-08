/* Manfredi Pro · Portada (#pro).
   Lo primero que ve quien entra a Pro: qué incluye, las herramientas como accesos y el precio.
   Datos: informes/catalogo.json (scripts/catalogo-informes.mjs) y la membresía del sitio
   (window._miIsMember, window.MI_PROMO, openPaymentModal). Sin cifras sueltas: logos y piezas. */
(function () {
  var root = document.getElementById('proInicio');
  if (!root) return;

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

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function logo(t) { return 'assets/logos/' + t.toLowerCase().replace('.', '-') + '.png'; }
  function socio() { return !!(window._miIsMember && window._miIsMember()); }
  function pagar() { if (typeof window.openPaymentModal === 'function') window.openPaymentModal(); }
  function fechaLarga(iso) {
    return new Date(iso + 'T12:00:00-03:00').toLocaleDateString('es-AR', { day: 'numeric', month: 'long' });
  }
  function precio() {
    var p = window.MI_PROMO;
    if (p && p.on) return { txt: 'USD ' + p.usdTxt, antes: 'USD ' + p.fmt(p.antes), nota: p.motivo + ': ' + p.off + '% menos hasta el ' + p.hasta };
    return { txt: 'USD 15', antes: '', nota: '' };
  }

  var st = { cat: null };

  /* ---------- piezas ---------- */
  var IC = {
    libro: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/></svg>',
    matriz: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/></svg>',
    warren: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 4.6L18.5 9l-4.7 1.4L12 15l-1.8-4.6L5.5 9l4.7-1.4z"/><path d="M18.5 15l.8 2 2 .7-2 .8-.8 2-.7-2-2-.8 2-.7z"/></svg>',
    chat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12z"/></svg>',
    flecha: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    candado: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'
  };

  function hero(tks) {
    var s = socio(), p = precio();
    var acciones = s
      ? '<a class="pp-btn pp-btn--crema" href="#inversiones">Ir a los informes</a><a class="pp-btn" href="#pro-warren">Preguntarle a Warren</a>'
      : '<button type="button" class="pp-btn pp-btn--crema" data-pp-pagar>Sumarme a Pro' + '<span class="pp-btn__p">' + esc(p.txt) + ' por mes</span></button>' +
        '<a class="pp-btn" href="informes/msft.html" target="_blank" rel="noopener">Leer un informe gratis</a>';
    return '<header class="pp-hero">' +
      '<span class="pp-kick">' + (s ? 'Sos socio de Manfredi Pro' : 'Manfredi Pro') + '</span>' +
      '<h2 class="pp-title">Research de nivel institucional, <em>escrito para que lo entiendas.</em></h2>' +
      '<p class="pp-lede">Informes completos de más de 60 empresas de Estados Unidos y Argentina, una matriz para compararlas y un analista con IA que los leyó todos.</p>' +
      '<div class="pp-acc">' + acciones + '</div>' +
      (!s && p.nota ? '<p class="pp-nota"><span>' + esc(p.nota) + '</span> · Mercado Pago · cancelás cuando quieras</p>' : !s ? '<p class="pp-nota">Mercado Pago · cancelás cuando quieras</p>' : '') +
      '</header>' + cinta(tks);
  }

  // cinta de logos: dos filas que se deslizan en sentidos opuestos; al pasar el mouse se frenan
  function cinta(tks) {
    if (!tks.length) return '';
    var mitad = Math.ceil(tks.length / 2), a = tks.slice(0, mitad), b = tks.slice(mitad);
    function fila(arr, dir) {
      var items = arr.map(function (t) {
        return '<a class="pp-lg" href="informes/' + t.toLowerCase() + '.html" target="_blank" rel="noopener" title="' + esc(NOMBRES[t] || t) + '">' +
          '<img src="' + logo(t) + '" alt="" width="34" height="34" loading="lazy" onerror="this.parentNode.remove()"><span>' + esc(NOMBRES[t] || t) + '</span></a>';
      }).join('');
      return '<div class="pp-cinta__f pp-cinta__f--' + dir + '"><div class="pp-cinta__in">' + items + items + '</div></div>';
    }
    return '<div class="pp-cinta" aria-label="Empresas con informe">' + fila(a, 'izq') + fila(b, 'der') + '</div>';
  }

  function tapas(tks) {
    // tres tapas en abanico con los logos de los últimos informes
    return '<div class="pp-tapas" aria-hidden="true">' + tks.slice(0, 3).map(function (t, i) {
      return '<span class="pp-tapa pp-tapa--' + i + '"><img src="' + logo(t) + '" alt="" width="44" height="44" loading="lazy"><b>' + esc(t) + '</b><i></i><i></i><i></i></span>';
    }).join('') + '</div>';
  }
  function matrizMini(tks) {
    var filas = tks.slice(0, 4).map(function (t, i) {
      var w = [72, 54, 86, 40][i];
      return '<li><img src="' + logo(t) + '" alt="" width="20" height="20" loading="lazy"><b>' + esc(t) + '</b><span class="pp-mx__b"><i style="width:' + w + '%"></i></span>' +
        '<span class="pp-mx__l">' + IC.candado + '</span></li>';
    }).join('');
    return '<ul class="pp-mx" aria-hidden="true">' + filas + '</ul>';
  }
  function warrenMini() {
    return '<div class="pp-wv" aria-hidden="true"><span class="pp-wv__q">¿Apple o Microsoft, cuál está más cara?</span>' +
      '<span class="pp-wv__a">Según los dos informes, Apple cotiza bastante por encima de su fair value y Microsoft, un poco por debajo del suyo. La diferencia está en el margen…</span></div>';
  }
  function chatMini() {
    return '<div class="pp-ch" aria-hidden="true"><span class="pp-ch__m"><b>Resumen de apertura</b>Qué se mueve hoy en Wall Street y en el Merval, en un mensaje.<em>11:00</em></span>' +
      '<span class="pp-ch__m pp-ch__m--2"><b>Resumen de cierre</b>Cómo terminó el día, dólares y bonos.<em>18:30</em></span></div>';
  }

  function herramientas(tks) {
    function card(cls, href, ic, titulo, frase, pieza, etiqueta) {
      return '<a class="pp-tool ' + cls + '" href="' + href + '">' +
        '<span class="pp-tool__h"><span class="pp-tool__ic">' + ic + '</span>' + esc(titulo) + (etiqueta ? '<em class="pp-tag">' + esc(etiqueta) + '</em>' : '') + '</span>' +
        '<span class="pp-tool__f">' + esc(frase) + '</span>' + pieza +
        '<span class="pp-tool__go">Abrir' + IC.flecha + '</span></a>';
    }
    return '<section class="pp-tools" aria-label="Qué incluye Manfredi Pro">' +
      card('pp-tool--inf', '#inversiones', IC.libro, 'Informes', 'Cada empresa leída de punta a punta: negocio, balances, riesgos y valuación. Unas 20 páginas por informe, actualizadas cada trimestre.', tapas(tks)) +
      card('pp-tool--mx', '#pro-matriz', IC.matriz, 'Matriz de ratios', 'Todas las empresas en una tabla: ordená, filtrá y encontrá las que están por debajo de su fair value.', matrizMini(tks.slice(3)), 'Nuevo') +
      card('pp-tool--wr', '#pro-warren', IC.warren, 'Warren IA', 'Preguntale lo que quieras. Responde con los informes en la mano.', warrenMini()) +
      card('pp-tool--ch', '#pro-chat', IC.chat, 'Comunidad', 'Resumen de mercado antes de la apertura y al cierre, y la charla con otros inversores.', chatMini()) +
      '</section>';
  }

  function ultimo() {
    if (!st.cat) return '';
    var lista = Object.keys(st.cat).filter(function (t) { return !NO_EMPRESA[t]; })
      .sort(function (a, b) { return (st.cat[b].f || '').localeCompare(st.cat[a].f || ''); });
    var t = lista[0]; if (!t) return '';
    var d = st.cat[t];
    return '<section class="pp-ult">' +
      '<span class="pp-kick">Último informe publicado</span>' +
      '<a class="pp-ult__c" href="' + esc(d.href) + '" target="_blank" rel="noopener">' +
        '<img src="' + logo(t) + '" alt="" width="56" height="56" loading="lazy">' +
        '<span class="pp-ult__t"><b>' + esc(NOMBRES[t] || t) + '</b><span>' + esc(t) + ' · ' + esc(d.q) + ' · ' + esc(fechaLarga(d.f)) + '</span><i>' + esc(d.tesis) + '</i></span>' +
        '<span class="pp-btn pp-btn--crema">Leer el informe</span></a>' +
      '</section>';
  }

  function cierre() {
    if (socio()) {
      return '<section class="pp-fin pp-fin--socio"><p>¿Querés que armemos tu cartera juntos? <a href="#asesoria">Asesoría personalizada en Balanz' + IC.flecha + '</a></p></section>';
    }
    var p = precio();
    return '<section class="pp-fin">' +
      '<div class="pp-fin__t"><span class="pp-kick">Un solo plan</span><h3>Todo Manfredi Pro por ' + esc(p.txt) + ' al mes' + (p.antes ? ' <s>' + esc(p.antes) + '</s>' : '') + '.</h3>' +
      '<ul><li>Todos los informes, completos</li><li>Matriz de ratios con fair value</li><li>Warren IA, 100 consultas por mes</li><li>Pedí el informe de la empresa que quieras</li></ul></div>' +
      '<div class="pp-fin__b"><button type="button" class="pp-btn pp-btn--crema" data-pp-pagar>Sumarme a Pro</button><small>Pagás con Mercado Pago. Cancelás cuando quieras.</small></div>' +
      '</section>';
  }

  /* ---------- pintar ---------- */
  function tickers() {
    var base = st.cat ? Object.keys(st.cat) : Object.keys(NOMBRES);
    var orden = base.filter(function (t) { return !NO_EMPRESA[t]; });
    if (st.cat) orden.sort(function (a, b) { return (st.cat[b].f || '').localeCompare(st.cat[a].f || ''); });
    return orden;
  }
  function pintar() {
    var tks = tickers();
    root.innerHTML = '<div class="pp">' + hero(tks) + herramientas(tks) + ultimo() + cierre() + '</div>';
  }

  root.addEventListener('click', function (e) {
    if (e.target.closest('[data-pp-pagar]')) { e.preventDefault(); pagar(); }
  });

  pintar();
  fetch('informes/catalogo.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; })
    .then(function (c) { if (c) { st.cat = c; pintar(); } }).catch(function () {});
  // si cambia la sesión (o la membresía) se vuelve a pintar
  var ultimoEstado = socio();
  setInterval(function () { var s = socio(); if (s !== ultimoEstado) { ultimoEstado = s; pintar(); } }, 1500);
  window.ProPortada = { pintar: pintar };
})();
