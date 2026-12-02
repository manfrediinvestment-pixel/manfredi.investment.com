/* Homenaje a Warren Buffett: 50% OFF para todos, sin código, mientras window.MI_PROMO esté activa.
   - Sello "−50%" brillante en cada botón que lleva a la membresía (aparezcan cuando aparezcan).
   - Pastilla "50%" al lado de "Pro" en el menú y la barra.
   - Franja con el precio en la sección Manfredi Pro (#pro) y en las pantallas bloqueadas de Pro.
   - En el cartel de pago, el código de descuento deja de pedirse: el 50% se aplica solo.
   A los socios no se les muestra nada. */
(function () {
  var P = window.MI_PROMO;
  if (!P || !P.on) return;
  var BTN = [
    '[data-mb-pro]', '.pro-cta', '.ch-btn--gold[data-a="pagar"]', '.pf-warren-cta', '.pf-lock-cta', '#piJoin',
    '.mi-ap-btn', '#wvUp', '.wv-cta', '#featureBannerCta', '.mig-cta__btn'
  ].join(',');
  var PROTAG = '.nav-link-pro .nav-pro, .nav-sheet .nav-pro, .ml-pro';

  function socio() {
    try { if (window._miIsMember && window._miIsMember()) return true; } catch (e) {}
    return window._isMiembro === true;
  }

  function banda(compacta) {
    var d = document.createElement('div');
    d.className = 'hp-band' + (compacta ? ' hp-band--sm' : '');
    d.setAttribute('data-hp', '');
    d.innerHTML =
      '<div class="hp-band-l"><span class="hp-band-k">Homenaje a Warren Buffett &middot; 1930&ndash;2026</span>' +
      '<b>Manfredi Pro a mitad de precio, para todos y sin c&oacute;digo.</b></div>' +
      '<div class="hp-band-p"><s>USD 15</s><strong>' + P.usdTxt + '</strong><span>USD / mes</span><em class="hp-off">50% OFF</em></div>' +
      '<button type="button" class="hp-band-b">Sumarme al 50% <svg viewBox="0 0 16 16"><path d="M3.5 8h9M9 4.5L12.5 8 9 11.5"/></svg></button>' +
      '<small class="hp-band-f">Hasta el ' + P.hasta + ' &middot; Mercado Pago</small>';
    d.querySelector('.hp-band-b').addEventListener('click', function () { if (window.openPaymentModal) window.openPaymentModal(); });
    return d;
  }

  var raf = 0;
  function pintar() {
    raf = 0;
    var on = !socio();
    document.documentElement.classList.toggle('hp-on', on);
    if (!on) { document.querySelectorAll('[data-hp]').forEach(function (n) { n.remove(); }); return; }

    document.querySelectorAll(BTN).forEach(function (b) {
      if (b.querySelector('.hp-chip') || b.closest('#warrenAnuncio')) return;
      var c = document.createElement('span');
      c.className = 'hp-chip'; c.setAttribute('data-hp', ''); c.textContent = '−50%';
      b.appendChild(c);
    });
    document.querySelectorAll(PROTAG).forEach(function (t) {
      if (t.nextElementSibling && t.nextElementSibling.classList.contains('hp-tag')) return;
      var c = document.createElement('b');
      c.className = 'hp-tag'; c.setAttribute('data-hp', ''); c.textContent = '50%';
      t.insertAdjacentElement('afterend', c);
    });
    // Sección Manfredi Pro: franja debajo del encabezado
    var ph = document.querySelector('.ml-ph-in'), enPro = ph && /^Manfredi Pro/.test((ph.textContent || '').trim());
    var bp = document.querySelector('.hp-band--pro');
    if (enPro && !bp) { var nb = banda(false); nb.classList.add('hp-band--pro'); ph.insertAdjacentElement('afterend', nb); }
    else if (!enPro && bp) bp.remove();
    // Tarjetas de "solo socios" (chat Pro y mesa de ideas)
    document.querySelectorAll('.ch-locked-card, .pro-land__card').forEach(function (card) {
      if (card.querySelector('.hp-band')) return;
      var b = card.querySelector('.ch-btn--gold, .pro-cta');
      if (b) b.insertAdjacentElement('beforebegin', banda(true));
    });
    // Cartel de pago: sin código
    var tg = document.getElementById('payDiscountToggleBtn');
    if (tg && !tg.hasAttribute('data-hp-hid')) {
      tg.setAttribute('data-hp-hid', ''); tg.hidden = true;
      var n = document.createElement('p');
      n.className = 'hp-nocode'; n.setAttribute('data-hp', '');
      n.innerHTML = '<em class="hp-off">50% OFF</em> Sin c&oacute;digo: el descuento ya est&aacute; aplicado en el precio.';
      tg.insertAdjacentElement('afterend', n);
      var pnl = document.getElementById('payDiscountPanel'); if (pnl) pnl.classList.add('hidden');
    }
  }
  function pedir() { if (!raf) raf = requestAnimationFrame(pintar); }

  function init() {
    pintar();
    new MutationObserver(pedir).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('mi:auth', pedir);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
