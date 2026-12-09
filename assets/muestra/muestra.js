/* "Ver la muestra" en todo el sitio: abre la muestra de Manfredi Pro (muestra/index.html) a pantalla completa.
   - [data-muestra] o [data-muestra="warren|informes|matriz"] en cualquier botón la abre (en esa pestaña).
   - [data-muestra-inline] (sección Membresía del inicio): las tres herramientas, cada una abre su pestaña.
   - ?muestra en la URL la abre sola. window.miMuestra = { abrir(tab), cerrar() }. */
(function () {
  if (window.miMuestra) return;
  var modal = null, ultimoFoco = null;
  var PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>';

  function armar() {
    if (modal) return modal;
    modal = document.createElement('div');
    modal.className = 'mi-ms';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', 'La muestra de Manfredi Pro');
    modal.innerHTML = '<div class="mi-ms__fondo" data-ms-cerrar></div><div class="mi-ms__caja"><iframe title="La muestra de Manfredi Pro"></iframe></div>';
    modal.querySelector('[data-ms-cerrar]').addEventListener('click', cerrar);
    document.body.appendChild(modal);
    return modal;
  }
  function abrir(tab) {
    armar();
    ultimoFoco = document.activeElement;
    var t = /^(warren|informes|matriz)$/.test(tab) ? tab : 'warren';
    var f = modal.querySelector('iframe');
    if (!f.getAttribute('src')) f.src = '/muestra/?embed&tab=' + t;
    else { try { f.contentWindow.document.querySelector('[data-tab="' + t + '"]').click(); } catch (e) {} }
    modal.classList.add('on');
    document.documentElement.classList.add('mi-ms-abierta');
    requestAnimationFrame(function () { modal.classList.add('in'); setTimeout(function () { try { f.focus(); } catch (e) {} }, 300); });
  }
  function cerrar() {
    if (!modal || !modal.classList.contains('on')) return;
    modal.classList.remove('in');
    document.documentElement.classList.remove('mi-ms-abierta');
    setTimeout(function () { modal.classList.remove('on'); }, 320);
    if (ultimoFoco && ultimoFoco.focus) try { ultimoFoco.focus({ preventScroll: true }); } catch (e) {}
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && modal && modal.classList.contains('on')) cerrar(); });

  // abre desde cualquier botón [data-muestra]; corre antes que otros manejadores (cartel de arriba, planes)
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-muestra]');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    abrir(b.getAttribute('data-muestra'));
  }, true);
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-muestra][role="button"]')) { e.preventDefault(); abrir(e.target.getAttribute('data-muestra')); }
  });

  // sección Membresía del inicio: las tres herramientas
  var HERR = [
    ['warren', 'Warren IA', 'Le preguntás por una acción y te escribe el análisis.', 'assets/muestra/warren.webp'],
    ['informes', 'Informes', 'Más de 60 empresas, leídas de punta a punta.', 'assets/muestra/informes.webp'],
    ['matriz', 'Matriz Manfredi', 'Todas las empresas en una tabla, con su fair value.', 'assets/muestra/matriz.webp']
  ];
  function inline(el) {
    el.className = 'mi-ms-in';
    el.innerHTML = '<div class="mi-ms-in__h"><p>La muestra</p><h3>Probá las herramientas <em>de Manfredi Pro</em></h3></div>' +
      '<div class="mi-ms-in__g">' + HERR.map(function (h, i) {
        return '<button type="button" class="mi-ms-in__c" data-muestra="' + h[0] + '">' +
          '<span class="mi-ms-in__img"><img src="' + h[3] + '" alt="" loading="lazy" decoding="async" /></span>' +
          '<span class="mi-ms-in__t"><small>0' + (i + 1) + '</small><b>' + h[1] + (h[0] === 'matriz' ? ' <em>Muy pronto</em>' : '') + '</b><span>' + h[2] + '</span></span>' +
          '<span class="mi-ms-in__go"><i>' + PLAY + '</i>Probar</span></button>';
      }).join('') + '</div>';
  }
  function iniciar() {
    document.querySelectorAll('[data-muestra-inline]').forEach(inline);
    if (/[?&]muestra(?:=|&|$)/.test(location.search)) {
      var t = (/[?&]muestra=(\w+)/.exec(location.search) || [])[1];
      try { history.replaceState(null, '', location.pathname + location.search.replace(/[?&]muestra(=\w+)?/, '').replace(/^&/, '?') + location.hash); } catch (e) {}
      setTimeout(function () { abrir(t); }, 400);
    }
  }
  window.miMuestra = { abrir: abrir, cerrar: cerrar };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
