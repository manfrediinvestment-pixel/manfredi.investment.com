// Arma los datos de la Matriz de ratios.
//   informes/matriz.json      → público: balances de la SEC (12 meses) + precio del día del informe.
//   informes/matriz-pro.json  → socios: fair value, potencial y postura de cada informe.
// Uso: node scripts/matriz/sec.js <cache> && node scripts/matriz/armar.js <cache>
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..'), CACHE = process.argv[2] || '.cache-sec';
const cat = JSON.parse(fs.readFileSync(path.join(ROOT, 'informes', 'catalogo.json'), 'utf8'));
const sec = JSON.parse(fs.readFileSync(path.join(CACHE, 'sec-base.json'), 'utf8'));
const num = (s) => { const m = String(s).replace(/&minus;|−/g, '-').replace(/(\d),(\d{1,2})(?!\d)/g, '$1.$2').replace(/,/g, '').match(/-?\d+(\.\d+)?/); return m ? +m[0] : null; };
const txt = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/&minus;/g, '−').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const LIMITE = '2025-09-01'; // balances más viejos que esto no entran (quedan desactualizados)
const pub = {}, pro = {};
for (const [t, c] of Object.entries(cat)) {
  if (!c.href || t === 'FOMC') continue;
  const f = path.join(ROOT, c.href); if (!fs.existsSync(f)) continue;
  const h = fs.readFileSync(f, 'utf8');
  const fv = (h.match(/class="fv-value">([^<]+)</) || [])[1];
  const gap = (h.match(/class="fv-gap[^"]*">([\s\S]*?)<\/div>/) || [])[1];
  const stance = (h.match(/POSTURA DEL ANÁLISIS:\s*<strong>([\s\S]*?)<\/strong>/) || [])[1];
  const px0 = gap ? num((gap.match(/vs\.\s*([^m]+?)\s*mercado/) || [])[1]) : null;
  const pot = gap ? num((txt(gap).split('·')[1] || '')) : null;
  const s = sec[t];
  const ok = s && s.mon !== 'ARS' && s.fin >= LIMITE;
  const fila = { px0, f: c.f };
  if (ok) Object.assign(fila, { fin: s.fin, mon: s.mon, anual: s.anual || undefined, ing: s.ing, crec: s.crec, mb: s.mb, mo: s.mo, mn: s.mn, fcf: s.fcf, roe: s.eq > 0 ? s.roe : null, eps: s.eps, ni: s.ni, eq: s.eq });
  pub[t] = fila;
  if (fv) pro[t] = { fv: num(fv), pot, postura: stance ? txt(stance).split(/\s+[—–-]\s+/)[0] : null };
}
fs.writeFileSync(path.join(ROOT, 'informes', 'matriz.json'), JSON.stringify({ act: new Date().toISOString().slice(0, 10), fuente: 'SEC EDGAR (10-K, 10-Q, 20-F)', e: pub }));
fs.writeFileSync(path.join(ROOT, 'informes', 'matriz-pro.json'), JSON.stringify(pro));
console.log('público', Object.keys(pub).length, '· con balance', Object.values(pub).filter((x) => x.fin).length, '· socios', Object.keys(pro).length);
console.log(Object.entries(pro).slice(0, 62).map(([t, v]) => t + ' ' + v.fv + ' ' + pub[t].px0 + ' ' + v.pot + ' ' + v.postura).join('\n'));
console.log('sin px0:', Object.entries(pub).filter(([, v]) => v.px0 == null).map(([t]) => t).join(' '));
