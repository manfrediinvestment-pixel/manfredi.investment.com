/* Argentina en datos · "Tu plata": cuentas puras (sin DOM ni red).
 * Las usa assets/datos-ar/datos-ar.js y se prueban aparte con node (module.exports al final).
 * Series: arrays ordenados por fecha ascendente [{ fecha: 'YYYY-MM-DD', valor }].
 */
var CalcAR = (function () {
  'use strict';

  // Techo de la banda cambiaria al cierre del mes, publicado por el BCRA.
  // Desde enero de 2026 se mueve con la inflación de dos meses antes: se actualiza a mano cada mes.
  var BANDA = { techo: 2032.88, al: '2026-12-31' };

  function mesKey(d) { return d.slice(0, 7); }
  function addMeses(ym, n) { var y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + String(m + 1).padStart(2, '0'); }
  function valorEn(serie, fecha) { // último punto con fecha <= la pedida
    var lo = 0, hi = serie.length - 1, r = null;
    while (lo <= hi) { var mid = (lo + hi) >> 1; if (serie[mid].fecha <= fecha) { r = serie[mid]; lo = mid + 1; } else hi = mid - 1; }
    return r;
  }
  function ipcMap(ipc) { var m = {}; ipc.forEach(function (x) { m[mesKey(x.fecha)] = x.valor; }); return m; }
  function promedioUlt(ipc, n) { var u = ipc.slice(-n); return u.reduce(function (s, x) { return s + x.valor; }, 0) / u.length; }
  function dias(a, b) { return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5); }
  function masDias(f, n) { return new Date(Date.parse(f + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10); }

  /* Alquiler. o: { monto, ini 'YYYY-MM', indice 'ipc'|'icl', cada (meses), ipc (mensual, %), icl (diaria), hoy 'YYYY-MM-DD' }
     IPC: suba compuesta de los últimos `cada` meses publicados al momento del ajuste (ajuste el 1 de abril → hasta febrero).
     ICL: cociente del índice entre las dos fechas, como la calculadora del BCRA.
     Si falta un dato, se estima con el promedio de los últimos 3 meses de inflación. */
  function alquiler(o) {
    var M = ipcMap(o.ipc), ultMes = mesKey(o.ipc[o.ipc.length - 1].fecha), prom = promedioUlt(o.ipc, 3) / 100;
    var filas = [], monto = o.monto, prevFecha = o.ini + '-01', hoyMes = mesKey(o.hoy);
    for (var k = 1; k <= 60; k++) {
      var ajMes = addMeses(o.ini, k * o.cada), ajFecha = ajMes + '-01', factor = 1, estimado = false, desde, hasta;
      if (o.indice === 'ipc') {
        desde = addMeses(ajMes, -o.cada - 1); hasta = addMeses(ajMes, -2);
        for (var i = 0; i < o.cada; i++) { var v = M[addMeses(desde, i)]; if (v == null) { v = prom * 100; estimado = true; } factor *= 1 + v / 100; }
      } else {
        var a = valorEn(o.icl, prevFecha), b = valorEn(o.icl, ajFecha), ult = o.icl[o.icl.length - 1];
        if (ajFecha > ult.fecha) { b = { valor: ult.valor * Math.pow(1 + prom, dias(ult.fecha, ajFecha) / 30.44) }; estimado = true; }
        factor = b.valor / a.valor; desde = prevFecha; hasta = ajFecha;
      }
      monto = monto * factor;
      filas.push({ mes: ajMes, suba: factor - 1, monto: monto, desde: desde, hasta: hasta, estimado: estimado, futuro: ajMes > hoyMes });
      prevFecha = ajFecha;
      if (ajMes > hoyMes) break;
    }
    var vigentes = filas.filter(function (f) { return !f.futuro; }), hoyMonto = vigentes.length ? vigentes[vigentes.length - 1].monto : o.monto;
    return { filas: filas, hoy: hoyMonto, prox: filas[filas.length - 1], total: hoyMonto / o.monto - 1, ultMes: ultMes };
  }

  /* Sueldo: inflación compuesta desde el mes del aumento (inclusive) hasta el último mes publicado. */
  function sueldo(o) {
    var f = 1, n = 0;
    o.ipc.forEach(function (x) { if (mesKey(x.fecha) >= o.mes) { f *= 1 + x.valor / 100; n++; } });
    var aum = o.hoy / o.antes - 1, real = (1 + aum) / f - 1;
    return { inf: f - 1, meses: n, aum: aum, real: real, empatar: o.antes * f, ultMes: mesKey(o.ipc[o.ipc.length - 1].fecha) };
  }

  /* Plazo fijo renovado cada 30 días con la tasa (TNA) del día de cada renovación; dólar MEP; inflación medida con el CER.
     Devuelve también los tramos para dibujar la evolución día a día. */
  function plazoFijo(o) {
    var d = o.desde, m = o.monto, ren = 0, tramos = [];
    while (true) {
      var t = valorEn(o.tna, d); if (!t) break;
      var next = masDias(d, 30);
      if (next > o.hoy) { tramos.push({ desde: d, hasta: o.hoy, cap: m, tna: t.valor }); m *= 1 + t.valor / 100 * dias(d, o.hoy) / 365; break; }
      tramos.push({ desde: d, hasta: next, cap: m, tna: t.valor });
      m *= 1 + t.valor / 100 * 30 / 365; ren++; d = next;
    }
    var c0 = valorEn(o.cer, o.desde), c1 = o.cer[o.cer.length - 1], infl = c1.valor / c0.valor - 1;
    var mep0 = valorEn(o.mep, o.desde), mep1 = o.mep[o.mep.length - 1];
    var usd = o.monto / mep0.venta, mepPesos = usd * mep1.compra;
    return { pf: m, ren: ren, infl: infl, empatar: o.monto * (1 + infl), mep: mepPesos, usd: usd, mep0: mep0.venta, mep1: mep1.compra,
      realPf: m / (o.monto * (1 + infl)) - 1, realMep: mepPesos / (o.monto * (1 + infl)) - 1, tramos: tramos, cer0: c0.valor };
  }
  // Evolución día a día (en cada fecha del CER) de las tres alternativas, en pesos.
  function plazoFijoSerie(o, r) {
    var out = { pf: [], mep: [], inf: [] }, k = 0;
    o.cer.forEach(function (c) {
      if (c.fecha < o.desde || c.fecha > o.hoy) return;
      while (k < r.tramos.length - 1 && c.fecha >= r.tramos[k].hasta) k++;
      var tr = r.tramos[k]; if (!tr) return;
      var dd = Math.max(0, Math.min(dias(tr.desde, c.fecha), dias(tr.desde, tr.hasta)));
      var mp = valorEn(o.mep, c.fecha);
      out.pf.push({ time: c.fecha, value: tr.cap * (1 + tr.tna / 100 * dd / 365) });
      out.inf.push({ time: c.fecha, value: o.monto * c.valor / r.cer0 });
      if (mp) out.mep.push({ time: c.fecha, value: r.usd * mp.compra });
    });
    return out;
  }

  /* Crédito UVA: sistema francés en UVAs; la cuota en pesos sigue a la UVA.
     inflAnual: inflación esperada a 12 meses (REM), se reparte pareja mes a mes. */
  function uva(o) {
    var P = o.monto / o.uva, i = o.tasa / 100 / 12, n = o.anios * 12;
    var cU = i === 0 ? P / n : P * i / (1 - Math.pow(1 + i, -n));
    var c0 = cU * o.uva, men = Math.pow(1 + o.rem / 100, 1 / 12) - 1;
    function en(meses) { return c0 * Math.pow(1 + men, meses); }
    return { uvas: P, cuotaUva: cU, c0: c0, c6: en(6), c12: en(12), ingreso: c0 / 0.25, ingreso12: en(12) / 0.25, en: en };
  }

  /* Tasa real esperada: plazo fijo a 30 días renovado un año contra la inflación a 12 meses del REM. */
  function tasaReal(tna, rem) {
    var tem = tna / 100 * 30 / 365, tea = Math.pow(1 + tem, 365 / 30) - 1;
    return { tem: tem, tea: tea, real: (1 + tea) / (1 + rem / 100) - 1 };
  }

  /* Inflación compuesta de los últimos n meses publicados. */
  function inflUlt(ipc, n) { return ipc.slice(-n).reduce(function (f, x) { return f * (1 + x.valor / 100); }, 1) - 1; }

  /* Semáforo cambiario: cada señal va de 0 (calma) a 100 (tensión), lineal entre dos umbrales; el total es el promedio.
     Los umbrales son nuestros y están en prueba contra la historia. */
  function escala(v, calma, tension) { var t = (v - calma) / (tension - calma); return Math.max(0, Math.min(100, t * 100)); }
  function semaforo(s) {
    var c = [
      { n: 'Margen hasta el techo de la banda', v: s.margen, u: 'pct', p: escala(s.margen, 0.20, 0) },
      { n: 'Brecha del CCL con el mayorista', v: s.brecha, u: 'pct', p: escala(s.brecha, 0.05, 0.40) },
      { n: 'Riesgo país', v: s.rp, u: 'pb', p: escala(s.rp, 500, 1500) },
      { n: 'Reservas en 30 días', v: s.res30, u: 'pct', p: escala(s.res30, 0.02, -0.05) },
      { n: 'Tasa real esperada', v: s.real, u: 'pct', p: escala(s.real, 0.05, -0.05) }
    ];
    var tot = c.reduce(function (a, x) { return a + x.p; }, 0) / c.length;
    return { comps: c, total: tot, estado: tot < 35 ? 'Calma' : tot < 60 ? 'Atención' : 'Tensión' };
  }

  return { BANDA: BANDA, alquiler: alquiler, sueldo: sueldo, plazoFijo: plazoFijo, plazoFijoSerie: plazoFijoSerie, uva: uva, tasaReal: tasaReal,
    inflUlt: inflUlt, semaforo: semaforo, valorEn: valorEn, addMeses: addMeses, masDias: masDias, dias: dias };
})();
if (typeof module !== 'undefined') module.exports = CalcAR;
