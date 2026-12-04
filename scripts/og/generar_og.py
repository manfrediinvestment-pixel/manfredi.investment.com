"""Genera las imágenes para compartir (1200x630, JPG) de cada informe y de /dolar-hoy, y las enchufa en el HTML.

Uso (desde la raíz del repo):  python scripts/og/generar_og.py [ticker ...]
- Sin argumentos: todas. Con tickers: solo esas (ej. al publicar un informe nuevo: `python scripts/og/generar_og.py loma`).
- Salida: assets/og/<archivo>.jpg  (brk.b -> brk.b.jpg)
- En informes/<x>.html reemplaza og:image / twitter:image y agrega datos estructurados (Article) si no los tiene.
Reglas de marca: solo logo + nombre + bajada + url. Nunca fair value ni cifras de valuación.
"""
import asyncio, html, json, os, re, sys, urllib.parse
from pathlib import Path
from playwright.async_api import async_playwright

RAIZ = Path(__file__).resolve().parents[2]
OUT = RAIZ / 'assets' / 'og'
TPL = (RAIZ / 'scripts' / 'og' / 'og.html').as_uri()
SITIO = 'https://manfredinvestment.com'


def renglones(nombre, ancho=13):
    """Corta el nombre en renglones parejos, sin dejar una palabra sola abajo."""
    pal = nombre.split()
    if '|' in nombre:
        return nombre
    if len(nombre) <= ancho or len(pal) == 1:
        return nombre
    mejor = None
    for i in range(1, len(pal)):
        a, b = ' '.join(pal[:i]), ' '.join(pal[i:])
        if len(pal) > 2 and (i == len(pal) - 1 and len(pal[-1]) < 5):
            continue
        cost = max(len(a), len(b))
        if mejor is None or cost < mejor[0]:
            mejor = (cost, a + '|' + b)
    return mejor[1] if mejor else nombre


def informes():
    cat = json.loads((RAIZ / 'informes' / 'catalogo.json').read_text(encoding='utf-8'))
    man = json.loads((RAIZ / 'informes' / 'manifest.json').read_text(encoding='utf-8'))
    fechas = {}
    for m in man:
        t = (m.get('ticker') or '').upper()
        if t and m.get('publishedAt'):
            fechas.setdefault(t, []).append(m['publishedAt'])
    out = []
    for f in sorted((RAIZ / 'informes').glob('*.html')):
        s = f.read_text(encoding='utf-8')
        m = re.search(r'<title>([^<]*)\((?P<t>[A-Z0-9.\-]+)\)', s)
        if not m:
            print('  sin título reconocible:', f.name)
            continue
        nombre = html.unescape(m.group(1)).strip()
        t = m.group('t').upper()
        c = cat.get(t, {})
        logo = RAIZ / 'assets' / 'logos' / (f.stem.replace('.', '-') + '.png')
        q = c.get('q')
        bajada = 'El informe completo,|con datos al ' + q + '.' if q else 'El informe completo|de la acción.'
        fs = sorted(fechas.get(t, []))
        out.append(dict(archivo=f, slug=f.stem, ticker=t, nombre=nombre, bajada=bajada,
                        logo=logo.as_uri() if logo.exists() else '', publicado=fs[0] if fs else c.get('f'),
                        modificado=fs[-1] if fs else c.get('f')))
    return out


async def foto(page, slug, nombre, bajada, logo):
    url = TPL + '?' + urllib.parse.urlencode({'nombre': renglones(nombre), 'bajada': bajada, 'logo': logo})
    await page.goto(url)
    await page.evaluate('document.fonts.ready')
    await page.wait_for_timeout(250)
    await page.screenshot(path=str(OUT / f'{slug}.jpg'), type='jpeg', quality=86)


def enchufar(it):
    f = it['archivo']
    s = f.read_text(encoding='utf-8')
    img = f'{SITIO}/assets/og/{it["slug"]}.jpg'
    s2 = re.sub(r'(<meta property="og:image" content=")[^"]*(")', r'\g<1>' + img + r'\g<2>', s)
    s2 = re.sub(r'(<meta name="twitter:image" content=")[^"]*(")', r'\g<1>' + img + r'\g<2>', s2)
    if '"@type": "Article"' not in s2 and it['publicado']:
        desc = re.search(r'<meta name="description" content="([^"]*)"', s2)
        tit = re.search(r'<title>([^<|]*)', s2)
        ld = {
            '@context': 'https://schema.org', '@type': 'Article',
            'headline': html.unescape(tit.group(1)).strip() if tit else it['nombre'],
            'description': html.unescape(desc.group(1)) if desc else '',
            'image': img, 'inLanguage': 'es-AR',
            'datePublished': it['publicado'], 'dateModified': it['modificado'],
            'mainEntityOfPage': f'{SITIO}/informes/{it["slug"]}',
            'about': {'@type': 'Corporation', 'name': it['nombre'], 'tickerSymbol': it['ticker']},
            'author': {'@type': 'Organization', 'name': 'Manfredi Investment', 'url': SITIO + '/'},
            'publisher': {'@type': 'Organization', 'name': 'Manfredi Investment', 'logo': {'@type': 'ImageObject', 'url': SITIO + '/assets/img/logo-mark-512.png'}}
        }
        bloque = '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False, indent=1) + '</script>\n'
        s2 = s2.replace('</head>', bloque + '</head>', 1)
    if s2 != s:
        f.write_text(s2, encoding='utf-8')
        return True
    return False


async def main():
    OUT.mkdir(parents=True, exist_ok=True)
    pedidos = {a.lower() for a in sys.argv[1:]}
    lista = [i for i in informes() if not pedidos or i['slug'] in pedidos or i['ticker'].lower() in pedidos]
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        page = await b.new_page(viewport={'width': 1200, 'height': 630})
        if not pedidos or 'dolar-hoy' in pedidos:
            await foto(page, 'dolar-hoy', 'Dólar hoy|en Argentina', 'Blue, MEP, CCL y oficial,|en vivo y con brechas.', '')
            print('ok dolar-hoy')
        for it in lista:
            await foto(page, it['slug'], it['nombre'], it['bajada'], it['logo'])
            print('ok', it['slug'], '(html cambiado)' if enchufar(it) else '')
        await b.close()

asyncio.run(main())
