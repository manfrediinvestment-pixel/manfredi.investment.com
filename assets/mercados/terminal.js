/* Mercados · diseño Terminal
   - window.mktDetail: panel derecho con el gráfico del activo elegido (en el
     celular se abre como hoja desde abajo). Velas o línea + volumen, con
     TradingView Lightweight Charts v5 y temporalidades 1D / 1M / YTD / 1A / 5A
     que salen del endpoint /serie del worker manfredi-mercados.
   - Vista grande (botón "Ampliar y dibujar" o doble clic en el gráfico):
     pantalla completa con zoom con la rueda, medias móviles, leyenda de la
     vela y herramientas de dibujo (tendencia, horizontal, zona, texto, medir).
     Los dibujos se guardan en este dispositivo (localStorage) por activo y se
     ven también en el panel chico.
   - window.mktFci: pestaña "Fondos comunes" con reports/fci.json (CAFCI, lo
     genera scripts/build_fci.py en el workflow diario). */
(function () {
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var SERIE = (LOCAL ? 'http://127.0.0.1:8790' : 'https://manfredi-mercados.nachito2502.workers.dev') + '/serie';
  var TF = [['1D', '1 día'], ['1M', '1 mes'], ['YTD', 'en el año'], ['1A', '1 año'], ['5A', '5 años']];
  var SIN_INTRADIARIO = { arg_bonds: 1, dolares: 1, riesgo: 1 };
  var MM = [[20, '#8ab4f8'], [50, '#c9a0ff'], [200, '#f4f7fb']];
  var COLORES = ['#f2c94c', '#f4f7fb', '#4fc48c', '#ee7369', '#8ab4f8'];
  var CACHE = {};

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function num(v, d) { return Number(v).toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function pct(v, d) { if (v == null || isNaN(v)) return '—'; d = d == null ? 2 : d; return (v > 0 ? '+' : v < 0 ? '−' : '') + num(Math.abs(v), d) + '%'; }
  function cls(v) { return v > 0 ? 'up' : v < 0 ? 'dn' : ''; }
  function precio(v, usd) { if (v == null || isNaN(v)) return '—'; var d = Math.abs(v) >= 1000 ? 0 : 2; return (usd === 'pts' ? '' : usd ? 'US$ ' : '$ ') + num(v, d); }
  function vol(n) { n = Number(n) || 0; if (!n) return '—'; if (n >= 1e12) return (n / 1e12).toFixed(1).replace('.', ',') + ' billones'; if (n >= 1e9) return (n / 1e9).toFixed(1).replace('.', ',') + ' mil M'; if (n >= 1e6) return (n / 1e6).toFixed(1).replace('.', ',') + ' M'; if (n >= 1e3) return (n / 1e3).toFixed(1).replace('.', ',') + ' mil'; return Math.round(n).toLocaleString('es-AR'); }
  function esCel() { return window.matchMedia('(max-width: 1000px)').matches; }
  function sinMov() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function conLC(cb) { var t0 = Date.now(); (function w() { if (window.LightweightCharts) return cb(window.LightweightCharts); if (Date.now() - t0 < 10000) setTimeout(w, 100); })(); }
  function tfTxt(tf) { return TF.find(function (t) { return t[0] === tf; })[1]; }
  function seg(id, label, items, on) {
    return '<div class="mt-seg" id="' + id + '" role="group" aria-label="' + label + '">' + items.map(function (t) {
      return '<button type="button" data-k="' + t[0] + '" class="' + (t[0] === on ? 'on' : '') + '"' + (t[2] ? ' disabled title="' + t[2] + '"' : '') + '>' + t[1] + '</button>';
    }).join('') + '</div>';
  }
  function alClic(el, cb) {
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-k]'); if (!b || b.disabled) return;
      [].forEach.call(el.children, function (x) { x.classList.toggle('on', x === b); });
      cb(b.dataset.k);
    });
  }
  function tfItems(o, on) { return TF.map(function (t) { return [t[0], t[0], t[0] === '1D' && SIN_INTRADIARIO[o.category] ? 'Sin datos intradiarios' : '']; }); }

  // íconos de la barra de herramientas (trazo fino, 20 px)
  var IC = {
    cursor: '<path d="M6 3.5l11 7.2-5 1.1-2.4 4.6z"/>',
    tendencia: '<path d="M4 17L16 5"/><circle cx="4" cy="17" r="1.6"/><circle cx="16" cy="5" r="1.6"/>',
    horizontal: '<path d="M2 10h16"/><circle cx="10" cy="10" r="1.6"/>',
    zona: '<rect x="3.5" y="5.5" width="13" height="9" rx="1"/><path d="M3.5 8.5h13" opacity=".5"/>',
    texto: '<path d="M4.5 5h11M10 5v11M7.5 16h5"/>',
    medir: '<path d="M5 15V5M5 5l-2 2.2M5 5l2 2.2M15 5v10M15 15l-2-2.2M15 15l2-2.2"/>',
    deshacer: '<path d="M7.5 6.5L4 10l3.5 3.5"/><path d="M4.5 10h7a4 4 0 010 8h-2"/>',
    borrar: '<path d="M4 6h12M8 6V4h4v2M6 6l.8 10.5h6.4L14 6"/>',
    ampliar: '<path d="M11.5 3.5h5v5M8.5 16.5h-5v-5M16.5 3.5l-5.5 5.5M3.5 16.5L9 11"/>',
    cerrar: '<path d="M5 5l10 10M15 5L5 15"/>'
  };
  function ic(n) { return '<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[n] + '</svg>'; }

  /* ------------------------------ datos ------------------------------ */
  function traer(o, tf) {
    var key = o.category + ':' + o.item.symbol + ':' + tf;
    if (CACHE[key]) return Promise.resolve(CACHE[key]);
    return fetch(SERIE + '?category=' + encodeURIComponent(o.category) + '&symbol=' + encodeURIComponent(o.item.symbol) + '&tf=' + tf, { signal: AbortSignal.timeout(15000) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) { var e = new Error(j && j.error || 'HTTP ' + r.status); e.propio = !!(j && j.error); throw e; } return j; }); })
      .then(function (j) {
        var pts = j.points || [];
        if (pts.length < 2) { var e = new Error('Sin datos para esta temporalidad'); e.propio = true; throw e; }
        CACHE[key] = j; return j;
      });
  }
  function kpis(pts, o) {
    var usd = o.currency === 'PTS' ? 'pts' : o.currency === 'USD'; // índices: en puntos
    var hi = Math.max.apply(null, pts.map(function (x) { return x.h; })), lo = Math.min.apply(null, pts.map(function (x) { return x.l; }));
    var k = [['Máximo', precio(hi, usd)], ['Mínimo', precio(lo, usd)]];
    if (pts.some(function (p) { return p.v > 0; })) k.push(['Volumen promedio', vol(pts.reduce(function (t, x) { return t + x.v; }, 0) / pts.length)], ['Volumen hoy', vol(o.volume)]);
    return k.map(function (x) { return '<div><small>' + x[0] + '</small><b>' + x[1] + '</b></div>'; }).join('');
  }
  function variacion(pts) { var a = pts[0].o || pts[0].c; return (pts[pts.length - 1].c / a - 1) * 100; }

  /* ------------------------------ gráfico ------------------------------ */
  function crearGrafico(el, usd, grande) {
    var LC = window.LightweightCharts;
    var ch = LC.createChart(el, {
      autoSize: true,
      layout: { background: { type: 'solid', color: 'transparent' }, textColor: 'rgba(244,247,251,.86)', fontFamily: "'IBM Plex Mono', ui-monospace, monospace", fontSize: grande ? 12 : 11, attributionLogo: true,
        panes: { separatorColor: '#1c2b44', separatorHoverColor: 'rgba(238,242,248,.25)', enableResize: true } },
      grid: { vertLines: { visible: !!grande, color: 'rgba(238,242,248,.035)' }, horzLines: { color: 'rgba(238,242,248,.045)' } },
      rightPriceScale: { borderVisible: false, scaleMargins: { top: .1, bottom: .06 } },
      timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false, fixLeftEdge: true, fixRightEdge: !grande, rightOffset: grande ? 8 : 0 },
      crosshair: { mode: grande ? LC.CrosshairMode.Normal : LC.CrosshairMode.Magnet, vertLine: { color: 'rgba(238,242,248,.35)', labelBackgroundColor: '#1d3357', style: 3 }, horzLine: { color: 'rgba(238,242,248,.25)', labelBackgroundColor: '#1d3357', style: 3 } },
      localization: { locale: 'es-AR',
        timeFormatter: function (t) { return new Date(t * 1000).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', day: '2-digit', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' }); } },
      // en el panel la rueda hace scroll de la página; en la vista grande hace zoom
      handleScale: { mouseWheel: !!grande, pinch: true, axisPressedMouseMove: true },
      handleScroll: { mouseWheel: !!grande, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false }
    });
    var fmtP = function (p) { return (usd === 'pts' ? '' : usd ? 'US$ ' : '$ ') + Number(p).toLocaleString('es-AR', { maximumFractionDigits: Math.abs(p) >= 1000 ? 0 : 2 }); };
    var fmt = { type: 'custom', minMove: 0.01, formatter: fmtP };
    // la línea toma verde o rojo según cómo le fue al activo en el período elegido (se pinta en datos())
    var area = ch.addSeries(LC.AreaSeries, { priceFormat: fmt, lineWidth: 1.6, crosshairMarkerBorderColor: '#060d19', crosshairMarkerRadius: 4 }, 0);
    var velas = ch.addSeries(LC.CandlestickSeries, { priceFormat: fmt, upColor: '#4fc48c', downColor: '#ee7369', borderVisible: false, wickUpColor: '#4fc48c', wickDownColor: '#ee7369', visible: false }, 0);
    var medias = MM.map(function (m) { return ch.addSeries(LC.LineSeries, { priceFormat: fmt, color: m[1], lineWidth: 1.2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, visible: false }, 0); });
    var volumen = ch.addSeries(LC.HistogramSeries, { priceFormat: { type: 'volume' }, priceLineVisible: false, lastValueVisible: false }, 1);
    var modo = 'linea', conVol = true, hayVol = true, mmOn = {}, pts = [], porT = {};
    function aplicar() {
      var v = hayVol && conVol, p = ch.panes();
      area.applyOptions({ visible: modo !== 'velas' });
      velas.applyOptions({ visible: modo === 'velas' });
      volumen.applyOptions({ visible: v });
      medias.forEach(function (s, i) { s.applyOptions({ visible: !!mmOn[MM[i][0]] && pts.length > MM[i][0] }); });
      if (p[1]) { p[0].setStretchFactor(v ? 4 : 1); p[1].setStretchFactor(v ? 1 : 0.0001); }
    }
    aplicar();
    // al cambiar el ancho de la ventana Lightweight Charts conserva el ancho de
    // cada vela y recorta el período (al achicar y volver, el gráfico quedaba
    // corrido). Acá se guarda el rango que se estaba mirando y se repone.
    var ts = ch.timeScale(), anchoPrev = ts.width(), rango = null, bloqueo = 0;
    function igual(a, b) { return Math.abs(a.from - b.from) < 0.01 && Math.abs(a.to - b.to) < 0.01; }
    ts.subscribeVisibleLogicalRangeChange(function (r) {
      if (!r) return;
      // justo después de un cambio de tamaño el gráfico se reacomoda solo:
      // en esa ventanita se ignora y se vuelve al rango guardado
      if (Date.now() < bloqueo) { if (rango && !igual(r, rango)) ts.setVisibleLogicalRange(rango); return; }
      rango = { from: r.from, to: r.to };
    });
    ts.subscribeSizeChange(function (w) {
      if (w === anchoPrev) return;
      anchoPrev = w;
      if (!rango || !pts.length) return;
      bloqueo = Date.now() + 350;
      ts.setVisibleLogicalRange(rango);
    });
    aplicar();
    return {
      ch: ch, fmt: fmtP,
      cuadricula: function (on) { ch.applyOptions({ grid: { vertLines: { visible: on && !!grande }, horzLines: { visible: on } } }); },
      principal: function () { return modo === 'velas' ? velas : area; },
      tiempos: function () { return pts.map(function (p) { return p.t; }); },
      punto: function (t) { return porT[t]; },
      modo: function (m) { modo = m; aplicar(); },
      volumen: function (on) { conVol = on; aplicar(); },
      media: function (n, on) { mmOn[n] = on; aplicar(); },
      datos: function (nuevos) {
        pts = nuevos; porT = {};
        pts.forEach(function (p) { porT[p.t] = p; });
        var sube = pts[pts.length - 1].c >= (pts[0].o || pts[0].c);
        var rgb = sube ? '79,196,140' : '238,115,105', hex = sube ? '#4fc48c' : '#ee7369';
        area.applyOptions({ lineColor: hex, topColor: 'rgba(' + rgb + ',.16)', bottomColor: 'rgba(' + rgb + ',0)', priceLineColor: 'rgba(' + rgb + ',.6)', crosshairMarkerBackgroundColor: hex });
        velas.applyOptions({ priceLineColor: 'rgba(' + rgb + ',.6)' });
        area.setData(pts.map(function (p) { return { time: p.t, value: p.c }; }));
        velas.setData(pts.map(function (p) { return { time: p.t, open: p.o, high: p.h, low: p.l, close: p.c }; }));
        medias.forEach(function (s, i) {
          var n = MM[i][0], out = [], sum = 0;
          pts.forEach(function (p, j) { sum += p.c; if (j >= n) sum -= pts[j - n].c; if (j >= n - 1) out.push({ time: p.t, value: sum / n }); });
          s.setData(out);
        });
        hayVol = pts.some(function (p) { return p.v > 0; });
        volumen.setData(hayVol ? pts.map(function (p) { return { time: p.t, value: p.v, color: p.c >= p.o ? 'rgba(79,196,140,.32)' : 'rgba(238,115,105,.32)' }; }) : []);
        aplicar();
        ts.fitContent();
        anchoPrev = ts.width(); rango = null; bloqueo = 0; // lo completa el aviso de cambio de rango cuando fitContent se aplica
        return hayVol;
      },
      quitar: function () { ch.remove(); }
    };
  }

  /* ------------------------------ dibujos ------------------------------
     Capa SVG encima del panel de precio. Cada dibujo guarda puntos en
     {t: tiempo unix, p: precio}, así sobrevive a cambiar de temporalidad.
     El tiempo se pasa a "índice lógico" fraccionario sobre las velas cargadas
     (con extrapolación a la derecha para poder dibujar hacia el futuro). */
  var DIB_KEY = 'mt-dibujos:';
  function leerDib(k) { try { return JSON.parse(localStorage.getItem(DIB_KEY + k)) || []; } catch (e) { return []; } }
  function guardarDib(k, l) { try { if (l.length) localStorage.setItem(DIB_KEY + k, JSON.stringify(l)); else localStorage.removeItem(DIB_KEY + k); } catch (e) {} }
  function durTxt(s) {
    s = Math.abs(s);
    if (s >= 86400 * 1.5) { var d = Math.round(s / 86400); return d + (d === 1 ? ' día' : ' días'); }
    if (s >= 3600) return num(s / 3600, 1).replace(/,0$/, '') + ' h';
    return Math.round(s / 60) + ' min';
  }

  function Dibujos(host, g, editable, onCambio) {
    var NS = 'http://www.w3.org/2000/svg', uid = 'd' + Math.random().toString(36).slice(2, 8);
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'mt-dib' + (editable ? ' ed' : ''));
    host.appendChild(svg);
    var cap = null;
    if (editable) { cap = document.createElement('div'); cap.className = 'mt-dib-cap'; host.appendChild(cap); }
    var S = { k: null, l: [], sel: null, tool: 'cursor', color: COLORES[0], bor: null, hist: [], G: null, raf: 0, arr: null, input: null };

    function avisar() { if (onCambio) onCambio(S); }
    function snap() { S.hist.push(JSON.stringify(S.l)); if (S.hist.length > 60) S.hist.shift(); }
    function persistir() { guardarDib(S.k, S.l); avisar(); }

    // tiempo <-> índice lógico
    function T2L(t) {
      var ts = g.tiempos(), n = ts.length; if (!n) return 0;
      var paso = n > 1 ? (ts[n - 1] - ts[0]) / (n - 1) : 86400;
      if (t <= ts[0]) return (t - ts[0]) / paso;
      if (t >= ts[n - 1]) return n - 1 + (t - ts[n - 1]) / (n > 1 ? ts[n - 1] - ts[n - 2] : paso);
      var lo = 0, hi = n - 1;
      while (hi - lo > 1) { var m = (lo + hi) >> 1; if (ts[m] <= t) lo = m; else hi = m; }
      return lo + (t - ts[lo]) / (ts[hi] - ts[lo]);
    }
    function L2T(l) {
      var ts = g.tiempos(), n = ts.length; if (!n) return 0;
      var paso = n > 1 ? (ts[n - 1] - ts[0]) / (n - 1) : 86400;
      if (l <= 0) return Math.round(ts[0] + l * paso);
      if (l >= n - 1) return Math.round(ts[n - 1] + (l - n + 1) * (n > 1 ? ts[n - 1] - ts[n - 2] : paso));
      var i = Math.floor(l); return Math.round(ts[i] + (l - i) * (ts[i + 1] - ts[i]));
    }
    function geo() {
      var ts = g.ch.timeScale(), x0 = ts.logicalToCoordinate(0), x1 = ts.logicalToCoordinate(1), pane = g.ch.panes()[0];
      if (x0 == null || x1 == null || !pane || !g.tiempos().length) return null;
      return { x0: x0, sp: (x1 - x0) || 1, W: ts.width(), H: pane.getHeight(), Wt: host.clientWidth };
    }
    function X(t) { return S.G.x0 + T2L(t) * S.G.sp; }
    function Y(p) { var y = g.principal().priceToCoordinate(p); return y == null ? -9999 : y; }
    function aPunto(x, y) { var p = g.principal().coordinateToPrice(y); return { t: L2T((x - S.G.x0) / S.G.sp), p: p == null ? 0 : +p }; }

    function figura(d, bor) {
      var c = d.color || COLORES[0], s = '', sel = !bor && d.id === S.sel, a = d.a, b = d.b || d.a;
      var ax = X(a.t), ay = Y(a.p), bx = X(b.t), by = Y(b.p), W = S.G.W;
      var hit = editable && !bor ? ' class="hit" data-id="' + d.id + '"' : '';
      var asas = function (pts) { return sel ? pts.map(function (q) { return '<circle class="asa" data-id="' + d.id + '" data-h="' + q[2] + '" cx="' + q[0] + '" cy="' + q[1] + '" r="5.5" stroke="' + c + '"/>'; }).join('') : ''; };
      if (d.tipo === 'tendencia') {
        s = '<line x1="' + ax + '" y1="' + ay + '" x2="' + bx + '" y2="' + by + '" stroke="' + c + '" stroke-width="' + (sel ? 2.4 : 1.8) + '" stroke-linecap="round"/>' +
          '<line' + hit + ' x1="' + ax + '" y1="' + ay + '" x2="' + bx + '" y2="' + by + '"/>' + asas([[ax, ay, 'a'], [bx, by, 'b']]);
      } else if (d.tipo === 'horizontal') {
        s = '<line x1="0" y1="' + ay + '" x2="' + W + '" y2="' + ay + '" stroke="' + c + '" stroke-width="' + (sel ? 2 : 1.4) + '" stroke-dasharray="6 4"/>' +
          '<line' + hit + ' x1="0" y1="' + ay + '" x2="' + W + '" y2="' + ay + '"/>';
      } else if (d.tipo === 'zona') {
        var x = Math.min(ax, bx), y = Math.min(ay, by), w = Math.abs(bx - ax), h = Math.abs(by - ay);
        s = '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '" fill-opacity=".1" stroke="' + c + '" stroke-opacity="' + (sel ? 1 : .7) + '" stroke-width="1.2"/>' +
          (hit ? '<rect' + hit + ' x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '"/>' : '') + asas([[ax, ay, 'a'], [bx, by, 'b']]);
      } else if (d.tipo === 'texto') {
        s = '<text x="' + ax + '" y="' + ay + '" fill="' + c + '" class="mt-dib-tx' + (sel ? ' sel' : '') + '">' + esc(d.texto) + '</text>' +
          (hit ? '<text' + hit + ' x="' + ax + '" y="' + ay + '" class="mt-dib-tx">' + esc(d.texto) + '</text>' : '');
      } else if (d.tipo === 'medir') {
        var v = (b.p / a.p - 1) * 100, col = v >= 0 ? '#4fc48c' : '#ee7369';
        var mx = Math.min(ax, bx), my = Math.min(ay, by), mw = Math.abs(bx - ax), mh = Math.abs(by - ay);
        var txt = pct(v) + '  ·  ' + (b.p - a.p >= 0 ? '+' : '−') + g.fmt(Math.abs(b.p - a.p)) + '  ·  ' + durTxt(b.t - a.t);
        var lw = txt.length * 7.1 + 18, lx = Math.max(4, Math.min(W - lw - 4, (ax + bx) / 2 - lw / 2)), ly = by >= ay ? by + 10 : by - 34;
        s = '<rect x="' + mx + '" y="' + my + '" width="' + mw + '" height="' + mh + '" fill="' + col + '" fill-opacity=".12"/>' +
          '<line x1="' + ax + '" y1="' + ay + '" x2="' + bx + '" y2="' + by + '" stroke="' + col + '" stroke-width="1.4"/>' +
          '<rect x="' + lx + '" y="' + ly + '" width="' + lw + '" height="24" rx="6" fill="#0b1629" stroke="' + col + '" stroke-opacity=".7"/>' +
          '<text x="' + (lx + lw / 2) + '" y="' + (ly + 16) + '" fill="' + col + '" class="mt-dib-med">' + esc(txt) + '</text>' +
          (hit ? '<rect' + hit + ' x="' + mx + '" y="' + my + '" width="' + mw + '" height="' + mh + '"/>' : '') + asas([[ax, ay, 'a'], [bx, by, 'b']]);
      }
      return s;
    }
    function etiqueta(d) { // precio de la horizontal sobre la escala de la derecha
      if (d.tipo !== 'horizontal') return '';
      var y = Y(d.a.p), x = S.G.W + 1, w = Math.max(S.G.Wt - S.G.W - 2, 40), c = d.color || COLORES[0];
      return '<rect x="' + x + '" y="' + (y - 10) + '" width="' + w + '" height="20" rx="3" fill="' + c + '"/><text x="' + (x + 6) + '" y="' + (y + 4) + '" class="mt-dib-pl">' + esc(g.fmt(d.a.p)) + '</text>';
    }
    function pintar() {
      S.raf = 0;
      S.G = geo();
      if (!S.G) { svg.innerHTML = ''; return; }
      svg.setAttribute('width', S.G.Wt); svg.setAttribute('height', S.G.H);
      if (cap) { cap.style.width = S.G.W + 'px'; cap.style.height = S.G.H + 'px'; }
      var todos = S.bor ? S.l.concat([S.bor]) : S.l;
      svg.innerHTML = '<defs><clipPath id="' + uid + '"><rect x="0" y="0" width="' + S.G.W + '" height="' + S.G.H + '"/></clipPath></defs>' +
        '<g clip-path="url(#' + uid + ')">' + todos.map(function (d) { return figura(d, d === S.bor); }).join('') + '</g>' +
        '<g>' + S.l.map(etiqueta).join('') + '</g>';
    }
    function luego() { if (!S.raf) S.raf = requestAnimationFrame(pintar); }

    var ts = g.ch.timeScale();
    ts.subscribeVisibleLogicalRangeChange(luego);
    ts.subscribeSizeChange(luego);
    g.ch.subscribeCrosshairMove(luego);
    host.addEventListener('wheel', luego, { passive: true });
    host.addEventListener('pointermove', function () { if (!S.arr) luego(); });
    var ro = window.ResizeObserver ? new ResizeObserver(luego) : null; if (ro) ro.observe(host);

    function local(e) { var r = host.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function nuevoId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
    function buscar(id) { for (var i = 0; i < S.l.length; i++) if (S.l[i].id === id) return S.l[i]; return null; }
    function seleccionar(id) { S.sel = id; var d = buscar(id); if (d) S.color = d.color; avisar(); luego(); }

    function terminar(d) {
      var G = S.G, b = d.b || d.a;
      if (d.tipo !== 'horizontal' && d.tipo !== 'texto' && Math.abs(X(d.a.t) - X(b.t)) < 4 && Math.abs(Y(d.a.p) - Y(b.p)) < 4) { S.bor = null; luego(); return; }
      delete d._x; delete d._y; delete d._mov;
      snap(); d.id = nuevoId(); S.l.push(d); S.bor = null;
      persistir(); herramienta('cursor'); seleccionar(d.id);
    }
    function pedirTexto(x, y, d) {
      cerrarTexto(false);
      var inp = document.createElement('input');
      inp.type = 'text'; inp.className = 'mt-dib-in'; inp.maxLength = 80; inp.placeholder = 'Escribí y apretá Enter';
      inp.value = d ? d.texto : ''; inp.style.left = Math.max(4, Math.min(x, host.clientWidth - 230)) + 'px'; inp.style.top = Math.max(4, y - 18) + 'px';
      inp.style.color = d ? d.color : S.color;
      host.appendChild(inp);
      S.input = { el: inp, x: x, y: y, d: d };
      inp.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') cerrarTexto(true); else if (e.key === 'Escape') cerrarTexto(false); });
      inp.addEventListener('blur', function () { cerrarTexto(true); });
      inp.focus(); setTimeout(function () { if (S.input && S.input.el === inp) inp.focus(); }, 0);
    }
    function cerrarTexto(ok) {
      var I = S.input; if (!I) return; S.input = null;
      var v = I.el.value.trim(); I.el.remove();
      if (!ok) return;
      if (I.d) { if (v && v !== I.d.texto) { snap(); I.d.texto = v; persistir(); } else if (!v) { snap(); S.l = S.l.filter(function (z) { return z !== I.d; }); S.sel = null; persistir(); } luego(); return; }
      if (v) { var p = aPunto(I.x, I.y); terminar({ tipo: 'texto', a: p, texto: v, color: S.color }); }
      else herramienta('cursor');
    }

    if (editable) {
      // crear: la capa de captura solo existe mientras hay una herramienta elegida
      cap.addEventListener('pointerdown', function (e) {
        if (e.button) return; e.preventDefault();
        S.G = geo(); if (!S.G) return;
        var q = local(e), p = aPunto(q.x, q.y), t = S.tool;
        if (t === 'horizontal') return terminar({ tipo: 'horizontal', a: p, color: S.color });
        if (t === 'texto') return pedirTexto(q.x, q.y, null);
        if (S.bor) { S.bor.b = p; return terminar(S.bor); }
        S.bor = { tipo: t, a: p, b: p, color: S.color, _x: q.x, _y: q.y };
        try { cap.setPointerCapture(e.pointerId); } catch (er) {}
        luego();
      });
      cap.addEventListener('pointermove', function (e) {
        if (!S.bor) return; var q = local(e); S.bor.b = aPunto(q.x, q.y); S.bor._mov = S.bor._mov || Math.hypot(q.x - S.bor._x, q.y - S.bor._y) > 8; luego();
      });
      cap.addEventListener('pointerup', function (e) { if (S.bor && S.bor._mov) { var q = local(e); S.bor.b = aPunto(q.x, q.y); terminar(S.bor); } });
      // mover / estirar un dibujo ya hecho
      svg.addEventListener('pointerdown', function (e) {
        var el = e.target.closest('[data-id]'); if (!el || e.button) return;
        e.preventDefault(); e.stopPropagation();
        var d = buscar(el.getAttribute('data-id')); if (!d) return;
        seleccionar(d.id); S.G = geo();
        var q = local(e);
        S.arr = { d: d, h: el.getAttribute('data-h'), q: q, a: { x: X(d.a.t), y: Y(d.a.p) }, b: d.b ? { x: X(d.b.t), y: Y(d.b.p) } : null, antes: JSON.stringify(S.l), mov: false };
        try { svg.setPointerCapture(e.pointerId); } catch (er) {}
      });
      svg.addEventListener('pointermove', function (e) {
        var A = S.arr; if (!A) return;
        var q = local(e), dx = q.x - A.q.x, dy = q.y - A.q.y;
        if (!A.mov && Math.hypot(dx, dy) < 3) return; A.mov = true;
        if (A.h) A.d[A.h] = aPunto(A[A.h].x + dx, A[A.h].y + dy);
        else { A.d.a = aPunto(A.a.x + dx, A.a.y + dy); if (A.b) A.d.b = aPunto(A.b.x + dx, A.b.y + dy); }
        pintar();
      });
      var soltar = function () { var A = S.arr; if (!A) return; S.arr = null; if (A.mov) { S.hist.push(A.antes); persistir(); } };
      svg.addEventListener('pointerup', soltar); svg.addEventListener('pointercancel', soltar);
      svg.addEventListener('dblclick', function (e) {
        // con el puntero capturado el destino del doble clic es el svg: se usa el dibujo elegido
        var el = e.target.closest('[data-id]'), d = buscar(el ? el.getAttribute('data-id') : S.sel);
        if (d && d.tipo === 'texto') { e.stopPropagation(); S.G = geo(); pedirTexto(X(d.a.t), Y(d.a.p), d); }
      });
      // tocar el gráfico vacío saca la selección
      host.addEventListener('pointerdown', function (e) { if (S.sel && !e.target.closest('[data-id]') && e.target !== cap) { S.sel = null; avisar(); luego(); } }, true);
    }

    function herramienta(t) {
      S.tool = t; S.bor = null;
      if (cap) cap.classList.toggle('on', t !== 'cursor');
      host.classList.toggle('dibujando', t !== 'cursor');
      if (t !== 'cursor') S.sel = null;
      avisar(); luego();
    }
    return {
      st: S,
      cargar: function (k) { S.k = k; S.l = leerDib(k); S.sel = null; S.hist = []; S.bor = null; avisar(); luego(); },
      recargar: function () { if (S.k) { S.l = leerDib(S.k); luego(); } },
      pintar: luego,
      herramienta: herramienta,
      color: function (c) { S.color = c; var d = buscar(S.sel); if (d && d.color !== c) { snap(); d.color = c; persistir(); } avisar(); luego(); },
      borrarSel: function () { if (!S.sel) return false; snap(); S.l = S.l.filter(function (d) { return d.id !== S.sel; }); S.sel = null; persistir(); luego(); return true; },
      borrarTodo: function () { if (!S.l.length) return; snap(); S.l = []; S.sel = null; persistir(); luego(); },
      deshacer: function () { if (!S.hist.length) return; S.l = JSON.parse(S.hist.pop()); S.sel = null; persistir(); luego(); },
      cancelar: function () { if (S.input) { cerrarTexto(false); return true; } if (S.bor || S.tool !== 'cursor') { herramienta('cursor'); return true; } if (S.sel) { S.sel = null; avisar(); luego(); return true; } return false; },
      escribiendo: function () { return !!S.input; },
      quitar: function () { if (ro) ro.disconnect(); if (S.raf) cancelAnimationFrame(S.raf); svg.remove(); if (cap) cap.remove(); }
    };
  }

  /* ------------------------------ panel ------------------------------ */
  var st = { cur: null, tf: '1A', modo: 'linea', vol: true, /* panel chico: siempre línea + volumen; velas y demás, en la vista grande */ g: null, dib: null, req: 0 };
  function claveDib(o) { return o.category + ':' + o.item.symbol; }

  function marcar() {
    var c = st.cur;
    document.querySelectorAll('#mktTableBody .mkt-row, #mktSearchResults .mkt-row').forEach(function (r) {
      r.classList.toggle('mt-sel', !!c && r.getAttribute('data-symbol') === c.item.symbol && r.getAttribute('data-category') === c.category);
    });
  }
  function cabecera(o, idVar) {
    var item = o.item, nombre = item.name && item.name !== item.symbol ? item.name : item.symbol;
    var hoy = o.change == null ? '' : '<span class="mt-d-hoy ' + cls(o.change) + '">' + pct(o.change) + ' hoy</span>';
    return '<div class="mt-d-h">' + o.logoHTML + '<div><h3>' + esc(nombre) + '</h3><small>' + esc(item.symbol) + ' · ' + esc(o.label) + '</small></div></div>' +
      '<div class="mt-d-px"><b>' + o.priceHTML + '</b>' + hoy + '<span class="mt-d-var"><span id="' + idVar + '"></span><small id="' + idVar + 'L"></small></span></div>';
  }

  function show(o) {
    var panel = $('mktDetail');
    if (!panel) return;
    st.cur = o;
    if (SIN_INTRADIARIO[o.category] && st.tf === '1D') st.tf = '1M';
    var usd = o.currency === 'PTS' ? 'pts' : o.currency === 'USD'; // índices: en puntos
    panel.innerHTML =
      '<button type="button" class="mt-d-close" aria-label="Cerrar">&times;</button>' +
      '<div class="mt-d-top"><div class="mt-d-id">' + cabecera(o, 'mtVar') + '</div>' +
      '<div class="mt-d-ctl">' + seg('mtTf', 'Temporalidad', tfItems(o), st.tf) +
      '<button type="button" class="mt-ampliar" id="mtAmpliar" title="Abrir el gráfico en pantalla completa con herramientas para dibujar">' + ic('ampliar') + '<span>Ampliar y dibujar</span></button></div></div>' +
      '<div class="mt-d-chart" id="mtChartBox"><div class="mt-d-cv" id="mtChart"></div><div class="mt-d-msg" id="mtMsg" hidden></div></div>' +
      '<div class="mt-d-kpis" id="mtKpis"></div>';
    marcar();
    if (esCel()) { panel.classList.add('open'); document.body.classList.add('mt-sheet-open'); }
    else if (o.traer) {
      var r = panel.getBoundingClientRect();
      if (r.top < 70 || r.bottom > innerHeight) panel.scrollIntoView({ behavior: sinMov() ? 'auto' : 'smooth', block: 'center' });
    }
    panel.querySelector('.mt-d-close').addEventListener('click', cerrar);
    alClic($('mtTf'), function (k) { st.tf = k; cargar(); });
    $('mtAmpliar').addEventListener('click', function () { grande.abrir(); });
    $('mtChartBox').addEventListener('dblclick', function () { grande.abrir(); });
    if (st.dib) { st.dib.quitar(); st.dib = null; }
    if (st.g) { st.g.quitar(); st.g = null; }
    conLC(function () {
      if (st.cur !== o) return;
      st.g = crearGrafico($('mtChart'), usd, false);
      st.g.modo(st.modo);
      st.g.volumen(st.vol);
      st.dib = Dibujos($('mtChartBox'), st.g, false);
      cargar();
    });
  }

  function cargar() {
    var o = st.cur, tf = st.tf, id = ++st.req;
    var msg = $('mtMsg');
    msg.hidden = false; msg.textContent = 'Cargando gráfico…'; msg.className = 'mt-d-msg';
    traer(o, tf).then(function (j) {
      if (id !== st.req || !st.g) return;
      var pts = j.points;
      msg.hidden = true;
      var hayVol = st.g.datos(pts);
      st.dib.cargar(claveDib(o));
      var v = variacion(pts);
      $('mtVar').textContent = pct(v); $('mtVar').className = cls(v);
      $('mtVarL').textContent = 'en ' + tfTxt(tf);
      $('mtKpis').innerHTML = kpis(pts, o);
    }).catch(function (e) {
      if (id !== st.req) return;
      msg.hidden = false; msg.className = 'mt-d-msg err';
      msg.textContent = e && e.propio ? e.message + '.' : 'No pudimos cargar el gráfico. Probá de nuevo en un momento.';
      $('mtVar').textContent = ''; $('mtVarL').textContent = ''; $('mtKpis').innerHTML = '';
    });
  }

  function cerrar() {
    var panel = $('mktDetail');
    if (panel) panel.classList.remove('open');
    document.body.classList.remove('mt-sheet-open');
  }

  /* --------------------------- vista grande --------------------------- */
  var grande = (function () {
    var X = { o: null, tf: '1A', modo: 'linea', vol: true, mm: {}, g: null, dib: null, req: 0, el: null, foco: null, borrarArmado: 0 };
    var HERR = [['cursor', 'Cursor', 'V'], ['tendencia', 'Línea de tendencia', 'T'], ['horizontal', 'Línea horizontal', 'H'], ['zona', 'Zona (rectángulo)', 'R'], ['texto', 'Texto o título', 'X'], ['medir', 'Medir variación', 'M']];

    function abrir() {
      var o = st.cur; if (!o || !window.LightweightCharts) return;
      X.o = o; X.tf = st.tf; X.modo = st.modo; X.vol = st.vol;
      try { X.grid = localStorage.getItem('mt-cuadricula') !== '0'; } catch (er) { X.grid = true; }
      X.foco = document.activeElement;
      var el = document.createElement('div');
      el.className = 'mtx'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Gráfico ampliado de ' + o.item.symbol);
      el.innerHTML =
        '<header class="mtx-top"><div class="mtx-id">' + cabecera(o, 'mtxVar') + '</div>' +
        '<div class="mtx-ctl">' + seg('mtxTf', 'Temporalidad', tfItems(o), X.tf) +
        seg('mtxModo', 'Tipo de gráfico', [['linea', 'Línea'], ['velas', 'Velas']], X.modo) +
        '<div class="mtx-togs"><button type="button" class="mt-tog' + (X.vol ? ' on' : '') + '" id="mtxVol" aria-pressed="' + X.vol + '">Volumen</button>' +
        '<button type="button" class="mt-tog' + (X.grid ? ' on' : '') + '" id="mtxGrid" aria-pressed="' + X.grid + '" title="Mostrar u ocultar las líneas de fondo del gráfico">Cuadrícula</button>' +
        MM.map(function (m) { return '<button type="button" class="mt-tog mt-mm" data-mm="' + m[0] + '" aria-pressed="' + !!X.mm[m[0]] + '" style="--mm:' + m[1] + '" title="Media móvil de ' + m[0] + ' velas"><i></i>MM ' + m[0] + '</button>'; }).join('') + '</div>' +
        '<button type="button" class="mtx-x" id="mtxCerrar" aria-label="Cerrar (Esc)">' + ic('cerrar') + '</button></div></header>' +
        '<div class="mtx-main"><nav class="mtx-tools" id="mtxTools" aria-label="Herramientas de dibujo">' +
        HERR.map(function (h) { return '<button type="button" data-t="' + h[0] + '" aria-label="' + h[1] + '" data-tip="' + h[1] + ' · ' + h[2] + '">' + ic(h[0]) + '</button>'; }).join('') +
        '<span class="mtx-sep"></span><div class="mtx-col" id="mtxCol" role="group" aria-label="Color">' + COLORES.map(function (c) { return '<button type="button" data-c="' + c + '" style="--c:' + c + '" aria-label="Color"></button>'; }).join('') + '</div>' +
        '<span class="mtx-sep"></span>' +
        '<button type="button" id="mtxUndo" aria-label="Deshacer" data-tip="Deshacer · Ctrl+Z">' + ic('deshacer') + '</button>' +
        '<button type="button" id="mtxDel" aria-label="Borrar" data-tip="Borrar el elegido · Supr">' + ic('borrar') + '</button>' +
        '<button type="button" id="mtxDelAll" class="mtx-all" data-tip="Borrar todos los dibujos">Todo</button></nav>' +
        '<div class="mtx-chart" id="mtxBox"><div class="mtx-cv" id="mtxChart"></div><div class="mtx-leg" id="mtxLeg"></div><div class="mt-d-msg" id="mtxMsg" hidden></div></div></div>' +
        '<footer class="mtx-foot"><div class="mt-d-kpis" id="mtxKpis"></div><p class="mtx-nota" id="mtxNota"></p></footer>';
      document.body.appendChild(el);
      X.el = el;
      document.documentElement.classList.add('mtx-on');
      requestAnimationFrame(function () { el.classList.add('in'); });

      alClic($('mtxTf'), function (k) { X.tf = k; traerX(); });
      alClic($('mtxModo'), function (k) { X.modo = k; X.g.modo(k); X.dib.pintar(); });
      $('mtxVol').addEventListener('click', function () { X.vol = !X.vol; this.classList.toggle('on', X.vol); this.setAttribute('aria-pressed', X.vol); X.g.volumen(X.vol); X.dib.pintar(); });
      $('mtxGrid').addEventListener('click', function () { X.grid = !X.grid; this.classList.toggle('on', X.grid); this.setAttribute('aria-pressed', X.grid); X.g.cuadricula(X.grid); try { localStorage.setItem('mt-cuadricula', X.grid ? '1' : '0'); } catch (er) {} });
      el.querySelectorAll('[data-mm]').forEach(function (b) {
        b.classList.toggle('on', !!X.mm[b.dataset.mm]);
        b.addEventListener('click', function () { var n = b.dataset.mm; X.mm[n] = !X.mm[n]; b.classList.toggle('on', X.mm[n]); b.setAttribute('aria-pressed', X.mm[n]); X.g.media(+n, X.mm[n]); });
      });
      $('mtxCerrar').addEventListener('click', cerrarX);
      $('mtxTools').addEventListener('click', function (e) { var b = e.target.closest('[data-t]'); if (b) X.dib.herramienta(b.dataset.t); });
      $('mtxCol').addEventListener('click', function (e) { var b = e.target.closest('[data-c]'); if (b) X.dib.color(b.dataset.c); });
      $('mtxUndo').addEventListener('click', function () { X.dib.deshacer(); });
      $('mtxDel').addEventListener('click', function () { X.dib.borrarSel(); });
      $('mtxDelAll').addEventListener('click', function () {
        // dos toques: el primero pide confirmación en el mismo botón (sin diálogos del navegador)
        var b = this;
        if (Date.now() - X.borrarArmado < 3000) { X.dib.borrarTodo(); X.borrarArmado = 0; b.textContent = 'Todo'; b.classList.remove('arm'); return; }
        X.borrarArmado = Date.now(); b.textContent = '¿Seguro?'; b.classList.add('arm');
        setTimeout(function () { if (Date.now() - X.borrarArmado >= 3000) { b.textContent = 'Todo'; b.classList.remove('arm'); } }, 3100);
      });

      X.g = crearGrafico($('mtxChart'), o.currency === 'PTS' ? 'pts' : o.currency === 'USD', true);
      X.g.modo(X.modo); X.g.volumen(X.vol); X.g.cuadricula(X.grid);
      MM.forEach(function (m) { X.g.media(m[0], !!X.mm[m[0]]); });
      X.dib = Dibujos($('mtxBox'), X.g, true, estado);
      X.g.ch.subscribeCrosshairMove(leyenda);
      document.addEventListener('keydown', teclas, true);
      traerX();
      setTimeout(function () { var b = el.querySelector('[data-t="tendencia"]'); if (b) b.focus({ preventScroll: true }); }, 50);
    }

    function estado(S) {
      if (!X.el) return;
      X.el.querySelectorAll('[data-t]').forEach(function (b) { var on = b.dataset.t === S.tool; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      X.el.querySelectorAll('[data-c]').forEach(function (b) { b.classList.toggle('on', b.dataset.c === S.color); });
      $('mtxUndo').disabled = !S.hist.length;
      $('mtxDel').disabled = !S.sel;
      $('mtxDelAll').disabled = !S.l.length;
      var n = S.l.length, ayuda = {
        cursor: n ? 'Tocá un dibujo para elegirlo: arrastralo, cambiale el color o borralo. Doble clic en un texto para editarlo.' : 'Elegí una herramienta a la izquierda para dibujar. Rueda del mouse: zoom · arrastrar: moverte.',
        tendencia: 'Hacé clic en el primer punto y después en el segundo (o arrastrá).',
        horizontal: 'Hacé clic en el precio donde querés la línea.',
        zona: 'Marcá dos esquinas para la zona (soporte, resistencia, rango).',
        texto: 'Hacé clic donde va el texto, escribí y apretá Enter.',
        medir: 'Marcá dos puntos para ver la variación en % y el tiempo.'
      };
      $('mtxNota').textContent = (S.tool === 'cursor' && n ? n + (n === 1 ? ' dibujo' : ' dibujos') + ' guardado' + (n === 1 ? '' : 's') + ' en este dispositivo · ' : '') + ayuda[S.tool];
    }

    function leyenda(p) {
      var L = $('mtxLeg'); if (!L) return;
      var d = p && p.time != null ? X.g.punto(p.time) : null;
      if (!d) { L.innerHTML = ''; return; }
      var f = X.g.fmt, c = d.c >= d.o ? 'up' : 'dn';
      L.innerHTML = '<span>Ap <b>' + f(d.o) + '</b></span><span>Máx <b>' + f(d.h) + '</b></span><span>Mín <b>' + f(d.l) + '</b></span><span>Cierre <b class="' + c + '">' + f(d.c) + '</b></span>' +
        (d.o ? '<span class="' + c + '">' + pct((d.c / d.o - 1) * 100) + '</span>' : '') + (d.v > 0 ? '<span>Vol <b>' + vol(d.v) + '</b></span>' : '');
    }

    function traerX() {
      var o = X.o, tf = X.tf, id = ++X.req, msg = $('mtxMsg');
      msg.hidden = false; msg.textContent = 'Cargando gráfico…'; msg.className = 'mt-d-msg';
      traer(o, tf).then(function (j) {
        if (id !== X.req || !X.g) return;
        msg.hidden = true;
        var hayVol = X.g.datos(j.points);
        var bv = $('mtxVol'); bv.disabled = !hayVol; bv.title = hayVol ? '' : 'Este activo no tiene volumen';
        X.el.querySelectorAll('[data-mm]').forEach(function (b) { var n = +b.dataset.mm, ok = j.points.length > n; b.disabled = !ok; b.title = ok ? 'Media móvil de ' + n + ' velas' : 'Hacen falta más de ' + n + ' velas: probá una temporalidad más larga'; });
        if (X.dib.st.k !== claveDib(o)) X.dib.cargar(claveDib(o)); else X.dib.pintar();
        var v = variacion(j.points);
        $('mtxVar').textContent = pct(v); $('mtxVar').className = cls(v); $('mtxVarL').textContent = 'en ' + tfTxt(tf);
        $('mtxKpis').innerHTML = kpis(j.points, o);
      }).catch(function (e) {
        if (id !== X.req) return;
        msg.hidden = false; msg.className = 'mt-d-msg err';
        msg.textContent = e && e.propio ? e.message + '.' : 'No pudimos cargar el gráfico. Probá de nuevo en un momento.';
      });
    }

    function teclas(e) {
      if (!X.el) return;
      if (X.dib.escribiendo()) return;
      var k = e.key;
      if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); if (!X.dib.cancelar()) cerrarX(); return; }
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'Z')) { e.preventDefault(); X.dib.deshacer(); return; }
      if (k === 'Delete' || k === 'Backspace') { if (X.dib.borrarSel()) e.preventDefault(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var h = { v: 'cursor', t: 'tendencia', h: 'horizontal', r: 'zona', x: 'texto', m: 'medir' }[k.toLowerCase()];
      if (h) { e.preventDefault(); e.stopPropagation(); X.dib.herramienta(h); }
      else if (k === 'Tab') { // foco atrapado dentro de la vista
        var f = [].filter.call(X.el.querySelectorAll('button:not([disabled])'), function (b) { return b.offsetParent; });
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    }

    function cerrarX() {
      if (!X.el) return;
      document.removeEventListener('keydown', teclas, true);
      X.dib.quitar(); X.g.quitar(); X.dib = X.g = null;
      var el = X.el; X.el = null; X.req++;
      el.classList.remove('in');
      setTimeout(function () { el.remove(); }, sinMov() ? 0 : 200);
      document.documentElement.classList.remove('mtx-on');
      if (st.dib) st.dib.recargar();
      if (X.foco && X.foco.focus) X.foco.focus({ preventScroll: true });
    }
    return { abrir: abrir, cerrar: cerrarX, abierto: function () { return !!X.el; }, _g: function () { return X.g; } };
  })();

  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !grande.abierto() && $('mktDetail') && $('mktDetail').classList.contains('open')) cerrar(); });

  window.mktDetail = { show: show, mark: marcar, current: function () { return st.cur; }, close: cerrar, ampliar: function () { grande.abrir(); }, _grande: function () { return grande._g(); }, _panel: function () { return st.g; } };

  /* --------------------------- fondos comunes --------------------------- */
  var F = { data: null, sel: 0, cargando: false };
  function fondos(el) {
    if (!el) return;
    if (!F.data) {
      el.innerHTML = '<div class="mkt-row-msg">Cargando fondos comunes…</div>';
      if (F.cargando) return;
      F.cargando = true;
      fetch('/reports/fci.json?d=' + new Date().toISOString().slice(0, 10)).then(function (r) { return r.ok ? r.json() : Promise.reject(); })
        .then(function (d) { F.data = d; fondos(el); })
        .catch(function () { el.innerHTML = '<div class="mkt-row-msg">No pudimos cargar los fondos. Probá de nuevo en un rato.</div>'; })
        .then(function () { F.cargando = false; });
      return;
    }
    var d = F.data, c = d.categorias[F.sel];
    var fecha = (d.fecha || '').split('-').reverse().join('/');
    el.innerHTML =
      '<div class="mt-f-h"><h3>Fondos comunes <span>de inversión</span></h3><span class="mt-f-src">CAFCI · ' + esc(fecha) + '</span></div>' +
      '<div class="mt-f-cats" role="tablist">' + d.categorias.map(function (x, i) { return '<button type="button" role="tab" aria-selected="' + (i === F.sel) + '" data-f="' + i + '" class="' + (i === F.sel ? 'on' : '') + '">' + esc(x.label) + '</button>'; }).join('') + '</div>' +
      '<div class="mt-f-t"><div class="mt-f-r mt-f-head"><span></span><span>Fondo</span><span>Hoy</span><span>Mes</span><span>En el año</span><span>12 meses</span><span class="mt-hide-s">Patrimonio</span></div>' +
      c.items.map(function (f, i) {
        return '<div class="mt-f-r"><span class="mt-f-n">' + (i + 1) + '</span><span class="mt-f-name"><b>' + esc(f.nombre) + '</b><small>' + (f.horizonte ? 'Horizonte ' + esc(f.horizonte) + ' · ' : '') + esc(f.moneda) + '</small></span>' +
          '<span class="' + cls(f.dia) + '"><i class="mt-chip ' + cls(f.dia) + '">' + pct(f.dia, 3) + '</i></span><span class="' + cls(f.mes) + '">' + pct(f.mes) + '</span><span class="' + cls(f.ytd) + '">' + pct(f.ytd, 1) + '</span><span class="' + cls(f.anual) + '">' + pct(f.anual, 1) + '</span>' +
          '<span class="mt-hide-s">' + (f.moneda === 'USD' ? 'US$ ' : '$ ') + vol(f.patrimonio) + '</span></div>';
      }).join('') + '</div>' +
      '<p class="mt-f-note">Rendimientos pasados no garantizan rendimientos futuros. Esto no es una recomendación de inversión.</p>';
    el.querySelector('.mt-f-cats').addEventListener('click', function (e) { var b = e.target.closest('[data-f]'); if (b) { F.sel = +b.dataset.f; fondos(el); } });
  }
  window.mktFci = { render: fondos };
})();
