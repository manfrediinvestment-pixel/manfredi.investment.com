// Cuántas páginas tiene un PDF, sin librerías (corre en el worker y en Node).
// 1) La raíz del árbol de páginas (/Type /Pages) dice el total en /Count: se toma el mayor.
// 2) Si no aparece a la vista (PDF 1.5+ guarda los objetos comprimidos en "object streams"),
//    se descomprimen los streams FlateDecode y se busca ahí.
// 3) Último recurso: contar los objetos /Type /Page.
// Devuelve 0 si no pudo saberlo.
const TD = new TextDecoder('latin1');

function buscar(txt, conHojas) {
  // solo se mira alrededor de cada "/Type /Pages" (el diccionario cabe en ±600 caracteres): barato en CPU
  let max = 0, m;
  const re = /\/Type\s*\/Pages\b/g;
  while ((m = re.exec(txt))) {
    const ini = Math.max(0, txt.lastIndexOf('<<', m.index)), fin = txt.indexOf('>>', m.index);
    const d = txt.slice(Math.max(ini, m.index - 600), fin < 0 ? m.index + 600 : Math.min(fin, m.index + 600));
    const c = /\/Count\s+(\d+)/.exec(d);
    if (c) max = Math.max(max, +c[1]);
  }
  const hojas = !max && conHojas ? (txt.match(/\/Type\s*\/Page(?![s\w])/g) || []).length : 0;
  return { max, hojas };
}

async function inflar(bytes) {
  for (const fmt of ['deflate', 'deflate-raw']) {
    try {
      const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream(fmt));
      return new Uint8Array(await new Response(s).arrayBuffer());
    } catch (e) { /* probar el otro formato */ }
  }
  return null;
}

export async function contarPaginas(buf) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const txt = TD.decode(bytes);
  let { max, hojas } = buscar(txt, true);
  if (max) return max;
  // object streams: /Type /ObjStm ... stream ... endstream
  const re = /\/Type\s*\/ObjStm[^]*?stream\r?\n/g;
  let m, n = 0;
  while ((m = re.exec(txt)) && n < 400) {
    n++;
    const ini = m.index + m[0].length, fin = txt.indexOf('endstream', ini);
    if (fin < 0) break;
    const out = await inflar(bytes.subarray(ini, fin));
    if (!out) continue;
    const r = buscar(TD.decode(out), true);
    if (r.max > max) max = r.max;
    hojas += r.hojas;
  }
  return max || hojas || 0;
}
