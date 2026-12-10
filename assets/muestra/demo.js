/* Modo demostración del sitio para la muestra de Manfredi Pro (muestra/index.html).
   index.html?demo=warren  → Warren a pantalla completa, como socio. La consulta de ejemplo
                             ("Analizá la acción de NVDA…") es una respuesta REAL de Warren
                             (worker del 9-dic-2026) que se reproduce en la herramienta de verdad,
                             con sus pasos, sin llamar al worker ni gastar consultas.
   index.html?demo=matriz  → la Matriz Manfredi sola, vista de socio.
   En los dos se ve todo, con el fair value incluido, como lo ve un socio.
   La página de la muestra maneja todo con window.miDemo y escucha los avisos por postMessage. */
(function () {
  var MODO = window.MI_DEMO;
  if (!MODO) return;
  var D = document.documentElement;
  D.removeAttribute('data-tema');
  try { if (localStorage.getItem('mi_tema') === 'claro') D.classList.add('mi-demo-oscuro'); } catch (e) {}

  function avisar(tipo, dato) { try { parent.postMessage({ miDemo: MODO, tipo: tipo, dato: dato }, location.origin); } catch (e) {} }
  function esperar(fn, max) {
    return new Promise(function (ok, no) {
      var t0 = Date.now();
      (function ver() { var v = fn(); if (v) return ok(v); if (Date.now() - t0 > (max || 15000)) return no(new Error('demo: no apareció')); setTimeout(ver, 80); })();
    });
  }

  /* ---------- red: Warren y membresías contestan desde acá ---------- */
  var fetchReal = window.fetch.bind(window);
  var grab = null, VEL = 1;
  function grabacion() { return grab || (grab = fetchReal('assets/muestra/warren-nvda.json?v=20261209a').then(function (r) { return r.json(); })); }
  function json(o) { return new Response(JSON.stringify(o), { headers: { 'Content-Type': 'application/json' } }); }
  function sse(j) {
    var enc = new TextEncoder(), i = 0, ev = j.eventos;
    return new Response(new ReadableStream({
      pull: function (c) {
        if (i >= ev.length) { c.close(); return; }
        var e = ev[i++];
        return new Promise(function (ok) {
          setTimeout(function () { c.enqueue(enc.encode('event: ' + e[0] + '\ndata: ' + JSON.stringify(e[1]) + '\n\n')); ok(); }, e[2] * VEL);
        });
      }
    }), { headers: { 'Content-Type': 'text/event-stream' } });
  }
  window.fetch = function (url, opt) {
    var u = String(url && url.url || url);
    if (/warren\.nachito2502\.workers\.dev|localhost:8790/.test(u)) {
      if (/\/chat$/.test(u)) return grabacion().then(sse);
      if (/\/estado/.test(u)) return Promise.resolve(json({ login: true, miembro: true }));
      if (/\/conversations/.test(u)) return Promise.resolve(json({ conversations: [] }));
      return Promise.resolve(json({ ok: true }));
    }
    if (/\/consultas\?/.test(u)) return Promise.resolve(json({ consultas: 97 }));
    if (/manfredi-memberships|log-user|manfredi-analistas/.test(u)) return Promise.resolve(json({}));
    return fetchReal(url, opt);
  };

  /* ---------- Warren ---------- */
  function iniciarWarren() {
    window.warrenSaveConversationAuto = function () {};
    window.warrenLoadConversationList = function () {};
    window.warrenRefreshEstado = function () { window.warrenSetPlan('miembro'); };
    if (typeof window.toggleWarren !== 'function') return;
    window.toggleWarren();
    var msgs = document.getElementById('warrenMessages');
    new MutationObserver(function () {
      var li = msgs.querySelectorAll('.wv-steps li');
      var box = msgs.querySelector('.wv-steps');
      if (box) avisar('pasos', { n: li.length, ultimo: li.length ? li[li.length - 1].textContent : '', listo: !box.classList.contains('working') });
      var doc = msgs.querySelector('.wv-a .wv-doc, .wv-a .wv-c > *');
      if (doc && box && !box.classList.contains('working')) avisar('respuesta');
    }).observe(msgs, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    grabacion();
    avisar('listo');
  }
  function escribir(input, texto) {
    return new Promise(function (ok) {
      var i = 0;
      input.focus({ preventScroll: true });
      (function letra() {
        input.value = texto.slice(0, ++i);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        if (i < texto.length) setTimeout(letra, 26 + (texto.charCodeAt(i) === 32 ? 30 : 0)); else setTimeout(ok, 380);
      })();
    });
  }
  var preguntando = false;
  function preguntar() {
    if (preguntando) return; preguntando = true;
    return grabacion().then(function (j) {
      var input = window.warrenActiveInput();
      return escribir(input, j.pregunta).then(function () {
        input.value = '';
        return window.warrenSend({ text: j.pregunta });
      });
    }).then(function () { preguntando = false; completo(); avisar('fin'); });
  }
  // En la muestra la respuesta trae el análisis entero: debajo del resumen van todas las secciones,
  // para bajar y leerlo dentro del chat (en el sitio, el resto se abre con "Abrir informe completo").
  function completo() {
    var a = document.querySelectorAll('#warrenMessages .wv-a'), ult = a[a.length - 1];
    if (!ult || !ult._wvText || ult.querySelector('.mi-demo-full')) return;
    var p = WarrenUI.parse(ult._wvText), partes = (p.body || '').split(/^##\s+/m).slice(1);
    var resto = partes.filter(function (x) { return !/^resumen/i.test(x); }).map(function (x) { return '## ' + x; }).join('\n');
    var r = WarrenUI.render(resto);
    var c = ult.querySelector('.wv-c'), card = c.querySelector('.wv-doc');
    var box = document.createElement('div');
    box.className = 'mi-demo-full wu-md';
    box.innerHTML = r.html;
    if (card) c.insertBefore(box, card); else c.appendChild(box);
    try { WarrenUI.mountCharts(r.charts); } catch (e) {}
    var sc = document.getElementById('wvScroll');
    // arriba de la respuesta, después de que el chat termine de bajar solo
    [60, 400, 900].forEach(function (ms) { setTimeout(function () { if (sc) sc.scrollTop = Math.max(0, ult.offsetTop - 20); }, ms); });
  }
  function abrirAnalisis() {
    var a = document.querySelectorAll('#warrenMessages .wv-a');
    var ult = a[a.length - 1];
    if (ult && ult._wvOpen) ult._wvOpen();
  }
  function reiniciar() {
    if (preguntando) return;
    var m = document.getElementById('warrenMessages');
    if (m) m.innerHTML = '';
    if (window.warrenSetChatting) window.warrenSetChatting(false);
    try { warrenHistory.length = 0; } catch (e) {}
    document.querySelectorAll('.wu-reader, .wu-rd').forEach(function (r) { var x = r.querySelector('[class*="close"]'); if (x) x.click(); });
  }

  /* ---------- Informes: la biblioteca real; el informe se abre dentro de la misma ventana ---------- */
  function iniciarInformes() {
    if (location.hash !== '#inversiones') location.hash = '#inversiones';
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href*="informes/"]');
      if (!a || !/\.html|informes\/[a-z.]+$/i.test(a.getAttribute('href'))) return;
      e.preventDefault(); e.stopPropagation();
      var h = a.getAttribute('href').replace(/^\/?/, '/');
      location.href = h + (/msft/i.test(h) ? '?muestra' : '');
    }, true);
    esperar(function () { return document.querySelector('#inversiones a[href*="msft"]'); }, 25000).then(function () {
      var sec = document.getElementById('inversiones');
      var esc = document.createElement('div');
      esc.className = 'mi-demo-esc';
      esc.appendChild(sec);
      document.body.appendChild(esc);
      D.classList.add('mi-demo-lista');
      avisar('listo');
    }).catch(function () { avisar('error'); });
  }
  function elegirMicrosoft() {
    var b = document.querySelector('#inversiones .bd__btn[href*="msft"]') || document.querySelector('#inversiones a[href*="msft"]');
    if (!b) return;
    var card = b.closest('section, article, .bd, [class*="destac"]') || b;
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(function () { resaltar('x'); b.classList.add('mi-demo-luz'); avisar('elegido'); }, 700);
    setTimeout(function () { b.click(); }, 2100);
  }

  /* ---------- Matriz ---------- */
  function iniciarMatriz() {
    if (location.hash !== '#pro-matriz') location.hash = '#pro-matriz';
    esperar(function () { return document.querySelector('#proMatriz .mz-t tbody tr'); }, 25000).then(function () {
      var box = document.getElementById('proMatriz');
      var esc = document.createElement('div');
      esc.className = 'mi-demo-esc';
      esc.appendChild(box);
      document.body.appendChild(esc);
      D.classList.add('mi-demo-lista');
      if (window.mzMuestra) window.mzMuestra.baratos = BARATOS;
      setTimeout(function () { ir('#proMatriz .mz-app', 10); }, 250);   // arranca donde empiezan los activos
      avisar('listo');
    }).catch(function () { avisar('error'); });
  }
  function ir(sel, extra) {
    var el = document.querySelector(sel);
    if (!el) return;
    var y = el.getBoundingClientRect().top + scrollY - (extra || 24);
    scrollTo({ top: y, behavior: 'smooth' });
  }
  function resaltar(sel) {
    document.querySelectorAll('.mi-demo-luz').forEach(function (e) { e.classList.remove('mi-demo-luz'); });
    document.querySelectorAll(sel).forEach(function (e) { e.classList.add('mi-demo-luz'); });
  }


  /* ---------- Matriz: ejemplos con datos INVENTADOS (no mostrar la valuación real gratis) ---------- */
  var INV = [   // empresas ficticias: [ticker, nombre, P/E vs 5 años, ROIC, potencial al fair value, barata?]
    ['ALTR', 'Altara Robotics', 0.72, 31, 38, 1], ['BRNV', 'Brenvale Foods', 1.24, 14, -9, 0], ['CSTL', 'Castelo Energy', 0.81, 22, 27, 1],
    ['DRMN', 'Dormant Media', 1.41, 6, -18, 0], ['ELVN', 'Elven Payments', 0.64, 44, 52, 1], ['FRGT', 'Freight Nine', 1.08, 11, 4, 0],
    ['GLDR', 'Glider Health', 0.88, 19, 21, 1], ['HXON', 'Hexon Retail', 1.33, 9, -12, 0], ['IVRY', 'Ivory Cloud', 1.17, 26, 2, 0],
    ['JNPR', 'Juniper Lane', 0.95, 8, 6, 0]
  ];
  function cerrarMock() { var m = document.querySelector('.mi-mock'); if (m) { m.classList.remove('on'); setTimeout(function () { m.remove(); }, 300); } }
  function abrirMock(html) {
    var v = document.querySelector('.mi-mock'); if (v) v.remove();
    var m = document.createElement('div'); m.className = 'mi-mock'; m.innerHTML = '<div class="mi-mock__c">' + html + '</div>';
    document.body.appendChild(m); void m.offsetWidth; m.classList.add('on');
    return m;
  }
  var NUMF = function (n, d) { return n.toFixed(d || 0).replace('.', ','); };
  function mockBaratos() {
    resaltar('#proMatriz .mz-cheap');
    var b = document.querySelector('#proMatriz .mz-cheap'); if (b) b.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(function () {
      var filas = INV.map(function (x) {
        return '<tr data-b="' + x[5] + '"><th><i>' + x[0].charAt(0) + '</i><b>' + x[0] + '</b><small>' + x[1] + '</small></th>' +
          '<td>' + NUMF(x[2], 2) + '</td><td>' + x[3] + '%</td><td class="' + (x[4] >= 0 ? 'up' : 'dn') + '">' + (x[4] > 0 ? '+' : '') + x[4] + '%</td></tr>';
      }).join('');
      var m = abrirMock(
        '<p class="mi-mock__eye">Activos baratos</p><h3>Las reglas <em>ya vienen armadas</em></h3>' +
        '<div class="mi-mock__reglas"><span>P/E debajo de su promedio de 5 años</span><span>ROIC ≥ 15%</span><span>Potencial al fair value ≥ 15%</span></div>' +
        '<div class="mi-mock__n"><b data-n>10</b> empresas</div>' +
        '<table class="mi-mock__t"><thead><tr><th>Empresa</th><th>P/E vs 5 años</th><th>ROIC</th><th>Potencial</th></tr></thead><tbody>' + filas + '</tbody></table>' +
        '<p class="mi-mock__pie">Ejemplo ilustrativo con empresas y datos inventados.</p>');
      setTimeout(function () {
        var n = m.querySelector('[data-n]'), quedan = INV.filter(function (x) { return x[5]; }).length, act = INV.length;
        m.querySelectorAll('tr[data-b="0"]').forEach(function (tr, i) {
          setTimeout(function () { tr.classList.add('fuera'); n.textContent = --act; if (act === quedan) m.classList.add('filtrado'); }, 260 * i);
        });
      }, 1300);
    }, 650);
  }
  function limpiarFiltros() {
    D.classList.remove('mi-demo-baratos'); var mm = document.querySelector('.mi-demo-mas'); if (mm) mm.remove();
    var Q = function (sel) { return document.querySelector('#proMatriz ' + sel); };
    var clic = function (el) { if (el) el.dispatchEvent(new MouseEvent('click', { bubbles: true })); };
    if (Q('.mz-fbtn').getAttribute('aria-expanded') !== 'true') clic(Q('.mz-fbtn'));
    clic(Q('[data-clear]')); clic(Q('.mz-fbtn'));
  }
  // logos inventados: marcas geométricas con color propio, como las de empresas reales
  function logo(c1, c2, forma, letra) {
    var f = {
      tri: '<path d="M32 10 56 52H8z" fill="url(#g)"/>',
      rombo: '<path d="M32 6 58 32 32 58 6 32z" fill="url(#g)"/>',
      anillo: '<circle cx="32" cy="32" r="20" fill="none" stroke="url(#g)" stroke-width="10"/>',
      cuad: '<rect x="10" y="10" width="44" height="44" rx="12" fill="url(#g)"/>',
      hoja: '<path d="M12 52C12 24 30 10 54 10c0 26-16 42-42 42z" fill="url(#g)"/>',
      barras: '<rect x="10" y="30" width="10" height="24" rx="3" fill="url(#g)"/><rect x="27" y="18" width="10" height="36" rx="3" fill="url(#g)"/><rect x="44" y="8" width="10" height="46" rx="3" fill="url(#g)"/>',
      ola: '<path d="M6 40c8-14 18-14 26 0s18 14 26 0v16H6z" fill="url(#g)"/><circle cx="44" cy="20" r="9" fill="' + c1 + '"/>',
      letra: '<circle cx="32" cy="32" r="26" fill="url(#g)"/><text x="32" y="42" text-anchor="middle" font-family="Georgia,serif" font-size="30" font-weight="700" fill="#fff">' + letra + '</text>'
    }[forma];
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/></linearGradient></defs>' + f + '</svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  // el mapa de la muestra: 20 empresas conocidas con su logo real, pero en posiciones INVENTADAS (no son sus números)
  var EJEMPLO_POS = [['AAPL', 52, 18], ['MSFT', 38, 34], ['NVDA', 71, 47], ['GOOGL', 33, 58], ['AMZN', 21, 41], ['META', 46, 63], ['TSLA', 9, -31],
    ['NFLX', 29, 12], ['KO', 41, -6], ['PEP', 27, -14], ['JPM', 17, 22], ['V', 63, 8], ['MA', 58, 27], ['DIS', 7, 16], ['WMT', 15, -22],
    ['COST', 24, -38], ['MCD', 35, -19], ['AVGO', 44, 3], ['AMD', 12, 36], ['BRK.B', 11, 4]];
  function ejemplo() {
    var datos = window.mzMuestra ? window.mzMuestra.datos() : [];
    return EJEMPLO_POS.map(function (p) {
      var a = datos.filter(function (z) { return z.t === p[0]; })[0] || {};
      return { t: p[0] + ' ', n: a.n || p[0], logo: a.logo || '', roic: p[1], pot: p[2], cap: a.cap ? Math.min(a.cap / 1e9, 3000) : 400 };   // el espacio evita que se confunda con la fila real
    });
  }
  // Activos baratos: el botón real. Se ven las 5 primeras; el resto queda borroso, para socios.
  var BARATOS = ['CEPU', 'NVDA', 'SUPV', 'GGAL', 'YPF', 'BMA', 'ADBE', 'PAM', 'INTU', 'VIST', 'CRESY', 'NFLX', 'GOOGL', 'MSFT', 'AMZN', 'META', 'JPM', 'V', 'MA', 'COST', 'KO'];
  function baratosReal() {
    cerrarMock(); cerrarMapa(); resaltar('x'); limpiarFiltros();
    if (window.mzMuestra) window.mzMuestra.baratos = BARATOS;
    var b = document.querySelector('#proMatriz .mz-cheap');
    setTimeout(function () { ir('#proMatriz .mz-acts', 18); b = document.querySelector('#proMatriz .mz-cheap'); if (b) b.classList.add('mi-demo-luz'); }, 150);
    setTimeout(function () {
      b = document.querySelector('#proMatriz .mz-cheap');
      if (b && b.getAttribute('aria-pressed') !== 'true') b.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      D.classList.add('mi-demo-baratos');
      setTimeout(function () {
        resaltar('#proMatriz .mz-cheap');
        var tw = document.querySelector('#proMatriz .mz-tblw');
        if (tw && !document.querySelector('.mi-demo-mas')) tw.insertAdjacentHTML('afterend', '<p class="mi-demo-mas">Y ' + (BARATOS.length - 5) + ' oportunidades más, con la membresía</p>');
      }, 200);
    }, 1500);
  }
  function cerrarMapa() {
    D.classList.remove('mi-demo-mapa');
    if (window.mzMuestra && window.mzMuestra.ejemplo) { window.mzMuestra.ejemplo = null; window.mzMuestra.mapa(); }
  }
  function mapaEjemplo() {
    cerrarMock(); resaltar('x');
    if (!window.mzMuestra) return;
    window.mzMuestra.ejemplo = ejemplo();
    D.classList.add('mi-demo-mapa');
    window.mzMuestra.mapa();
    var sec = document.querySelector('#proMatriz .mz-sec'), h = sec && sec.querySelector('.mz-sec-h > div');
    if (h && !h.querySelector('.mi-demo-ej')) h.insertAdjacentHTML('beforeend', '<p class="mi-demo-ej">Ejemplo ilustrativo: las posiciones son inventadas, no son los números reales de cada empresa.</p>');
    setTimeout(function () { ir('#proMatriz .mz-sec', 20); }, 120);
  }
  function mockMapa() {
    var pts = [['ALTR', 31, 38], ['CSTL', 22, 27], ['ELVN', 44, 52], ['GLDR', 19, 21], ['BRNV', 14, -9], ['DRMN', 6, -18], ['FRGT', 11, 4], ['HXON', 9, -12], ['IVRY', 26, 2], ['JNPR', 8, 6],
      ['KOVA', 36, 12], ['LUMN', 17, 33], ['MRSH', 28, -6], ['NBLA', 39, 29], ['OKTN', 4, 14]];
    var W = 640, H = 360, L = 44, R = 16, T = 18, B = 34, X = function (v) { return L + v / 50 * (W - L - R); }, Y = function (v) { return T + (60 - v) / 90 * (H - T - B); };
    var ejes = [-30, 0, 30, 60].map(function (v) { return '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" class="g' + (v === 0 ? ' z' : '') + '"/><text x="' + (L - 8) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + (v > 0 ? '+' : '') + v + '%</text>'; }).join('') +
      [0, 10, 20, 30, 40, 50].map(function (v) { return '<text x="' + X(v) + '" y="' + (H - 12) + '" text-anchor="middle">' + v + '%</text>'; }).join('');
    var zona = '<rect class="zona" x="' + X(18) + '" y="' + Y(60) + '" width="' + (X(50) - X(18)) + '" height="' + (Y(15) - Y(60)) + '" rx="12"/><text class="zt" x="' + (X(18) + 12) + '" y="' + (Y(60) + 20) + '">Calidad con descuento</text>';
    var bur = pts.map(function (p, i) {
      var en = p[1] >= 18 && p[2] >= 15;
      return '<g class="b' + (en ? ' en' : '') + '" style="transition-delay:' + (i * 60) + 'ms"><circle cx="' + X(p[1]) + '" cy="' + Y(p[2]) + '" r="' + (en ? 13 : 10) + '"/><text x="' + X(p[1]) + '" y="' + (Y(p[2]) + 3.5) + '" text-anchor="middle">' + p[0].charAt(0) + '</text><text class="tk" x="' + X(p[1]) + '" y="' + (Y(p[2]) + (en ? 27 : 23)) + '" text-anchor="middle">' + p[0] + '</text></g>';
    }).join('');
    var m = abrirMock('<p class="mi-mock__eye">Mapa de activos</p><h3>Calidad contra <em>precio</em>, de un vistazo</h3>' +
      '<svg class="mi-mock__map" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Mapa de ejemplo: ROIC contra potencial">' + ejes + zona + bur +
      '<text class="ax" x="' + L + '" y="' + (T - 4) + '">Potencial al fair value</text><text class="ax" x="' + (W - R) + '" y="' + (H - 1) + '" text-anchor="end">ROIC</text></svg>' +
      '<p class="mi-mock__pie">Ejemplo ilustrativo con empresas y datos inventados. Las de arriba a la derecha: buenas y baratas.</p>');
    setTimeout(function () { m.classList.add('filtrado'); }, 500);
  }

  window.miDemo = {
    modo: MODO,
    preguntar: preguntar,
    elegirMicrosoft: elegirMicrosoft,
    abrirAnalisis: abrirAnalisis,
    reiniciar: reiniciar,
    tabla: function () {
      cerrarMock(); resaltar('#proMatriz .mz-tblw');
      var b = document.querySelector('#proMatriz .mz-cheap[aria-pressed="true"]');
      if (b) b.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      scrollTo({ top: 0, behavior: 'smooth' });
    },
    baratos: function () {
      var b = document.querySelector('#proMatriz .mz-cheap');
      if (b && b.getAttribute('aria-pressed') !== 'true') b.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      setTimeout(function () { var c = document.querySelector('#proMatriz .mz-cheap'); resaltar('#proMatriz .mz-cheap'); if (c) ir('#proMatriz .mz-cheap', 140); }, 150);
    },
    fairValue: function () {
      var th = document.querySelector('#proMatriz .mz-t thead');
      resaltar('#proMatriz .mz-fvv, #proMatriz .mz-potc');
      var w = document.querySelector('#proMatriz .mz-tblw');
      var c = document.querySelector('#proMatriz .mz-fvv');
      if (w && c) w.scrollTo({ left: Math.max(0, c.closest('td').offsetLeft - 240), behavior: 'smooth' });
      ir('#proMatriz .mz-tblw', 90);
      return !!th;
    },
    analisis: function () {
      resaltar('x');
      var f = document.querySelector('#proMatriz tr[data-t="NVDA"]') || document.querySelector('#proMatriz tr[data-t]');
      if (f && !f.classList.contains('on')) f.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      setTimeout(function () { ir('#proMatriz .mz-det', 20); }, 250);
    },
    mapa: function () {
      resaltar('x');
      var b = document.querySelector('#proMatriz [data-y="pot"]');
      if (b && b.getAttribute('aria-pressed') !== 'true') b.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      setTimeout(function () { ir('#proMatriz .mz-map', 30); }, 120);
    },
    // Probar: tres métricas reales; la tabla se achica en vivo hasta quedar 5
    filtrar: function (aviso, listo) {
      var Q = function (sel) { return document.querySelector('#proMatriz ' + sel); };
      var clic = function (el) { if (el) el.dispatchEvent(new MouseEvent('click', { bubbles: true })); };
      cerrarMock(); resaltar('x');
      if (Q('.mz-fbtn').getAttribute('aria-expanded') !== 'true') clic(Q('.mz-fbtn'));
      clic(Q('[data-clear]'));
      setTimeout(function () { ir('#proMatriz .mz-acts', 18); }, 80);
      var cuantos = function () { var n = Q('.mz-fp-h .r'); return n ? parseInt(n.textContent, 10) : 0; }, total = 0;
      function mover(k, desde, hasta, fin) {
        var r = Q('[data-rk="' + k + '"]'); if (!r) return fin();
        var c = r.closest('.mz-fc'); resaltar('x'); if (c) c.classList.add('mi-demo-luz');
        var n = 16, i = 0;
        (function paso() {
          r.value = desde + (hasta - desde) * (++i / n);
          r.dispatchEvent(new Event('input', { bubbles: true }));
          if (i < n) setTimeout(paso, 70); else setTimeout(fin, 380);
        })();
      }
      var PASOS = [['pe', 60, 25], ['roic', 0, 25], ['m', 0, 40]], j = 0;
      setTimeout(function sig() {
        if (!total) total = cuantos();
        if (j >= PASOS.length) {
          setTimeout(function () {
            resaltar('x'); clic(Q('.mz-fbtn'));
            // ordenadas de la más barata contra su propia historia a la más cara (dos toques: ascendente)
            setTimeout(function () { clic(Q('th[data-k="rel"]')); }, 120);
            setTimeout(function () { clic(Q('th[data-k="rel"]')); }, 200);
            setTimeout(function () { ir('#proMatriz .mz-acts', 18); resaltar('#proMatriz .mz-tblw'); if (listo) listo(); }, 300);
          }, 700);
          return;
        }
        var p = PASOS[j++];
        mover(p[0], p[1], p[2], function () { aviso(p[0], cuantos(), total); setTimeout(sig, 650); });
      }, 650);
    },
    // el análisis completo de NVIDIA, abierto al costado de la tabla
    lado: function () {
      cerrarMock(); resaltar('x');
      var f = document.querySelector('#proMatriz #mzTbl tr[data-t]');
      if (f) f.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      setTimeout(function () {
        ir('#proMatriz .mz-acts', 18);
        var d = document.querySelector('#proMatriz .mz-det'); if (d) { d.classList.add('mi-demo-luz'); d.scrollTop = 0; }
      }, 260);
      return f ? f.dataset.t : '';
    },
    // debajo del análisis: preguntarle a Warren por esa empresa
    warren: function () {
      cerrarMock(); resaltar('x');
      var w = document.querySelector('#proMatriz .mz-det .mz-wr'), b = document.querySelector('#proMatriz .mz-det a[href="#pro-warren"]');
      var el = b || w, det = document.querySelector('#proMatriz .mz-det'); if (!el || !det) return;
      ir('#proMatriz .mz-body', 14);
      // baja solo dentro del panel de la empresa hasta que se vea "Preguntarle a Warren"
      setTimeout(function () {
        var falta = el.getBoundingClientRect().bottom - Math.min(det.getBoundingClientRect().bottom, innerHeight) + 28;
        if (det.scrollHeight > det.clientHeight + 4) det.scrollBy({ top: falta, behavior: 'smooth' });
        else el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 200);
      setTimeout(function () { if (w) w.classList.add('mi-demo-luz'); if (b) b.classList.add('mi-demo-luz'); }, 400);
    },
    baratos: function () { baratosReal(); },
    mapa: function () { mapaEjemplo(); },
    limpiar: function () {
      var Q = function (sel) { return document.querySelector('#proMatriz ' + sel); };
      var clic = function (el) { if (el) el.dispatchEvent(new MouseEvent('click', { bubbles: true })); };
      cerrarMock(); cerrarMapa(); resaltar('x'); limpiarFiltros();
      scrollTo({ top: 0, behavior: 'smooth' });
    },
    velocidad: function (v) { VEL = v; }
  };

  function arrancar() {
    if (MODO === 'warren') iniciarWarren();
    else if (MODO === 'matriz') iniciarMatriz();
    else if (MODO === 'informes') iniciarInformes();
  }
  if (document.readyState === 'complete') arrancar(); else addEventListener('load', function () { setTimeout(arrancar, 60); });
})();
