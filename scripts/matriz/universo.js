// Arma el universo de la Matriz ampliada: todos los CEDEARs que cotizan en BYMA (lista del worker de
// mercados) que presentan balances en la SEC y no tienen informe. Nombre y sector salen de la SEC
// (submissions: nombre + código SIC). Uso: node scripts/matriz/universo.js <carpeta-cache>
// Salida: scripts/matriz/universo.json  →  { TICKER: [nombre, sector] }  (sec.js y armar.js lo leen junto con extra.json)
const fs = require('fs'), path = require('path'), https = require('https');
const UA = 'Manfredi Investment manfredi.investment@gmail.com';
const CACHE = process.argv[2] || '.cache-sec';
const ROOT = path.join(__dirname, '..', '..');
fs.mkdirSync(CACHE, { recursive: true });
const get = (url, ua) => new Promise((ok, ko) => https.get(url, { headers: { 'User-Agent': ua || UA, 'Accept-Encoding': 'identity' } }, (r) => {
  let b = ''; r.setEncoding('utf8'); r.on('data', (d) => (b += d)); r.on('end', () => (r.statusCode === 200 ? ok(b) : ko(new Error(r.statusCode + ' ' + url))));
}).on('error', ko));
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
async function cache(nombre, url, horas = 24 * 7) {
  const f = path.join(CACHE, nombre);
  if (fs.existsSync(f) && Date.now() - fs.statSync(f).mtimeMs < horas * 3600e3) return JSON.parse(fs.readFileSync(f, 'utf8'));
  await dormir(130); const b = await get(url); fs.writeFileSync(f, b); return JSON.parse(b);
}

// código SIC de la SEC → sector de la Matriz
function sector(sic, t) {
  const n = +sic || 0;
  if (n === 3674) return 'semis';
  if (n >= 7370 && n <= 7374) return 'software';
  if ((n >= 3570 && n <= 3579) || (n >= 3600 && n <= 3699) || n === 3577 || n === 7377) return 'tecno';
  if ((n >= 2830 && n <= 2836) || (n >= 3840 && n <= 3851) || (n >= 8000 && n <= 8099) || n === 6324 || n === 5047 || n === 5122 || n === 8731) return 'salud';
  if (n === 6798 || (n >= 6500 && n <= 6553)) return 'inmobiliario';
  if (n >= 6000 && n <= 6799) return 'bancos';
  if ((n >= 1300 && n <= 1389) || n === 2911 || n === 5171 || n === 5172 || (n >= 4920 && n <= 4925) || n === 4610 || n === 4612 || n === 4613 || n === 4619) return 'energia';
  if (n >= 4900 && n <= 4991) return 'utilities';
  if (n >= 4800 && n <= 4899) return 'telecom';
  if ((n >= 2000 && n <= 2199) || (n >= 2840 && n <= 2844) || n === 5411 || n === 5331 || n === 5399 || n === 5912 || n === 2676) return 'defensivos';
  if ((n >= 1000 && n <= 1499) || (n >= 2800 && n <= 2829) || (n >= 2850 && n <= 2899) || (n >= 3300 && n <= 3399) || (n >= 2600 && n <= 2675) || (n >= 3200 && n <= 3299) || n === 2400 || n === 2421) return 'materiales';
  if ((n >= 5000 && n <= 5999) || (n >= 7000 && n <= 7369) || (n >= 7375 && n <= 7999) || (n >= 2200 && n <= 2399) || n === 3711 || n === 3714 || n === 3716 || n === 3751 || n === 3944 || n === 3949 || n === 3630 || n === 2510 || n === 2520) return 'consumo';
  if ((n >= 1500 && n <= 1799) || (n >= 3400 && n <= 3569) || (n >= 3580 && n <= 3599) || (n >= 3700 && n <= 3839) || (n >= 3860 && n <= 3999) || (n >= 4000 && n <= 4799) || (n >= 8100 && n <= 8999) || n === 2430) return 'industria';
  return 'otros';
}
// donde el código SIC engaña
const AJUSTE = { ACN: 'software', IBM: 'software', BKNG: 'consumo', EXPE: 'consumo', BKR: 'energia', SLB: 'energia', HAL: 'energia', DECK: 'consumo', GT: 'consumo', LND: 'materiales', MSTR: 'software', COIN: 'bancos', HOOD: 'bancos', UBER: 'software', ABNB: 'consumo', TSLA: 'consumo', AMZN: 'consumo',
  KLAC: 'semis', LRCX: 'semis', CVS: 'salud', ECL: 'materiales', EFX: 'industria', FISV: 'bancos', SPGI: 'bancos', SHW: 'materiales', MMM: 'industria', DHR: 'salud', TMO: 'salud', HWM: 'industria', GLW: 'tecno', KMB: 'defensivos', GE: 'industria', GEV: 'industria', PCAR: 'industria', NGG: 'utilities', GLNG: 'energia', TEN: 'energia', PAGS: 'bancos', STNE: 'bancos', XYZ: 'bancos', SPCX: 'industria', BMNR: 'otros', HUT: 'otros', IREN: 'otros', RIOT: 'otros', FSLR: 'tecno', CCL: 'consumo', DAL: 'industria', ORLY: 'consumo' };
// fondos y ETFs que igual presentan 10-K (oro, plata, bitcoin, materias primas): no son empresas
const FUERA = /\b(ETF|FUND|TRUST|COMMODITY|ISHARES|SPDR|INVESCO DB)\b|^BARCLAYS BANK|^TEUCRIUM|^UNITED STATES OIL/i;
const NOMBRE = { AMX: 'América Móvil', BHP: 'BHP', BP: 'BP', LND: 'BrasilAgro', CVS: 'CVS Health', T: 'AT&T', USB: 'U.S. Bancorp', TJX: 'TJX', RTX: 'RTX', HPQ: 'HP', SLB: 'SLB', GSK: 'GSK', HSBC: 'HSBC', IBN: 'ICICI Bank', HDB: 'HDFC Bank', ING: 'ING', XP: 'XP', KLAC: 'KLA', PDD: 'PDD (Temu)', MMM: '3M', SCCO: 'Southern Copper', TM: 'Toyota', VRTX: 'Vertex Pharmaceuticals', MP: 'MP Materials', TV: 'Televisa', SBS: 'Sabesp', PBR: 'Petrobras', NVO: 'Novo Nordisk', FMX: 'FEMSA', SID: 'CSN', EBAY: 'eBay', ERIC: 'Ericsson', CX: 'Cemex', CAAP: 'Corporación América Airports', ELPC: 'Copel', KEP: 'KEPCO', CL: 'Colgate-Palmolive', ORLY: "O'Reilly Automotive", SCHW: 'Charles Schwab', VOD: 'Vodafone', UGP: 'Ultrapar', TIMB: 'TIM Brasil', VIV: 'Telefônica Brasil', BSBR: 'Santander Brasil', SAN: 'Banco Santander', BCS: 'Barclays', MRSH: 'Marsh McLennan', PHG: 'Philips', RACE: 'Ferrari', JD: 'JD.com', SE: 'Sea Ltd', DD: 'DuPont', ASR: 'Grupo Aeroportuario del Sureste', PAC: 'Grupo Aeroportuario del Pacífico', AKO: 'Andina' };
// "NVIDIA CORP" → "Nvidia"; "Coca-Cola Co" → "Coca-Cola"
function lindo(s) {
  s = String(s || '').replace(/\/[A-Z]{2,3}\/?$/, '').replace(/,?\s+(INC|CORP|CORPORATION|CO|COMPANY|LTD|LIMITED|PLC|SA|S\.A\.|AG|NV|N\.V\.|SE|HOLDINGS?|GROUP|LP|L\.P\.|TRUST|CLASS [A-Z]|& CO|ADR|SPA|S\.P\.A\.|ASA|AB|AS|OYJ|KGAA|BHD|TBK|CO LTD|THE)\.?(?=\s|,|$)/gi, '').replace(/^THE\s+/i, '').replace(/[,.\s]+$/, '').trim();
  if (s === s.toUpperCase()) s = s.toLowerCase().replace(/(^|[\s\-&/.])([a-z])/g, (m, a, b) => a + b.toUpperCase());
  return s;
}

(async () => {
  const cat = JSON.parse(fs.readFileSync(path.join(ROOT, 'informes', 'catalogo.json'), 'utf8'));
  const extra = fs.existsSync(path.join(__dirname, 'extra.json')) ? JSON.parse(fs.readFileSync(path.join(__dirname, 'extra.json'), 'utf8')) : {};
  const merc = JSON.parse(await get('https://manfredi-mercados.nachito2502.workers.dev/mercados', 'Mozilla/5.0'));
  const ced = merc.categorias.arg_cedears;
  const items = (ced.items || ced);
  const syms = new Set(items.map((x) => x.symbol));
  const nombreMerc = {}; items.forEach((x) => { if (x.name && x.name !== x.symbol) nombreMerc[x.symbol] = x.name; });
  // fuera las especies en dólares (D) y cable (C) cuando existe la especie en pesos
  const base = [...syms].filter((s) => !(/[DC]$/.test(s) && syms.has(s.slice(0, -1))));
  const tk = await cache('tickers.json', 'https://www.sec.gov/files/company_tickers.json', 24);
  const cik = {}; for (const v of Object.values(tk)) if (!cik[v.ticker]) cik[v.ticker] = String(v.cik_str).padStart(10, '0');
  const out = {}, sinSec = [], cuenta = {};
  for (const t of base.sort()) {
    if (cat[t] || extra[t]) continue;
    const id = cik[t] || cik[t.replace('.', '-')];
    if (!id) { sinSec.push(t); continue; }
    let sub; try { sub = await cache('sub_' + id + '.json', 'https://data.sec.gov/submissions/CIK' + id + '.json'); } catch (e) { console.log('· error', t, e.message); continue; }
    // solo empresas que presentan 10-K/10-Q/20-F/40-F (fuera ETFs y fondos)
    const forms = (sub.filings && sub.filings.recent && sub.filings.recent.form) || [];
    if (!forms.some((f) => /^(10-K|10-Q|20-F|40-F)$/.test(f))) { sinSec.push(t + '(sin balances)'); continue; }
    if (FUERA.test(sub.name || '')) { sinSec.push(t + '(fondo)'); continue; }
    const sec = AJUSTE[t] || sector(sub.sic, t);
    out[t] = [NOMBRE[t] || nombreMerc[t] || lindo(sub.name), sec];
    // bancos, brokers y aseguradoras: sin EBITDA ni flujo de caja libre (el balance es el negocio)
    const n = +sub.sic || 0;
    if ((n >= 6000 && n <= 6099) || n === 6211 || (n >= 6311 && n <= 6399)) out[t].push(1);
    cuenta[sec] = (cuenta[sec] || 0) + 1;
  }
  fs.writeFileSync(path.join(__dirname, 'universo.json'), JSON.stringify(out, null, 0).replace(/\],"/g, '],\n"'));
  console.log('CEDEARs base', base.length, '· sin informe con balances SEC', Object.keys(out).length);
  console.log('por sector', cuenta);
  console.log('sin SEC', sinSec.length, sinSec.slice(0, 60).join(' '));
})();
