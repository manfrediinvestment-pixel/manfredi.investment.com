/* Asesorados (feat/asesoria-clientes-portfolio)
   Tres cosas dentro de Portfolio, según quién entra:
   - creador (Ignacio): acceso a "Mis asesorados" → lista de clientes + mensajes a cada uno (decisiones, recomendaciones, avisos).
   - asesorado (su mail está en la lista): cartel "Tu asesor" con el último mensaje; si es una decisión, responde
     "Estoy de acuerdo" o "Prefiero hablarlo". Todo queda con fecha y hora (constancia).
   - el resto: botón de Asesoría personalizada.
   Datos: en local con ?demo-asesoria=1 usa datos de ejemplo guardados en este navegador (localStorage).
   En producción habla con el worker memberships (/asesorados/*), que valida el rol con el ID token de Firebase. */
(function () {
  'use strict';
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var DEMO = LOCAL && /[?&]demo-asesoria=/.test(location.search);
  var API = 'https://manfredi-memberships.nachito2502.workers.dev';
  var WA = '5493413365233'; // línea profesional (WhatsApp Business)
  var K_DEMO = 'mi_asesorados_demo_v1';
  var TIPOS = {
    decision: 'Decisión', recomendacion: 'Recomendación', aviso: 'Aviso', seguimiento: 'Seguimiento'
  };
  var PERFILES = ['Conservador', 'Moderado', 'Agresivo'];

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function parrafos(t) { return esc(t).split(/\n{2,}/).map(function (p) { return '<p>' + p.replace(/\n/g, '<br>') + '</p>'; }).join(''); }
  function fecha(ts) {
    var d = new Date(ts), hoy = new Date(), ay = new Date(Date.now() - 864e5);
    var hm = d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
    if (d.toDateString() === hoy.toDateString()) return 'Hoy, ' + hm;
    if (d.toDateString() === ay.toDateString()) return 'Ayer, ' + hm;
    return d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short' }) + ', ' + hm;
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function user() { return window._currentUser || null; }
  function mail() { var u = user(); return u && u.email ? u.email.toLowerCase() : ''; }
  function esCreador() { return !!(window.miEsCreador && window.miEsCreador()); }

  // ---------- datos ----------
  function semilla() {
    var H = 36e5, a = Date.now();
    return {
      clientes: [
        { email: 'lucia.demo@gmail.com', nombre: 'Lucía Fernández', comitente: '482913', perfil: 'Moderado', desde: a - 20 * 24 * H, mensajes: [
          { id: 'm1', tipo: 'aviso', titulo: 'Bienvenida', texto: 'Desde hoy soy el asesor a cargo de tu cuenta en Balanz. Tu cuenta y tus inversiones siguen igual.\n\nCualquier duda, escribime por acá o por WhatsApp.', ts: a - 20 * 24 * H, leido: true },
          { id: 'm2', tipo: 'recomendacion', titulo: 'Resultado del test del inversor', texto: 'Tu perfil dio Moderado. Con eso, la cartera modelo apunta a 10% liquidez, 10% pesos, 40% renta fija en dólares, 5% acciones argentinas, 30% CEDEARs y 5% cripto.', ts: a - 6 * 24 * H, leido: true },
          { id: 'm3', tipo: 'decision', titulo: 'Entrar a la cartera en 3 tramos', texto: 'Te propongo armar la cartera en 3 compras iguales: hoy, en 2 semanas y en 4 semanas. Así no dependemos de un solo precio de entrada.\n\nSi estás de acuerdo, hago la primera compra mañana a la apertura.', pide: true, ts: a - 3 * H, leido: false }
        ] },
        { email: 'carlos.demo@gmail.com', nombre: 'Carlos Ruiz', comitente: '377120', perfil: 'Conservador', desde: a - 60 * 24 * H, mensajes: [
          { id: 'm4', tipo: 'seguimiento', titulo: 'Revisión trimestral', texto: 'La cartera rindió +4,1% en dólares en el trimestre, en línea con tu perfil. No hace falta rebalancear.', ts: a - 9 * 24 * H, leido: true },
          { id: 'm5', tipo: 'decision', titulo: 'Renovar el GD30 que vence', texto: 'Vence el cupón y la amortización del GD30. Propongo reinvertirlo en el mismo bono.', pide: true, resp: 'ok', respTs: a - 2 * 24 * H, ts: a - 3 * 24 * H, leido: true }
        ] },
        { email: 'martina.demo@gmail.com', nombre: 'Martina Gómez', comitente: '519004', perfil: '', desde: a - 1 * 24 * H, mensajes: [] }
      ]
    };
  }
  var db = null;
  function cargarDemo() {
    try { db = JSON.parse(localStorage.getItem(K_DEMO) || 'null'); } catch (e) { db = null; }
    if (!db || !db.clientes) { db = semilla(); guardarDemo(); }
  }
  function guardarDemo() { try { localStorage.setItem(K_DEMO, JSON.stringify(db)); } catch (e) {} }

  async function api(method, path, body) {
    var u = user(); if (!u || typeof u.getIdToken !== 'function') throw new Error('sin sesión');
    var tk = await u.getIdToken();
    var r = await fetch(API + path, { method: method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tk }, body: body ? JSON.stringify(body) : undefined });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }
  // Producción: el creador baja todos sus asesorados; un cliente baja solo su ficha (si existe).
  async function cargarRemoto() {
    try {
      if (esCreador()) db = await api('GET', '/asesorados');
      else { var r = await api('GET', '/asesorados/yo'); db = { clientes: r && r.cliente ? [r.cliente] : [] }; }
    } catch (e) { db = { clientes: [], error: true }; }
  }
  function persistir(accion, datos) {
    if (DEMO) { guardarDemo(); return; }
    api('POST', '/asesorados/' + accion, datos).catch(function () { aviso('No se pudo guardar. Probá de nuevo en un rato.'); });
  }

  function cliente(email) { return (db && db.clientes || []).filter(function (c) { return c.email === email; })[0]; }
  function yo() { return cliente(mail()); }
  function rol() { if (!db) return ''; if (esCreador()) return 'creador'; return yo() ? 'cliente' : ''; }
  function esperando(c) { return c.mensajes.filter(function (m) { return m.pide && !m.resp; }).length; }
  function sinLeer(c) { return c.mensajes.filter(function (m) { return !m.leido; }).length; }
  function pendientes() {
    var r = rol();
    if (r === 'creador') return db.clientes.reduce(function (s, c) { return s + esperando(c); }, 0);
    if (r === 'cliente') return sinLeer(yo());
    return 0;
  }

  // ---------- vista: cartel dentro de Portfolio ----------
  var slot, panel, sel = null, abiertoHist = false, nuevo = false;
  function svgFlecha() { return '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg>'; }

  function dibujarSlot() {
    if (!slot) return;
    var r = rol(), h = '';
    if (r === 'creador') {
      var n = db.clientes.length, e = pendientes();
      h = '<button type="button" class="asp-acc" data-asp-abrir>' +
        '<span class="asp-acc__ic" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.2a5 5 0 0 1 5.5 5"/></svg></span>' +
        '<span class="asp-acc__txt"><span class="asp-acc__t">Mis asesorados</span><span class="asp-acc__s">Tus clientes de Balanz y los mensajes que les mandás para decidir cada movimiento.</span></span>' +
        '<span class="asp-acc__kpis"><span class="asp-acc__kpi"><b>' + n + '</b><i>asesorados</i></span><span class="asp-acc__kpi' + (e ? ' is-on' : '') + '"><b>' + e + '</b><i>esperan respuesta</i></span></span>' +
        '<span class="asp-acc__cta">Abrir ' + svgFlecha() + '</span></button>';
    } else if (r === 'cliente') {
      h = cartelCliente(yo());
    } else {
      h = '<a class="asp-cta" href="#asesoria" data-tab-target="asesoria">' +
        '<img class="asp-cta__ph" src="assets/asesoria/ignacio.webp" alt="" width="44" height="44" loading="lazy" />' +
        '<span class="asp-cta__txt"><span class="asp-cta__t">Asesoría personalizada</span><span class="asp-cta__s">¿Querés que alguien siga tu cartera con vos? Te asesoro uno a uno, con tu cuenta en Balanz.</span></span>' +
        '<span class="asp-cta__btn">Conocé la asesoría ' + svgFlecha() + '</span></a>';
    }
    if (slot._h !== h) { slot._h = h; slot.innerHTML = h; }
  }

  function cartelCliente(c) {
    var ms = c.mensajes.slice().sort(function (a, b) { return b.ts - a.ts; });
    if (!ms.length) return '';
    var dest = ms.filter(function (m) { return m.pide && !m.resp; }).pop() || ms[0];
    var resto = ms.filter(function (m) { return m !== dest; });
    var nl = sinLeer(c);
    return '<section class="asp-card" aria-label="Mensajes de tu asesor">' +
      '<header class="asp-card__hd"><img class="asp-card__av" src="assets/asesoria/ignacio.webp" alt="" width="46" height="46" />' +
        '<div class="asp-card__who"><span class="asp-eye">Tu asesor</span><b>Ignacio Manfredi</b><span class="asp-card__bz">Agente coproductor &middot; Balanz</span></div>' +
        (nl ? '<span class="asp-badge">' + nl + (nl === 1 ? ' mensaje nuevo' : ' mensajes nuevos') + '</span>' : '') + '</header>' +
      msgCliente(dest, true) +
      (resto.length ? '<button type="button" class="asp-more" data-asp-hist aria-expanded="' + abiertoHist + '">' + (abiertoHist ? 'Ocultar mensajes anteriores' : 'Ver mensajes anteriores (' + resto.length + ')') + '</button>' +
        (abiertoHist ? '<div class="asp-hist">' + resto.map(function (m) { return msgCliente(m, false); }).join('') + '</div>' : '') : '') +
      '<div class="asp-card__ft"><a href="https://wa.me/' + WA + '?text=' + encodeURIComponent('Hola Ignacio, te escribo por mi cuenta en Balanz.') + '" target="_blank" rel="noopener">Escribirle por WhatsApp</a>' +
        '<span>Los mensajes y tus respuestas quedan guardados con fecha y hora.</span></div>' +
      '</section>';
  }
  function estadoResp(m) {
    if (!m.pide) return '';
    if (!m.resp) return '<span class="asp-st asp-st--wait">Esperando respuesta</span>';
    return '<span class="asp-st asp-st--' + m.resp + '">' + (m.resp === 'ok' ? 'De acuerdo' : 'Quiere hablarlo') + ' &middot; ' + fecha(m.respTs) + '</span>';
  }
  function msgCliente(m, grande) {
    var botones = m.pide && !m.resp
      ? '<div class="asp-acts"><button type="button" class="asp-b asp-b--gold" data-asp-resp="ok" data-id="' + m.id + '">Estoy de acuerdo</button>' +
        '<button type="button" class="asp-b" data-asp-resp="hablar" data-id="' + m.id + '">Prefiero hablarlo</button></div>'
      : (m.pide ? '<p class="asp-dijo">Respondiste: <b>' + (m.resp === 'ok' ? 'Estoy de acuerdo' : 'Prefiero hablarlo') + '</b> &middot; ' + fecha(m.respTs) + '</p>' : '');
    return '<article class="asp-msg' + (grande ? ' asp-msg--main' : '') + (m.leido ? '' : ' is-new') + '">' +
      '<div class="asp-msg__meta"><span class="asp-tipo asp-tipo--' + m.tipo + '">' + TIPOS[m.tipo] + '</span><time>' + fecha(m.ts) + '</time></div>' +
      '<h4 class="asp-msg__t">' + esc(m.titulo) + '</h4><div class="asp-msg__x">' + parrafos(m.texto) + '</div>' + botones + '</article>';
  }

  // ---------- vista: panel del creador ----------
  function dibujarPanel() {
    if (!panel || rol() !== 'creador') return;
    var cs = db.clientes.slice().sort(function (a, b) { return esperando(b) - esperando(a) || ultimo(b) - ultimo(a); });
    if (!sel && cs.length) sel = cs[0].email;
    var c = cliente(sel);
    var tot = db.clientes.length, esp = pendientes(), sinP = db.clientes.filter(function (x) { return !x.perfil; }).length;
    var h = '<div class="mf-view-head"><button type="button" class="mf-back" data-pfview-go="tuyo">&larr; Volver a tu portafolio</button></div>' +
      '<div class="asp-ph"><div><span class="asp-eye">Asesoría &middot; Balanz</span><h2 class="pf-sec-title">Mis asesorados</h2></div>' +
      '<dl class="asp-kp"><div><dt>Asesorados</dt><dd>' + tot + '</dd></div><div class="' + (esp ? 'is-on' : '') + '"><dt>Esperan respuesta</dt><dd>' + esp + '</dd></div><div><dt>Sin test del inversor</dt><dd>' + sinP + '</dd></div></dl></div>' +
      (db.error ? '<p class="asp-err">Todavía no está conectado el servidor de asesorados. En esta vista previa se usan datos de ejemplo.</p>' : '') +
      '<div class="asp-grid"><aside class="asp-list"><button type="button" class="asp-b asp-b--gold asp-b--full" data-asp-nuevo>+ Nuevo asesorado</button><ul>' +
      cs.map(function (x) {
        var e = esperando(x), ul = x.mensajes.length ? fecha(ultimo(x)) : 'Sin mensajes';
        return '<li><button type="button" class="asp-li' + (x.email === sel && !nuevo ? ' on' : '') + '" data-asp-sel="' + esc(x.email) + '">' +
          '<span class="asp-li__av" aria-hidden="true">' + esc(ini(x.nombre)) + '</span><span class="asp-li__tx"><b>' + esc(x.nombre) + '</b><span>' + (x.perfil ? esc(x.perfil) : 'Falta el test') + ' &middot; ' + ul + '</span></span>' +
          (e ? '<span class="asp-li__n" title="Decisiones esperando respuesta">' + e + '</span>' : '') + '</button></li>';
      }).join('') + '</ul></aside>' +
      '<div class="asp-det">' + (nuevo ? formCliente() : c ? detalle(c) : '<p class="asp-vacio">Sumá tu primer asesorado.</p>') + '</div></div>';
    if (panel._h !== h) { panel._h = h; panel.innerHTML = h; }
  }
  function ultimo(c) { return c.mensajes.reduce(function (m, x) { return Math.max(m, x.ts); }, 0); }
  function ini(n) { return n.split(/\s+/).map(function (p) { return p[0]; }).slice(0, 2).join('').toUpperCase(); }

  function detalle(c) {
    var ms = c.mensajes.slice().sort(function (a, b) { return b.ts - a.ts; });
    return '<header class="asp-dh"><div><h3>' + esc(c.nombre) + '</h3><p>' + esc(c.email) + ' &middot; Comitente ' + esc(c.comitente || '—') + ' &middot; Desde ' + new Date(c.desde).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' }) + '</p></div>' +
      '<label class="asp-perf">Perfil <select data-asp-perfil>' + '<option value="">Falta el test</option>' + PERFILES.map(function (p) { return '<option' + (p === c.perfil ? ' selected' : '') + '>' + p + '</option>'; }).join('') + '</select></label></header>' +
      '<form class="asp-comp" data-asp-form><div class="asp-comp__row"><label>Tipo <select name="tipo">' + Object.keys(TIPOS).map(function (k) { return '<option value="' + k + '">' + TIPOS[k] + '</option>'; }).join('') + '</select></label>' +
        '<label class="asp-comp__t">Título <input name="titulo" required maxlength="90" placeholder="Ej.: Vender la mitad de GGAL"></label></div>' +
        '<label>Mensaje <textarea name="texto" required rows="4" placeholder="Qué proponés y por qué. Si es una decisión, decí qué hacés si te dice que sí."></textarea></label>' +
        '<div class="asp-comp__ft"><label class="asp-chk"><input type="checkbox" name="pide" checked> Pedirle respuesta (de acuerdo / prefiero hablarlo)</label>' +
        '<button type="submit" class="asp-b asp-b--gold">Enviar a ' + esc(c.nombre.split(' ')[0]) + '</button></div>' +
        '<p class="asp-nota">Le aparece arriba de su Portfolio. El mensaje y su respuesta quedan guardados con fecha y hora como constancia.</p></form>' +
      '<div class="asp-thread">' + (ms.length ? ms.map(function (m) {
        return '<article class="asp-tm"><div class="asp-msg__meta"><span class="asp-tipo asp-tipo--' + m.tipo + '">' + TIPOS[m.tipo] + '</span><time>' + fecha(m.ts) + '</time>' + estadoResp(m) + (m.leido ? '<span class="asp-leido">Leído</span>' : '<span class="asp-leido">Sin leer</span>') + '</div>' +
          '<h4 class="asp-msg__t">' + esc(m.titulo) + '</h4><div class="asp-msg__x">' + parrafos(m.texto) + '</div></article>';
      }).join('') : '<p class="asp-vacio">Todavía no le mandaste mensajes. Empezá por la bienvenida y el test del inversor.</p>') + '</div>';
  }
  function formCliente() {
    return '<form class="asp-comp asp-new" data-asp-alta><h3>Nuevo asesorado</h3>' +
      '<p class="asp-nota">Usá el mismo mail con el que entra a la página: así ve tus mensajes en su Portfolio.</p>' +
      '<div class="asp-comp__row"><label>Nombre y apellido <input name="nombre" required maxlength="60"></label><label>Mail <input name="email" type="email" required></label></div>' +
      '<div class="asp-comp__row"><label>Cuenta comitente <input name="comitente" inputmode="numeric" maxlength="12"></label>' +
      '<label>Perfil <select name="perfil"><option value="">Falta el test</option>' + PERFILES.map(function (p) { return '<option>' + p + '</option>'; }).join('') + '</select></label></div>' +
      '<div class="asp-comp__ft"><button type="button" class="asp-b" data-asp-cancel>Cancelar</button><button type="submit" class="asp-b asp-b--gold">Guardar</button></div></form>';
  }

  // ---------- acciones ----------
  function aviso(t) { var a = document.createElement('div'); a.className = 'asp-toast'; a.textContent = t; document.body.appendChild(a); setTimeout(function () { a.remove(); }, 3200); }
  function todo() { dibujarSlot(); dibujarPanel(); }

  function abrir() {
    if (location.hash !== '#portfolio') location.hash = 'portfolio';
    setTimeout(function () {
      if (rol() === 'creador') { window.pfShowView && window.pfShowView('asesorados'); dibujarPanel(); }
      else if (slot) slot.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 90);
  }

  document.addEventListener('click', function (e) {
    var t = e.target;
    var bk = t.closest('#aspPanel [data-pfview-go]'); if (bk) { window.pfShowView && window.pfShowView(bk.getAttribute('data-pfview-go')); return; }
    if (t.closest('[data-asp-abrir]')) { window.pfShowView && window.pfShowView('asesorados'); dibujarPanel(); return; }
    if (t.closest('[data-asp-hist]')) { abiertoHist = !abiertoHist; if (abiertoHist) marcarLeidos(); dibujarSlot(); return; }
    var r = t.closest('[data-asp-resp]');
    if (r) {
      var c = yo(), m = c && c.mensajes.filter(function (x) { return x.id === r.dataset.id; })[0];
      if (!m || m.resp) return;
      m.resp = r.dataset.aspResp; m.respTs = Date.now(); m.leido = true;
      persistir('responder', { id: m.id, resp: m.resp });
      dibujarSlot();
      if (m.resp === 'hablar') window.open('https://wa.me/' + WA + '?text=' + encodeURIComponent('Hola Ignacio, quiero hablar sobre: ' + m.titulo), '_blank', 'noopener');
      else aviso('Listo, le avisamos a Ignacio que estás de acuerdo.');
      return;
    }
    var s = t.closest('[data-asp-sel]'); if (s) { sel = s.dataset.aspSel; nuevo = false; dibujarPanel(); return; }
    if (t.closest('[data-asp-nuevo]')) { nuevo = true; dibujarPanel(); return; }
    if (t.closest('[data-asp-cancel]')) { nuevo = false; dibujarPanel(); return; }
  });
  document.addEventListener('change', function (e) {
    var p = e.target.closest('[data-asp-perfil]'); if (!p) return;
    var c = cliente(sel); if (!c) return;
    c.perfil = p.value; persistir('perfil', { email: c.email, perfil: c.perfil }); todo();
  });
  document.addEventListener('change', function (e) {
    // "Decisión" pide respuesta; el resto, por defecto no
    if (e.target.name !== 'tipo' || !e.target.closest('[data-asp-form]')) return;
    e.target.form.elements.pide.checked = e.target.value === 'decision';
  });
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (f.matches('[data-asp-form]')) {
      e.preventDefault();
      var c = cliente(sel); if (!c) return;
      var m = { id: uid(), tipo: f.elements.tipo.value, titulo: f.elements.titulo.value.trim(), texto: f.elements.texto.value.trim(), pide: f.elements.pide.checked, ts: Date.now(), leido: false };
      if (!m.titulo || !m.texto) return;
      c.mensajes.push(m); persistir('mensaje', { email: c.email, mensaje: m });
      todo(); aviso('Mensaje enviado a ' + c.nombre.split(' ')[0] + '.');
    } else if (f.matches('[data-asp-alta]')) {
      e.preventDefault();
      var em = f.elements.email.value.trim().toLowerCase();
      if (cliente(em)) { aviso('Ese mail ya está en tu lista.'); return; }
      var nc = { email: em, nombre: f.elements.nombre.value.trim(), comitente: f.elements.comitente.value.trim(), perfil: f.elements.perfil.value, desde: Date.now(), mensajes: [] };
      db.clientes.push(nc); persistir('alta', nc);
      sel = em; nuevo = false; todo();
    }
  });
  function marcarLeidos() {
    var c = yo(); if (!c) return;
    var ids = c.mensajes.filter(function (m) { return !m.leido; }).map(function (m) { m.leido = true; return m.id; });
    if (ids.length) persistir('leidos', { ids: ids });
  }

  // ---------- montaje ----------
  var ultMail = null;
  async function sincronizar() {
    var m = mail();
    if (m === ultMail && db) return;
    ultMail = m;
    if (DEMO) cargarDemo(); else if (m) await cargarRemoto(); else db = { clientes: [] };
    todo();
    // el cliente que ve su cartel en pantalla ya leyó el mensaje principal
    if (rol() === 'cliente' && slot && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return; io.disconnect();
        setTimeout(function () {
          var c = yo(); if (!c) return;
          var nuevos = c.mensajes.filter(function (x) { return !x.leido && !x.pide; });
          if (nuevos.length) { nuevos.forEach(function (x) { x.leido = true; }); persistir('leidos', { ids: nuevos.map(function (x) { return x.id; }) }); dibujarSlot(); }
        }, 2500);
      });
      io.observe(slot);
    }
  }
  function montar() {
    slot = document.getElementById('aspSlot'); panel = document.getElementById('aspPanel');
    if (!slot) return;
    sincronizar();
    setInterval(sincronizar, 1000);
  }
  window.MiAsesorados = { rol: rol, pendientes: function () { return db ? pendientes() : 0; }, abrir: abrir };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar); else montar();
})();
