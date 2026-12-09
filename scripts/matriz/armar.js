// Arma los datos de la Matriz Manfredi.
//   informes/matriz.json      → público: balances SEC (12 meses), precios de 5 años (mensual), P/E histórico,
//                               dividendo, ratio de cada CEDEAR, datos argentinos de cada informe.
//   informes/matriz-pro.json  → socios: fair value, potencial y postura de cada informe.
// Uso: node scripts/matriz/sec.js <cache> && node scripts/matriz/armar.js <cache>
const fs = require('fs'), path = require('path'), https = require('https');
const ROOT = path.join(__dirname, '..', '..'), CACHE = process.argv[2] || '.cache-sec';
const cat = JSON.parse(fs.readFileSync(path.join(ROOT, 'informes', 'catalogo.json'), 'utf8'));
const sec = JSON.parse(fs.readFileSync(path.join(CACHE, 'sec-base.json'), 'utf8'));
const AR = ['GGAL', 'BMA', 'SUPV', 'YPF', 'VIST', 'PAM', 'CEPU', 'LOMA', 'CRESY'];
const LIMITE = '2025-09-01';
// símbolo del CEDEAR en BYMA cuando no es el mismo que en EE.UU.
const CEDSIM = { DIS: 'DISN', 'BRK.B': 'BRKB', GOOGL: 'GOOGL' };
// reportan en otra moneda (EUR / TWD): sus márgenes sirven, los múltiplos contra el precio en USD no
const EXT = ['ASML', 'SAP', 'SPOT', 'TSM']; // balances más viejos que esto no entran
const getJSON = (url, ua) => new Promise((ok, ko) => https.get(url, { headers: { 'User-Agent': ua || 'Mozilla/5.0' } }, (r) => {
  let b = ''; r.setEncoding('utf8'); r.on('data', (d) => (b += d)); r.on('end', () => { if (r.statusCode !== 200) return ko(new Error(r.statusCode + ' ' + url)); try { ok(JSON.parse(b)); } catch (e) { ko(e); } });
}).on('error', ko));
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
async function cache(nombre, url, horas = 12) {
  const f = path.join(CACHE, nombre);
  if (fs.existsSync(f) && Date.now() - fs.statSync(f).mtimeMs < horas * 3600e3) return JSON.parse(fs.readFileSync(f, 'utf8'));
  await dormir(250); const j = await getJSON(url); fs.writeFileSync(f, JSON.stringify(j)); return j;
}
const num = (s) => { const m = String(s).replace(/&minus;|−/g, '-').replace(/(\d),(\d{1,2})(?!\d)/g, '$1.$2').replace(/,/g, '').match(/-?\d+(\.\d+)?/); return m ? +m[0] : null; };
const txt = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/&minus;/g, '−').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const r2 = (x, d = 2) => (x == null || !isFinite(x) ? null : Math.round(x * 10 ** d) / 10 ** d);
const iso = (ts) => new Date(ts * 1000).toISOString().slice(0, 10);
const mediana = (a) => { a = a.slice().sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : null; };

// Yahoo quote (necesita cookie + crumb): valor de mercado en USD y precio, para sacar las acciones
// equivalentes de cada papel (sirve para los ADR, cuyo balance viene en acciones ordinarias)
const pedir = (url, h) => new Promise((ok, ko) => https.get(url, { headers: Object.assign({ 'User-Agent': 'Mozilla/5.0' }, h || {}) }, (r) => {
  let b = ''; r.setEncoding('utf8'); r.on('data', (d) => (b += d)); r.on('end', () => ok({ s: r.statusCode, h: r.headers, b }));
}).on('error', ko));
async function cotizaciones(tks) {
  const f = path.join(CACHE, 'yq-cotiz.json');
  if (fs.existsSync(f) && Date.now() - fs.statSync(f).mtimeMs < 12 * 3600e3) { const j = JSON.parse(fs.readFileSync(f, 'utf8')); if (tks.every((t) => t in j)) return j; }
  const a = await pedir('https://fc.yahoo.com'); const ck = (a.h['set-cookie'] || []).map((c) => c.split(';')[0]).join('; ');
  const crumb = (await pedir('https://query2.finance.yahoo.com/v1/test/getcrumb', { Cookie: ck })).b;
  const out = {};
  for (let i = 0; i < tks.length; i += 40) {
    const grupo = tks.slice(i, i + 40), sy = grupo.map((t) => t.replace('.', '-'));
    const q = await pedir('https://query2.finance.yahoo.com/v7/finance/quote?symbols=' + sy.join(',') + '&fields=marketCap,regularMarketPrice,currency,financialCurrency&crumb=' + encodeURIComponent(crumb), { Cookie: ck });
    grupo.forEach((t) => (out[t] = null));
    try { JSON.parse(q.b).quoteResponse.result.forEach((x) => { const t = x.symbol.replace('-', '.'); if (x.marketCap && x.regularMarketPrice && x.currency === 'USD') out[t] = { sh: x.marketCap / x.regularMarketPrice / 1e9, fc: x.financialCurrency || null }; }); } catch (e) { console.log('· quote', q.s); }
    await dormir(400);
  }
  fs.writeFileSync(f, JSON.stringify(out)); return out;
}
const FX = {};
async function fx(mon) {
  if (mon === 'USD') return 1;
  if (FX[mon] == null) { try { const y = await cache('fx_' + mon + '.json', 'https://query1.finance.yahoo.com/v8/finance/chart/' + mon + 'USD=X?range=5d&interval=1d'); FX[mon] = y.chart.result[0].meta.regularMarketPrice; } catch (e) { FX[mon] = 0; } }
  return FX[mon] || null;
}

(async () => {
  const pub = {}, pro = {};
  // dólar CCL (historia) y riesgo país del día
  const cclH = await cache('ccl.json', 'https://api.argentinadatos.com/v1/cotizaciones/dolares/contadoconliqui');
  const CCL = {}; cclH.forEach((x) => (CCL[x.fecha] = x.venta));
  const rp = await cache('rp.json', 'https://api.argentinadatos.com/v1/finanzas/indices/riesgo-pais/ultimo', 3);
  // empresas sin informe: solo números públicos, van a informes/matriz-extra.json
  const leer = (n) => (fs.existsSync(path.join(__dirname, n)) ? JSON.parse(fs.readFileSync(path.join(__dirname, n), 'utf8')) : {});
  const EXTRA = Object.assign({}, leer('universo.json'), leer('extra.json')); for (const t in cat) delete EXTRA[t];
  const pubX = {};
  const lista = [...Object.entries(cat), ...Object.entries(EXTRA).map(([t, v]) => [t, { extra: 1, n: v[0], sec: v[1], bk: v[2] }])];
  const COT = await cotizaciones(lista.map(([t]) => t).filter((t) => t !== 'FOMC'));
  // precios en vivo de los CEDEARs en BYMA (data912): las especies D (MEP) y C (cable) cotizan en dólares
  const VIVO = {}; try { (await cache('d912-live.json', 'https://data912.com/live/arg_cedears', 3)).forEach((x) => (VIVO[x.symbol] = x)); } catch (e) { console.log('· data912 live', e.message); }
  for (const [t, c] of lista) {
    let h = '';
    if (!c.extra) {
      if (!c.href || t === 'FOMC') continue;
      const f = path.join(ROOT, c.href); if (!fs.existsSync(f)) continue;
      h = fs.readFileSync(f, 'utf8');
    }
    // valuación del informe (solo socios)
    const fv = (h.match(/class="fv-value">([^<]+)</) || [])[1];
    const gap = (h.match(/class="fv-gap[^"]*">([\s\S]*?)<\/div>/) || [])[1];
    const stance = (h.match(/POSTURA DEL ANÁLISIS:\s*<strong>([\s\S]*?)<\/strong>/) || [])[1];
    const px0 = gap ? num((gap.match(/vs\.\s*([^m]+?)\s*mercado/) || [])[1]) : null;
    if (fv) pro[t] = { fv: num(fv), pot: gap ? num(txt(gap).split('·')[1] || '') : null, postura: stance ? txt(stance).split(/\s+[—–-]\s+/)[0] : null };
    const fila = { px0, f: c.f, ar: AR.includes(t) ? 1 : undefined };
    // balances de la SEC
    const s = sec[t];
    if (COT[t]) fila.sh = r2(COT[t].sh, 4);
    if (s && s.mon !== 'ARS' && s.fin >= LIMITE) {
      // los que reportan en otra moneda (euros, yenes, reales…): balance pasado a dólares al tipo de cambio de hoy;
      // la ganancia por acción no se compara (va por acción ordinaria, no por ADR): el P/E sale de valor de mercado / ganancia
      const k = s.mon === 'USD' ? 1 : await fx(s.mon), cv = (x) => (x == null || k == null ? null : r2(x * k, 3));
      if (k != null) {
        Object.assign(fila, { fin: s.fin, mon: 'USD', monO: s.mon !== 'USD' ? s.mon : undefined, anual: s.anual || undefined, ing: cv(s.ing), crec: s.crec, mb: s.mb, mo: s.mo, mn: s.mn, fcf: cv(s.fcf),
          roe: s.eq > 0 ? s.roe : null, eps: s.mon === 'USD' ? s.eps : null, ni: cv(s.ni), eq: cv(s.eq), op: cv(s.op), ebitda: cv(s.ebitda),
          cash: cv(s.cash), debt: s.debt == null && s.cash != null ? 0 : cv(s.debt) });
      }
    }
    // Argentina: los datos clave salen del informe
    if (AR.includes(t)) {
      const a = {};
      for (const [l, v] of c.stats || []) {
        const n = num(v);
        if (/^EV \/ EBITDA/i.test(l)) a.ev = n;
        else if (/^Deuda neta \/ EBITDA/i.test(l)) a.d = n;
        else if (/^P\/BV/i.test(l)) a.pb = n;
        else if (/^ROE|^ROTCE/i.test(l)) a.roe = n;
        else if (/^Dividendo/i.test(l)) a.dy = n;
        else if (/^Riesgo país implícito/i.test(l)) a.rpi = n;
      }
      if (a.rpi == null) { const m = h.match(/descuenta ~?([\d.,]+) pb/); if (m) a.rpi = num(m[1]); }
      fila.arg = a;
    }
    // precios de 5 años (mensual) y dividendos de 12 meses (Yahoo)
    try {
      const y = await cache('y_' + t + '.json', 'https://query1.finance.yahoo.com/v8/finance/chart/' + t.replace('.', '-') + '?range=5y&interval=1mo&events=div');
      const r = y.chart.result[0], q = r.indicators.quote[0].close;
      const pts = r.timestamp.map((ts, i) => [iso(ts), q[i]]).filter((p) => p[1] != null);
      fila.h = pts.map((p) => r2(p[1])); fila.h0 = pts.length ? pts[0][0] : null; fila.pxy = r2(r.meta.regularMarketPrice);
      const hace1 = Date.now() / 1000 - 365 * 86400;
      const divs = Object.values((r.events && r.events.dividends) || {}).filter((d) => d.date >= hace1);
      fila.dps = r2(divs.reduce((a, d) => a + d.amount, 0), 4);
      // P/E de cada mes: precio del mes sobre la ganancia de 12 meses publicada hasta ese momento
      if (s && s.epsH && s.epsH.length && fila.fin && s.mon === 'USD') {
        const peH = pts.map(([d, p]) => { const e = s.epsH.filter((x) => x[0] <= d).pop(); return e && e[1] > 0 ? r2(p / e[1], 1) : null; });
        const ok = peH.filter((x) => x != null && x < 400);
        if (ok.length >= 24) { fila.peH = peH; fila.pe5 = r2(ok.reduce((a, b) => a + b, 0) / ok.length, 1); fila.peLo = Math.min(...ok); fila.peHi = Math.max(...ok); }
      }
    } catch (e) { console.log('· sin precios', t, e.message); }
    // ratio del CEDEAR: mediana de (precio en USD × CCL / precio en pesos) del último mes
    if (!AR.includes(t)) {
      try {
        const ars = await cache('c_' + t + '.json', 'https://data912.com/historical/cedears/' + encodeURIComponent(CEDSIM[t] || t.replace('.', '')));
        const yd = await cache('yd_' + t + '.json', 'https://query1.finance.yahoo.com/v8/finance/chart/' + t.replace('.', '-') + '?range=1mo&interval=1d');
        const rr = yd.chart.result[0], usd = {}; rr.timestamp.forEach((ts, i) => { const c = rr.indicators.quote[0].close[i]; if (c) usd[iso(ts)] = c; });
        const imp = (Array.isArray(ars) ? ars : []).slice(-25).map((x) => (usd[x.date] && CCL[x.date] && x.c ? usd[x.date] * CCL[x.date] / x.c : null)).filter(Boolean);
        const m = mediana(imp);
        if (m && imp.length >= 8) fila.ratio = m >= 1.5 ? Math.round(m) : r2(m, 2);
      } catch (e) { /* sin historia en data912 */ }
      // sin historia: ratio = precio de la acción en USD × CCL de hoy / precio del CEDEAR en pesos, redondeado;
      // si no hay precio en pesos, contra la especie C (cable, en dólares). Solo si el redondeo no deja dudas (< 3,5%).
      // (la especie D no sirve: cotiza en dólar MEP y corre el ratio un 5%)
      if (!fila.ratio && fila.pxy) {
        const x = VIVO[CEDSIM[t] || t] || VIVO[t.replace('.', '')], ars = x && (x.px_bid > 0 && x.px_ask > 0 ? (x.px_bid + x.px_ask) / 2 : x.c);
        let m = ars ? fila.pxy * cclH[cclH.length - 1].venta / ars : null;
        if (!m) { const c = VIVO[(CEDSIM[t] || t.replace('.', '')) + 'C'], pc = c && (c.px_bid > 0 && c.px_ask > 0 ? (c.px_bid + c.px_ask) / 2 : c.c); if (pc) m = fila.pxy / pc; }
        const R = m && m >= 1.5 ? Math.round(m) : null;
        if (R && Math.abs(m / R - 1) < 0.035) fila.ratio = R;
      }
    }
    if (c.extra) { fila.n = c.n; fila.sec = c.sec; fila.px0 = null; if (c.bk) fila.bk = 1; pubX[t] = fila; } else pub[t] = fila;
    process.stdout.write(t + (fila.peH ? ' P/E5 ' + fila.pe5 : '') + (fila.ratio ? ' ratio ' + fila.ratio : '') + (fila.dps ? ' div ' + fila.dps : '') + ' | ');
  }
  const out = { act: new Date().toISOString().slice(0, 10), rp: rp.valor, rpF: rp.fecha, ccl: cclH[cclH.length - 1].venta, fuente: 'SEC EDGAR (10-K, 10-Q, 20-F)', e: pub };
  fs.writeFileSync(path.join(ROOT, 'informes', 'matriz.json'), JSON.stringify(out));
  fs.writeFileSync(path.join(ROOT, 'informes', 'matriz-pro.json'), JSON.stringify(pro));
  fs.writeFileSync(path.join(ROOT, 'informes', 'matriz-extra.json'), JSON.stringify(pubX));
  console.log('sin informe', Object.keys(pubX).length, Object.keys(pubX).filter((t) => pubX[t].fin).length, 'con balance');
  console.log('\npúblico', Object.keys(pub).length, '· con balance', Object.values(pub).filter((x) => x.fin).length, '· con P/E histórico', Object.values(pub).filter((x) => x.peH).length,
    '· con ratio CEDEAR', Object.values(pub).filter((x) => x.ratio).length, '· socios', Object.keys(pro).length, '· KB', Math.round(JSON.stringify(out).length / 1024));
})();
