"""Regenera sitemap.xml con todas las páginas públicas (correr al publicar o actualizar un informe).
Uso desde la raíz del repo:  python scripts/generar_sitemap.py
- Informes: lastmod = última fecha del manifiesto (informes/manifest.json) o del catálogo.
- Páginas fijas: fecha del último commit que las tocó."""
import json, re, subprocess
from datetime import date
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
SITIO = 'https://manfredinvestment.com'
FIJAS = [('', 'daily', '1.0'), ('dolar-hoy', 'hourly', '0.9'), ('bienvenida', 'monthly', '0.6'),
         ('guia-informes', 'monthly', '0.5'), ('guia-nvda', 'monthly', '0.4'), ('asesoria', 'monthly', '0.4')]


def git_fecha(rel):
    try:
        out = subprocess.run(['git', 'log', '-1', '--format=%cs', '--', rel], cwd=RAIZ, capture_output=True, text=True).stdout.strip()
        return out or date.today().isoformat()
    except Exception:
        return date.today().isoformat()


def main():
    man = json.loads((RAIZ / 'informes' / 'manifest.json').read_text(encoding='utf-8'))
    cat = json.loads((RAIZ / 'informes' / 'catalogo.json').read_text(encoding='utf-8'))
    ult = {}
    for m in man:
        href = (m.get('href') or '').replace('informes/', '').replace('.html', '')
        if href and m.get('publishedAt'):
            ult[href] = max(ult.get(href, ''), m['publishedAt'])
    for t, c in cat.items():
        href = (c.get('href') or '').replace('informes/', '').replace('.html', '')
        if href and c.get('f'):
            ult[href] = max(ult.get(href, ''), c['f'])

    urls = []
    for slug, freq, prio in FIJAS:
        archivo = (slug or 'index') + '.html'
        if (RAIZ / archivo).exists():
            hoy = date.today().isoformat() if slug in ('', 'dolar-hoy') else git_fecha(archivo)
            urls.append((f'{SITIO}/{slug}', hoy, freq, prio))
    for f in sorted((RAIZ / 'informes').glob('*.html')):
        s = f.read_text(encoding='utf-8', errors='ignore')
        if re.search(r'<meta name="robots" content="[^"]*noindex', s):
            continue
        urls.append((f'{SITIO}/informes/{f.stem}', ult.get(f.stem) or git_fecha(f'informes/{f.name}'), 'monthly', '0.8'))

    xml = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for loc, lm, fr, pr in urls:
        xml.append(f'  <url><loc>{loc}</loc><lastmod>{lm}</lastmod><changefreq>{fr}</changefreq><priority>{pr}</priority></url>')
    xml.append('</urlset>')
    (RAIZ / 'sitemap.xml').write_text('\n'.join(xml) + '\n', encoding='utf-8')
    print(len(urls), 'URLs en sitemap.xml')


main()
