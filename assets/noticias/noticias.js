/* Pestaña Noticias (menú "Noticias", data-tab="informes")
   - Feed minuto a minuto: /noticias del worker manfredi-mercados (titular +
     bajada de Ámbito, El Cronista, Infobae y Bloomberg Línea, con región y tema).
     Filtros por región y tema; de a 20 con "Ver más noticias".
   - En "Todo", arriba: un mural con las 6 noticias más importantes de las últimas 24 h
     (la principal más grande). Importancia = cuántos medios cubren la misma historia ×
     qué tan nueva es × tema de mercado. Debajo, el resto por horario.
   - Al costado: cotizaciones (/pulso) en dos cuadros, Argentina y EE.UU. y el mundo,
     con el gráfico de un mes de cada una (/serie, como los cuadros de Mercados).
   Los informes semanales viven en Análisis e informes → Resúmenes semanales
   (assets/analistas/analistas.js), no acá.
   Formato y dirección del worker: window.MIPulso (assets/pulso/pulso.js). */
(function () {
  // una cotización que hoy no llegó (precio null) no se muestra: nunca una fila con "—"
  function sinVacios(d) { ['argentina', 'mundo'].forEach(function (k) { if (d[k] && d[k].cotizaciones) d[k].cotizaciones = d[k].cotizaciones.filter(function (q) { return q.price != null; }); }); }
  var TZ = 'America/Argentina/Buenos_Aires';
  var P = window.MIPulso;
  if (!P || !document.getElementById('ntFeed')) return;
  var POR_PAGINA = 20;
  var st = { items: [], filtro: 'todo', mostrar: POR_PAGINA, pulso: null };
  var FILTROS = [['todo', 'Todo'], ['ar', 'Argentina'], ['mundo', 'EE.UU. y el mundo'], ['Dólar', 'Dólar'], ['Bonos', 'Bonos'], ['Acciones', 'Acciones'], ['Economía', 'Economía']];

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function dia(t) { return new Date(t).toLocaleDateString('es-AR', { timeZone: TZ }); }
  function hhmm(t) { return new Date(t).toLocaleTimeString('es-AR', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }); }
  function hoyLargo() {
    var f = new Date().toLocaleDateString('es-AR', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' });
    return f.charAt(0).toUpperCase() + f.slice(1).replace(',', '');
  }

  /* ------------------------------ feed ------------------------------ */
  function grupo(x) {
    var h = (Date.now() - Date.parse(x.fecha)) / 36e5;
    if (dia(x.fecha) === dia(Date.now())) return h < 2 ? 'Última hora' : 'Hoy, más temprano';
    if (dia(x.fecha) === dia(Date.now() - 864e5)) return 'Ayer';
    return 'Días anteriores';
  }
  function filtrar() {
    var f = st.filtro;
    return st.items.filter(function (x) { return f === 'todo' || x.region === f || x.tema === f; });
  }
  /* ------------------------------ mural ("Todo") ------------------------------ */
  var VACIAS = ' para por con sus los las del una uno unos unas que como cual cuando mas menos este esta estos estas ese esa eso tras sobre entre desde hasta segun hay sera puede pero sin ante todo toda todos todas otro otra fue son esta estan tiene tienen hace ahora anos ano dia dias cuanto cuales quienes nuevo nueva nuevos '.split(' ');
  // nombres de dos palabras cuentan como una ("Wall Street" no es la misma historia por compartir el nombre)
  var JUNTAS = [[/wall street/g, 'wallstreet'], [/estados unidos|ee\.? ?uu\.?|eeuu/g, 'eeuu'], [/riesgo pais/g, 'riesgopais'], [/inteligencia artificial/g, 'ia'], [/banco central/g, 'bcra']];
  function palabras(t) {
    var s = String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    JUNTAS.forEach(function (j) { s = s.replace(j[0], j[1]); });
    var vistas = {};
    return s.replace(/[^a-z0-9$% ]/g, ' ').split(/\s+/).filter(function (w) {
      if ((w.length < 4 && w !== 'ia') || VACIAS.indexOf(w) >= 0 || vistas[w]) return false;
      return (vistas[w] = true);
    });
  }
  var TEMA = { 'Dólar': 1.25, 'Bonos': 1.2, 'Acciones': 1.15, 'Mercados': 1.1 };
  var CLAVE = /riesgo pa[ií]s|d[oó]lar|merval|bcra|banco central|fmi|inflaci[oó]n|caputo|milei|reservas|wall street|\bfed\b|tasas|bonos|ypf|galicia|bitcoin/gi;
  // misma historia = comparten al menos 2 palabras poco comunes en el título y 3 en título + bajada
  // (las palabras que aparecen en más del 12% de las notas, como "dólar" o "inflación", no cuentan)
  function puntuar(items) {
    var ahora = Date.now(), pt = items.map(function (x) { return palabras(x.titulo); }), pa = items.map(function (x) { return palabras(x.titulo + ' ' + (x.resumen || '')); });
    var df = {}; pa.forEach(function (a) { a.forEach(function (w) { df[w] = (df[w] || 0) + 1; }); });
    var tope = Math.max(3, items.length * 0.12);
    function comunes(a, b) { return a.filter(function (w) { return df[w] <= tope && b.indexOf(w) >= 0; }).length; }
    return items.map(function (x, i) {
      var t = Date.parse(x.fecha) || 0, igual = [];
      items.forEach(function (y, j) {
        if (i === j || Math.abs((Date.parse(y.fecha) || 0) - t) > 36 * 36e5) return;
        if (comunes(pt[i], pt[j]) >= 2 && comunes(pa[i], pa[j]) >= 3) igual.push(j);
      });
      // la importancia la da que OTROS medios cubran lo mismo
      var medios = {}; igual.forEach(function (j) { if (items[j].fuente !== x.fuente) medios[items[j].fuente] = 1; });
      var cob = Object.keys(medios).length;
      var horas = Math.max(0, (ahora - t) / 36e5), claves = Math.min(((x.titulo || '').match(CLAVE) || []).length, 2);
      return { x: x, i: i, igual: igual, medios: Object.keys(medios), s: Math.pow(0.5, horas / 8) * (1 + 0.8 * Math.min(cob, 3)) * (TEMA[x.tema] || 1) * (1 + 0.15 * claves) };
    });
  }
  // las 6 más importantes, una por historia (si dos medios cubren lo mismo, va la mejor y se avisa)
  function destacadas(items) {
    var recientes = items.filter(function (x) { return Date.now() - Date.parse(x.fecha) < 24 * 36e5; });
    if (recientes.length < 6) recientes = items.slice(0, 30);
    var ps = puntuar(recientes).sort(function (a, b) { return b.s - a.s; }), usadas = {}, out = [];
    ps.forEach(function (p) {
      if (out.length >= 6 || usadas[p.i] || !p.x.imagen) return;
      out.push(p); usadas[p.i] = 1; p.igual.forEach(function (j) { usadas[j] = 1; });
    });
    return out;
  }
  function tarjeta(p, n) {
    var x = p.x, hora = grupo(x) === 'Días anteriores' ? new Date(x.fecha).toLocaleDateString('es-AR', { timeZone: TZ, day: 'numeric', month: 'short' }) : hhmm(x.fecha);
    var tambien = p.medios.length ? '<span class="nm-mas">También en ' + esc(p.medios.join(' y ')) + '</span>' : '';
    return '<a class="nm nm-' + n + '" href="' + esc(x.link) + '" target="_blank" rel="noopener">' +
      '<img src="' + esc(x.imagen) + '" alt="" loading="' + (n === 1 ? 'eager' : 'lazy') + '" referrerpolicy="no-referrer" onerror="this.parentNode.classList.add(\'sin-img\');this.remove()">' +
      '<span class="nm-b"><span class="nm-k"><b>' + esc(x.tema) + '</b><i></i>' + esc(x.fuente) + '<span class="nm-h"><i></i>' + hora + '</span></span>' +
      '<span class="nm-t">' + esc(x.titulo) + '</span>' +
      (n === 1 && x.resumen ? '<span class="nm-s">' + esc(x.resumen) + '</span>' : '') + (n <= 3 ? tambien : '') + '</span></a>';
  }
  function pintarFeed() {
    var box = $('ntFeed'), lista = filtrar(), html = '', ult = '';
    if (!st.items.length) return;
    if (!lista.length) { box.innerHTML = '<p class="nt-empty">No hay noticias de este tema en las últimas horas.</p>'; $('ntMore').hidden = true; return; }
    if (st.filtro === 'todo') {
      var dest = destacadas(lista);
      if (dest.length >= 4) {
        var fuera = {}; dest.forEach(function (p) { fuera[p.x.link] = 1; });
        html += '<div class="nt-mural">' + dest.map(function (p, k) { return tarjeta(p, k + 1); }).join('') + '</div>';
        lista = lista.filter(function (x) { return !fuera[x.link]; });
      }
    }
    lista.slice(0, st.mostrar).forEach(function (x) {
      var g = grupo(x);
      if (g !== ult) { html += '<h3 class="nt-day">' + g + '</h3>'; ult = g; }
      var hora = g === 'Días anteriores' ? new Date(x.fecha).toLocaleDateString('es-AR', { timeZone: TZ, day: 'numeric', month: 'short' }) : hhmm(x.fecha);
      html += '<a class="nt-it' + (x.imagen ? '' : ' sin-img') + '" href="' + esc(x.link) + '" target="_blank" rel="noopener">' +
        '<time class="nt-it__h" datetime="' + esc(x.fecha) + '">' + hora + '</time>' +
        '<div class="nt-it__b"><div class="nt-src"><span class="tag">' + esc(x.tema) + '</span><i></i>' + esc(x.fuente) + '</div>' +
        '<div class="nt-it__t">' + esc(x.titulo) + '</div>' + (x.resumen ? '<p class="nt-it__s">' + esc(x.resumen) + '</p>' : '') + '</div>' +
        (x.imagen ? '<img class="nt-it__img" src="' + esc(x.imagen) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.classList.add(\'sin-img\');this.remove()">' : '') + '</a>';
    });
    box.innerHTML = html;
    var resto = lista.length - st.mostrar;
    $('ntMore').hidden = resto <= 0;
  }
  // se dibujan una vez; al elegir solo cambia la clase y la línea dorada se desliza
  function pintarChips() {
    $('ntChips').innerHTML = FILTROS.map(function (f, i) {
      return (i === 3 ? '<span class="nt-sep" aria-hidden="true"></span>' : '') +
        '<button type="button" data-f="' + f[0] + '">' + f[1] + '</button>';
    }).join('') + '<span class="nt-ind" aria-hidden="true"></span>';
    marcarChip();
  }
  function marcarChip() {
    var on = null;
    $('ntChips').querySelectorAll('[data-f]').forEach(function (b) {
      var si = b.dataset.f === st.filtro;
      b.classList.toggle('on', si); b.setAttribute('aria-pressed', si);
      if (si) on = b;
    });
    var ind = $('ntChips').querySelector('.nt-ind');
    if (!on || !on.offsetWidth) return;
    var pad = parseFloat(getComputedStyle(on).paddingRight) || 0, izq = parseFloat(getComputedStyle(on).paddingLeft) || 0;
    ind.style.transform = 'translateX(' + (on.offsetLeft + izq) + 'px) scaleX(' + (on.offsetWidth - izq - pad) + ')';
    // en el celular, que el elegido quede a la vista
    var box = $('ntChips');
    if (on.offsetLeft < box.scrollLeft || on.offsetLeft + on.offsetWidth > box.scrollLeft + box.clientWidth) box.scrollTo({ left: on.offsetLeft - 24, behavior: 'smooth' });
  }
  function cargarNoticias() {
    return fetch(P.api + '/noticias', { signal: AbortSignal.timeout(15000) })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) { if (d && d.items && d.items.length) { st.items = d.items; pintarFeed(); } else throw new Error('sin notas'); })
      .catch(function (e) {
        console.warn('[noticias]', e.message);
        if (!st.items.length) $('ntFeed').innerHTML = '<p class="nt-empty">No pudimos cargar las noticias. Probá de nuevo en un rato.</p>';
      });
  }

  /* ------------------------------ cotizaciones ------------------------------ */
  // historia de un mes de cada cotización (mismo /serie que los cuadros de Mercados)
  var SERIE = { oficial: 'dolares:OFICIAL', bolsa: 'dolares:BOLSA', contadoconliqui: 'dolares:CONTADOCONLIQUI', blue: 'dolares:BLUE', merval: 'indices:MMSCI', riesgo: 'riesgo:RP',
    sp500: 'indices:SP500', nasdaq: 'indices:NASDAQ', dow: 'indices:DOW', oro: 'commodities:XAU', wti: 'commodities:WTI', btc: 'cripto:BTC' };
  var sparks = {}, sparksPedidas = false;
  function pedirSparks() {
    if (sparksPedidas) return; sparksPedidas = true;
    Promise.all(Object.keys(SERIE).map(function (id) {
      var cs = SERIE[id].split(':');
      return fetch(P.api + '/serie?category=' + cs[0] + '&symbol=' + encodeURIComponent(cs[1]) + '&tf=1M', { signal: AbortSignal.timeout(12000) })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { if (j && j.points && j.points.length > 1) sparks[id] = j.points.map(function (p) { return p.c; }); })
        .catch(function () {});
    })).then(pintarCotizaciones);
  }
  var spN = 0;
  function spark(arr, sube) {
    if (!arr) return '<span class="nq-sp nq-sp--vacia"></span>';
    var w = 120, h = 30, mn = Math.min.apply(null, arr), mx = Math.max.apply(null, arr), r = (mx - mn) || 1;
    var d = arr.map(function (v, i) { return (i ? 'L' : 'M') + (i / (arr.length - 1) * w).toFixed(1) + ' ' + (h - 3 - (v - mn) / r * (h - 8)).toFixed(1); }).join(' ');
    var col = sube ? '#4fc48c' : '#ee7369', id = 'nqg' + (++spN);
    return '<span class="nq-sp" style="--c:' + col + '"><svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true">' +
      '<defs><linearGradient id="' + id + '" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="' + col + '" stop-opacity=".25"/><stop offset="1" stop-color="' + col + '" stop-opacity="0"/></linearGradient></defs>' +
      '<path d="' + d + ' L' + w + ' ' + h + ' L0 ' + h + 'Z" fill="url(#' + id + ')"/><path d="' + d + '" class="nq-ln"/></svg></span>';
  }
  function cuadro(titulo, arr) {
    return '<section class="nq" aria-label="' + titulo + '"><h3 class="nq-h">' + titulo + '</h3><div class="nq-g">' + arr.map(function (q, k) {
      // si quedan en número impar, el último ocupa todo el ancho (sin hueco)
      var ancho = arr.length % 2 && k === arr.length - 1;
      // en dólares, de 1.000 para arriba sin decimales (que entre en el cuadro)
      var val = q.unit === 'US$' && q.price >= 1000 ? '<small>US$</small>' + Math.round(q.price).toLocaleString('es-AR') : P.valor(q);
      // color del gráfico = el del cambio del día; sin cambio, el del mes
      var c = P.cls(q), sp = sparks[q.id], sube = c === 'up' ? true : c === 'dn' ? false : !sp || sp[sp.length - 1] >= sp[0];
      return '<a class="nq-c' + (ancho ? ' nq-c--ancho' : '') + '" href="#mercados" data-tab-target="mercados"><span class="nq-n">' + esc(q.name) + '</span>' +
        '<span class="nq-v">' + val + '</span><span class="nq-p ' + c + '">' + P.cambio(q) + '</span>' + spark(sparks[q.id], sube) + '</a>';
    }).join('') + '</div></section>';
  }
  function pintarCotizaciones() {
    var d = st.pulso, box = $('ntQuotes');
    if (!d) return;
    spN = 0;
    box.innerHTML = '<div class="nq-top"><span class="nq-live"><i></i>Cotizaciones · ' + hhmm(d.updated) + '</span><a href="#mercados" data-tab-target="mercados">Ver mercados</a></div>' +
      cuadro('Argentina', d.argentina.cotizaciones) + cuadro('EE.UU. y el mundo', d.mundo.cotizaciones);
    pedirSparks();
  }
  function cargarCotizaciones() {
    return fetch(P.api + '/pulso', { signal: AbortSignal.timeout(15000) })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) { if (d && d.argentina) { sinVacios(d); st.pulso = d; pintarCotizaciones(); } })
      .catch(function (e) { console.warn('[noticias] cotizaciones:', e.message); if (!st.pulso) $('ntQuotes').hidden = true; });
  }

  /* ------------------------------ arranque ------------------------------ */
  function visible() { var s = document.querySelector('section[data-tab="informes"]'); return s && !s.classList.contains('tab-hidden') && !document.hidden; }
  function fijar() {
    var nav = document.querySelector('.navbar');
    var pos = nav ? getComputedStyle(nav).position : '';
    document.querySelector('.nt').style.setProperty('--nt-sticky', (pos === 'sticky' || pos === 'fixed') ? nav.offsetHeight + 'px' : '0px');
    fijarRail();
  }
  // la columna (Cotizaciones + Análisis) queda fija al bajar; si es más alta que la pantalla,
  // se deja correr hasta que se ve su final (por encima del botón de Warren) y recién ahí se fija
  function fijarRail() {
    var rail = document.querySelector('#ntPanel .nt-rail');
    if (!rail) return;
    var arriba = (parseInt(getComputedStyle(document.querySelector('.nt')).getPropertyValue('--nt-sticky'), 10) || 0) + 16;
    rail.style.top = Math.min(arriba, window.innerHeight - rail.offsetHeight - 92) + 'px';
  }
  if (window.ResizeObserver && document.querySelector('#ntPanel .nt-rail')) new ResizeObserver(fijarRail).observe(document.querySelector('#ntPanel .nt-rail'));
  var iniciado = false;
  function iniciar() {
    if (iniciado || !visible()) return;
    iniciado = true;
    fijar();
    // el ancho de cada filtro cambia cuando termina de cargar la tipografía
    marcarChip();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(marcarChip);
    cargarNoticias(); cargarCotizaciones();
    setInterval(function () { if (visible()) { cargarNoticias(); cargarCotizaciones(); } }, 5 * 60000);
  }

  $('ntDate').textContent = hoyLargo();
  pintarChips();
  $('ntChips').addEventListener('click', function (e) {
    var b = e.target.closest('[data-f]');
    if (!b || b.dataset.f === st.filtro) return;
    st.filtro = b.dataset.f; st.mostrar = POR_PAGINA;
    marcarChip(); pintarFeed();
    // si ya se había bajado, se vuelve al principio de la lista (la barra queda fija arriba)
    var off = (parseInt(getComputedStyle(document.querySelector('.nt')).getPropertyValue('--nt-sticky'), 10) || 0) + $('ntBar').offsetHeight;
    var top = $('ntFeed').getBoundingClientRect().top;
    if (top < off) window.scrollBy(0, top - off - 4);
  });
  $('ntMore').addEventListener('click', function () { st.mostrar += POR_PAGINA; pintarFeed(); });
  window.addEventListener('resize', function () { fijar(); marcarChip(); });
  // la pestaña puede abrirse más tarde: se carga recién cuando se ve
  window.addEventListener('hashchange', function () { setTimeout(function () { iniciar(); marcarChip(); }, 50); });
  document.addEventListener('click', function (e) { if (e.target.closest('[data-tab-target="informes"]')) setTimeout(function () { iniciar(); marcarChip(); }, 50); });
  if (document.readyState === 'complete') iniciar(); else window.addEventListener('load', iniciar);
  // si al terminar de cargar la sección todavía no se veía, arranca cuando el sitio la muestra
  window.addEventListener('mi:tab', function () { setTimeout(function () { iniciar(); marcarChip(); }, 30); });
  // abierta en una pestaña de fondo (Ctrl+clic): arranca cuando se la mira
  document.addEventListener('visibilitychange', function () { if (!document.hidden) iniciar(); });
})();
