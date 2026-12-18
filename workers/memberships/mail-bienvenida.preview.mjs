// Genera vistas previas del mail de bienvenida: node mail-bienvenida.preview.mjs <carpeta>
import { mailBienvenidaSocio } from './mail-bienvenida.js';
import { writeFileSync, mkdirSync } from 'node:fs';
const out = process.argv[2] || 'preview-mail';
const base = process.argv[3] || '';
mkdirSync(out, { recursive: true });
writeFileSync(out + '/pro.html', mailBienvenidaSocio({ plan: 'pro', meses: 1, monto: 5000, consultas: 10, base }));
writeFileSync(out + '/promax.html', mailBienvenidaSocio({ plan: 'promax', meses: 12, monto: 160000, consultas: 100, base }));
writeFileSync(out + '/index.html', `<!DOCTYPE html><meta charset="utf-8"><title>Mail de bienvenida</title><style>body{margin:0;background:#000;font:500 14px system-ui;color:#fff}nav{display:flex;gap:10px;padding:14px;justify-content:center}nav a{color:#fff;border:1px solid #333;border-radius:8px;padding:8px 14px;text-decoration:none}iframe{display:block;margin:0 auto;width:100%;max-width:720px;height:1100px;border:0}</style><nav><a href="#" onclick="f.src='pro.html';return false">Plan Pro mensual</a><a href="#" onclick="f.src='promax.html';return false">Pro Max anual</a></nav><iframe id="f" src="pro.html"></iframe>`);
console.log('listo:', out);
