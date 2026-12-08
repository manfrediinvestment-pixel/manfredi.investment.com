// Baja los balances oficiales de la SEC (XBRL companyfacts) y calcula los fundamentals de 12 meses
// de cada empresa con informe. Uso: node scripts/matriz/sec.js <carpeta-cache>
// Salida: <cache>/sec-base.json; después correr scripts/matriz/armar.js.
const fs = require('fs'), path = require('path'), https = require('https');
const UA = 'Manfredi Investment manfredi.investment@gmail.com';
const CACHE = process.argv[2] || '.cache-sec';
const ROOT = path.join(__dirname, '..', '..');
fs.mkdirSync(CACHE, { recursive: true });
const get = (url) => new Promise((ok, ko) => https.get(url, { headers: { 'User-Agent': UA, 'Accept-Encoding': 'identity' } }, (r) => {
  let b = ''; r.setEncoding('utf8'); r.on('data', (d) => (b += d)); r.on('end', () => (r.statusCode === 200 ? ok(b) : ko(new Error(r.statusCode + ' ' + url))));
}).on('error', ko));
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
async function cache(nombre, url) {
  const f = path.join(CACHE, nombre);
  if (fs.existsSync(f) && Date.now() - fs.statSync(f).mtimeMs < 20 * 3600e3) return JSON.parse(fs.readFileSync(f, 'utf8'));
  await dormir(150); const b = await get(url); fs.writeFileSync(f, b); return JSON.parse(b);
}
const DIA = 864e5, d = (s) => new Date(s + 'T00:00:00Z').getTime();
// hechos de un concepto, sin duplicados por (inicio, fin), quedándose con el último presentado
function hechos(facts, tax, concepto, unidad) {
  const c = facts[tax] && facts[tax][concepto]; if (!c) return [];
  const u = c.units[unidad] || Object.values(c.units)[0]; if (!u) return [];
  const m = new Map();
  for (const h of u) {
    if (!/^(10-K|10-Q|20-F|40-F)/.test(h.form)) continue;
    const k = (h.start || '') + '|' + h.end, prev = m.get(k);
    if (!prev || h.filed > prev.filed) m.set(k, h);
  }
  return [...m.values()];
}
const largo = (h) => (d(h.end) - d(h.start)) / DIA;
const cerca = (a, b, tol = 20) => Math.abs(d(a) - d(b)) <= tol * DIA;
// valor de 12 meses que termina en 'fin': anual directo, o anual + acumulado del año − acumulado del año anterior
function ttm(hs, fin) {
  const dur = hs.filter((h) => h.start);
  const anual = dur.find((h) => cerca(h.end, fin, 6) && largo(h) > 340 && largo(h) < 380);
  if (anual) return anual.val;
  const ytd = dur.filter((h) => cerca(h.end, fin, 6) && largo(h) > 75 && largo(h) < 290).sort((a, b) => largo(b) - largo(a))[0];
  if (!ytd) return null;
  const finPrev = new Date(d(ytd.end) - 365 * DIA).toISOString().slice(0, 10);
  const ytdPrev = dur.find((h) => cerca(h.end, finPrev, 12) && Math.abs(largo(h) - largo(ytd)) < 12);
  const fy = dur.find((h) => largo(h) > 340 && largo(h) < 380 && d(h.end) > d(finPrev) && d(h.end) < d(ytd.end));
  if (!ytdPrev || !fy) return null;
  return fy.val + ytd.val - ytdPrev.val;
}
function ultimoFin(hs) { return hs.filter((h) => h.start).map((h) => h.end).sort().pop(); }
function primero(facts, tax, lista, unidad) {
  // el concepto con el dato más reciente
  let mejor = null;
  for (const c of lista) { const hs = hechos(facts, tax, c, unidad); const f = ultimoFin(hs) || hs.map((h) => h.end).sort().pop(); if (f && (!mejor || f > mejor.f)) mejor = { c, hs, f }; }
  return mejor;
}
function instante(facts, tax, lista, unidad, fin) {
  for (const c of lista) {
    const hs = hechos(facts, tax, c, unidad).filter((h) => !h.start || h.start === h.end);
    const h = hs.filter((x) => d(x.end) <= d(fin) + 6 * DIA).sort((a, b) => (a.end < b.end ? 1 : -1))[0];
    if (h && cerca(h.end, fin, 100)) return h.val;
  }
  return null;
}
const G = 'us-gaap', I = 'ifrs-full';
const C = {
  rev: { [G]: ['RevenueFromContractWithCustomerExcludingAssessedTax', 'Revenues', 'SalesRevenueNet', 'RevenueFromContractWithCustomerIncludingAssessedTax', 'RevenuesNetOfInterestExpense'], [I]: ['Revenue', 'RevenueFromContractsWithCustomers'] },
  gp: { [G]: ['GrossProfit'], [I]: ['GrossProfit'] },
  cogs: { [G]: ['CostOfRevenue', 'CostOfGoodsAndServicesSold'], [I]: ['CostOfSales'] },
  op: { [G]: ['OperatingIncomeLoss'], [I]: ['ProfitLossFromOperatingActivities'] },
  ni: { [G]: ['NetIncomeLoss', 'NetIncomeLossAvailableToCommonStockholdersBasic', 'ProfitLoss'], [I]: ['ProfitLossAttributableToOwnersOfParent', 'ProfitLoss'] },
  cfo: { [G]: ['NetCashProvidedByUsedInOperatingActivities', 'NetCashProvidedByUsedInOperatingActivitiesContinuingOperations'], [I]: ['CashFlowsFromUsedInOperatingActivities'] },
  capex: { [G]: ['PaymentsToAcquirePropertyPlantAndEquipment', 'PaymentsToAcquireProductiveAssets'], [I]: ['PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities', 'PurchaseOfPropertyPlantAndEquipment'] },
  eps: { [G]: ['EarningsPerShareDiluted', 'EarningsPerShareBasicAndDiluted'], [I]: ['DilutedEarningsLossPerShare'] },
  eq: { [G]: ['StockholdersEquity', 'StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest'], [I]: ['EquityAttributableToOwnersOfParent', 'Equity'] },
  cash: { [G]: ['CashAndCashEquivalentsAtCarryingValue', 'CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents'], [I]: ['CashAndCashEquivalents'] },
  sti: { [G]: ['ShortTermInvestments', 'MarketableSecuritiesCurrent', 'AvailableForSaleSecuritiesDebtSecuritiesCurrent'], [I]: ['CurrentInvestments', 'OtherCurrentFinancialAssets'] },
  debt: { [G]: ['LongTermDebt', 'LongTermDebtNoncurrent', 'DebtLongtermAndShorttermCombinedAmount'], [I]: ['Borrowings', 'NoncurrentPortionOfNoncurrentBorrowings'] },
  debtc: { [G]: ['LongTermDebtCurrent', 'DebtCurrent', 'CommercialPaper'], [I]: ['CurrentBorrowingsAndCurrentPortionOfNoncurrentBorrowings', 'CurrentPortionOfNoncurrentBorrowings'] }
};
const BANCOS = ['JPM', 'BAC', 'WFC', 'C', 'GS', 'MS', 'AXP'];
(async () => {
  const cat = JSON.parse(fs.readFileSync(path.join(ROOT, 'informes', 'catalogo.json'), 'utf8'));
  const tk = await cache('tickers.json', 'https://www.sec.gov/files/company_tickers.json');
  const cik = {}; for (const v of Object.values(tk)) cik[v.ticker] = String(v.cik_str).padStart(10, '0');
  const out = {};
  for (const t of Object.keys(cat)) {
    const s = t.replace('.', '-'); const id = cik[s] || cik[t];
    if (!id) { console.log('· sin CIK', t); continue; }
    let f; try { f = (await cache(id + '.json', 'https://data.sec.gov/api/xbrl/companyfacts/CIK' + id + '.json')).facts; } catch (e) { console.log('· error', t, e.message); continue; }
    const tax = f[G] && Object.keys(f[G]).length > 50 ? G : I;
    const unidad = tax === G ? 'USD' : Object.keys((f[I] && f[I].Revenue && f[I].Revenue.units) || { USD: 1 })[0];
    const R = primero(f, tax, C.rev[tax], unidad); if (!R) { console.log('· sin ingresos', t); continue; }
    const fin = R.f, finPrev = new Date(d(fin) - 365 * DIA).toISOString().slice(0, 10);
    const val = (k) => { const p = primero(f, tax, C[k][tax], unidad); return p ? ttm(p.hs, fin) : null; };
    const rev = ttm(R.hs, fin), revPrev = ttm(R.hs, finPrev);
    let gp = val('gp'); if (gp == null) { const cg = val('cogs'); if (cg != null && rev) gp = rev - cg; }
    const op = val('op'), ni = val('ni'), cfo = val('cfo'), capex = val('capex');
    const E = primero(f, tax, C.eps[tax], unidad + '/shares'); const eps = E ? ttm(E.hs, fin) : null;
    const eq = instante(f, tax, C.eq[tax], unidad, fin), cash = instante(f, tax, C.cash[tax], unidad, fin), sti = instante(f, tax, C.sti[tax], unidad, fin);
    const debt = instante(f, tax, C.debt[tax], unidad, fin), debtc = instante(f, tax, C.debtc[tax], unidad, fin);
    const banco = BANCOS.includes(t);
    const r = (x) => (x == null || !isFinite(x) ? null : Math.round(x * 1000) / 1000);
    out[t] = {
      fin, mon: unidad, anual: tax === I,
      ing: r(rev / 1e9), crec: rev && revPrev ? r((rev / revPrev - 1) * 100) : null,
      mb: !banco && gp != null && rev ? r(gp / rev * 100) : null,
      mo: !banco && op != null && rev ? r(op / rev * 100) : null,
      mn: ni != null && rev ? r(ni / rev * 100) : null,
      ni: r(ni / 1e9), fcf: !banco && cfo != null ? r((cfo - Math.abs(capex || 0)) / 1e9) : null,
      roe: ni != null && eq ? r(ni / eq * 100) : null, eq: r(eq / 1e9), eps: r(eps)
    };
    console.log(t.padEnd(6), tax, unidad, fin, JSON.stringify(out[t]));
  }
  fs.writeFileSync(path.join(CACHE, 'sec-base.json'), JSON.stringify(out));
  console.log('ok', Object.keys(out).length);
})();
