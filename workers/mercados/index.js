/*
 * manfredi-mercados
 * Agrega data912 + Finnhub + TwelveData + CoinGecko + dolarapi + Yahoo en un solo
 * payload cacheado en KV (patron cache-on-miss, igual que manfredi-calendario).
 * Objetivo: sacar las API keys del navegador y servir un indice grande de activos
 * (para el buscador de la seccion Mercados) sin que cada visitante dispare llamados
 * directos a las fuentes.
 */

const CACHE_KEY = 'mercados_v1';
// 5 min: con el plan gratis de Cloudflare hay 1.000 escrituras de KV por dia.
// Con 2 min solo este cache gastaba hasta 720 y el 06-oct-2026 se agoto el cupo.
const CACHE_TTL_SECONDS = 300;

// Cache en memoria del isolate: si KV no puede escribir (cupo diario agotado),
// las visitas que caen en el mismo isolate no vuelven a pegarle a las fuentes.
const MEM = new Map();
function memGet(key) {
  const e = MEM.get(key);
  if (!e) return null;
  if (Date.now() > e.exp) { MEM.delete(key); return null; }
  return e.val;
}
function memSet(key, val, ttlSeconds) {
  if (MEM.size > 400) MEM.clear();
  MEM.set(key, { val, exp: Date.now() + ttlSeconds * 1000 });
}
// Una escritura que falla (429 por cupo agotado) no tiene que romper la respuesta.
async function kvPut(env, key, val, opts) {
  try { await env.MERCADOS_KV.put(key, val, opts); }
  catch (e) { console.error('[mercados] KV put fallo (' + key + '):', e.message); }
}
// Cierres historicos diarios: cambian a lo sumo una vez por dia, asi que
// cachear unas horas reduce muchisimo la carga sobre Yahoo/D912/Kraken
// cuando muchos usuarios calculan metricas de cartera (beta, volatilidad,
// etc.) al mismo tiempo y varios comparten los mismos tickers populares.
const HISTORICO_CACHE_TTL_SECONDS = 21600; // 6h
// 260 ruedas: alcanza para un YTD completo (Asesoría y la ventana YTD de Portfolio).
const HISTORICO_MAX_N = 260;

// Nombres de empresa conocidos - el resto del universo (miles de tickers de
// data912) se muestra solo con el ticker hasta que se amplie este mapa.
const NAME_MAP = {
  // Acciones Argentina
  YPFD: 'YPF', GGAL: 'Grupo Galicia', BMA: 'Banco Macro', PAMP: 'Pampa Energía',
  LOMA: 'Loma Negra', TXAR: 'Ternium Argentina', ALUA: 'Aluar', BYMA: 'BYMA',
  TECO2: 'Telecom Argentina', CEPU: 'Central Puerto', CRES: 'Cresud', COME: 'Comercial del Plata',
  TGSU2: 'Transportadora Gas del Sur', TGNO4: 'Transportadora Gas del Norte',
  EDN: 'Edenor', TRAN: 'Transener', VALO: 'Grupo Financiero Valores', SUPV: 'Banco Supervielle',
  BBAR: 'BBVA Argentina', IRSA: 'IRSA', CVH: 'Cablevisión Holding',
  // ADRs
  YPF: 'YPF', PAM: 'Pampa Energía', TEO: 'Telecom Argentina', LOM: 'Loma Negra',
  TX: 'Ternium', IRS: 'IRSA', BIOX: 'Bioceres', DESP: 'Despegar', MELI: 'MercadoLibre',
  GLOB: 'Globant', TS: 'Tenaris', CRESY: 'Cresud',
  // CEDEARs / Acciones USA (mismos tickers, mismo nombre en ambas categorías)
  AAPL: 'Apple', TSLA: 'Tesla', AMZN: 'Amazon', GOOGL: 'Alphabet (Google)', MSFT: 'Microsoft',
  NVDA: 'Nvidia', META: 'Meta Platforms', JPM: 'JPMorgan Chase', KO: 'Coca-Cola', DIS: 'Disney',
  NFLX: 'Netflix', 'BRK.B': 'Berkshire Hathaway', V: 'Visa', MA: 'Mastercard', WMT: 'Walmart',
  PG: 'Procter & Gamble', XOM: 'ExxonMobil', BA: 'Boeing', INTC: 'Intel', AMD: 'AMD',
  AIG: 'American International Group',
  ANT: 'Anthropic', SPCX: 'SpaceX', PLTR: 'Palantir',
  // Bonos AR (soberanos en dólares)
  AL30: 'Bonar 2030', GD30: 'Global 2030', AL35: 'Bonar 2035', GD35: 'Global 2035',
  AE38: 'Bonar 2038', GD38: 'Global 2038', AL41: 'Bonar 2041', GD41: 'Global 2041',
  GD46: 'Global 2046', AL29: 'Bonar 2029',
};

function displayName(symbol) {
  return NAME_MAP[symbol] || symbol;
}

// Devuelve el primer valor numerico valido de una lista de candidatos --
// usado para tolerar que Finnhub exponga distintos alias del mismo campo
// segun el ticker/plan.
function firstNumber(...candidates) {
  for (const c of candidates) {
    if (typeof c === 'number' && !Number.isNaN(c)) return c;
  }
  return null;
}

// ─── data912 ─────────────────────────────────────────────────────────────
async function fetchD912(endpoint) {
  try {
    const resp = await fetch(`https://data912.com/live/${endpoint}`, { signal: AbortSignal.timeout(10000) });
    if (!resp.ok) throw new Error(`data912 ${endpoint} HTTP ${resp.status}`);
    const rows = await resp.json();
    if (!Array.isArray(rows)) return [];
    return rows;
  } catch (e) {
    console.error(`[mercados] data912/${endpoint}:`, e.message);
    return [];
  }
}

// El "volumen" que reporta data912 para usa_stocks resulto ser una metrica
// local (probado con datos reales: AAPL rankea #2190 de 3158, MSFT #1991,
// GOOGL #3132 -- muy por debajo del limite de 500), no el volumen real de
// NYSE/NASDAQ -- mismo patron que ya vimos con Acciones AR. Sin este pin,
// las empresas mas grandes y reconocidas de EE.UU. quedaban afuera del
// treemap de "Acciones de Estados Unidos" antes de siquiera llegar a
// pedirle el market cap a Finnhub. Cubre S&P 500 top ~80 aprox.
// GOOG (Class C) se excluye a proposito -- es la misma empresa que GOOGL
// (Class A), duplicarla en el treemap cuenta a Alphabet dos veces.
const USA_MEGA_CAP_PINS = [
  'AAPL','MSFT','GOOGL','AMZN','NVDA','META','TSLA','BRK.B','JPM',
  'JNJ','V','PG','UNH','HD','MA','XOM','CVX','ABBV','PFE','KO','PEP','WMT',
  'DIS','NFLX','ADBE','CRM','ORCL','CSCO','INTC','AMD','QCOM','TXN','IBM',
  'GS','MS','BAC','WFC','C','SPGI','BLK','SCHW','AXP','LOW','NKE','MCD',
  'SBUX','COST','TGT','LMT','RTX','BA','CAT','DE','HON','UPS','UNP','GE',
  'MMM','T','VZ','CMCSA','ABT','TMO','DHR','LLY','MRK','BMY','GILD','AMGN',
  'ISRG','NOW','INTU','PYPL','UBER','SHOP','PLTR','AVGO','LIN','ACN','PM',
  'SPCX','ANT',
];
// Simbolos que representan la MISMA empresa que otro ya en la lista (otra
// clase de acciones) -- se excluyen aunque el volumen local los meta solos
// en el top 500, para no duplicar la misma compañia en el treemap.
const USA_DUPLICATE_CLASS_EXCLUDE = ['GOOG'];

// pin: simbolos que siempre tienen que quedar en la lista aunque el limite por
// volumen los deje afuera -- para activos reales de la cartera con poco volumen
// de CEDEAR (ej. AIG), sin los cuales el buscador de Mercados y el pricing en
// vivo del Portafolio de Manfredi los tratan como inexistentes.
// data912 a veces manda el volumen en 0 para todo (feriados, antes de la
// apertura): sin desempate el orden quedaba alfabético y el límite cortaba
// todo lo que viene después de la "I". Se desempata por cantidad de operaciones.
function mapD912Rows(rows, { sortByVolume = true, limit = null, pin = [] } = {}) {
  const ops = new Map(rows.map(r => [r.symbol, r.q_op || 0]));
  let items = rows
    .filter(r => r.symbol && r.c != null)
    .map(r => ({
      symbol: r.symbol,
      name: displayName(r.symbol),
      price: r.c,
      change: r.pct_change ?? null,
      volume: r.v ?? 0,
    }));
  if (sortByVolume) items.sort((a, b) => (b.volume || 0) - (a.volume || 0) || ops.get(b.symbol) - ops.get(a.symbol));
  if (limit && items.length > limit) {
    const kept = items.slice(0, limit);
    const keptSymbols = new Set(kept.map(it => it.symbol));
    const missingPins = pin
      .map(sym => items.find(it => it.symbol === sym))
      .filter(it => it && !keptSymbols.has(it.symbol));
    items = kept.concat(missingPins);
  }
  return items;
}

// ─── Logo + market cap (Finnhub /stock/profile2, misma respuesta para las dos) ─
// Guardados en UN SOLO blob de KV (no una key por simbolo) -- version previa
// de esto usaba `env.MERCADOS_KV.get()` por cada uno de los ~1.200 simbolos
// (Acciones AR + CEDEARs + Acciones USA + ADRs) en cada build, y cada
// lectura de KV cuenta como un subrequest para Cloudflare Workers igual que
// un fetch(): tumbo el endpoint entero con "Too many API requests by single
// Worker invocation" (buildPayload ya gasta ~25 subrequests en precios antes
// de llegar aca). Con el blob, el costo es 1 lectura + a lo sumo 1 escritura
// por build, sin importar cuantos simbolos haya.
// v3: el mismo pedido a /stock/profile2 que ya haciamos para el logo tambien
// trae marketCapitalization (en millones de USD) -- se pide gratis en la
// misma respuesta, sin sumar ningun fetch nuevo.
// v4: Acciones AR ahora solo enriquece simbolos en NAME_MAP (ver comentario
// en buildPayload) -- bump para descartar entradas viejas de simbolos como
// GGAL que quedaron con logo cacheado (fresco por 30 dias, no se reintenta)
// pero marketCap null por el choque de simbolo detectado con INTR/Finnhub.
// v5: se saco el techo especial mas estricto para Acciones AR. Probando con
// datos reales, Finnhub devuelve el market cap de las empresas argentinas
// (GGAL, BMA, SUPV, LOMA, CEPU, EDN, YPF, PAM, TEO, CRESY, IRS -- todas con
// country:"AR" en la respuesta) consistentemente ~1000x mas grande que el
// valor real (ej. GGAL da $10,6 billones en vez de ~$10 mil millones). Es
// un desvio de escala uniforme para TODO el mercado argentino -- no importa
// para este feature porque el treemap de Acciones AR nunca se compara al
// lado del de CEDEARs/Acciones USA, solo mide tamaño relativo DENTRO de la
// misma seccion, y ese orden relativo se mantiene igual de correcto este
// desviado o no. Bump para reintentar los simbolos que el techo anterior
// habia descartado.
const LOGO_BLOB_KEY = 'logos_v5';
const LOGO_POSITIVE_MS = 30 * 24 * 60 * 60 * 1000; // 30 dias -- no cambian de un dia para el otro
const LOGO_NEGATIVE_MS = 3 * 24 * 60 * 60 * 1000;  // 3 dias -- reintentar simbolos sin datos

async function loadLogoBlob(env) {
  if (!env.MERCADOS_KV) return {};
  try {
    const raw = await env.MERCADOS_KV.get(LOGO_BLOB_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    console.error('[mercados] logo blob parse:', e.message);
    return {};
  }
}

async function saveLogoBlob(env, blob) {
  if (!env.MERCADOS_KV) return;
  try {
    await env.MERCADOS_KV.put(LOGO_BLOB_KEY, JSON.stringify(blob));
  } catch (e) {
    console.error('[mercados] logo blob put:', e.message);
  }
}

// querySymbol vs symbol: para algunos tickers locales de Acciones AR
// (YPFD, PAMP, TECO2, CRES, IRSA), el ticker de BYMA no resuelve nada en
// Finnhub -- solo devuelve datos si se pide el ticker del ADR equivalente
// (YPF, PAM, TEO, CRESY, IRS respectivamente, ver AR_LOCAL_TO_ADR_SYMBOL).
async function fetchProfile(querySymbol, finnhubKey) {
  if (!finnhubKey) return { logo: null, marketCap: null, country: null };
  try {
    const url = `https://finnhub.io/api/v1/stock/profile2?symbol=${encodeURIComponent(querySymbol)}&token=${finnhubKey}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return { logo: null, marketCap: null, country: null };
    const data = await res.json();
    return {
      logo: (data && data.logo) || null,
      marketCap: (data && typeof data.marketCapitalization === 'number') ? data.marketCapitalization : null,
      country: (data && data.country) || null,
    };
  } catch (e) {
    console.error(`[mercados] profile/${querySymbol}:`, e.message);
    return { logo: null, marketCap: null, country: null };
  }
}

// Concurrencia acotada para las llamadas a Finnhub (no para KV, que ahora es
// una sola lectura/escritura fuera de este loop).
async function mapWithConcurrency(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

// Techo de sanity para CEDEARs/Acciones USA/ADRs -- generoso, headroom
// arriba de la compañia mas grande del mundo hoy. Acciones AR NO usa este
// techo (ver maxMarketCapM=Infinity en el call site): el desvio de escala
// ~1000x que devuelve Finnhub para empresas argentinas (ver comentario de
// logos_v5 mas arriba) hace que justo las dos mas grandes -- GGAL (~USD
// 10,6 billones inflado) e YPF (~USD 32 billones inflado) -- superen
// incluso este techo generoso y quedarian nulificadas, cuando son
// exactamente las que mas se necesitan en el treemap. El desvio es uniforme
// para todo el mercado AR asi que no afecta el tamaño relativo entre
// activos de esa misma seccion (que es lo unico que le importa al treemap).
const MAX_MARKETCAP_M = 10000000; // USD 10 billones -- CEDEARs/USA/ADRs

// Para estos tickers locales de Acciones AR, el ticker de BYMA no resuelve
// nada en Finnhub -- solo el ticker del ADR equivalente trae datos (ver
// comentario en fetchProfile). El resultado se sigue guardando/mostrando
// bajo el ticker LOCAL (ej. "YPFD"), el alias solo se usa para el pedido.
const AR_LOCAL_TO_ADR_SYMBOL = { YPFD: 'YPF', PAMP: 'PAM', TECO2: 'TEO', CRES: 'CRESY', IRSA: 'IRS' };

// Acciones en circulacion (numero TOTAL de la compañia, no unidades ADR)
// para las empresas argentinas mas grandes de Acciones AR. Investigado a
// mano (SEC 20-F para las que tienen ADR en EE.UU., stockanalysis.com para
// el resto -- agosto 2026) porque NINGUNA fuente gratis (Finnhub, Yahoo
// Finance, data912, BYMA oficial, CNV) tiene market cap por ticker para el
// mercado local completo: Finnhub solo cubria los ~12 tickers con ADR en
// EE.UU., y encima con un desvio de escala ~1000x (ver comentario de
// logos_v5 mas arriba). Con esto calculamos el market cap nosotros mismos
// (acciones x precio en vivo, que ya tenemos de data912) -- el numero de
// acciones es lo unico que hay que actualizar a mano, y cambia rarisima vez
// (splits/emisiones), asi que alcanza con revisarlo cada tanto (mensual).
// YPFD: usar el TOTAL de la compañia (3.930M), no las 393,31M que reportan
// las fuentes centradas en el ADR (ratio ADR 1:10) -- confundir esto
// hubiera subvaluado YPF 10x contra el resto.
const AR_SHARES_OUTSTANDING = {
  GGAL: 1606253729, YPFD: 3930000000, BMA: 639413408, PAMP: 1340000000,
  BBAR: 612710000, CEPU: 1500000000, LOMA: 583483151, IRSA: 834570000,
  EDN: 875680000, TECO2: 2150000000, SUPV: 437730000, CRES: 709250000,
  BYMA: 7620000000, TXAR: 4520000000, ALUA: 2800000000, COME: 7000000000,
  TGSU2: 752760000, TGNO4: 439370000, TRAN: 444670000, VALO: 1150000000,
  CVH: 180640000,
};

// expectedCountry (opcional): valida el campo "country" que devuelve
// Finnhub contra el pais esperado antes de aceptar el logo/marketCap --
// reemplaza la lista curada fija que se usaba antes para Acciones AR.
// Encontrado con datos reales: el ticker local "INTR" (papel chico de BYMA)
// matcheaba por simbolo con Banco Inter (Brasil, country:"BR" en la
// respuesta) en vez de con la empresa argentina real. Chequear el pais en
// vivo deja pasar CUALQUIER empresa argentina real sin necesidad de una
// lista fija, y rechaza automaticamente los choques de simbolo con
// empresas de otros paises -- mas robusto y no requiere mantenimiento.
async function enrichWithLogos(items, finnhubKey, blob, budget, maxMarketCapM = MAX_MARKETCAP_M, expectedCountry = null) {
  if (!finnhubKey) return items;
  const now = Date.now();
  const sane = (mc) => (typeof mc === 'number' && mc > 0 && mc <= maxMarketCapM) ? mc : null;
  return mapWithConcurrency(items, 20, async (item) => {
    const entry = blob[item.symbol];
    if (entry && (now - entry.ts) < (entry.logo ? LOGO_POSITIVE_MS : LOGO_NEGATIVE_MS)) {
      return { ...item, logo: entry.logo, marketCap: sane(entry.marketCap) };
    }
    if (budget.remaining <= 0) {
      return { ...item, logo: entry ? entry.logo : null, marketCap: entry ? sane(entry.marketCap) : null };
    }
    budget.remaining--;
    const querySymbol = AR_LOCAL_TO_ADR_SYMBOL[item.symbol] || item.symbol;
    let { logo, marketCap, country } = await fetchProfile(querySymbol, finnhubKey);
    if (expectedCountry && country !== expectedCountry) { logo = null; marketCap = null; }
    blob[item.symbol] = { logo, marketCap, ts: now };
    budget.dirty = true;
    return { ...item, logo, marketCap: sane(marketCap) };
  });
}

// ─── Cripto: CDN estatico por simbolo (spothq/cryptocurrency-icons via
// jsdelivr, gratis, sin key, sin KV) -- funciona igual sea que el precio
// haya salido de CoinGecko o del fallback de Kraken (CoinGecko bloquea
// seguido las IPs de Cloudflare Workers). Sin verificacion de si el icono
// existe: el <img onerror> del frontend cae solo al circulo con la inicial.
function cryptoIconUrl(symbol) {
  return `https://cdn.jsdelivr.net/gh/spothq/cryptocurrency-icons@master/128/color/${symbol.toLowerCase()}.png`;
}

// ─── Finnhub (server-side, key nunca viaja al navegador) ──────────────────
async function fetchFinnhub(symbol, key) {
  if (!key) return null;
  try {
    const url = `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${key}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const data = await res.json();
    if (data.c == null || data.c === 0) return null;
    const pct = data.pc > 0 ? ((data.c - data.pc) / data.pc * 100) : null;
    return { price: data.c, change: pct };
  } catch (e) {
    console.error(`[mercados] Finnhub/${symbol}:`, e.message);
    return null;
  }
}

// ─── TwelveData (server-side) ──────────────────────────────────────────────
async function fetchTwelveData(symbol, key) {
  if (!key) return null;
  try {
    const url = `https://api.twelvedata.com/quote?symbol=${encodeURIComponent(symbol)}&apikey=${key}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data.close) return null;
    return { price: parseFloat(data.close), change: data.percent_change != null ? parseFloat(data.percent_change) : null };
  } catch (e) {
    console.error(`[mercados] TwelveData/${symbol}:`, e.message);
    return null;
  }
}

// ─── Yahoo Finance (para commodities, sin key) ────────────────────────────
async function fetchYahoo(symbol) {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?interval=1d&range=5d`;
    const resp = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(8000) });
    if (!resp.ok) return null;
    const json = await resp.json();
    const chart = json?.chart?.result?.[0];
    const closes = chart?.indicators?.quote?.[0]?.close;
    if (!closes) return null;
    const valid = closes.filter(v => v != null);
    if (!valid.length) return null;
    const cur = valid[valid.length - 1];
    const prev = valid.length > 1 ? valid[valid.length - 2] : null;
    const change = prev ? ((cur - prev) / prev * 100) : null;
    return { price: cur, change };
  } catch (e) {
    console.error(`[mercados] Yahoo/${symbol}:`, e.message);
    return null;
  }
}

// ─── dolarapi.com ──────────────────────────────────────────────────────────
async function fetchDolares() {
  try {
    const resp = await fetch('https://dolarapi.com/v1/dolares', { signal: AbortSignal.timeout(8000) });
    if (!resp.ok) return [];
    const rows = await resp.json();
    if (!Array.isArray(rows)) return [];
    const LABELS = {
      oficial: 'Dólar Oficial', blue: 'Dólar Blue', bolsa: 'Dólar MEP',
      contadoconliqui: 'Dólar CCL', mayorista: 'Dólar Mayorista',
      cripto: 'Dólar Cripto', tarjeta: 'Dólar Tarjeta',
    };
    return rows.map(r => ({
      symbol: (r.casa || '').toUpperCase(),
      name: LABELS[r.casa] || r.nombre || r.casa,
      price: r.venta,
      compra: r.compra,
      change: null,
      volume: 0,
    }));
  } catch (e) {
    console.error('[mercados] dolarapi:', e.message);
    return [];
  }
}

const FX = [
  { code: 'EUR', name: 'Euro' }, { code: 'BRL', name: 'Real brasileño' },
  { code: 'CNY', name: 'Yuan chino' }, { code: 'GBP', name: 'Libra esterlina' },
  { code: 'CHF', name: 'Franco suizo' }, { code: 'JPY', name: 'Yen japonés' },
];
const DIVISAS = new Set(FX.map(f => f.code));

async function fetchDivisas() {
  try {
    const resp = await fetch('https://open.er-api.com/v6/latest/USD', { signal: AbortSignal.timeout(8000) });
    if (!resp.ok) return [];
    const data = await resp.json();
    const rates = data.rates || {};
    return FX.filter(f => rates[f.code]).map(f => ({
      symbol: f.code, name: f.name, price: rates[f.code], change: null, volume: 0, isRateVsUSD: true,
    }));
  } catch (e) {
    console.error('[mercados] divisas:', e.message);
    return [];
  }
}

// ─── Cripto: CoinGecko → Binance ────────────────────────────────────────
// CoinGecko bloquea bastante seguido las IPs de salida de Cloudflare Workers
// (403), así que si falla o viene vacío caemos a la API pública de Binance.
async function fetchCriptoCoinGecko() {
  const url = 'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=150&page=1&sparkline=false&price_change_percentage=24h';
  const resp = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
    signal: AbortSignal.timeout(10000),
  });
  if (!resp.ok) throw new Error(`CoinGecko HTTP ${resp.status}`);
  const rows = await resp.json();
  if (!Array.isArray(rows) || !rows.length) throw new Error('CoinGecko: respuesta vacía');
  return rows.map(c => ({
    symbol: (c.symbol || '').toUpperCase(),
    name: c.name,
    price: c.current_price,
    change: c.price_change_percentage_24h,
    volume: c.total_volume || 0,
    marketCap: (typeof c.market_cap === 'number' && c.market_cap > 0) ? c.market_cap : null,
  }));
}

// Kraken funciona bien desde IPs de Cloudflare Workers (Binance las bloquea
// con 403). /Ticker sin parámetro "pair" devuelve TODOS los pares — filtramos
// los cotizados en USD. Ordenamos por volumen EN USD (precio × volumen en el
// activo base), no por volumen crudo: si no, monedas tipo SHIB/PEPE con
// billones de tokens circulando le ganan a BTC en la comparación.
// Kraken nombra sus 10 pares originales con prefijo legacy X+código+Z (ej.
// XXBTZUSD), pero esa misma terminación "ZUSD" también aparece en tickers
// modernos que legítimamente terminan en Z (AI16ZUSD = AI16Z, XTZUSD = XTZ).
// No hay forma genérica de distinguirlos, así que los casos que necesitan
// mapeo a mano son: los 10 legacy, USDTZUSD (Kraken cotiza USDT contra su
// código fiat "ZUSD" en vez de "USD" -- sin esto quedaba "USDTZ") y XDGUSD
// (Kraken le dice "XDG" a Dogecoin). ZEURZUSD/ZGBPZUSD/AUDUSD son pares
// fiat-fiat que Kraken mezcla en el mismo endpoint -- se descartan más abajo,
// no son cripto.
const KRAKEN_LEGACY_SYMBOLS = {
  XETCZUSD: 'ETC', XETHZUSD: 'ETH', XLTCZUSD: 'LTC', XMLNZUSD: 'MLN',
  XREPZUSD: 'REP', XXBTZUSD: 'BTC', XXLMZUSD: 'XLM', XXMRZUSD: 'XMR',
  XXRPZUSD: 'XRP', XZECZUSD: 'ZEC', USDTZUSD: 'USDT', XDGUSD: 'DOGE',
};
const KRAKEN_FIAT_PAIRS = new Set(['ZEURZUSD', 'ZGBPZUSD', 'AUDUSD']);

async function fetchCriptoKraken() {
  const resp = await fetch('https://api.kraken.com/0/public/Ticker', { signal: AbortSignal.timeout(10000) });
  if (!resp.ok) throw new Error(`Kraken HTTP ${resp.status}`);
  const json = await resp.json();
  const result = json.result;
  if (!result) throw new Error('Kraken: respuesta vacía');
  return Object.entries(result)
    .filter(([pair]) => pair.endsWith('USD') && !KRAKEN_FIAT_PAIRS.has(pair))
    .map(([pair, t]) => {
      const symbol = KRAKEN_LEGACY_SYMBOLS[pair] || pair.slice(0, -3);
      const last = parseFloat(t.c?.[0]);
      const open = parseFloat(t.o);
      const change = open > 0 ? ((last - open) / open * 100) : null;
      const baseVolume = parseFloat(t.v?.[1]) || 0;
      return { symbol, name: symbol, price: last, change, volume: last * baseVolume };
    })
    .filter(r => r.symbol && r.price > 0)
    .sort((a, b) => b.volume - a.volume)
    .slice(0, 200);
}

// Fallback de market cap (USD, aprox., orientativo) para las criptos mas
// importantes -- Kraken (fallback de fetchCripto de aca abajo cuando
// CoinGecko esta bloqueado desde Cloudflare Workers) no trae market cap, y
// sin esto el mapa de Cripto de /mercados (mkt-treemap en index.html) se
// queda vacio entero mientras dura el fallback: el frontend arma el
// treemap con `items.filter(it => it.marketCap)`, y si ningun item de la
// categoria lo tiene, la seccion completa desaparece. Mismo criterio que
// MKT_US_MARKETCAP_M en index.html para Acciones USA -- un 10-20% de
// desvio no se nota en el tamaño de un tile.
const CRYPTO_MARKETCAP_FALLBACK = {
  BTC: 1_750_000_000_000, ETH: 420_000_000_000, USDT: 145_000_000_000,
  XRP: 155_000_000_000, BNB: 95_000_000_000, SOL: 95_000_000_000,
  USDC: 62_000_000_000, DOGE: 28_000_000_000, ADA: 26_000_000_000,
  TRX: 24_000_000_000, LINK: 14_000_000_000, AVAX: 13_000_000_000,
  XLM: 11_000_000_000, SUI: 10_000_000_000, HYPE: 9_500_000_000,
  LTC: 9_000_000_000, BCH: 8_500_000_000, TON: 8_000_000_000,
  DOT: 6_500_000_000, UNI: 6_000_000_000, NEAR: 4_500_000_000,
  AAVE: 4_200_000_000, PEPE: 4_000_000_000, ONDO: 3_200_000_000,
  XMR: 3_200_000_000, TAO: 3_000_000_000, APT: 2_600_000_000,
  ARB: 2_600_000_000, POL: 2_500_000_000, CRV: 1_200_000_000,
  INJ: 1_000_000_000, DASH: 400_000_000, PAXG: 900_000_000,
};

// CoinGecko bloquea/limita seguido las IPs compartidas de Cloudflare Workers
// (confirmado: desde una IP normal responde 200 siempre, desde el worker
// falla ~1 de cada 2-3 pedidos) -- es el unico que trae market_cap gratis
// (Kraken, el fallback, no lo tiene), asi que vale la pena un par de
// reintentos cortos antes de resignarse al fallback sin market cap.
async function fetchCripto() {
  let items;
  for (let attempt = 0; attempt < 3 && !items; attempt++) {
    if (attempt > 0) await new Promise(r => setTimeout(r, 400));
    try {
      items = await fetchCriptoCoinGecko();
    } catch (e) {
      console.error(`[mercados] coingecko (intento ${attempt + 1}):`, e.message);
    }
  }
  if (!items) {
    try {
      items = await fetchCriptoKraken();
    } catch (e) {
      console.error('[mercados] kraken:', e.message);
      items = [];
    }
  }
  return items.map(c => ({
    ...c,
    logo: cryptoIconUrl(c.symbol),
    marketCap: c.marketCap ?? CRYPTO_MARKETCAP_FALLBACK[c.symbol] ?? null,
  }));
}

// ─── Índices de BYMA (MSCI Merval y MSCI BYMA General) ───────────────────
// Desde fines de 2026 BYMA publica los índices MSCI (el Merval clásico dejó de
// salir en ArgentinaDatos y Yahoo ^MERV quedó congelado). "price" es el valor
// en vivo y "variation" la variación contra el cierre anterior (fracción).
async function fetchBymaIndices() {
  try {
    const resp = await fetch('https://open.bymadata.com.ar/vanoms-be-core/rest/api/bymadata/free/index-price', {
      method: 'POST',
      headers: { 'User-Agent': 'Mozilla/5.0', 'Content-Type': 'application/json' },
      body: '{}',
      signal: AbortSignal.timeout(8000),
    });
    if (!resp.ok) return {};
    const j = await resp.json();
    const out = {};
    for (const r of (j?.data || [])) {
      const price = r.price || r.trade || null;
      const prev = r.previousClosingPrice || null;
      const change = typeof r.variation === 'number' ? r.variation * 100 : (price && prev ? (price / prev - 1) * 100 : null);
      if (price) out[r.symbol] = { price, change };
    }
    return out;
  } catch (e) {
    console.error('[mercados] BYMA índices:', e.message);
    return {};
  }
}

// ─── Índices del mundo (pestaña "Índices" de Mercados) ────────────────────
// Un solo pedido a Yahoo /v8/finance/spark trae todos (sin crumb), así no se
// suman ~20 subrequests al build. Los de Argentina salen de BYMA.
const INDICES_MUNDO = [
  // [símbolo propio, nombre, grupo, símbolo Yahoo, bandera (flagcdn)]
  ['SP500',     'S&P 500',              'EE.UU.',          '^GSPC',     'us'],
  ['NASDAQ',    'Nasdaq 100',           'EE.UU.',          '^NDX',      'us'],
  ['NASDAQCOMP','Nasdaq Composite',     'EE.UU.',          '^IXIC',     'us'],
  ['DOW',       'Dow Jones',            'EE.UU.',          '^DJI',      'us'],
  ['RUSSELL',   'Russell 2000',         'EE.UU.',          '^RUT',      'us'],
  ['VIX',       'VIX (volatilidad)',    'EE.UU.',          '^VIX',      'us'],
  ['DXY',       'Índice dólar (DXY)',   'EE.UU.',          'DX-Y.NYB',  'us'],
  ['BOVESPA',   'Bovespa',              'Latinoamérica',   '^BVSP',     'br'],
  ['IPC',       'S&P/BMV IPC',          'Latinoamérica',   '^MXX',      'mx'],
  ['STOXX50',   'Euro Stoxx 50',        'Europa',          '^STOXX50E', 'eu'],
  ['DAX',       'DAX',                  'Europa',          '^GDAXI',    'de'],
  ['FTSE',      'FTSE 100',             'Europa',          '^FTSE',     'gb'],
  ['CAC',       'CAC 40',               'Europa',          '^FCHI',     'fr'],
  ['IBEX',      'IBEX 35',              'Europa',          '^IBEX',     'es'],
  ['NIKKEI',    'Nikkei 225',           'Asia',            '^N225',     'jp'],
  ['HANGSENG',  'Hang Seng',            'Asia',            '^HSI',      'hk'],
  ['SHANGHAI',  'Shanghai Composite',   'Asia',            '000001.SS', 'cn'],
  ['NIFTY',     'Nifty 50',             'Asia',            '^NSEI',     'in'],
];
// MSCI Merval: Yahoo lo publica como ^768692-ARS-STRD (mismo valor que BYMA, con 5
// años de historia). El MSCI BYMA General (^768693-ARS-STRD) todavía no tiene historia.
// MERVAL queda como alias para páginas viejas en caché que todavía piden ese símbolo.
const INDICES_YAHOO = { ...Object.fromEntries(INDICES_MUNDO.map(r => [r[0], r[3]])), MMSCI: '^768692-ARS-STRD', MERVAL: '^768692-ARS-STRD' };
const flagUrl = (cc) => `https://flagcdn.com/w80/${cc}.png`;

async function fetchIndices(bymaIdx) {
  let spark = {};
  try {
    const syms = INDICES_MUNDO.map(r => encodeURIComponent(r[3])).join(',');
    const resp = await fetch(`https://query1.finance.yahoo.com/v8/finance/spark?symbols=${syms}&range=5d&interval=1d`, {
      headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(10000),
    });
    if (resp.ok) spark = await resp.json();
  } catch (e) { console.error('[mercados] índices/Yahoo spark:', e.message); }

  const ar = [
    ['MMSCI', 'MSCI Merval'],
    ['GMSCI', 'MSCI BYMA General'],
  ].map(([sym, name]) => ({
    symbol: sym, name, grupo: 'Argentina', logo: flagUrl('ar'),
    price: bymaIdx[sym]?.price ?? null, change: bymaIdx[sym]?.change ?? null, volume: 0,
  }));

  const mundo = INDICES_MUNDO.map(([sym, name, grupo, ySym, cc]) => {
    const s = spark?.[ySym];
    const closes = (s?.close || []).filter(v => v != null);
    const price = closes.length ? closes[closes.length - 1] : (s?.fulldayPrice ?? null);
    let change = null;
    if (closes.length >= 2) change = (closes[closes.length - 1] / closes[closes.length - 2] - 1) * 100;
    else if (typeof s?.fulldayChangePercent === 'number') change = s.fulldayChangePercent;
    return { symbol: sym, name, grupo, logo: flagUrl(cc), price, change, volume: 0 };
  }).filter(i => i.price != null); // si Yahoo no trae uno, no se muestra vacío

  return [...ar.filter(i => i.price != null), ...mundo];
}

// ─── Merval: BYMA (MSCI Merval) → ArgentinaDatos → Finnhub → Yahoo ────────
async function fetchMerval(finnhubKey, bymaIdx) {
  if (bymaIdx?.MMSCI?.price) return { price: bymaIdx.MMSCI.price, change: bymaIdx.MMSCI.change, spark: [] };
  try {
    const res = await fetch('https://api.argentinadatos.com/v1/cotizaciones/indices/merval', { signal: AbortSignal.timeout(8000) });
    if (res.ok) {
      const data = await res.json();
      const last = Array.isArray(data) ? data[data.length - 1] : null;
      if (last?.valor) {
        const prev = data.length > 1 ? data[data.length - 2]?.valor : null;
        const change = prev > 0 ? ((last.valor - prev) / prev * 100) : null;
        const spark = data.slice(-30).map(d => d.valor).filter(v => v != null);
        return { price: last.valor, change, spark };
      }
    }
  } catch (e) { console.error('[mercados] Merval/ArgentinaDatos:', e.message); }
  const viaFinnhub = await fetchFinnhub('BYMA:MERVAL', finnhubKey);
  if (viaFinnhub) return viaFinnhub;
  return await fetchYahoo('^MERV');
}

// ─── Commodities (Yahoo futures) ──────────────────────────────────────────
const COMMODITY_YAHOO_MAP = {
  XAU: 'GC=F', XAG: 'SI=F', WTI: 'CL=F', BRENT: 'BZ=F', CORN: 'ZC=F', NATGAS: 'NG=F', COPPER: 'HG=F',
};
const COMMODITY_NAMES = {
  XAU: 'Oro', XAG: 'Plata', WTI: 'Petróleo WTI', BRENT: 'Petróleo Brent',
  CORN: 'Maíz', NATGAS: 'Gas Natural', COPPER: 'Cobre',
};

async function fetchCommodities() {
  const results = await Promise.all(Object.entries(COMMODITY_YAHOO_MAP).map(async ([id, ySymbol]) => {
    const r = await fetchYahoo(ySymbol);
    return { symbol: id, name: COMMODITY_NAMES[id], price: r?.price ?? null, change: r?.change ?? null, volume: 0 };
  }));
  return results;
}

// ─── Histórico bajo demanda (para el gráfico del modal de detalle) ────────
// A diferencia del resto de este worker, esto NO se cachea en KV: solo se
// pide cuando alguien hace click en un activo puntual, así que el volumen
// de pedidos es bajo y no vale la pena gastar el cupo de escrituras de KV.
// Los historicos se arman como puntos {d: 'YYYY-MM-DD', c: cierre}: Tu Portafolio
// divide cierres en pesos por el CCL del MISMO dia, y alinear por posicion no sirve
// (el CCL tiene 278 dias habiles en un año, BYMA 260 ruedas por los feriados).
function isoDia(ts) { return new Date(ts * 1000).toISOString().slice(0, 10); }

function pointsFromD912History(rows, n) {
  if (!Array.isArray(rows) || !rows.length) return [];
  // mismo ajuste que los gráficos: sin él, el cambio de ratio del CEDEAR SPY (3:1 el
  // 29-may-2026) aparecía en la curva de Tu Portafolio como una caída del 66%
  return ajustarDesdoblamientos(rows.filter(r => r.c != null)).slice(-n).map(r => ({ d: r.date, c: r.c }));
}

async function fetchD912Points(endpoint, symbol, n = 30) {
  const resp = await fetch(`https://data912.com/historical/${endpoint}/${encodeURIComponent(symbol)}`, { signal: AbortSignal.timeout(10000) });
  if (!resp.ok) throw new Error(`data912 historical HTTP ${resp.status}`);
  const rows = await resp.json();
  return pointsFromD912History(rows, n);
}

async function fetchYahooPoints(symbol, n = 30) {
  // "range" tiene que cubrir al menos n dias habiles, si no Yahoo devuelve
  // menos velas de las pedidas y closes.slice(-n) queda corto en silencio.
  const range = n <= 63 ? '3mo' : (n <= 126 ? '6mo' : (n <= 250 ? '1y' : '2y'));
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?interval=1d&range=${range}`;
  const resp = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(10000) });
  if (!resp.ok) throw new Error(`Yahoo HTTP ${resp.status}`);
  const json = await resp.json();
  const result = json?.chart?.result?.[0];
  const closes = result?.indicators?.quote?.[0]?.close;
  if (!Array.isArray(closes)) throw new Error('Yahoo: sin datos');
  const ts = result.timestamp || [], off = result.meta?.gmtoffset || 0;
  return closes.map((c, i) => ({ d: isoDia((ts[i] || 0) + off), c })).filter(p => p.c != null).slice(-n);
}

async function fetchYahooCloses(symbol, n = 30) {
  return (await fetchYahooPoints(symbol, n)).map(p => p.c);
}

// Reverso de KRAKEN_LEGACY_SYMBOLS: "BTC" -> "XXBTZUSD", etc.
const KRAKEN_SYMBOL_TO_PAIR = Object.fromEntries(
  Object.entries(KRAKEN_LEGACY_SYMBOLS).map(([pair, symbol]) => [symbol, pair])
);

async function fetchKrakenPoints(symbol, n = 30) {
  const pair = KRAKEN_SYMBOL_TO_PAIR[symbol] || `${symbol}USD`;
  const url = `https://api.kraken.com/0/public/OHLC?pair=${encodeURIComponent(pair)}&interval=1440`;
  const resp = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!resp.ok) throw new Error(`Kraken HTTP ${resp.status}`);
  const json = await resp.json();
  const series = json.result && Object.values(json.result)[0];
  if (!Array.isArray(series) || !series.length) throw new Error('Kraken: sin datos');
  return series.slice(-n).map(row => ({ d: isoDia(row[0]), c: parseFloat(row[4]) }));
}

async function fetchKrakenCloses(symbol, n = 30) {
  return (await fetchKrakenPoints(symbol, n)).map(p => p.c);
}

async function fetchDolarPoints(casa, n = 30) {
  const url = `https://api.argentinadatos.com/v1/cotizaciones/dolares/${encodeURIComponent(casa)}`;
  const resp = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!resp.ok) throw new Error(`ArgentinaDatos HTTP ${resp.status}`);
  const rows = await resp.json();
  if (!Array.isArray(rows) || !rows.length) throw new Error('ArgentinaDatos: sin datos');
  // ArgentinaDatos repite el último valor los sábados y domingos: se sacan
  return rows.filter(r => { const d = new Date(r.fecha + 'T12:00:00Z').getUTCDay(); return d !== 0 && d !== 6; })
    .slice(-n).map(r => ({ d: r.fecha, c: r.venta }));
}

async function fetchDolarCloses(casa, n = 30) {
  return (await fetchDolarPoints(casa, n)).map(p => p.c);
}

async function fetchHistoricalPoints(category, symbol, n = 30) {
  const d912 = { arg_stocks: 'stocks', arg_cedears: 'cedears', arg_bonds: 'bonds' }[category];
  if (d912) {
    // lo que data912 no tiene (especies D/C, letras, A3…) sale de BYMA
    try {
      const pts = await fetchD912Points(d912, symbol, n);
      if (pts.length >= 2) return pts;
    } catch (e) { /* sigue con BYMA */ }
    return ajustarDesdoblamientos(await bymaVelas(symbol)).slice(-n).map(p => ({ d: isoDia(p.t), c: p.c }));
  }
  if (category === 'dolares' && DIVISAS.has(symbol)) return fetchYahooPoints(symbol + '=X', n);
  if (category === 'usa_stocks' || category === 'usa_adrs') return fetchYahooPoints(symbol, n);
  if (category === 'commodities') {
    const ySymbol = COMMODITY_YAHOO_MAP[symbol];
    if (!ySymbol) throw new Error('Commodity desconocida');
    return fetchYahooPoints(ySymbol, n);
  }
  if (category === 'cripto') return fetchKrakenPoints(symbol, n);
  if (category === 'indices' && INDICES_YAHOO[symbol]) return fetchYahooPoints(INDICES_YAHOO[symbol], n);
  if (category === 'dolares') return fetchDolarPoints(symbol.toLowerCase(), n);
  throw new Error('Categoría desconocida');
}

// ─── Sparks de los carteles fijos (columna izquierda) ─────────────────────
// Llamados extra solo para dibujar la líneita de tendencia — si alguno falla
// no rompe nada, esa card queda sin gráfico pero con precio/variación igual.
async function fetchFeaturedSparks() {
  const safe = async (fn) => { try { return await fn(); } catch (e) { return []; } };
  const [oro, wti, spx, ndx, btc, ccl] = await Promise.all([
    safe(() => fetchYahooCloses('GC=F', 20)),
    safe(() => fetchYahooCloses('CL=F', 20)),
    safe(() => fetchYahooCloses('SPY', 20)),
    safe(() => fetchYahooCloses('QQQ', 20)),
    safe(() => fetchKrakenCloses('BTC', 20)),
    safe(() => fetchDolarCloses('contadoconliqui', 20)),
  ]);
  return { oro, wti, spx, ndx, btc, ccl };
}

// ─── Agregación completa ──────────────────────────────────────────────────
async function buildPayload(env) {
  const finnhubKey = env.FINNHUB_KEY;
  const twelveDataKey = env.TWELVEDATA_KEY;

  const [
    argStocksRaw, argCedearsRaw, usaStocksRaw, usaAdrsRaw, argBondsRaw,
    cripto, commodities, dolares, divisas,
    oro, spx, ndx, mervalEIndices, sparks,
  ] = await Promise.all([
    fetchD912('arg_stocks'),
    fetchD912('arg_cedears'),
    fetchD912('usa_stocks'),
    fetchD912('usa_adrs'),
    fetchD912('arg_bonds'),
    fetchCripto(),
    fetchCommodities(),
    fetchDolares(),
    fetchDivisas(),
    fetchTwelveData('XAU/USD', twelveDataKey),
    fetchFinnhub('SPY', finnhubKey),
    fetchFinnhub('QQQ', finnhubKey),
    fetchBymaIndices().then(async (bymaIdx) => [await fetchMerval(finnhubKey, bymaIdx), await fetchIndices(bymaIdx)]),
    fetchFeaturedSparks(),
  ]);
  const [merval, indices] = mervalEIndices;

  const wti = commodities.find(c => c.symbol === 'WTI');
  const btc = cripto.find(r => r.symbol === 'BTC') || null;

  const featured = [
    { id: 'oro', flag: '🥇', name: 'Oro', unit: 'US$', price: oro?.price ?? null, change: oro?.change ?? null, spark: sparks.oro },
    { id: 'merval', flag: '🇦🇷', name: 'Merval', unit: '', price: merval?.price ?? null, change: merval?.change ?? null, spark: merval?.spark ?? [] },
    { id: 'sp500', flag: '🇺🇸', name: 'S&P 500', unit: 'US$', price: spx?.price ?? null, change: spx?.change ?? null, spark: sparks.spx },
    { id: 'nasdaq', flag: '🇺🇸', name: 'Nasdaq 100', unit: 'US$', price: ndx?.price ?? null, change: ndx?.change ?? null, spark: sparks.ndx },
    { id: 'btc', flag: '₿', name: 'Bitcoin', unit: 'US$', price: btc?.price ?? null, change: btc?.change ?? null, spark: sparks.btc },
    { id: 'ccl', flag: '🇦🇷', name: 'Dólar CCL', unit: '$', price: dolares.find(d => d.symbol === 'CONTADOCONLIQUI')?.price ?? null, change: null, spark: sparks.ccl },
    { id: 'wti', flag: '🛢️', name: 'Petróleo WTI', unit: 'US$', price: wti?.price ?? null, change: wti?.change ?? null, spark: sparks.wti },
  ];

  // Logos via Finnhub -- Acciones AR, CEDEARs, Acciones USA y ADRs. Un solo
  // blob de KV para las 4 (ver comentario en enrichWithLogos): se carga una
  // vez, se comparte, y se guarda una vez al final si hubo simbolos nuevos.
  //
  // Acciones AR va PRIMERO y awaited por separado, no en el mismo Promise.all
  // que las otras 3 -- si las 4 corren concurrentes compitiendo por el mismo
  // cupo compartido, CEDEARs/Acciones USA (cientos de simbolos, arrancan con
  // mas "workers" en paralelo dentro de si mismas) le ganan la carrera casi
  // siempre, dejando a Acciones AR (solo 95 simbolos en total) practicamente
  // sin turno build tras build (confirmado con datos reales: 6/95 despues de
  // muchos ciclos, mientras las otras ya estaban en 200-460 de cobertura).
  // Dandole prioridad, se completa sola en ~5 builds (95/20) y despues el
  // cupo entero queda libre para las demas -- mismo total de 20 por build,
  // solo cambia el orden de reparto.
  //
  // Ademas, para Acciones AR se valida el "country" que devuelve Finnhub
  // contra 'AR' antes de aceptar el LOGO (ver comentario en enrichWithLogos)
  // -- reemplaza la lista curada fija que se usaba antes: ahora TODOS los
  // ~95 simbolos son candidatos, no solo los ~20 conocidos de antemano, y
  // el choque de simbolo tipo INTR (matcheaba con Banco Inter de Brasil,
  // country:"BR") se descarta solo por el chequeo de pais.
  //
  // El market cap que devuelve Finnhub para Acciones AR se descarta y se
  // reemplaza por AR_SHARES_OUTSTANDING x precio en vivo -- Finnhub solo
  // cubre los ~12 tickers con ADR en EE.UU. (dejando afuera BYMA, TXAR,
  // ALUA, COME, TGSU2, TGNO4, TRAN, VALO, CVH, que tambien queremos en el
  // treemap), y ademas todo lo que SI cubre viene con el mismo desvio de
  // escala ~1000x -- mezclar ambas fuentes (Finnhub para 12, calculo propio
  // para el resto) haria que el tamaño relativo entre las dos mitades del
  // treemap fuera incoherente entre si.
  const logoBlob = await loadLogoBlob(env);
  const logoBudget = { remaining: 20, dirty: false };
  const argStocksItems = (await enrichWithLogos(mapD912Rows(argStocksRaw), finnhubKey, logoBlob, logoBudget, Infinity, 'AR'))
    .map(it => {
      const shares = AR_SHARES_OUTSTANDING[it.symbol];
      const marketCap = (shares && typeof it.price === 'number') ? (shares * it.price / 1e6) : null;
      return { ...it, marketCap };
    });
  const [argCedearsItems, usaStocksItems, usaAdrsItems] = await Promise.all([
    // CEDEARs sin límite: el Portafolio saca de acá el precio de cada tenencia,
    // y con el corte en 400 quedaban "sin cotización" MSFT, NVDA, QQQ, SPY…
    enrichWithLogos(mapD912Rows(argCedearsRaw), finnhubKey, logoBlob, logoBudget),
    enrichWithLogos(mapD912Rows(usaStocksRaw.filter(r => !USA_DUPLICATE_CLASS_EXCLUDE.includes(r.symbol)), { limit: 500, pin: USA_MEGA_CAP_PINS }), finnhubKey, logoBlob, logoBudget),
    enrichWithLogos(mapD912Rows(usaAdrsRaw), finnhubKey, logoBlob, logoBudget),
  ]);
  if (logoBudget.dirty) await saveLogoBlob(env, logoBlob);

  const categorias = {
    arg_stocks:  { currency: 'ARS', total: argStocksRaw.length,  items: argStocksItems },
    arg_cedears: { currency: 'ARS', total: argCedearsRaw.length, items: argCedearsItems },
    usa_stocks:  { currency: 'USD', total: usaStocksRaw.length,  items: usaStocksItems },
    usa_adrs:    { currency: 'USD', total: usaAdrsRaw.length,    items: usaAdrsItems },
    arg_bonds:   { currency: 'ARS', total: argBondsRaw.length,   items: mapD912Rows(argBondsRaw) },
    cripto:      { currency: 'USD', total: cripto.length,        items: cripto },
    commodities: { currency: 'USD', total: commodities.length,   items: commodities },
    dolares:     { currency: 'ARS', total: dolares.length + divisas.length, items: [...dolares, ...divisas] },
    indices:     { currency: 'PTS', total: indices.length,       items: indices },
  };

  return { updated: new Date().toISOString(), featured, categorias };
}

// ─── Cron semanal: refresca logos/market cap de los mega-caps de Acciones
// USA que alimentan el mapa de la pestaña "Mapas" (ver [triggers] crons en
// wrangler.toml). Solo re-pide USA_MEGA_CAP_PINS (~80 simbolos) -- Mercado
// Argentino no lo necesita (marketCap se calcula en vivo con
// AR_SHARES_OUTSTANDING x precio, sin Finnhub) y Cripto sale de CoinGecko en
// cada pedido, ninguno de los dos depende de este blob. Con ~80 simbolos
// queda comodo debajo del limite de subrequests por invocacion de Cloudflare
// Workers (el mismo limite que tumbo produccion la primera vez, ver
// comentario de logos_v2/v3 mas arriba) -- a diferencia de un refresh
// completo de los ~1.100 simbolos de CEDEARs/Acciones USA/ADRs, que sigue
// necesitando el loop externo de /admin/enrich en tandas.
async function refreshMegaCapPins(env) {
  const finnhubKey = env.FINNHUB_KEY;
  if (!finnhubKey) return { error: 'FINNHUB_KEY no configurada' };
  const blob = await loadLogoBlob(env);
  const now = Date.now();
  const results = await mapWithConcurrency(USA_MEGA_CAP_PINS, 20, async (symbol) => {
    const querySymbol = AR_LOCAL_TO_ADR_SYMBOL[symbol] || symbol;
    const { logo, marketCap } = await fetchProfile(querySymbol, finnhubKey);
    blob[symbol] = { logo, marketCap, ts: now };
    return { symbol, logo: !!logo, marketCap };
  });
  await saveLogoBlob(env, blob);
  return { processed: results.length, results };
}

// ─── Series OHLCV para el gráfico de cada activo (/serie) ─────────────────
// Temporalidades: 1D (intradiario 5 min), 1M, YTD, 1A (diario) y 5A (semanal).
// Solo cache en memoria del isolate: NO escribe en KV (cupo gratis de 1.000
// escrituras/día, ver nota en CACHE_TTL_SECONDS).
const SERIE_TFS = ['1D', '1M', 'YTD', '1A', '5A'];

// data912 no ajusta los desdoblamientos (ej. YPFD 10:1 el 3-ago-2026): si de un
// día al siguiente el precio cae por un factor casi entero (2, 3, 4, 5, 10…), se
// divide todo lo anterior por ese factor (y el volumen se multiplica).
// Antes se sacan los datos sueltos mal cargados: un solo día que salta y al día
// siguiente vuelve (AL30 figura a 6,45 el 4-nov-2021 entre 6.407 y 6.498), que
// si no se confunde con un desdoblamiento y divide por 1.000 todo lo anterior.
function ajustarDesdoblamientos(rows) {
  const lejos = (a, b) => a > 0 && b > 0 && (a / b > 1.8 || b / a > 1.8);
  const out = rows.filter((r, i) => {
    const prev = rows[i - 1]?.c, next = rows[i + 1]?.c;
    return !(prev && next && lejos(r.c, prev) && lejos(r.c, next) && !lejos(prev, next));
  }).map(r => ({ ...r }));
  for (let i = out.length - 1; i > 0; i--) {
    if (!out[i].c || !out[i - 1].c) continue;
    const k = out[i - 1].c / out[i].c, f = Math.round(k);
    if (f >= 2 && Math.abs(k - f) / f < 0.12) {
      for (let j = 0; j < i; j++) { const r = out[j]; r.o /= f; r.h /= f; r.l /= f; r.c /= f; r.v = (r.v || 0) * f; }
    }
  }
  return out;
}

function diaTs(dateStr) { return Math.floor(Date.parse(dateStr + 'T15:00:00Z') / 1000); }

function semanal(points) {
  const out = [];
  let cur = null;
  for (const p of points) {
    const d = new Date(p.t * 1000), dow = (d.getUTCDay() + 6) % 7;
    const lunes = Math.floor((p.t - dow * 86400) / 86400) * 86400 + 54000;
    if (!cur || cur.t !== lunes) { cur = { t: lunes, o: p.o, h: p.h, l: p.l, c: p.c, v: p.v || 0 }; out.push(cur); }
    else { cur.h = Math.max(cur.h, p.h); cur.l = Math.min(cur.l, p.l); cur.c = p.c; cur.v += p.v || 0; }
  }
  return out;
}

// Recorta una serie diaria a la temporalidad pedida (1M / YTD / 1A / 5A).
function recortarDiario(points, tf) {
  if (!points.length) return points;
  const last = points[points.length - 1].t * 1000;
  const d = new Date(last);
  let desde;
  if (tf === '1M') desde = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, d.getUTCDate());
  else if (tf === 'YTD') desde = Date.UTC(d.getUTCFullYear(), 0, 1);
  else if (tf === '1A') desde = Date.UTC(d.getUTCFullYear() - 1, d.getUTCMonth(), d.getUTCDate());
  else desde = Date.UTC(d.getUTCFullYear() - 5, d.getUTCMonth(), d.getUTCDate());
  const r = points.filter(p => p.t * 1000 >= desde);
  return tf === '5A' ? semanal(r) : r;
}

async function serieYahoo(ySymbol, tf) {
  const cfg = { '1D': ['5m', '1d'], '1M': ['1d', '1mo'], 'YTD': ['1d', 'ytd'], '1A': ['1d', '1y'], '5A': ['1wk', '5y'] }[tf];
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ySymbol)}?interval=${cfg[0]}&range=${cfg[1]}`;
  const resp = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(10000) });
  if (!resp.ok) throw new Error(`Yahoo HTTP ${resp.status}`);
  const json = await resp.json();
  const r = json?.chart?.result?.[0], q = r?.indicators?.quote?.[0];
  if (!r || !q || !Array.isArray(r.timestamp)) throw new Error('Yahoo: sin datos');
  return r.timestamp.map((t, i) => ({ t, o: q.open[i], h: q.high[i], l: q.low[i], c: q.close[i], v: q.volume[i] || 0 }))
    .filter(p => p.c != null && p.o != null);
}

async function serieD912(endpoint, symbol, tf) {
  const resp = await fetch(`https://data912.com/historical/${endpoint}/${encodeURIComponent(symbol)}`, { signal: AbortSignal.timeout(10000) });
  if (!resp.ok) throw new Error(`data912 historical HTTP ${resp.status}`);
  const raw = await resp.json();
  if (!Array.isArray(raw) || !raw.length) throw new Error('Todavía no hay histórico de precios para este activo');
  const rows = ajustarDesdoblamientos(raw);
  const pts = rows.filter(r => r.c != null).map(r => ({ t: diaTs(r.date), o: r.o ?? r.c, h: r.h ?? r.c, l: r.l ?? r.c, c: r.c, v: r.v || 0 }));
  return recortarDiario(pts, tf);
}

// BYMA Open Data: velas diarias de los últimos ~2 años de todo lo que cotiza en
// BYMA (plazo 24hs). Cubre lo que data912 no tiene: letras, duales, provinciales,
// CEDEARs en dólares (AAPLD, AAPLC) y acciones nuevas como A3. Sin intradiario.
// Devuelve 503 si se le pide muy seguido: un reintento corto.
async function bymaVelas(symbol) {
  const to = Math.floor(Date.now() / 1000), from = to - 6 * 366 * 86400;
  const url = `https://open.bymadata.com.ar/vanoms-be-core/rest/api/bymadata/free/chart/historical-series/history?symbol=${encodeURIComponent(symbol + ' 24HS')}&resolution=D&from=${from}&to=${to}`;
  let resp;
  for (let i = 0; i < 2; i++) {
    resp = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(10000) });
    if (resp.status !== 503) break;
    await new Promise(r => setTimeout(r, 600));
  }
  if (!resp.ok) throw new Error(`BYMA HTTP ${resp.status}`);
  const j = await resp.json();
  if (j.s !== 'ok' || !Array.isArray(j.t) || !j.t.length) throw new Error('BYMA: sin datos');
  // BYMA marca cada vela a la medianoche de Buenos Aires (03:00 UTC); se corre a
  // las 15:00 UTC como diaTs() para que las dos fuentes caigan igual en semanal()
  return j.t.map((t, i) => ({ t: t + 12 * 3600, o: j.o[i] ?? j.c[i], h: j.h[i] ?? j.c[i], l: j.l[i] ?? j.c[i], c: j.c[i], v: j.v?.[i] || 0 }))
    .filter(p => p.c != null);
}

async function serieByma(symbol, tf) {
  return recortarDiario(await bymaVelas(symbol), tf);
}

// Yahoo a veces deja congelado el histórico de una especie de BYMA (A3.BA
// repetía 2.215 todo el año con el precio real en 2.785): se descarta.
function seriePlana(pts) {
  return pts.length >= 10 && new Set(pts.map(p => p.c)).size <= 2;
}

async function serieKraken(symbol, tf) {
  const pair = KRAKEN_SYMBOL_TO_PAIR[symbol] || `${symbol}USD`;
  const interval = tf === '1D' ? 5 : tf === '5A' ? 10080 : 1440;
  const resp = await fetch(`https://api.kraken.com/0/public/OHLC?pair=${encodeURIComponent(pair)}&interval=${interval}`, { signal: AbortSignal.timeout(10000) });
  if (!resp.ok) throw new Error(`Kraken HTTP ${resp.status}`);
  const json = await resp.json();
  const series = json.result && Object.values(json.result).find(Array.isArray);
  if (!series || !series.length) throw new Error('Kraken: sin datos');
  const pts = series.map(r => ({ t: r[0], o: +r[1], h: +r[2], l: +r[3], c: +r[4], v: +r[6] }));
  if (tf === '1D') return pts.slice(-288);
  if (tf === '5A') return pts.slice(-262);
  return recortarDiario(pts, tf);
}

async function serieDolar(casa, tf) {
  const resp = await fetch(`https://api.argentinadatos.com/v1/cotizaciones/dolares/${encodeURIComponent(casa)}`, { signal: AbortSignal.timeout(10000) });
  if (!resp.ok) throw new Error(`ArgentinaDatos HTTP ${resp.status}`);
  const rows = await resp.json();
  const pts = rows.filter(r => r.venta != null).map(r => ({ t: diaTs(r.fecha), o: r.venta, h: r.venta, l: r.venta, c: r.venta, v: 0 }));
  return recortarDiario(pts, tf);
}

async function fetchSerie(category, symbol, tf) {
  const intradiario = tf === '1D';
  if (category === 'arg_stocks' || category === 'arg_cedears') {
    if (intradiario) return serieYahoo(symbol + '.BA', tf);
    // data912 no tiene el histórico de muchos CEDEARs (NU, IBIT, GLD, VIST…), de
    // las especies en dólares (D/C) ni de A3: si falla o viene corto, BYMA, y
    // como último recurso Yahoo con el ticker de BYMA (.BA).
    try {
      const pts = await serieD912(category === 'arg_stocks' ? 'stocks' : 'cedears', symbol, tf);
      if (pts.length >= 2) return pts;
    } catch (e) { /* sigue con BYMA */ }
    try {
      const pts = await serieByma(symbol, tf);
      if (pts.length >= 2) return pts;
    } catch (e) { /* sigue con Yahoo */ }
    try {
      const pts = await serieYahoo(symbol + '.BA', tf);
      if (pts.length >= 2 && !seriePlana(pts)) return pts;
    } catch (e) { /* sin histórico */ }
    throw new Error('Todavía no hay histórico de precios para este activo');
  }
  if (category === 'arg_bonds') {
    if (intradiario) throw new Error('Los bonos no tienen datos dentro del día');
    // data912 no tiene letras, duales, provinciales ni muchas especies D/C: BYMA sí
    try {
      const pts = await serieD912('bonds', symbol, tf);
      if (pts.length >= 2) return pts;
    } catch (e) { /* sigue con BYMA */ }
    try { return await serieByma(symbol, tf); }
    catch (e) { throw new Error('Todavía no hay histórico de precios para este activo'); }
  }
  if (category === 'usa_stocks' || category === 'usa_adrs') return serieYahoo(symbol.replace('.', '-'), tf);
  if (category === 'commodities') {
    const y = COMMODITY_YAHOO_MAP[symbol];
    if (!y) throw new Error('Commodity desconocida');
    return serieYahoo(y, tf);
  }
  if (category === 'cripto') return serieKraken(symbol, tf);
  // índices (para los carteles de arriba de Mercados)
  if (category === 'indices') {
    if (symbol === 'GMSCI') throw new Error('Todavía no hay histórico público del MSCI BYMA General');
    const y = INDICES_YAHOO[symbol];
    if (!y) throw new Error('Índice desconocido');
    return serieYahoo(y, tf);
  }
  if (category === 'riesgo') {
    if (intradiario) throw new Error('El riesgo país no tiene datos dentro del día');
    const resp = await fetch('https://api.argentinadatos.com/v1/finanzas/indices/riesgo-pais', { signal: AbortSignal.timeout(10000) });
    if (!resp.ok) throw new Error(`ArgentinaDatos HTTP ${resp.status}`);
    const rows = await resp.json();
    const pts = rows.filter(r => r.valor != null).map(r => ({ t: diaTs(r.fecha), o: r.valor, h: r.valor, l: r.valor, c: r.valor, v: 0 }));
    return recortarDiario(pts, tf);
  }
  if (category === 'dolares') {
    // las divisas (EUR, BRL…) se muestran como unidades por cada dólar (open.er-api):
    // en Yahoo es el par "EUR=X", misma unidad
    if (DIVISAS.has(symbol)) return serieYahoo(symbol + '=X', tf);
    if (intradiario) throw new Error('El dólar no tiene datos dentro del día');
    return serieDolar(symbol.toLowerCase(), tf);
  }
  throw new Error('Categoría desconocida');
}

// ─── Pulso del día (/pulso) ─────────────────────────────────────────────────
// Cartel de la home: 6 cotizaciones de Argentina + 6 de EE.UU./mundo con su
// variación del día, y los titulares más nuevos (ver noticiasTodas).

// ─── Noticias (/noticias y titulares del /pulso) ────────────────────────────
// Titulares con bajada de diarios en español. Cada nota sale clasificada por
// región (Argentina / EE.UU. y el mundo) y por tema, para los filtros de la
// pestaña Noticias. Cache en memoria (no escribe en KV, que tiene cupo diario).
const PULSO_TTL = 300;
const NOTICIAS_FEEDS = [
  { fuente: 'Ámbito', url: 'https://www.ambito.com/rss/pages/finanzas.xml' },
  { fuente: 'Ámbito', url: 'https://www.ambito.com/rss/pages/economia.xml' },
  { fuente: 'El Cronista', url: 'https://www.cronista.com/arc/outboundfeeds/rss/category/finanzas-mercados/?outputType=xml' },
  { fuente: 'El Cronista', url: 'https://www.cronista.com/arc/outboundfeeds/rss/category/economia-politica/' },
  { fuente: 'Infobae', url: 'https://www.infobae.com/arc/outboundfeeds/rss/category/economia/' },
  { fuente: 'Bloomberg Línea', url: 'https://www.bloomberglinea.com/arc/outboundfeeds/rss/category/mercados/?outputType=xml' },
];
// Notas de servicio que se repiten todo el día ("Dólar hoy: a cuánto opera…") o guías.
const NOT_DESCARTE = /a cu[aá]nto (opera|cotiza|oper[oó]|cotiz[oó]|se ofrece|cerr[oó])|minuto a minuto|^(real|euro)\b|^¿(c[oó]mo|qu[eé] es)\b|hor[oó]scopo/i;
const NOT_MUNDO = /xi jinping|chin[ao]s?|wall street|\bee\.?uu\b|estados unidos|\bfed\b|reserva federal|tesoro|nasdaq|s&p|dow jones|bitcoin|cripto|europa|china|petr[oó]leo|brasil|m[eé]xico|chile|colombia|per[uú]|trump|ormuz|ibex|ibovespa|am[eé]rica latina|anthropic|openai|nvidia|inteligencia artificial/i;
// De lo que no es de Argentina, solo entra lo que mueve a EE.UU. y al mundo (no
// notas sueltas de empresas de otros países de la región).
const NOT_GLOBAL = /wall street|\bee\.?uu\b|estados unidos|\bfed\b|reserva federal|tesoro|nasdaq|s&p|dow jones|bitcoin|cripto|petr[oó]leo|crudo|\boro\b|d[oó]lar|tasas|bonos|trump|china|europa|ormuz|inflaci[oó]n|aranceles|nvidia|apple|microsoft|amazon|tesla|alphabet|meta\b|anthropic|openai|inteligencia artificial|brasil|ibovespa/i;
const NOT_AR = /argentin|bcra|banco central|merval|milei|caputo|riesgo pa[ií]s|\binde[cx]\b|\bbyma\b|\bcnv\b|bonos en d[oó]lares|d[oó]lar (oficial|blue|mep|ccl|mayorista)|ypf|galicia|globant|mercadolibre|arca\b|afip|monotributo|jubilaci|salario|inflaci[oó]n|tarifas|plazo fijo|cr[eé]ditos? hipotecario/i;
// Las secciones de economía traen también política y servicios: de Argentina
// solo entra lo que tiene que ver con plata, mercados o la economía.
const NOT_FINANZAS = /d[oó]lar|bonos?|acciones|merval|bcra|banco central|reservas|riesgo pa[ií]s|tasas?|inflaci|cr[eé]dito|pr[eé]stamo|plazo fijo|inversi|impuesto|iva\b|salari|consumo|actividad|export|import|deuda|fmi|mercado|cedear|ypf|morosidad|precios?|tarifa|jubil|licitaci|caputo|econom/i;
const NOT_TEMAS = [
  ['Bonos', /bonos?|riesgo pa[ií]s|deuda|tasas|licitaci/i],
  ['Dólar', /d[oó]lar|cambiari|reservas|bcra/i],
  ['Acciones', /acciones|merval|wall street|s&p|nasdaq|balances?|cedear|bitcoin|cripto/i],
  ['Economía', /inflaci|actividad|pbi|salari|consumo|jubil|tarifa|cr[eé]dito|impuesto|iva\b|monotrib|empleo|precios?|export|import/i],
];

// Algunos feeds mezclan UTF-8 y Latin-1 en el mismo XML: se decodifica en
// Latin-1 (1 byte = 1 caracter) y cada texto se reinterpreta como UTF-8 si es válido.
function pulsoTexto(s) {
  if (!s) return '';
  let out = s;
  try {
    out = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(s, c => c.charCodeAt(0) & 0xff));
  } catch (e) { /* era Latin-1 */ }
  return out
    .replace(/<!\[CDATA\[|\]\]>/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ').trim();
}

async function pulsoFeed(f) {
  const resp = await fetch(f.url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(9000) });
  if (!resp.ok) throw new Error(`${f.fuente} HTTP ${resp.status}`);
  // 1 byte = 1 caracter, a mano: TextDecoder('latin1') en realidad es windows-1252
  // y cambia los bytes 0x80-0x9F (rompía comillas tipográficas como ‘ ’).
  const bytes = new Uint8Array(await resp.arrayBuffer());
  let xml = '';
  for (let i = 0; i < bytes.length; i += 8192) xml += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
  const tag = (b, t) => { const m = b.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)); return m ? m[1] : ''; };
  return (xml.match(/<item[\s\S]*?<\/item>/g) || []).slice(0, 30).map(b => {
    const img = b.match(/<media:content[^>]*?url="([^"]+)"/) || b.match(/<enclosure[^>]*?url="([^"]+)"/) || b.match(/<media:thumbnail[^>]*?url="([^"]+)"/);
    const fecha = Date.parse(pulsoTexto(tag(b, 'pubDate')));
    return {
      titulo: pulsoTexto(tag(b, 'title')),
      resumen: pulsoTexto(tag(b, 'description')).slice(0, 320),
      link: pulsoTexto(tag(b, 'link')),
      fecha: isNaN(fecha) ? null : new Date(fecha).toISOString(),
      imagen: img ? img[1].replace(/&amp;/g, '&') : '',
      fuente: f.fuente,
    };
  }).filter(n => n.titulo && n.link && /^https?:/.test(n.link) && !NOT_DESCARTE.test(n.titulo));
}

// Todas las notas de las últimas horas, sin repetidas, de la más nueva a la más vieja.
async function noticiasTodas() {
  const mem = memGet('noticias_todas');
  if (mem) return mem;
  const res = await Promise.allSettled(NOTICIAS_FEEDS.map(pulsoFeed));
  const todas = res.flatMap(r => r.status === 'fulfilled' ? r.value : [])
    .filter(n => n.fecha)
    .sort((a, b) => Date.parse(b.fecha) - Date.parse(a.fecha));
  const vistas = new Set();
  const salida = [];
  for (const n of todas) {
    const k = n.titulo.toLowerCase().replace(/[^a-z0-9áéíóúñ ]/g, '').slice(0, 60);
    if (vistas.has(k)) continue;
    vistas.add(k);
    const txt = n.titulo + ' ' + n.resumen;
    // Los diarios argentinos son locales salvo que hablen del mundo; Bloomberg Línea es regional salvo que hable de Argentina.
    const local = n.fuente !== 'Bloomberg Línea';
    const esAr = local ? (NOT_AR.test(txt) || !NOT_MUNDO.test(n.titulo)) : NOT_AR.test(n.titulo);
    let region = null;
    if (esAr && NOT_FINANZAS.test(txt)) region = 'ar';
    else if (!esAr && NOT_GLOBAL.test(n.titulo)) region = 'mundo';
    if (!region) continue;
    const tema = (NOT_TEMAS.find(([, rx]) => rx.test(txt)) || ['Mercados'])[0];
    salida.push({ ...n, region, tema });
  }
  // Ventana de 48 h; si un lunes temprano quedan pocas, se estira.
  const ahora = Date.now();
  let lista = salida.filter(n => ahora - Date.parse(n.fecha) <= 48 * 3600e3);
  if (lista.length < 20) lista = salida.filter(n => ahora - Date.parse(n.fecha) <= 120 * 3600e3);
  lista = lista.slice(0, 60);
  if (lista.length) memSet('noticias_todas', lista, PULSO_TTL);
  return lista;
}

// Titulares del cartel de la home: primero lo de mercados (dólar, bonos, acciones).
async function pulsoNoticias() {
  const todas = await noticiasTodas();
  const elegir = region => {
    const r = todas.filter(n => n.region === region);
    const mercado = r.filter(n => n.tema !== 'Economía');
    return mercado.concat(r.filter(n => n.tema === 'Economía')).slice(0, 4)
      .sort((a, b) => Date.parse(b.fecha) - Date.parse(a.fecha));
  };
  return { argentina: elegir('ar'), mundo: elegir('mundo') };
}

// Venta de hoy (dolarapi) contra el último cierre anterior a hoy (argentinadatos).
async function pulsoDolares() {
  const CASAS = [['oficial', 'Dólar oficial'], ['bolsa', 'Dólar MEP'], ['contadoconliqui', 'Dólar CCL'], ['blue', 'Dólar blue']];
  const hoy = new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10);
  const vivo = await fetch('https://dolarapi.com/v1/dolares', { signal: AbortSignal.timeout(8000) }).then(r => r.ok ? r.json() : []).catch(() => []);
  return Promise.all(CASAS.map(async ([casa, nombre]) => {
    const v = (vivo || []).find(x => x.casa === casa);
    let prev = null;
    try {
      const r = await fetch(`https://api.argentinadatos.com/v1/cotizaciones/dolares/${casa}`, { signal: AbortSignal.timeout(8000) });
      if (r.ok) { const rows = (await r.json()).filter(x => x.fecha < hoy && x.venta != null); prev = rows.length ? rows[rows.length - 1].venta : null; }
    } catch (e) { /* sin variación */ }
    const price = v ? v.venta : null;
    return { id: casa, name: nombre, unit: '$', price, change: price != null && prev ? (price - prev) / prev * 100 : null };
  }));
}

async function pulsoRiesgo() {
  try {
    const r = await fetch('https://api.argentinadatos.com/v1/finanzas/indices/riesgo-pais', { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const rows = (await r.json()).filter(x => x.valor != null);
    const a = rows[rows.length - 1], b = rows[rows.length - 2];
    return { id: 'riesgo', name: 'Riesgo país', unit: 'pb', price: a.valor, delta: b ? a.valor - b.valor : null, fecha: a.fecha, inverso: true };
  } catch (e) { return null; }
}

// Último valor bueno de cada cotización: si Yahoo falla un rato, se muestra ese
// en vez de un guion (vive en la memoria del isolate, no en KV).
const PULSO_ULTIMO = new Map();
async function pulsoYahoo(id, name, symbol, unit) {
  let q = await fetchYahoo(symbol);
  if (!q) q = await fetchYahoo(symbol); // un reintento: a veces Yahoo tarda o corta
  if (q) PULSO_ULTIMO.set(id, q);
  else q = PULSO_ULTIMO.get(id) || null;
  return { id, name, unit, price: q ? q.price : null, change: q ? q.change : null };
}

async function buildPulso() {
  const [dolares, merval, riesgo, sp, ndx, dow, oro, wti, btc, noticias] = await Promise.all([
    pulsoDolares(),
    pulsoYahoo('merval', 'Merval', '^MERV', ''),
    pulsoRiesgo(),
    pulsoYahoo('sp500', 'S&P 500', '^GSPC', ''),
    pulsoYahoo('nasdaq', 'Nasdaq 100', '^NDX', ''),
    pulsoYahoo('dow', 'Dow Jones', '^DJI', ''),
    pulsoYahoo('oro', 'Oro', 'GC=F', 'US$'),
    pulsoYahoo('wti', 'Petróleo WTI', 'CL=F', 'US$'),
    pulsoYahoo('btc', 'Bitcoin', 'BTC-USD', 'US$'),
    pulsoNoticias(),
  ]);
  return {
    updated: new Date().toISOString(),
    argentina: { cotizaciones: [...dolares, merval, riesgo].filter(Boolean), noticias: noticias.argentina },
    mundo: { cotizaciones: [sp, ndx, dow, oro, wti, btc], noticias: noticias.mundo },
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const headers = {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers });

    if (url.pathname === '/mercados') {
      try {
        const forceRefresh = url.searchParams.get('refresh') === '1';
        if (!forceRefresh) {
          const mem = memGet(CACHE_KEY);
          if (mem) return new Response(mem, { headers });
          const cached = await env.MERCADOS_KV.get(CACHE_KEY);
          if (cached) { memSet(CACHE_KEY, cached, 60); return new Response(cached, { headers }); }
        }
        const payload = await buildPayload(env);
        const json = JSON.stringify(payload);
        memSet(CACHE_KEY, json, CACHE_TTL_SECONDS);
        await kvPut(env, CACHE_KEY, json, { expirationTtl: CACHE_TTL_SECONDS });
        return new Response(json, { headers });
      } catch (err) {
        return new Response(JSON.stringify({ error: err.message }), { status: 500, headers });
      }
    }

    if (url.pathname === '/historico') {
      const category = url.searchParams.get('category') || '';
      const symbol = url.searchParams.get('symbol') || '';
      const n = Math.min(HISTORICO_MAX_N, Math.max(1, parseInt(url.searchParams.get('n'), 10) || 30));
      if (!category || !symbol) {
        return new Response(JSON.stringify({ error: 'Faltan category y symbol' }), { status: 400, headers });
      }
      const cacheKey = `historico_v2:${category}:${symbol}:${n}`;
      const forceRefresh = url.searchParams.get('refresh') === '1';
      try {
        if (!forceRefresh) {
          const mem = memGet(cacheKey);
          if (mem) return new Response(mem, { headers });
          const cached = await env.MERCADOS_KV.get(cacheKey);
          if (cached) return new Response(cached, { headers });
        }
        const pts = await fetchHistoricalPoints(category, symbol, n);
        if (!pts.length) throw new Error('Sin datos históricos');
        const closes = pts.map(p => p.c);
        const json = JSON.stringify({
          symbol, category, closes, dates: pts.map(p => p.d),
          min: Math.min(...closes), max: Math.max(...closes),
        });
        memSet(cacheKey, json, HISTORICO_CACHE_TTL_SECONDS);
        await kvPut(env, cacheKey, json, { expirationTtl: HISTORICO_CACHE_TTL_SECONDS });
        return new Response(json, { headers });
      } catch (err) {
        // 404 solo si el activo no tiene histórico: el Portafolio lo recuerda en el
        // navegador y no lo vuelve a pedir. Una falla pasajera de la fuente (Yahoo
        // limitando pedidos, timeout) es 502, si no SPY quedaba "inexistente" días.
        const pasajera = /HTTP (408|429|5\d\d)|timeout|aborted|fetch failed|network/i.test(err.message);
        return new Response(JSON.stringify({ error: err.message }), { status: pasajera ? 502 : 404, headers });
      }
    }

    // GET /fundamentals?symbol=AAPL -- ROE / P/E / dividend yield ponderados para
    // "Tu Portafolio". Reusa la FINNHUB_KEY que ya esta configurada (misma que
    // usa buildPayload() para SPY/QQQ/Merval) -- ninguna cuenta ni key nueva.
    // Cache largo (24h) porque estos datos fundamentales cambian a lo sumo una
    // vez por trimestre, no vale la pena pedirlos seguido.
    // GET /serie?category=arg_stocks&symbol=GGAL&tf=1A -- velas + volumen para el
    // gráfico del detalle de cada activo. Solo cache en memoria (no gasta KV).
    if (url.pathname === '/serie') {
      const category = url.searchParams.get('category') || '';
      const symbol = url.searchParams.get('symbol') || '';
      const tf = (url.searchParams.get('tf') || '1A').toUpperCase();
      if (!category || !symbol || !SERIE_TFS.includes(tf)) {
        return new Response(JSON.stringify({ error: 'Faltan category, symbol o tf (1D, 1M, YTD, 1A, 5A)' }), { status: 400, headers });
      }
      const cacheKey = `serie:${category}:${symbol}:${tf}`;
      const ttl = tf === '1D' ? 120 : 3600;
      const sh = { ...headers, 'Cache-Control': `public, max-age=${tf === '1D' ? 60 : 900}` };
      const mem = memGet(cacheKey);
      if (mem) return new Response(mem, { headers: sh });
      try {
        const points = await fetchSerie(category, symbol, tf);
        if (!points.length) throw new Error('Sin datos para esta temporalidad');
        const json = JSON.stringify({ symbol, category, tf, intradiario: tf === '1D', points });
        memSet(cacheKey, json, ttl);
        return new Response(json, { headers: sh });
      } catch (err) {
        return new Response(JSON.stringify({ error: err.message }), { status: 404, headers });
      }
    }

    // GET /noticias -- pestaña Noticias: titulares con bajada, región y tema
    if (url.pathname === '/noticias') {
      const sh = { ...headers, 'Cache-Control': 'public, max-age=120' };
      try {
        const items = await noticiasTodas();
        return new Response(JSON.stringify({ updated: new Date().toISOString(), items }), { headers: sh });
      } catch (err) {
        return new Response(JSON.stringify({ error: err.message }), { status: 502, headers });
      }
    }

    // GET /pulso -- cartel "Pulso del día" de la home (ver buildPulso)
    if (url.pathname === '/pulso') {
      const sh = { ...headers, 'Cache-Control': 'public, max-age=120' };
      // ?refresh=1: sin caché (el resumen de la apertura de workers/comunidad, 9:31 NY)
      const mem = url.searchParams.get('refresh') === '1' ? null : memGet('pulso');
      if (mem) return new Response(mem, { headers: sh });
      try {
        const data = await buildPulso();
        const json = JSON.stringify(data);
        // si quedó alguna cotización sin dato, se guarda poco para reintentar pronto
        const incompleto = [...data.argentina.cotizaciones, ...data.mundo.cotizaciones].some(q => q.price == null);
        memSet('pulso', json, incompleto ? 30 : PULSO_TTL);
        return new Response(json, { headers: sh });
      } catch (err) {
        return new Response(JSON.stringify({ error: err.message }), { status: 502, headers });
      }
    }

    if (url.pathname === '/fundamentals') {
      const symbol = url.searchParams.get('symbol') || '';
      if (!symbol) {
        return new Response(JSON.stringify({ error: 'Falta symbol' }), { status: 400, headers });
      }
      const cacheKey = `fundamentals_v1:${symbol.toUpperCase()}`;
      const forceRefresh = url.searchParams.get('refresh') === '1';
      try {
        if (!forceRefresh) {
          const cached = await env.MERCADOS_KV.get(cacheKey);
          if (cached) return new Response(cached, { headers });
        }
        const finnhubKey = env.FINNHUB_KEY;
        if (!finnhubKey) throw new Error('FINNHUB_KEY no configurada');
        const [metricResp, profileResp] = await Promise.all([
          fetch(
            `https://finnhub.io/api/v1/stock/metric?symbol=${encodeURIComponent(symbol)}&metric=all&token=${finnhubKey}`,
            { signal: AbortSignal.timeout(10000) }
          ),
          // /stock/profile2 -- sector (finnhubIndustry) y pais de la empresa, para
          // "Concentracion sectorial"/"Concentracion geografica" en Tu Portafolio.
          // Free tier de Finnhub la cubre igual que /stock/metric, sin key nueva.
          fetch(
            `https://finnhub.io/api/v1/stock/profile2?symbol=${encodeURIComponent(symbol)}&token=${finnhubKey}`,
            { signal: AbortSignal.timeout(10000) }
          )
        ]);
        if (!metricResp.ok) throw new Error(`Finnhub HTTP ${metricResp.status}`);
        const data = await metricResp.json();
        const m = data && data.metric;
        if (!m) throw new Error('Finnhub: sin datos de metric');
        // Nombres de campo defensivos: Finnhub no siempre expone el mismo alias
        // para todos los tickers/planes, probamos varias variantes conocidas.
        const roe = firstNumber(m.roeTTM, m.roeRfy, m.roeAnnual);
        const pe = firstNumber(m.peBasicExclExtraTTM, m.peTTM, m.peExclExtraTTM, m.peAnnual);
        const divYield = firstNumber(m.currentDividendYieldTTM, m.dividendYieldIndicatedAnnual, m.dividendYield5Y);
        let sector = null, country = null, marketCap = null;
        if (profileResp.ok) {
          const profile = await profileResp.json();
          sector = (profile && profile.finnhubIndustry) || null;
          country = (profile && profile.country) || null;
          marketCap = (profile && typeof profile.marketCapitalization === 'number') ? profile.marketCapitalization : null;
        }
        const json = JSON.stringify({ symbol: symbol.toUpperCase(), roe, pe, divYield, sector, country, marketCap });
        memSet(cacheKey, json, 86400);
        await kvPut(env, cacheKey, json, { expirationTtl: 86400 });
        return new Response(json, { headers });
      } catch (err) {
        return new Response(JSON.stringify({ error: err.message }), { status: 404, headers });
      }
    }

    // GET /admin/enrich?token=...&symbols=AAPL,MSFT,...&ar=1
    // Recarga a demanda logos/market cap de un lote chico de simbolos contra
    // Finnhub y los persiste en el mismo blob de KV que usa buildPayload()
    // (logos_v5) -- pensado para disparar manualmente en tandas (no expuesto
    // en el sitio, no llamado por buildPayload) cuando se quiere refrescar
    // CEDEARs/Acciones USA/ADRs "de una", sin esperar el trickle de 20 por
    // ciclo de 2 min. Tope duro de 25 simbolos por pedido para no acercarse
    // al limite de subrequests por invocacion de Cloudflare Workers (mismo
    // problema que rompio produccion la primera vez, ver comentario de
    // logos_v2/v3 mas arriba) -- para recargar todo el universo (~1.100
    // simbolos entre CEDEARs/Acciones USA/ADRs) hay que llamarlo en un loop
    // externo, ~45-55 pedidos de a 20-25 simbolos.
    if (url.pathname === '/admin/enrich') {
      const token = url.searchParams.get('token') || '';
      if (!env.ADMIN_TOKEN || token !== env.ADMIN_TOKEN) {
        return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401, headers });
      }
      const finnhubKey = env.FINNHUB_KEY;
      if (!finnhubKey) {
        return new Response(JSON.stringify({ error: 'FINNHUB_KEY no configurada' }), { status: 500, headers });
      }
      const isAR = url.searchParams.get('ar') === '1';
      const symbols = (url.searchParams.get('symbols') || '')
        .split(',').map(s => s.trim().toUpperCase()).filter(Boolean).slice(0, 25);
      if (!symbols.length) {
        return new Response(JSON.stringify({ error: 'Falta symbols (separados por coma, maximo 25)' }), { status: 400, headers });
      }
      const blob = await loadLogoBlob(env);
      const now = Date.now();
      const results = await mapWithConcurrency(symbols, 20, async (symbol) => {
        const querySymbol = AR_LOCAL_TO_ADR_SYMBOL[symbol] || symbol;
        let { logo, marketCap, country } = await fetchProfile(querySymbol, finnhubKey);
        if (isAR && country !== 'AR') { logo = null; marketCap = null; }
        blob[symbol] = { logo, marketCap, ts: now };
        return { symbol, logo: !!logo, marketCap };
      });
      await saveLogoBlob(env, blob);
      return new Response(JSON.stringify({ processed: results.length, results }), { headers });
    }

    if (url.pathname === '/admin/refresh-megacaps') {
      const token = url.searchParams.get('token') || '';
      if (!env.ADMIN_TOKEN || token !== env.ADMIN_TOKEN) {
        return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401, headers });
      }
      const result = await refreshMegaCapPins(env);
      return new Response(JSON.stringify(result), { headers });
    }

    if (url.pathname === '/debug-cripto') {
      const attempts = {};
      const tryOne = async (name, fn) => {
        try {
          const rows = await fn();
          attempts[name] = { ok: true, count: rows.length, sample: rows[0] };
        } catch (e) {
          attempts[name] = { ok: false, error: e.message };
        }
      };
      await tryOne('coingecko', fetchCriptoCoinGecko);
      await tryOne('kraken', fetchCriptoKraken);
      return new Response(JSON.stringify(attempts, null, 2), { headers });
    }

    return new Response('Manfredi Mercados Worker OK', { headers: { 'Content-Type': 'text/plain' } });
  },

  // Cron trigger (ver [triggers] en wrangler.toml) -- corre solo, sin pedido
  // HTTP de por medio. ctx.waitUntil evita que el runtime mate la invocacion
  // apenas termina de encolarse (Cloudflare Workers puede cortar el trabajo
  // async no esperado explicitamente en cuanto el handler retorna).
  async scheduled(event, env, ctx) {
    ctx.waitUntil(refreshMegaCapPins(env));
  },
};
