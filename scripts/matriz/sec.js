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
  rev: { [G]: ['RevenueFromContractWithCustomerExcludingAssessedTax', 'Revenues', 'SalesRevenueNet', 'RevenueFromContractWithCustomerIncludingAssessedTax', 'RevenuesNetOfInterestExpense'], [I]: ['Revenue', 'RevenueFromContractsWithCustomers', 'RevenueFromSaleOfGoods', 'RevenueAndOperatingIncome', 'RevenueFromRenderingOfTelecommunicationServices', 'RevenueFromRenderingOfServices'] },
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
  pre: { [G]: ['IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest', 'IncomeLossFromContinuingOperationsBeforeIncomeTaxesMinorityInterestAndIncomeLossFromEquityMethodInvestments'], [I]: ['ProfitLossBeforeTax'] },
  int: { [G]: ['InterestExpense', 'InterestExpenseNonoperating', 'InterestExpenseDebt'], [I]: ['FinanceCosts'] },
  da: { [G]: ['DepreciationDepletionAndAmortization', 'DepreciationAndAmortization', 'DepreciationAmortizationAndAccretionNet', 'Depreciation'], [I]: ['DepreciationAndAmortisationExpense', 'DepreciationAmortisationAndImpairmentLossReversalOfImpairmentLossRecognisedInProfitOrLoss'] },
  div: { [G]: ['PaymentsOfDividendsCommonStock', 'PaymentsOfDividends'], [I]: ['DividendsPaidClassifiedAsFinancingActivities', 'DividendsPaid'] }
};
const BANCOS = ['JPM', 'BAC', 'WFC', 'C', 'GS', 'MS', 'AXP'];
(async () => {
  const cat = JSON.parse(fs.readFileSync(path.join(ROOT, 'informes', 'catalogo.json'), 'utf8'));
  const tk = await cache('tickers.json', 'https://www.sec.gov/files/company_tickers.json');
  const cik = {}; for (const v of Object.values(tk)) cik[v.ticker] = String(v.cik_str).padStart(10, '0');
  const out = {};
  // empresas sin informe (muestra de la Matriz ampliada): scripts/matriz/extra.json
  // + todos los CEDEARs con balances en la SEC: scripts/matriz/universo.json (lo arma universo.js)
  const leer = (n) => (fs.existsSync(path.join(__dirname, n)) ? Object.keys(JSON.parse(fs.readFileSync(path.join(__dirname, n), 'utf8'))) : []);
  const extra = [...new Set([...leer('extra.json'), ...leer('universo.json')])].filter((t) => !cat[t]);
  const U = fs.existsSync(path.join(__dirname, 'universo.json')) ? JSON.parse(fs.readFileSync(path.join(__dirname, 'universo.json'), 'utf8')) : {};
  Object.keys(U).forEach((t) => { if (U[t][2]) BANCOS.push(t); });
  for (const t of [...Object.keys(cat), ...extra]) {
    const s = t.replace('.', '-'); const id = cik[s] || cik[t];
    if (!id) { console.log('· sin CIK', t); continue; }
    let f; try { f = (await cache(id + '.json', 'https://data.sec.gov/api/xbrl/companyfacts/CIK' + id + '.json')).facts; } catch (e) { console.log('· error', t, e.message); continue; }
    // taxonomía: la que tenga el dato más reciente (hay extranjeras con restos viejos de us-gaap)
    const unidadDe = (tx) => { const fi = f[tx] || {}; for (const c of [...C.rev[tx], ...C.ni[tx]]) if (fi[c]) { const us = Object.keys(fi[c].units).map((u) => [u, fi[c].units[u].map((h) => h.end).sort().pop()]); us.sort((a, b) => (a[1] < b[1] ? 1 : a[1] > b[1] ? -1 : a[0] === 'USD' ? -1 : 1)); return us[0][0]; } return 'USD'; };
    const cand = [G, I].filter((tx) => f[tx]).map((tx) => { const u = unidadDe(tx); return { tx, u, R: primero(f, tx, C.rev[tx], u) || primero(f, tx, C.ni[tx], u) }; }).filter((x) => x.R);
    cand.sort((a, b) => (a.R.f < b.R.f ? 1 : -1));
    if (!cand.length) { console.log('· sin ingresos', t); continue; }
    const tax = cand[0].tx, unidad = cand[0].u;
    let R = primero(f, tax, C.rev[tax], unidad);
    // sin ingresos (mineras en desarrollo): el cierre sale de la ganancia y los ingresos quedan vacíos
    const sinIng = !R || R.f < cand[0].R.f; if (sinIng) R = cand[0].R;
    const fin = R.f, finPrev = new Date(d(fin) - 365 * DIA).toISOString().slice(0, 10);
    // el primer concepto (de la lista) que tenga dato de 12 meses al cierre
    const val = (k) => { for (const c of C[k][tax]) { const v = ttm(hechos(f, tax, c, unidad), fin); if (v != null) return v; } return null; };
    const rev = sinIng ? null : ttm(R.hs, fin), revPrev = sinIng ? null : ttm(R.hs, finPrev);
    let gp = val('gp'); if (gp == null) { const cg = val('cogs'); if (cg != null && rev) gp = rev - cg; }
    const op = val('op'), ni = val('ni'), cfo = val('cfo'), capex = val('capex');
    const E = primero(f, tax, C.eps[tax], unidad + '/shares'); const eps = E ? ttm(E.hs, fin) : null;
    const eq = instante(f, tax, C.eq[tax], unidad, fin);
    const ins = (c) => instante(f, tax, [c], unidad, fin);
    // caja: caja + inversiones corrientes (el mayor de los conceptos que usa cada empresa)
    let cash = ins('CashCashEquivalentsAndShortTermInvestments');
    if (cash == null) {
      const c0 = tax === G ? ins('CashAndCashEquivalentsAtCarryingValue') : ins('CashAndCashEquivalents');
      const inv = (tax === G ? ['MarketableSecuritiesCurrent', 'ShortTermInvestments', 'AvailableForSaleSecuritiesDebtSecuritiesCurrent', 'AvailableForSaleSecuritiesDebtSecurities'] : ['CurrentInvestments', 'OtherCurrentFinancialAssets']).map(ins).filter((x) => x != null);
      cash = c0 == null ? null : c0 + (inv.length ? Math.max.apply(null, inv) : 0);
    }
    // deuda financiera: total (corriente + no corriente) + papeles comerciales
    let debt = tax === G ? ins('LongTermDebt') : ins('Borrowings');
    if (debt == null && tax === G) { const a = ins('LongTermDebtAndCapitalLeaseObligations'), b = ins('LongTermDebtAndCapitalLeaseObligationsCurrent'); if (a != null || b != null) debt = (a || 0) + (b || 0); }
    if (debt == null && tax === G) { for (const c of ['DebtInstrumentCarryingAmount', 'LongTermNotesPayable', 'NotesPayable', 'SeniorNotes']) { const v = ins(c); if (v != null) { debt = v; break; } } }
    if (debt == null) { const a = tax === G ? ins('LongTermDebtNoncurrent') : ins('NoncurrentPortionOfNoncurrentBorrowings'), b = tax === G ? ins('LongTermDebtCurrent') : ins('CurrentBorrowingsAndCurrentPortionOfNoncurrentBorrowings'); debt = a == null && b == null ? null : (a || 0) + (b || 0); }
    if (debt != null && tax === G) debt += (ins('CommercialPaper') || 0) + (ins('ShortTermBorrowings') || 0);
    const da = val('da');
    // EBITDA: resultado operativo + amortizaciones (si no informa operativo: antes de impuestos + intereses)
    let ebitda = null;
    if (da != null) { if (op != null) ebitda = op + da; else { const pre = val('pre'), it = val('int'); if (pre != null) ebitda = pre + (it || 0) + da; } }
    // ganancia por acción de 12 meses al cierre de cada trimestre (para el P/E histórico)
    const epsH = [];
    if (E) {
      const fines = [...new Set(E.hs.filter((h) => h.start && largo(h) < 380).map((h) => h.end))].filter((e) => e >= '2019-06-01').sort();
      for (const e of fines) { const v = ttm(E.hs, e); if (v != null) epsH.push([e, Math.round(v * 100) / 100]); }
    }
    const banco = BANCOS.includes(t);
    const r = (x) => (x == null || !isFinite(x) ? null : Math.round(x * 1000) / 1000);
    const b9 = (x) => (x == null ? null : r(x / 1e9));
    out[t] = {
      fin, mon: unidad, anual: tax === I,
      ing: b9(rev), crec: rev && revPrev ? r((rev / revPrev - 1) * 100) : null,
      mb: !banco && gp != null && rev ? r(gp / rev * 100) : null,
      mo: !banco && op != null && rev ? r(op / rev * 100) : null,
      mn: ni != null && rev ? r(ni / rev * 100) : null,
      ni: b9(ni), fcf: !banco && cfo != null ? b9(cfo - Math.abs(capex || 0)) : null,
      roe: ni != null && eq ? r(ni / eq * 100) : null, eq: b9(eq), eps: r(eps),
      op: b9(op), ebitda: banco ? null : b9(ebitda), cash: banco ? null : b9(cash), debt: banco ? null : b9(debt), epsH
    };
    const o = Object.assign({}, out[t]); delete o.epsH; console.log(t.padEnd(6), fin, JSON.stringify(o), 'epsH', epsH.length);
  }
  fs.writeFileSync(path.join(CACHE, 'sec-base.json'), JSON.stringify(out));
  console.log('ok', Object.keys(out).length);
})();
