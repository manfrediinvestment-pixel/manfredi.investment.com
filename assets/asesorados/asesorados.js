/* Asesorados (feat/asesoria-clientes-portfolio)
   Solo para los mails que el asesor (creador) da de alta.
   - Asesor: arriba de Portfolio elige qué cartera ver ("Mi portafolio" o la de un asesorado). Con un asesorado elegido,
     "Tu portafolio" muestra la cartera REAL de esa persona (con todas sus secciones: riesgo, ratios, Warren…) y lo que
     cambie se guarda en la cartera del asesorado, no en la suya. Al costado, la charla con esa persona.
   - Asesorado: su Portfolio se comparte con el asesor (cada cambio se sincroniza) y al costado tiene la misma charla.
     Las propuestas del asesor se contestan con "Estoy de acuerdo" / "Prefiero hablarlo".
   - Cualquier otro: botón de Asesoría personalizada.
   Servidor: worker memberships, rutas /asesoria/* (valida el ID token de Firebase y que el mail esté dado de alta).
   Vista previa local: ?demo-asesoria=1 (+ ?demo-avisos=creador|usuario) usa datos de ejemplo en localStorage;
   con dos pestañas (asesor y asesorado) la charla se ve de los dos lados. */
(function () {
  'use strict';
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var DEMO = LOCAL && /[?&]demo-asesoria=/.test(location.search);
  var API = 'https://manfredi-memberships.nachito2502.workers.dev';
  var WA = '5493413365233'; // línea profesional (WhatsApp Business)
  var K = 'mi_asesoria_demo_v4';
  var PERFILES = ['Conservador', 'Moderado', 'Agresivo'];

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function br(t) { return esc(t).replace(/\n/g, '<br>'); }
  function fecha(ts) {
    var d = new Date(ts), hoy = new Date(), ay = new Date(Date.now() - 864e5);
    var hm = d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
    if (d.toDateString() === hoy.toDateString()) return hm;
    if (d.toDateString() === ay.toDateString()) return 'Ayer ' + hm;
    return d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short' }) + ' ' + hm;
  }
  function user() { return window._currentUser || null; }
  function mail() { var u = user(); return u && u.email ? u.email.toLowerCase() : ''; }
  function esCreador() { return !!(window.miEsCreador && window.miEsCreador()); }
  function ini(n) { return String(n || '?').split(/\s+/).map(function (p) { return p[0]; }).slice(0, 2).join('').toUpperCase(); }

  // ---------- servidor (o datos de ejemplo) ----------
  function demoDb() {
    var db; try { db = JSON.parse(localStorage.getItem(K) || 'null'); } catch (e) { db = null; }
    if (db) return db;
    var H = 36e5, a = Date.now();
    db = {
      clientes: [
        { email: 'lucia.demo@gmail.com', nombre: 'Lucía Fernández', comitente: '482913', perfil: 'Moderado', desde: a - 20 * 24 * H },
        { email: 'carlos.demo@gmail.com', nombre: 'Carlos Ruiz', comitente: '377120', perfil: 'Conservador', desde: a - 60 * 24 * H }
      ],
      pf: {
        'lucia.demo@gmail.com': { positions: [
          { id: 1, ticker: 'MELI', cantidad: 60, precioCompra: 22750, moneda: 'ARS', fecha: '2026-06-02' },
          { id: 2, ticker: 'MSFT', cantidad: 15, precioCompra: 20140, moneda: 'ARS', fecha: '2026-07-15' },
          { id: 3, ticker: 'IBIT', cantidad: 60, precioCompra: 5941.6, moneda: 'ARS', fecha: '2026-05-20' },
          { id: 4, ticker: 'XOM', cantidad: 10, precioCompra: 21310, moneda: 'ARS', fecha: '2026-08-04' },
          { id: 5, ticker: 'USD', cantidad: 250, precioCompra: 1, moneda: 'USD', isCash: true }
        ], ts: a - 2 * 24 * H, por: 'asesor' },
        'carlos.demo@gmail.com': { positions: [
          { id: 1, ticker: 'LLY', cantidad: 6, precioCompra: 33340, moneda: 'ARS', fecha: '2026-03-10' },
          { id: 2, ticker: 'XOM', cantidad: 20, precioCompra: 21310, moneda: 'ARS', fecha: '2026-03-10' },
          { id: 3, ticker: 'USD', cantidad: 6000, precioCompra: 1, moneda: 'USD', isCash: true }
        ], ts: a - 9 * 24 * H, por: 'asesor' }
      },
      msg: {
        'lucia.demo@gmail.com': { leidoA: a - 26 * H, leidoC: a - 5 * H, msgs: [
          { id: 'a1', de: 'asesor', texto: 'Hola Lucía, ya cargué tu cartera real de Balanz acá. Desde ahora la vemos juntos en esta pantalla.', ts: a - 2 * 24 * H },
          { id: 'a2', de: 'cliente', texto: '¡Genial! ¿MELI no está muy arriba en mi cartera?', ticker: 'MELI', ts: a - 30 * H },
          { id: 'a3', de: 'asesor', texto: 'Es la posición más grande. Para tu perfil te propongo bajar un tercio y pasarlo a MSFT, así no dependés tanto de una sola empresa.', ticker: 'MELI', propuesta: true, ts: a - 26 * H },
          { id: 'a4', de: 'cliente', texto: 'Dale, pero ¿cuándo lo harías?', ts: a - 3 * H }
        ] },
        'carlos.demo@gmail.com': { leidoA: a, leidoC: a, msgs: [
          { id: 'c1', de: 'asesor', texto: 'Carlos, vence el cupón del GD30. Propongo reinvertirlo en el mismo bono.', propuesta: true, resp: 'ok', respTs: a - 8 * 24 * H, ts: a - 9 * 24 * H }
        ] }
      }
    };
    localStorage.setItem(K, JSON.stringify(db));
    return db;
  }
  function demoGuardar(db) { localStorage.setItem(K, JSON.stringify(db)); }
  function hiloVacio() { return { msgs: [], leidoA: 0, leidoC: 0 }; }

  async function api(method, path, body) {
    if (DEMO) return demoApi(method, path, body || {});
    var u = user(); if (!u || typeof u.getIdToken !== 'function') throw new Error('sin sesión');
    var tk = await u.getIdToken();
    var r = await fetch(API + path, { method: method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tk }, body: body ? JSON.stringify(body) : undefined });
    var j = await r.json().catch(function () { return {}; });
    if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
    return j;
  }
  // mismo contrato que el worker, contra localStorage
  function demoApi(method, path, b) {
    var db = demoDb(), me = mail(), cr = esCreador(), yo = db.clientes.filter(function (c) { return c.email === me; })[0];
    var q = path.split('?'), ruta = q[0], qe = q[1] ? decodeURIComponent(q[1].replace(/^email=/, '')) : '';
    if (!cr && !yo) return Promise.resolve({ rol: null });
    var quien = cr ? (b.email || qe) : me, h = db.msg[quien] || (db.msg[quien] = hiloVacio()), r;
    if (ruta === '/asesoria/yo') r = cr ? { rol: 'creador', clientes: db.clientes.map(function (c) { var x = db.msg[c.email] || hiloVacio(); return Object.assign({}, c, { sinLeer: x.msgs.filter(function (m) { return (m.de === 'cliente' && m.ts > x.leidoA) || (m.respTs && m.respTs > x.leidoA); }).length }); }) } : { rol: 'cliente', cliente: yo };
    else if (ruta === '/asesoria/alta') { var i = db.clientes.findIndex(function (c) { return c.email === b.email; }); var c = { email: b.email, nombre: b.nombre || b.email, comitente: b.comitente || '', perfil: b.perfil || '', desde: Date.now() }; if (i > -1) db.clientes[i] = c; else db.clientes.push(c); r = { ok: true }; }
    else if (ruta === '/asesoria/baja') { db.clientes = db.clientes.filter(function (c) { return c.email !== b.email; }); r = { ok: true }; }
    else if (ruta === '/asesoria/cartera' && method === 'GET') r = db.pf[quien] || { positions: [] };
    else if (ruta === '/asesoria/cartera') { db.pf[quien] = { positions: b.positions, ts: Date.now(), por: cr ? 'asesor' : 'cliente' }; r = { ok: true }; }
    else if (ruta === '/asesoria/mensajes') r = h;
    else if (ruta === '/asesoria/mensaje') { var m = { id: Date.now().toString(36), de: cr ? 'asesor' : 'cliente', texto: b.texto, ticker: (b.ticker || '').toUpperCase(), propuesta: cr && !!b.propuesta, ts: Date.now() }; h.msgs.push(m); if (cr) h.leidoA = m.ts; else h.leidoC = m.ts; r = { ok: true, hilo: h }; }
    else if (ruta === '/asesoria/responder') { var mm = h.msgs.filter(function (x) { return x.id === b.id; })[0]; if (mm && !mm.resp) { mm.resp = b.resp; mm.respTs = Date.now(); h.leidoC = Date.now(); } r = { ok: true, hilo: h }; }
    else if (ruta === '/asesoria/perfil') { var ci = db.clientes.findIndex(function (c) { return c.email === me; }); if (ci > -1) { db.clientes[ci].test = { nivel: b.nivel, nombre: b.nombre, tol: b.tol, cap: b.cap, topes: b.topes || [], ts: Date.now() }; db.clientes[ci].perfil = b.nombre; } r = { ok: true }; }
    else if (ruta === '/asesoria/leido') { if (cr) h.leidoA = Date.now(); else h.leidoC = Date.now(); r = { ok: true }; }
    demoGuardar(db);
    return Promise.resolve(JSON.parse(JSON.stringify(r)));
  }

  // ---------- estado ----------
  var st = { rol: '', clientes: [], cliente: null, viendo: '', hilo: null, gestion: false, propia: null, tituloOrig: '' };
  var slot, split, chat, cont;

  // ---------- cartera: ver la de un asesorado dentro de "Tu portafolio" ----------
  function render() { if (typeof window._pfRenderPositions === 'function') window._pfRenderPositions(); }
  function norm(a) { return typeof window._pfNormalizePositions === 'function' ? window._pfNormalizePositions(a) : (a || []); }
  function tituloPf(t) {
    var h = document.querySelector('[data-pfview-panel="tuyo"] > .pf-sec-head .pf-sec-title');
    if (!h) return; if (!st.tituloOrig) st.tituloOrig = h.textContent; h.textContent = t || st.tituloOrig;
  }
  function clienteSel() { return st.clientes.filter(function (c) { return c.email === st.viendo; })[0]; }
  async function ver(email) {
    if (email === st.viendo) return;
    if (!st.viendo) { st.propia = (window._pfPositions || []).slice(); st.perfilPropio = window._qzLastProfile || null; }
    st.viendo = email; window._aspViendo = email || null; st.hilo = null;
    if (!email) {
      window._pfPositions = norm(st.propia || []); st.propia = null;
      window._qzLastProfile = st.perfilPropio; st.perfilPropio = null; perfilCambio();
      tituloPf(''); render(); pintar(); return;
    }
    var c = clienteSel();
    // mientras mirás su cartera, "Composición vs. su perfil" usa SU test, no el tuyo
    window._qzLastProfile = (c && c.test && window.MiPerfil) ? window.MiPerfil.desdeCuenta(c.test) : null; perfilCambio();
    tituloPf('Cartera de ' + (c ? c.nombre : email));
    window._pfPositions = []; render(); pintar();
    try {
      var pf = await api('GET', '/asesoria/cartera?email=' + encodeURIComponent(email));
      if (st.viendo !== email) return;
      window._pfPositions = norm(pf.positions || []); render(); pintarChat(false);
    } catch (e) { aviso('No se pudo traer la cartera: ' + e.message); }
    await traerHilo(true);
  }
  function perfilCambio() {
    // mismo aviso que al terminar el test: Portfolio, Ratios y Pro se vuelven a pintar con el perfil que corresponde
    window.dispatchEvent(new CustomEvent('mi:quiz-completed', { detail: window._qzLastProfile }));
  }
  function testTxt(c) {
    if (!c || !c.test) return c && c.perfil ? esc(c.perfil) + ' (cargado a mano)' : 'Falta el test';
    return esc(c.test.nombre) + ' &middot; test del ' + (window.MiPerfil ? window.MiPerfil.fecha(c.test.ts) : '');
  }
  // el asesorado terminó el test: queda en su cuenta con fecha
  function guardarPerfil(r) {
    if (st.rol !== 'cliente' || !r) return Promise.resolve(false);
    return api('POST', '/asesoria/perfil', { nivel: r.nivel, nombre: r.name, tol: r.tol && r.tol.nivel, cap: r.cap && r.cap.nivel, topes: r.topes || [] })
      .then(function () { if (st.cliente) st.cliente.perfil = r.name; return true; }).catch(function () { return false; });
  }
  var tGuardar = null;
  // lo llama el Portfolio en cada cambio (pfPersist / Guardar)
  function guardarCartera() {
    var para = st.rol === 'creador' ? st.viendo : (st.rol === 'cliente' ? mail() : '');
    if (!para) return Promise.resolve(false);
    clearTimeout(tGuardar);
    return new Promise(function (ok) {
      tGuardar = setTimeout(function () {
        api('POST', '/asesoria/cartera', { email: para, positions: window._pfPositions || [] })
          .then(function () { ok(true); }).catch(function () { aviso('No se pudo guardar la cartera.'); ok(false); });
      }, 1500);
    });
  }

  // ---------- charla ----------
  async function traerHilo(marcar) {
    if (!(st.rol === 'cliente' || (st.rol === 'creador' && st.viendo))) return;
    var q = st.rol === 'creador' ? '?email=' + encodeURIComponent(st.viendo) : '';
    try {
      var h = await api('GET', '/asesoria/mensajes' + q);
      var cambio = JSON.stringify(h) !== JSON.stringify(st.hilo);
      st.hilo = h;
      if (marcar && sinLeerHilo(h)) api('POST', '/asesoria/leido', { email: st.viendo }).catch(function () {});
      if (cambio) pintarChat(true);
    } catch (e) {}
  }
  function sinLeerHilo(h) {
    if (!h) return 0;
    var asesor = st.rol === 'creador', l = asesor ? h.leidoA : h.leidoC;
    return h.msgs.filter(function (m) { return (m.de !== (asesor ? 'asesor' : 'cliente') && m.ts > l) || (asesor && m.respTs && m.respTs > l); }).length;
  }

  function pintarChat(bajar) {
    if (!chat) return;
    var on = st.rol === 'cliente' || (st.rol === 'creador' && !!st.viendo);
    chat.hidden = !on;
    if (cont) cont.classList.toggle('asp-wide', on);
    if (split) split.classList.toggle('asp-split--on', on);
    if (!on) return;
    var c = st.rol === 'creador' ? clienteSel() : null, h = st.hilo || hiloVacio();
    var quienSoy = st.rol === 'creador' ? 'asesor' : 'cliente';
    var cab = st.rol === 'creador'
      ? '<span class="asp-ch__av">' + esc(ini(c && c.nombre)) + '</span><div><b>' + esc(c ? c.nombre : '') + '</b><span>' + testTxt(c) + ' &middot; Comitente ' + esc((c && c.comitente) || '—') + '</span></div>'
      : '<img class="asp-ch__av" src="assets/asesoria/ignacio.webp" alt="" width="40" height="40"><div><b>Ignacio Manfredi</b><span>Tu asesor &middot; Agente coproductor Balanz</span></div>';
    var tickers = (window._pfPositions || []).filter(function (p) { return !p.isCash; }).map(function (p) { return p.ticker; })
      .filter(function (t, i, a) { return a.indexOf(t) === i; });
    var html = '<header class="asp-ch__hd">' + cab + '</header><div class="asp-ch__list" id="aspChList">' +
      (h.msgs.length ? h.msgs.map(function (m) { return burbuja(m, m.de === quienSoy); }).join('') : '<p class="asp-ch__vacio">' + (st.rol === 'creador' ? 'Escribile sobre su cartera: un activo, una propuesta o una duda.' : 'Escribile a tu asesor sobre tu cartera o cualquier activo.') + '</p>') +
      '</div><form class="asp-ch__form" data-asp-msg>' +
      '<div class="asp-ch__row"><label class="asp-ch__sobre">Sobre <select name="ticker"><option value="">La cartera en general</option>' + tickers.map(function (t) { return '<option>' + esc(t) + '</option>'; }).join('') + '</select></label>' +
      (st.rol === 'creador' ? '<label class="asp-ch__chk"><input type="checkbox" name="propuesta"> Propuesta</label>' : '') + '</div>' +
      '<div class="asp-ch__in"><textarea name="texto" rows="2" required maxlength="2000" placeholder="Escribí un mensaje…"></textarea><button type="submit" class="asp-ch__send" aria-label="Enviar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg></button></div>' +
      '<p class="asp-ch__nota">' + (st.rol === 'creador' ? 'Una propuesta le pide "De acuerdo" o "Prefiero hablarlo". ' : '') + 'Todo queda guardado con fecha y hora.' + (st.rol === 'cliente' ? ' ¿Algo urgente? <a href="https://wa.me/' + WA + '" target="_blank" rel="noopener">WhatsApp</a>' : '') + '</p></form>';
    var f = chat.querySelector('[data-asp-msg]'), borrador = f ? f.elements.texto.value : '', tk = f ? f.elements.ticker.value : '', foco = f && document.activeElement === f.elements.texto;
    if (chat._h === html) return;
    chat._h = html; chat.innerHTML = html;
    var nf = chat.querySelector('[data-asp-msg]'); nf.elements.texto.value = borrador; if (tk) nf.elements.ticker.value = tk; if (foco) nf.elements.texto.focus();
    var l = chat.querySelector('#aspChList'); if (l && bajar !== false) l.scrollTop = l.scrollHeight;
  }
  function burbuja(m, mia) {
    var prop = '';
    if (m.propuesta) {
      if (m.resp) prop = '<div class="asp-pr asp-pr--' + m.resp + '">' + (m.resp === 'ok' ? 'De acuerdo' : 'Prefiere hablarlo') + ' &middot; ' + fecha(m.respTs) + '</div>';
      else if (st.rol === 'cliente') prop = '<div class="asp-pr__acts"><button type="button" class="asp-b asp-b--gold" data-asp-resp="ok" data-id="' + esc(m.id) + '">Estoy de acuerdo</button><button type="button" class="asp-b" data-asp-resp="hablar" data-id="' + esc(m.id) + '">Prefiero hablarlo</button></div>';
      else prop = '<div class="asp-pr asp-pr--wait">Esperando respuesta</div>';
    }
    return '<div class="asp-bu' + (mia ? ' asp-bu--mia' : '') + (m.propuesta ? ' asp-bu--prop' : '') + '">' +
      ((m.ticker || m.propuesta) ? '<div class="asp-bu__tags">' + (m.propuesta ? '<span class="asp-tag asp-tag--prop">Propuesta</span>' : '') + (m.ticker ? '<span class="asp-tag">' + esc(m.ticker) + '</span>' : '') + '</div>' : '') +
      '<p>' + br(m.texto) + '</p>' + prop + '<time>' + fecha(m.ts) + '</time></div>';
  }

  // ---------- barra de arriba ----------
  function pintar() {
    if (!slot) return;
    var h = '';
    if (st.rol === 'creador') {
      h = '<div class="asp-bar"><span class="asp-bar__l">Cartera</span><div class="asp-bar__chips" role="tablist" aria-label="Qué cartera ver">' +
        '<button type="button" role="tab" class="asp-chip' + (!st.viendo ? ' on' : '') + '" data-asp-ver="" aria-selected="' + !st.viendo + '">Mi portafolio</button>' +
        st.clientes.map(function (c) {
          return '<button type="button" role="tab" class="asp-chip' + (st.viendo === c.email ? ' on' : '') + '" data-asp-ver="' + esc(c.email) + '" aria-selected="' + (st.viendo === c.email) + '"><i>' + esc(ini(c.nombre)) + '</i>' + esc(c.nombre) + (c.sinLeer && st.viendo !== c.email ? '<b title="Mensajes sin leer">' + c.sinLeer + '</b>' : '') + '</button>';
        }).join('') + '</div><button type="button" class="asp-bar__g" data-asp-gestion aria-expanded="' + st.gestion + '">' + (st.gestion ? 'Cerrar' : 'Dar de alta') + '</button></div>' +
        (st.gestion ? gestion() : '') +
        (st.viendo ? '<p class="asp-viendo">Estás viendo y editando la cartera de <b>' + esc((clienteSel() || {}).nombre) + '</b>. Lo que cambies se guarda en su cartera, no en la tuya.</p>' : '');
    } else if (st.rol !== 'cliente') {
      h = '<a class="asp-cta" href="#asesoria" data-tab-target="asesoria"><img class="asp-cta__ph" src="assets/asesoria/ignacio.webp" alt="" width="44" height="44" loading="lazy" />' +
        '<span class="asp-cta__txt"><span class="asp-cta__t">Asesoría personalizada</span><span class="asp-cta__s">¿Querés que alguien siga tu cartera con vos? Te asesoro uno a uno, con tu cuenta en Balanz.</span></span>' +
        '<span class="asp-cta__btn">Conocé la asesoría <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg></span></a>';
    }
    if (slot._h !== h) { slot._h = h; slot.innerHTML = h; }
    pintarChat(false);
  }
  function gestion() {
    return '<div class="asp-ges"><p class="asp-ges__n">Solo estos mails pueden compartir su cartera y hablar con vos. Usá el mismo mail con el que entran a la página.</p>' +
      '<ul>' + st.clientes.map(function (c) {
        return '<li><div><b>' + esc(c.nombre) + '</b><span>' + esc(c.email) + ' &middot; ' + testTxt(c) + (c.comitente ? ' &middot; Comitente ' + esc(c.comitente) : '') + '</span></div><button type="button" class="asp-ges__x" data-asp-baja="' + esc(c.email) + '">Dar de baja</button></li>';
      }).join('') + '</ul>' +
      '<form class="asp-ges__f" data-asp-alta><input name="nombre" placeholder="Nombre y apellido" required maxlength="60"><input name="email" type="email" placeholder="Mail" required>' +
      '<input name="comitente" placeholder="Comitente" inputmode="numeric" maxlength="12"><select name="perfil"><option value="">Perfil: falta el test</option>' + PERFILES.map(function (p) { return '<option>' + p + '</option>'; }).join('') + '</select>' +
      '<button type="submit" class="asp-b asp-b--gold">Dar de alta</button></form></div>';
  }
  function aviso(t) { var a = document.createElement('div'); a.className = 'asp-toast'; a.textContent = t; document.body.appendChild(a); setTimeout(function () { a.remove(); }, 3200); }

  // ---------- eventos ----------
  document.addEventListener('click', function (e) {
    var t = e.target, v = t.closest('[data-asp-ver]');
    if (v) { ver(v.getAttribute('data-asp-ver')); return; }
    if (t.closest('[data-asp-gestion]')) { st.gestion = !st.gestion; pintar(); return; }
    var bj = t.closest('[data-asp-baja]');
    if (bj) {
      var em = bj.getAttribute('data-asp-baja');
      if (bj.dataset.seguro !== '1') { bj.dataset.seguro = '1'; bj.textContent = '¿Seguro? Tocá de nuevo'; return; }
      api('POST', '/asesoria/baja', { email: em }).then(function () { return st.viendo === em ? ver('') : null; }).then(function () { return cargar(true); }).catch(function (er) { aviso(er.message); });
      return;
    }
    var r = t.closest('[data-asp-resp]');
    if (r) {
      var resp = r.getAttribute('data-asp-resp'), m = st.hilo && st.hilo.msgs.filter(function (x) { return x.id === r.dataset.id; })[0];
      api('POST', '/asesoria/responder', { id: r.dataset.id, resp: resp }).then(function (j) { st.hilo = j.hilo; pintarChat(); }).catch(function (er) { aviso(er.message); });
      if (resp === 'hablar' && m) window.open('https://wa.me/' + WA + '?text=' + encodeURIComponent('Hola Ignacio, quiero hablar sobre tu propuesta: ' + m.texto.slice(0, 120)), '_blank', 'noopener');
    }
  });
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (f.matches('[data-asp-msg]')) {
      e.preventDefault();
      var texto = f.elements.texto.value.trim(); if (!texto) return;
      var b = { email: st.viendo, texto: texto, ticker: f.elements.ticker.value, propuesta: !!(f.elements.propuesta && f.elements.propuesta.checked) };
      f.elements.texto.value = '';
      api('POST', '/asesoria/mensaje', b).then(function (j) { st.hilo = j.hilo; pintarChat(); }).catch(function (er) { f.elements.texto.value = texto; aviso(er.message); });
    } else if (f.matches('[data-asp-alta]')) {
      e.preventDefault();
      api('POST', '/asesoria/alta', { nombre: f.elements.nombre.value.trim(), email: f.elements.email.value.trim().toLowerCase(), comitente: f.elements.comitente.value.trim(), perfil: f.elements.perfil.value })
        .then(function () { aviso('Asesorado dado de alta.'); return cargar(true); }).catch(function (er) { aviso(er.message); });
    }
  });
  document.addEventListener('keydown', function (e) {
    // Enter envía, Shift+Enter baja de línea
    if (e.key === 'Enter' && !e.shiftKey && e.target.matches && e.target.matches('[data-asp-msg] textarea')) { e.preventDefault(); e.target.form.requestSubmit(); }
  });

  // ---------- montaje ----------
  var ultMail = null, cargando = false;
  async function cargar(forzar) {
    var m = mail();
    if (cargando || (!forzar && m === ultMail)) return;
    cargando = true;
    try {
      if (m !== ultMail && st.viendo) await ver('');
      ultMail = m;
      st.rol = ''; st.clientes = []; st.cliente = null;
      if (m) {
        try {
          var r = await api('GET', '/asesoria/yo');
          st.rol = r.rol || '';
          if (st.rol === 'creador') st.clientes = r.clientes || [];
          if (st.rol === 'cliente') { st.cliente = r.cliente; await carteraCliente(); }
        } catch (e) { st.rol = ''; }
      }
      slot._h = null; pintar();
      if (st.rol === 'cliente') traerHilo(true);
    } finally { cargando = false; }
  }
  // el asesorado: si el asesor le cargó o cambió la cartera, se toma esa; si no, se sube la suya
  async function carteraCliente() {
    try {
      var pf = await api('GET', '/asesoria/cartera');
      var local = window._pfPositions || [];
      if (pf.positions && pf.positions.length && (pf.por === 'asesor' || !local.length)) { window._pfPositions = norm(pf.positions); render(); }
      else if (local.length) guardarCartera();
    } catch (e) {}
  }
  async function refrescarLista() {
    try {
      var r = await api('GET', '/asesoria/yo');
      if (r.rol !== 'creador') return;
      var a = JSON.stringify(st.clientes); st.clientes = r.clientes || [];
      if (a !== JSON.stringify(st.clientes)) pintar();
    } catch (e) {}
  }
  function montar() {
    slot = document.getElementById('aspSlot');
    var tuyo = document.querySelector('#portfolio [data-pfview-panel="tuyo"]');
    if (!slot || !tuyo) return;
    cont = tuyo.parentNode;
    split = document.createElement('div'); split.className = 'asp-split';
    cont.insertBefore(split, tuyo); split.appendChild(tuyo);
    chat = document.createElement('aside'); chat.className = 'asp-chat'; chat.id = 'aspChat'; chat.hidden = true; chat.setAttribute('aria-label', 'Charla con tu asesor');
    split.appendChild(chat);
    cargar();
    setInterval(cargar, 1000);
    setInterval(function () {
      if (document.hidden) return;
      traerHilo(!!chat && !chat.hidden && chat.getBoundingClientRect().top < innerHeight);
      if (st.rol === 'creador') refrescarLista();
    }, DEMO ? 3000 : 20000);
  }
  window.MiAsesorados = {
    rol: function () { return st.rol; },
    viendo: function () { return st.viendo; },
    pendientes: function () { return st.rol === 'creador' ? st.clientes.reduce(function (s, c) { return s + (c.sinLeer || 0); }, 0) : sinLeerHilo(st.hilo); },
    guardarCartera: guardarCartera,
    guardarPerfil: guardarPerfil,
    abrir: function () {
      if (location.hash !== '#portfolio') location.hash = 'portfolio';
      setTimeout(function () { var el = st.rol === 'creador' ? slot : chat; if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 120);
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar); else montar();
})();
