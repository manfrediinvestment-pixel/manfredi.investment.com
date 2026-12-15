/* Membresía: estado de los botones de plan (home + cartel de pago), video de Manfredi Pro
   (se reproduce solo cuando está a la vista) y entrada de la sección #membresia.
   El index dispara 'mi:auth' cada vez que se resuelve el login / la membresía. */
(function () {
  var ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  function esSocio() { return window._isMiembro === true; }
  function logueado() { return !!(window._currentUser && window._currentUser.email); }

  function sync() {
    var socio = esSocio(), user = logueado();
    document.querySelectorAll('[data-mb-free]').forEach(function (b) {
      b.classList.remove('is-current'); b.disabled = false;
      if (socio) { b.textContent = 'Incluido en tu plan'; b.disabled = true; b.classList.add('is-current'); }
      else if (user) { b.textContent = 'Tu plan actual'; b.disabled = true; b.classList.add('is-current'); }
      else { b.textContent = 'Crear cuenta gratis'; }
    });
    document.querySelectorAll('[data-mb-pro]').forEach(function (b) {
      b.innerHTML = (socio ? 'Ir a Manfredi Pro' : (b.getAttribute('data-mb-pro') || 'Suscribirme')) + ' ' + ARROW;
    });
    document.querySelectorAll('[data-mb-plan]').forEach(function (b) {
      b.textContent = socio ? 'Ir a Manfredi Pro' : 'Suscribirme';
    });
    document.querySelectorAll('[data-mb-tag]').forEach(function (t) {
      t.textContent = socio ? 'Tu plan' : t.getAttribute('data-mb-tag');
    });
  }

  document.addEventListener('click', function (e) {
    // Asesoría: lleva a la sección (cerrando el cartel de pago si estaba abierto)
    var ase = e.target.closest('[data-mb-ase]');
    if (ase) {
      e.preventDefault();
      if (window.closePaymentModal) window.closePaymentModal();
      if (location.hash === '#asesoria') window.dispatchEvent(new HashChangeEvent('hashchange'));
      else location.hash = 'asesoria';
      var top = function () { window.scrollTo({ top: 0, behavior: 'instant' }); };
      top(); setTimeout(top, 60); setTimeout(top, 250);
      return;
    }
    var free = e.target.closest('[data-mb-free]');
    if (free && !free.disabled) {
      e.preventDefault();
      if (window.closePaymentModal) window.closePaymentModal();
      if (window.showLoginOverlay) window.showLoginOverlay();
      return;
    }
    var pro = e.target.closest('[data-mb-pro]');
    if (!pro || pro.disabled) return;
    e.preventDefault();
    if (esSocio()) {
      if (window.closePaymentModal) window.closePaymentModal();
      location.hash = 'pro';
      return;
    }
    if (pro.hasAttribute('data-mb-pay')) { if (window.handlePayment) window.handlePayment('mercadopago'); }
    else if (window.openPaymentModal) window.openPaymentModal();
  });

  // Plazo: mensual · semestral (pagás 5, usás 6) · anual (pagás 8, usás 12). Precios en pesos.
  var PAGA = { 1: 1, 6: 5, 12: 8 };
  // data-mb-precios = precio de LISTA por mes (Pro 10.000, Pro Max 20.000). El mensual va con 50% OFF;
  // semestral y anual se calculan sobre la lista (pagás 5 de 6 / 8 de 12). Igual que el worker memberships.
  function totalPer(lista, p) { return p === 1 ? lista / 2 : lista * PAGA[p]; }
  var OFF = { 1: '50% OFF', 6: '1 mes gratis', 12: '4 meses gratis' };
  var NOMBRE = { 6: 'facturado cada 6 meses', 12: 'facturado anualmente' };
  var per = 1;
  function pesos(n) { return Math.round(n).toLocaleString('es-AR'); }
  function precios() {
    document.querySelectorAll('[data-mb-per]').forEach(function (b) {
      var on = +b.getAttribute('data-mb-per') === per;
      b.classList.toggle('is-on', on); b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    document.querySelectorAll('[data-mb-precios]').forEach(function (c) {
      var mes = +c.getAttribute('data-mb-precios'), total = totalPer(mes, per);
      c.querySelector('[data-mb-amt]').textContent = pesos(total / per);
      var o = c.querySelector('[data-mb-orig]'); if (o) o.textContent = pesos(mes); // precio de lista tachado
      var f = c.querySelector('.pl__off'); if (f) f.textContent = OFF[per];
      c.querySelector('[data-mb-fine]').textContent = per === 1
        ? 'facturado mensualmente'
        : '$' + pesos(total) + ' ' + NOMBRE[per];
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-mb-per]');
    if (b) { per = +b.getAttribute('data-mb-per'); precios(); return; }
    var plan = e.target.closest('[data-mb-plan]');
    if (!plan) return;
    e.preventDefault();
    if (esSocio()) { if (window.closePaymentModal) window.closePaymentModal(); location.hash = 'pro'; return; }
    if (!logueado()) {
      if (window.closePaymentModal) window.closePaymentModal();
      if (window.showLoginOverlay) window.showLoginOverlay({ motivo: 'pago' });
      return;
    }
    abrirCheckout(plan.getAttribute('data-mb-plan'), per);
  });

  // ===== Checkout de los planes: tarjeta en la página (Mercado Pago) o cuenta de Mercado Pago =====
  // Siempre un pago por período, sin cuotas; la suscripción se renueva sola y se cancela desde el perfil.
  // En manfredinvestment.com usa el worker y la clave reales; en cualquier otro host (vista previa,
  // local) usa el worker de prueba y la clave de prueba, así nunca se cobra plata real probando.
  var PROD = /(^|\.)manfredinvestment\.com$/.test(location.hostname);
  var MB_API = window.MI_MB_API || (PROD ? 'https://manfredi-memberships.nachito2502.workers.dev'
                                         : 'https://manfredi-memberships-test.nachito2502.workers.dev');
  // Claves PÚBLICAS de Mercado Pago (no son secretas: solo sirven para cifrar la tarjeta en el navegador).
  var MP_KEY = window.MI_MP_KEY || (PROD ? 'APP_USR-e177e3ca-d634-4a6d-853d-de4448f3bc38' : 'APP_USR-73383902-54d9-4407-ae6f-c7404d25fe46');
  var PLAN_INFO = { pro: { nombre: 'Plan Pro', mes: 10000 }, promax: { nombre: 'Pro Max', mes: 20000 } };
  var PER_TXT = { 1: ['Mensual', 'por mes'], 6: ['Semestral', 'cada 6 meses'], 12: ['Anual', 'por año'] };
  var sdk = null, brick = null, ck = null, actual = null;

  function cargarSdk() {
    if (window.MercadoPago) return Promise.resolve();
    if (sdk) return sdk;
    sdk = new Promise(function (ok, mal) {
      var s = document.createElement('script');
      s.src = 'https://sdk.mercadopago.com/js/v2'; s.onload = ok; s.onerror = mal;
      document.head.appendChild(s);
    });
    return sdk;
  }
  function token() {
    var u = window._currentUser;
    return u && u.getIdToken ? u.getIdToken() : Promise.reject(new Error('sin sesión'));
  }
  function suscribir(extra) {
    return token().then(function (t) {
      return fetch(MB_API + '/suscribir', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + t },
        body: JSON.stringify(Object.assign({ plan: actual.plan, meses: actual.per }, extra || {}))
      });
    }).then(function (r) { return r.json().then(function (d) { d._ok = r.ok; return d; }); });
  }
  function crearCheckout() {
    ck = document.createElement('div');
    ck.className = 'mbx'; ck.id = 'mbCheckout'; ck.hidden = true;
    ck.innerHTML =
      '<div class="mbx__box" role="dialog" aria-modal="true" aria-labelledby="mbxT">' +
        '<button type="button" class="mbx__x" data-mbx-close aria-label="Cerrar">&times;</button>' +
        '<div data-mbx-paso="pago">' +
          '<p class="mbx__k" data-mbx-k></p>' +
          '<h3 class="mbx__t" id="mbxT"><b data-mbx-amt></b> <span data-mbx-per></span></h3>' +
          '<p class="mbx__sub">Un solo pago, sin cuotas. Se renueva solo y lo cancelás cuando quieras desde tu perfil.</p>' +
          '<div class="mbx__card" id="mbxCard"></div>' +
          '<p class="mbx__err" role="alert" data-mbx-err></p>' +
          '<div class="mbx__or"><span>o</span></div>' +
          '<button type="button" class="mbx__mp" data-mbx-mp><span class="mbx__mpl" aria-hidden="true"><svg viewBox="0 0 24 24"><use href="#mpLogo"/></svg></span>Pagar con mi cuenta de Mercado Pago</button>' +
          '<p class="mbx__fine">Pago procesado por Mercado Pago. Manfredi Investment no ve ni guarda los datos de tu tarjeta.</p>' +
        '</div>' +
        '<div data-mbx-paso="listo" hidden>' +
          '<p class="mbx__k">Pago aprobado</p>' +
          '<h3 class="mbx__t">Ya sos <b data-mbx-nm></b>.</h3>' +
          '<p class="mbx__sub">Te mandamos la confirmación por mail. Ya podés abrir todos los informes, la Matriz y Warren IA.</p>' +
          '<button type="button" class="mbx__ok" data-mbx-listo>Empezar</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(ck);
    ck.addEventListener('click', function (e) {
      if (e.target === ck || e.target.closest('[data-mbx-close]')) return cerrarCheckout();
      if (e.target.closest('[data-mbx-listo]')) { cerrarCheckout(); location.hash = 'pro'; location.reload(); return; }
      var mp = e.target.closest('[data-mbx-mp]');
      if (mp) {
        mp.disabled = true; error('');
        suscribir().then(function (d) {
          if (d.init_point) location.href = d.init_point;
          else { mp.disabled = false; error(d.message || d.error || 'No pudimos abrir Mercado Pago. Probá de nuevo.'); }
        }).catch(function () { mp.disabled = false; error('Error de conexión. Probá de nuevo.'); });
      }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ck && !ck.hidden) cerrarCheckout(); });
  }
  function error(t) { var el = ck.querySelector('[data-mbx-err]'); el.textContent = t; el.hidden = !t; }
  function paso(n) { ck.querySelectorAll('[data-mbx-paso]').forEach(function (p) { p.hidden = p.getAttribute('data-mbx-paso') !== n; }); }
  function cerrarCheckout() {
    if (!ck) return;
    ck.hidden = true; document.documentElement.classList.remove('mbx-on');
    if (brick) { try { brick.unmount(); } catch (e) {} brick = null; }
  }
  function abrirCheckout(plan, p) {
    if (!PLAN_INFO[plan]) return;
    if (!ck) crearCheckout();
    actual = { plan: plan, per: p };
    var total = totalPer(PLAN_INFO[plan].mes, p);
    ck.querySelector('[data-mbx-k]').textContent = PLAN_INFO[plan].nombre + ' · ' + PER_TXT[p][0];
    ck.querySelector('[data-mbx-amt]').textContent = '$' + pesos(total);
    ck.querySelector('[data-mbx-per]').textContent = PER_TXT[p][1];
    ck.querySelector('[data-mbx-nm]').textContent = PLAN_INFO[plan].nombre;
    ck.querySelector('[data-mbx-mp]').disabled = false;
    error(''); paso('pago');
    ck.hidden = false; document.documentElement.classList.add('mbx-on');
    var cont = ck.querySelector('#mbxCard');
    cont.innerHTML = '';
    if (!MP_KEY) { cont.hidden = true; ck.querySelector('.mbx__or').hidden = true; return; }
    cont.hidden = false; ck.querySelector('.mbx__or').hidden = false;
    cont.innerHTML = '<p class="mbx__load">Cargando el formulario de la tarjeta…</p>';
    cargarSdk().then(function () {
      var mp = new window.MercadoPago(MP_KEY, { locale: 'es-AR' });
      var claro = document.documentElement.getAttribute('data-tema') === 'claro';
      return mp.bricks().create('cardPayment', 'mbxCard', {
        initialization: { amount: total, payer: { email: (window._currentUser && window._currentUser.email) || '' } },
        customization: {
          paymentMethods: { maxInstallments: 1, minInstallments: 1 },
          visual: {
            hideFormTitle: true,
            texts: { formSubmit: 'Suscribirme' },
            style: { theme: claro ? 'default' : 'dark', customVariables: {
              baseColor: claro ? '#141413' : '#f3f2ee', borderRadiusMedium: '10px', borderRadiusLarge: '12px',
              formBackgroundColor: claro ? '#ffffff' : '#1f1e1d', fontSizeMedium: '15px' } }
          }
        },
        callbacks: {
          onReady: function () { var l = cont.querySelector('.mbx__load'); if (l) l.remove(); },
          onSubmit: function (f) {
            error('');
            return suscribir({ card_token_id: f.token, payer_email: f.payer && f.payer.email }).then(function (d) {
              if (d._ok && d.activo) { window._isMiembro = true; paso('listo'); return; }
              error(d.message || 'La tarjeta no fue aprobada. Probá con otra.');
              throw new Error('rechazado');
            }).catch(function (e) {
              if (e && e.message !== 'rechazado') error('Error de conexión. Probá de nuevo.');
              throw e;
            });
          },
          onError: function (e) { console.error('[membresia] brick', e); }
        }
      });
    }).then(function (b) { brick = b; }).catch(function () {
      cont.innerHTML = ''; cont.hidden = true;
      error('No pudimos cargar el formulario de tarjeta. Podés pagar con tu cuenta de Mercado Pago.');
    });
  }
  precios();

  document.addEventListener('mi:auth', sync);
  // por si el login se resolvió antes de que cargara este archivo
  var tries = 0, iv = setInterval(function () { sync(); if (window._authChecked || ++tries > 20) clearInterval(iv); }, 500);
  sync();

  var sec = document.querySelector('.mbr');
  if (!sec) return;
  var film = document.getElementById('mbrFilm');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!('IntersectionObserver' in window)) { if (film) film.setAttribute('controls', ''); return; }

  // video: arranca al verlo, se pausa al salir (ahorra datos); con movimiento reducido, con controles
  if (film) {
    if (reduce) film.setAttribute('controls', '');
    else new IntersectionObserver(function (ents) {
      ents.forEach(function (en) {
        if (en.isIntersecting) { var p = film.play(); if (p && p.catch) p.catch(function () { film.setAttribute('controls', ''); }); }
        else film.pause();
      });
    }, { threshold: 0.35 }).observe(film);
  }

  if (reduce) return;
  sec.classList.add('mb-pre');
  var io = new IntersectionObserver(function (ents) {
    ents.forEach(function (en) {
      if (!en.isIntersecting) return;
      io.disconnect();
      sec.classList.add('mb-in');
    });
  }, { threshold: 0.12 });
  io.observe(sec);
})();
