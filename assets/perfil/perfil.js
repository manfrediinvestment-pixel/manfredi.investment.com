/* Test de perfil del inversor v2 (feat/test-perfil-v2).
   Reemplaza al quiz de 9 preguntas. Qué cambia y por qué:
   - 13 preguntas: 5 de tolerancia (antes 2), 4 de capacidad (suma fondo de emergencia), experiencia,
     objetivo, liquidez y dolarización.
   - La apuesta de la primera pregunta rinde MÁS en promedio que lo seguro (50% +25% / 50% −5% = +10%
     esperado contra 6% fijo): elegir el riesgo ahora sí mide tolerancia y no premia una mala decisión.
   - 3 perfiles (los de Balanz y los del asesoramiento) con la cartera de referencia en 6 bloques.
   - Se toma la más conservadora entre tolerancia y capacidad (criterio CFA Institute) y después se
     aplican topes obligatorios: plazo, liquidez, fondo de emergencia, deudas, objetivo y experiencia.
   - El resultado queda con fecha; si quien lo hace es asesorado, se guarda en su cuenta y el asesor lo ve.
   Compatibilidad: window._qzLastProfile sigue teniendo tier 0..4 (Conservador=0, Moderado=2, Agresivo=4)
   para Ratios, Pro, University y "Composición vs. tu perfil". openQuiz()/closeQuiz() siguen globales.
   Link directo: manfredinvestment.com/?test=perfil abre el test. */
(function () {
  'use strict';

  var NOMBRES = ['Conservador', 'Moderado', 'Agresivo'];
  // cartera de referencia del asesoramiento: liquidez / renta fija pesos / renta fija USD / acciones AR / CEDEARs / cripto
  var BLOQUES = ['Liquidez', 'Renta fija en pesos', 'Renta fija en dólares', 'Acciones argentinas', 'CEDEARs', 'Cripto'];
  var ASIG = [[15, 25, 50, 0, 10, 0], [10, 10, 40, 5, 30, 5], [10, 0, 30, 5, 45, 10]];
  // de menos a más riesgo: del blanco cálido al bronce
  var TONOS = ['#f4f1ea', '#e9dcbc', '#e6cf9c', '#c9ad72', '#a08452', '#6e5a38'];
  // rangos para "Composición vs. tu perfil" (4 categorías del Portfolio), centrados en la cartera de referencia
  var BANDAS = [
    { 'Renta fija': [65, 85], 'Acciones': [5, 15], 'Cripto / alternativos': [0, 2], 'Efectivo': [10, 20] },
    { 'Renta fija': [40, 60], 'Acciones': [28, 42], 'Cripto / alternativos': [2, 8], 'Efectivo': [5, 15] },
    { 'Renta fija': [20, 40], 'Acciones': [42, 58], 'Cripto / alternativos': [5, 15], 'Efectivo': [5, 15] }
  ];
  var DESC = [
    'Lo primero es no perder. Tu cartera se apoya en renta fija en dólares y liquidez, con una parte chica en acciones para no quedarte atrás.',
    'Buscás que el capital crezca, pero aceptando caídas acotadas. La base es renta fija en dólares y el crecimiento viene de acciones bien diversificadas.',
    'Tu plazo y tu situación te permiten aguantar caídas fuertes a cambio de más crecimiento. Las acciones son el motor y la renta fija, el colchón.'
  ];

  var SEC = { tol: 'Tolerancia al riesgo', cap: 'Capacidad financiera', exp: 'Experiencia', ctx: 'Tu objetivo' };
  var Q = [
    { k: 'apuesta', s: 'tol', q: 'Para un mismo monto te ofrecen dos opciones a un año. ¿Cuál elegís?',
      sub: 'A rinde 6% seguro. B tiene 50% de chances de ganar 25% y 50% de perder 5%: en promedio rinde 10%.',
      o: ['A, sin dudarlo', 'Probablemente A', 'Probablemente B', 'B, sin dudarlo'], p: [0, 1, 2, 3] },
    { k: 'caida', s: 'tol', q: '¿Qué caída en un año aguantarías sin vender?',
      o: ['Hasta 5%', 'Hasta 10%', 'Hasta 20%', '35% o más, si sé que el plan es de largo plazo'], p: [0, 1, 2, 3] },
    { k: 'reaccion', s: 'tol', q: 'Tu cartera cae 20% en tres meses. ¿Qué hacés?',
      o: ['Vendo todo para no perder más', 'Vendo una parte', 'No toco nada y espero', 'Compro más aprovechando precios bajos'], p: [0, 1, 2, 3] },
    { k: 'rango', s: 'tol', q: '¿Con cuál de estos resultados posibles a un año te quedás?',
      sub: 'Cada opción muestra el peor y el mejor año razonable.',
      o: ['Entre −2% y +8%', 'Entre −10% y +18%', 'Entre −20% y +30%', 'Entre −35% y +45%'], p: [0, 1, 2, 3] },
    { k: 'yo', s: 'tol', q: 'Con la plata, alguien que te conoce bien diría que sos…',
      o: ['Muy precavido', 'Prudente', 'Dispuesto a riesgos calculados', 'Amante del riesgo'], p: [0, 1, 2, 3] },
    { k: 'plazo', s: 'cap', q: '¿Cuánto tiempo podés dejar este dinero invertido sin tocarlo?',
      o: ['Menos de 1 año', 'Entre 1 y 3 años', 'Entre 3 y 7 años', 'Más de 7 años'], p: [0, 1, 2, 3] },
    { k: 'situacion', s: 'cap', q: '¿Qué describe mejor tu situación financiera hoy?',
      o: ['Tengo deudas que estoy pagando', 'Cubro mis gastos con poco margen', 'Ahorro todos los meses y no dependo de este dinero', 'Ingresos estables y patrimonio sólido'], p: [0, 1, 2, 3] },
    { k: 'emergencia', s: 'cap', q: 'Aparte de lo que vas a invertir, ¿tenés un fondo de emergencia?',
      sub: 'Plata disponible para imprevistos, en meses de gastos.',
      o: ['No tengo', 'Menos de 3 meses', 'Entre 3 y 6 meses', 'Más de 6 meses'], p: [0, 1, 2, 3] },
    { k: 'dependen', s: 'cap', q: '¿Cuántas personas dependen económicamente de vos?',
      o: ['Tres o más', 'Una o dos', 'Ninguna, pero tengo gastos fijos altos', 'Ninguna y mis gastos fijos son bajos'], p: [0, 1, 2, 3] },
    { k: 'experiencia', s: 'exp', q: '¿Cuánta experiencia tenés invirtiendo?',
      o: ['Ninguna, arranco ahora', 'Plazos fijos o cuentas remuneradas', 'Compré acciones, bonos o cripto alguna vez', 'Invierto de forma activa hace años'], p: [0, 1, 2, 3] },
    { k: 'objetivo', s: 'ctx', q: '¿Para qué es este dinero?',
      o: ['Preservarlo, es mi colchón', 'Complementar ingresos o pensar en el retiro', 'Un objetivo concreto en pocos años (casa, negocio)', 'Hacer crecer el capital a largo plazo'], p: [0, 1, 2, 3] },
    { k: 'liquidez', s: 'ctx', q: '¿Puede que necesites parte de este dinero en los próximos 12 meses?',
      o: ['Sí, es muy probable', 'Podría pasar', 'Es poco probable', 'No, seguro que no'], p: [0, 1, 2, 3] },
    { k: 'dolar', s: 'ctx', q: '¿Qué parte de tus ahorros ya está en dólares?',
      o: ['Casi todo', 'Más de la mitad', 'Menos de la mitad', 'Casi nada, todo en pesos'], p: [0, 1, 2, 3] }
  ];
  var idx = {}; Q.forEach(function (q, i) { idx[q.k] = i; });

  var cur = -1, resp = [], modal, box, ultimo = null, foco = null;
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fecha(ts) { try { return new Date(ts).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return ''; } }
  function nivel(r) { return r < 0.4 ? 0 : r < 0.7 ? 1 : 2; }

  /* ---------------- cálculo ---------------- */
  function calcular(a) {
    var tol = 0, tolMax = 0, cap = 0, capMax = 0;
    Q.forEach(function (q, i) {
      if (q.s === 'tol') { tol += q.p[a[i]]; tolMax += 3; }
      if (q.s === 'cap') { cap += q.p[a[i]]; capMax += 3; }
    });
    var nT = nivel(tol / tolMax), nC = nivel(cap / capMax), base = Math.min(nT, nC), final = base, topes = [];
    function tope(max, txt) { topes.push({ max: max, txt: txt }); if (final > max) final = max; }
    var v = function (k) { return a[idx[k]]; };
    if (v('plazo') === 0) tope(0, 'Vas a necesitar el dinero en menos de un año: con ese plazo no hay tiempo de recuperar una caída.');
    else if (v('plazo') === 1) tope(1, 'Con 1 a 3 años de plazo, el perfil no puede pasar de Moderado.');
    if (v('liquidez') === 0) tope(0, 'Es muy probable que necesites parte del dinero este año: esa parte tiene que estar líquida y sin riesgo.');
    else if (v('liquidez') === 1) tope(1, 'Podrías necesitar parte del dinero este año: hasta Moderado, con esa parte aparte en liquidez.');
    if (v('emergencia') === 0) tope(1, 'Sin fondo de emergencia, un imprevisto te obliga a vender en mal momento. Primero se arma el fondo.');
    if (v('situacion') === 0) tope(1, 'Con deudas en curso, conviene no tomar más riesgo que Moderado.');
    if (v('objetivo') === 0) tope(0, 'El objetivo es preservar el dinero: el perfil queda en Conservador.');
    if (v('experiencia') === 0) tope(1, 'Si recién arrancás, el perfil empieza como máximo en Moderado hasta que ganes experiencia.');
    var define = nT === nC ? 'Tu tolerancia y tu capacidad coinciden.'
      : nT < nC ? 'Tu situación permite más riesgo del que te sentís cómodo tomando. Manda tu tolerancia.'
      : 'Tolerás más riesgo del que tu situación permite. Manda tu capacidad financiera.';
    return {
      v: 2, nivel: final, tier: final * 2, name: NOMBRES[final], bands: BANDAS[final], asig: ASIG[final].slice(),
      tol: { pts: tol, max: tolMax, nivel: nT }, cap: { pts: cap, max: capMax, nivel: nC },
      define: define, recorte: final < base,
      // los topes que hoy frenan el perfil (los que no llegan a lo que marcó tu tolerancia)
      topes: topes.filter(function (t) { return t.max <= final && t.max < Math.max(nT, nC); }).map(function (t) { return t.txt; }),
      dolar: v('dolar'), resp: a.slice(), ts: Date.now()
    };
  }

  /* ---------------- pantallas ---------------- */
  function barra() {
    var h = '<div class="qz-prog" aria-hidden="true">';
    for (var i = 0; i < Q.length; i++) h += '<i class="' + (i < cur ? 'ok' : i === cur ? 'on' : '') + '"></i>';
    return h + '</div>';
  }
  function cabeza(derecha) {
    return '<header class="qz-hd"><span class="qz-marca">Perfil del inversor</span><span class="qz-hd__r">' + (derecha || '') +
      '<button type="button" class="qz-x" data-qz="cerrar" aria-label="Cerrar">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></span></header>';
  }
  function asesorado() { return !!(window.MiAsesorados && window.MiAsesorados.rol && window.MiAsesorados.rol() === 'cliente'); }

  function intro() {
    cur = -1;
    box.innerHTML = cabeza('') +
      '<div class="qz-body qz-in">' +
      '<p class="qz-kick">13 preguntas &middot; 4 minutos</p>' +
      '<h2 class="qz-h">¿Qué tipo de inversor sos?</h2>' +
      '<p class="qz-lead">El test mide tres cosas por separado y se queda con la más prudente.</p>' +
      '<ol class="qz-tres">' +
      '<li><b>Tolerancia</b><span>Cuánto riesgo te sentís cómodo tomando.</span></li>' +
      '<li><b>Capacidad</b><span>Cuánto riesgo te permite tu situación: plazo, ingresos, fondo de emergencia.</span></li>' +
      '<li><b>Contexto</b><span>Para qué es la plata, cuándo la necesitás y cuánto ya tenés en dólares.</span></li>' +
      '</ol>' +
      '<p class="qz-nota">' + (asesorado() ? 'El resultado se guarda en tu cuenta con fecha y lo ve tu asesor.' : 'El resultado queda guardado con fecha y se usa en Portfolio para comparar tu cartera con tu perfil.') + '</p>' +
      '<div class="qz-acts"><button type="button" class="qz-b qz-b--fill" data-qz="empezar">Empezar</button></div>' +
      '</div>';
    enfocar('[data-qz="empezar"]');
  }

  function pregunta() {
    var q = Q[cur], a = resp[cur], letras = ['A', 'B', 'C', 'D'];
    box.innerHTML = cabeza('<span class="qz-n"><b>' + (cur + 1) + '</b> / ' + Q.length + '</span>') + barra() +
      '<div class="qz-body">' +
      '<p class="qz-sec">' + SEC[q.s] + '</p>' +
      '<h2 class="qz-q" id="qzQ">' + esc(q.q) + '</h2>' +
      (q.sub ? '<p class="qz-sub">' + esc(q.sub) + '</p>' : '') +
      '<div class="qz-ops" role="radiogroup" aria-labelledby="qzQ">' +
      q.o.map(function (o, i) {
        return '<button type="button" role="radio" aria-checked="' + (a === i) + '" class="qz-op' + (a === i ? ' on' : '') + '" data-qz-op="' + i + '">' +
          '<span class="qz-op__l">' + letras[i] + '</span><span class="qz-op__t">' + esc(o) + '</span></button>';
      }).join('') +
      '</div>' +
      '<div class="qz-acts qz-acts--nav">' +
      '<button type="button" class="qz-b" data-qz="atras">' + (cur === 0 ? 'Volver' : 'Anterior') + '</button>' +
      '<button type="button" class="qz-b qz-b--fill" data-qz="sig"' + (a == null ? ' disabled' : '') + '>' + (cur === Q.length - 1 ? 'Ver mi perfil' : 'Siguiente') + '</button>' +
      '</div></div>';
    enfocar(a != null ? '.qz-op.on' : '.qz-op');
  }

  function resultado(r, guardado) {
    var asig = r.asig;
    var esc3 = function (n) {
      return '<span class="qz-esc" aria-label="' + NOMBRES[n] + '">' + [0, 1, 2].map(function (i) { return '<i class="' + (i <= n ? 'on' : '') + '"></i>'; }).join('') + '</span>';
    };
    var barraAsig = '<div class="qz-asig" role="img" aria-label="Cartera de referencia">' +
      asig.map(function (p, i) { return p ? '<i style="flex:' + p + ';background:' + TONOS[i] + '"></i>' : ''; }).join('') + '</div>';
    var leyenda = '<ul class="qz-ley">' + asig.map(function (p, i) {
      return '<li class="' + (p ? '' : 'cero') + '"><i style="background:' + TONOS[i] + '"></i><span>' + BLOQUES[i] + '</span><b>' + p + '%</b></li>';
    }).join('') + '</ul>';
    var dolarTxt = ['Casi todos tus ahorros ya están en dólares: la cartera puede sumar algo de pesos cuando la tasa lo justifique.',
      'Más de la mitad de tus ahorros ya está en dólares.',
      'Menos de la mitad de tus ahorros está en dólares: la renta fija en dólares de la cartera es tu cobertura.',
      'Casi todos tus ahorros están en pesos: la parte en dólares de la cartera es la que más te protege.'][r.dolar];
    var estado = guardado === 'cuenta' ? 'Guardado en tu cuenta el ' + fecha(r.ts) + '. Tu asesor ya lo ve.'
      : guardado === 'error' ? 'No se pudo guardar en tu cuenta. Mandale una captura a tu asesor.'
      : guardado === 'guardando' ? 'Guardando en tu cuenta…'
      : 'Hecho el ' + fecha(r.ts) + '. Queda guardado en este navegador.';
    box.innerHTML = cabeza('') + '<div class="qz-prog qz-prog--full" aria-hidden="true"><i></i></div>' +
      '<div class="qz-body qz-res">' +
      '<p class="qz-kick">Tu perfil</p>' +
      '<h2 class="qz-perfil">' + r.name + '</h2>' +
      '<p class="qz-lead">' + DESC[r.nivel] + '</p>' +
      '<div class="qz-dos">' +
      '<div class="qz-med"><span class="qz-med__t">Tolerancia</span>' + esc3(r.tol.nivel) + '<b>' + NOMBRES[r.tol.nivel] + '</b></div>' +
      '<div class="qz-med"><span class="qz-med__t">Capacidad</span>' + esc3(r.cap.nivel) + '<b>' + NOMBRES[r.cap.nivel] + '</b></div>' +
      '</div>' +
      '<p class="qz-define">' + r.define + (r.tol.nivel !== r.cap.nivel ? ' Se toma la más prudente de las dos, no el promedio.' : '') + '</p>' +
      (r.topes.length ? '<div class="qz-topes"><p class="qz-sec">Lo que limita tu perfil</p><ul>' + r.topes.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>' : '') +
      '<div class="qz-cart"><p class="qz-sec">Cartera de referencia</p>' + barraAsig + leyenda +
      '<p class="qz-nota">' + dolarTxt + '</p></div>' +
      '<p class="qz-estado' + (guardado === 'error' ? ' err' : '') + '">' + estado + '</p>' +
      '<div class="qz-acts">' +
      '<button type="button" class="qz-b qz-b--fill" data-qz="portfolio">Comparar con mi cartera</button>' +
      '<button type="button" class="qz-b" data-qz="repetir">Repetir el test</button>' +
      '</div>' +
      '<p class="qz-legal">Orientativo. El perfil oficial es el test de tu ALyC y define qué instrumentos se te pueden ofrecer.</p>' +
      '</div>';
    enfocar('.qz-perfil');
  }

  function enfocar(sel) { setTimeout(function () { var el = box && box.querySelector(sel); if (el) { if (!el.hasAttribute('tabindex') && el.tagName !== 'BUTTON') el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true }); } }, 30); }

  /* ---------------- guardar ---------------- */
  function publicar(r) {
    window._qzLastProfile = r;
    try { localStorage.setItem('mi_quiz_profile', JSON.stringify(r)); } catch (e) {}
    window.dispatchEvent(new CustomEvent('mi:quiz-completed', { detail: r }));
  }
  function terminar() {
    var r = calcular(resp); ultimo = r;
    publicar(r);
    if (asesorado() && window.MiAsesorados.guardarPerfil) {
      resultado(r, 'guardando');
      window.MiAsesorados.guardarPerfil(r).then(function (ok) { if (ultimo === r && modal && !modal.hidden) resultado(r, ok ? 'cuenta' : 'error'); });
    } else resultado(r, '');
  }

  /* ---------------- abrir / cerrar ---------------- */
  function abrir() {
    if (!modal) return;
    foco = document.activeElement;
    resp = []; modal.hidden = false; modal.scrollTop = 0;
    document.documentElement.classList.add('qz-abierto');
    intro();
  }
  function cerrar() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.documentElement.classList.remove('qz-abierto');
    if (foco && foco.focus) try { foco.focus({ preventScroll: true }); } catch (e) {}
  }
  function elegir(i) {
    resp[cur] = i; pregunta();
    clearTimeout(elegir.t);
    elegir.t = setTimeout(function () { if (resp[cur] === i) avanzar(); }, 260);
  }
  function avanzar() { if (resp[cur] == null) return; if (cur < Q.length - 1) { cur++; pregunta(); } else terminar(); }

  function montar() {
    modal = document.getElementById('quizModal');
    if (!modal) return;
    box = modal.querySelector('#qzContent');
    modal.addEventListener('click', function (e) {
      if (e.target === modal) return cerrar();
      var op = e.target.closest('[data-qz-op]');
      if (op) return elegir(+op.getAttribute('data-qz-op'));
      var b = e.target.closest('[data-qz]'); if (!b) return;
      var a = b.getAttribute('data-qz');
      if (a === 'cerrar') cerrar();
      else if (a === 'empezar') { cur = 0; pregunta(); }
      else if (a === 'sig') avanzar();
      else if (a === 'atras') { if (cur > 0) { cur--; pregunta(); } else intro(); }
      else if (a === 'repetir') { resp = []; cur = 0; pregunta(); }
      else if (a === 'portfolio') { cerrar(); location.hash = 'portfolio'; }
    });
    document.addEventListener('keydown', function (e) {
      if (modal.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); return cerrar(); }
      if (cur < 0 || cur >= Q.length || e.metaKey || e.ctrlKey || e.altKey) return;
      var k = e.key.toUpperCase(), n = '1234'.indexOf(k) > -1 ? +k - 1 : 'ABCD'.indexOf(k);
      if (n > -1 && k.length === 1 && !(e.target && e.target.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter'))) { e.preventDefault(); return elegir(n); }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        var ops = [].slice.call(box.querySelectorAll('.qz-op')), i = ops.indexOf(document.activeElement);
        e.preventDefault(); ops[(i + (e.key === 'ArrowDown' ? 1 : -1) + ops.length) % ops.length].focus();
      }
    });
    // link directo: manfredinvestment.com/?test=perfil
    if (/[?&]test=perfil\b/.test(location.search)) {
      setTimeout(abrir, 600);
      try { history.replaceState(null, '', location.pathname + location.search.replace(/([?&])test=perfil\b&?/, '$1').replace(/[?&]$/, '') + location.hash); } catch (e) {}
    }
  }

  // perfil a partir de lo que el asesorado guardó en su cuenta (lo usa asesorados.js para el asesor)
  function desdeCuenta(t) {
    if (!t || t.nivel == null) return null;
    var n = Math.max(0, Math.min(2, +t.nivel));
    return { v: 2, nivel: n, tier: n * 2, name: NOMBRES[n], bands: BANDAS[n], asig: ASIG[n].slice(), ts: t.ts, deCuenta: true };
  }

  window.openQuiz = abrir;
  window.closeQuiz = cerrar;
  window.qzRestart = function () { resp = []; cur = 0; pregunta(); };
  // QZProfiles por tier (0..4): lo lee "Composición vs. tu perfil". 1 y 3 quedan para resultados del test viejo.
  window.QZProfiles = [
    { name: 'Conservador', color: '#e6cf9c', bands: BANDAS[0] },
    { name: 'Moderado-Conservador', color: '#e6cf9c', bands: BANDAS[0] },
    { name: 'Moderado', color: '#e6cf9c', bands: BANDAS[1] },
    { name: 'Moderado-Agresivo', color: '#e6cf9c', bands: BANDAS[2] },
    { name: 'Agresivo', color: '#e6cf9c', bands: BANDAS[2] }
  ];
  window.MiPerfil = { nombres: NOMBRES, bloques: BLOQUES, asig: ASIG, desdeCuenta: desdeCuenta, fecha: fecha,
    vigente: function (p) { return !!(p && p.v === 2); } };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar); else montar();
})();
