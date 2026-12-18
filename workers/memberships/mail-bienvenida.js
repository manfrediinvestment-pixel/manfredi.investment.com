// Mail de bienvenida para un socio nuevo (Plan Pro / Pro Max).
// Estilo de la web actual: aurora azul, vidrio, brillos finos; texto todo blanco,
// letra recta, dorado solo en el logo. Tablas y estilos en línea (Gmail/Outlook/Apple Mail);
// cada degradado tiene un color sólido de respaldo para los clientes que no los muestran.
// El encabezado es una imagen (assets/mail/bienvenida-hero.png, sale de mail-hero.html).

const SITIO = 'https://manfredinvestment.com';
const fmt = n => '$' + Math.round(n).toLocaleString('es-AR');

export function mailBienvenidaSocio({ plan = 'pro', meses = 1, monto, consultas, base = SITIO } = {}) {
    const max = plan === 'promax';
    const nombrePlan = max ? 'Pro Max' : 'Plan Pro';
    const periodo = { 1: 'Mensual', 6: 'Semestral', 12: 'Anual' }[meses] || 'Mensual';
    const cada = { 1: 'por mes', 6: 'cada 6 meses', 12: 'por año' }[meses] || 'por mes';
    const warren = consultas || (max ? 100 : 10);

    const F = "'Instrument Sans','Helvetica Neue',Helvetica,Arial,sans-serif";
    const W = '#ffffff';
    const CARD = '#0b1322';
    const VIDRIO = 'background:#111c30;background-image:linear-gradient(160deg,rgba(120,170,255,.16) 0%,rgba(255,255,255,.035) 45%,rgba(120,170,255,.08) 100%);';
    const BORDE = 'border:1px solid #233452;';

    const brillo = (alto = 1, fuerza = .7) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td height="${alto}" style="height:${alto}px;line-height:${alto}px;font-size:0;background:#2a3d60;background-image:linear-gradient(90deg,rgba(255,255,255,0) 4%,rgba(150,195,255,.45) 30%,rgba(255,255,255,${fuerza}) 50%,rgba(150,195,255,.45) 70%,rgba(255,255,255,0) 96%);">&nbsp;</td></tr></table>`;

    const paso = (n, titulo, texto, href) => `
<tr><td style="padding:0 0 12px;">
  <a target="_blank" rel="noopener" href="${href}" style="text-decoration:none;color:${W};display:block;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="${VIDRIO}${BORDE}border-radius:14px;box-shadow:inset 0 1px 0 rgba(255,255,255,.10);">
    <tr>
      <td width="64" valign="middle" align="center" style="padding:18px 0 18px 18px;">
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          <td width="38" height="38" align="center" valign="middle" style="width:38px;height:38px;border-radius:50%;background:#2b4a85;background-image:radial-gradient(circle at 30% 25%,#9cc4ff 0%,#3e6fc4 45%,#1b3466 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.6),0 0 18px rgba(90,150,255,.45);font:600 14px/38px ${F};color:${W};">${n}</td>
        </tr></table>
      </td>
      <td valign="middle" style="padding:18px 20px 18px 16px;">
        <div style="font:600 16px/22px ${F};color:${W};">${titulo}</div>
        <div style="font:400 14px/21px ${F};color:${W};margin-top:3px;">${texto}</div>
      </td>
      <td width="34" valign="middle" style="padding-right:20px;font:400 20px/1 ${F};color:${W};">&rsaquo;</td>
    </tr>
  </table>
  </a>
</td></tr>`;

    const dato = (k, v, ultimo) => `
<tr>
  <td style="padding:13px 0;${ultimo ? '' : 'border-bottom:1px solid #1f2e4a;'}font:400 14px/20px ${F};color:${W};">${k}</td>
  <td align="right" style="padding:13px 0;${ultimo ? '' : 'border-bottom:1px solid #1f2e4a;'}font:600 14px/20px ${F};color:${W};">${v}</td>
</tr>`;

    const filas = [['Plan', nombrePlan + ' &middot; ' + periodo]];
    if (monto) filas.push(['Pago', fmt(monto) + ' ' + cada]);
    filas.push(['Warren IA', warren + ' consultas por mes']);
    filas.push(['Renovación', 'Automática']);

    return `<!DOCTYPE html>
<html lang="es"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark">
<title>Bienvenido a Manfredi</title>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600&display=swap" rel="stylesheet">
<style>
  body{margin:0;padding:0;background:#05080e;}
  a{color:${W};}
  @media (max-width:600px){
    .px{padding-left:24px!important;padding-right:24px!important;}
    .h1{font-size:30px!important;line-height:36px!important;}
    .wrap{padding:20px 10px!important;}
    .pxs{padding-left:14px!important;padding-right:14px!important;}
  }
</style>
</head>
<body style="margin:0;padding:0;background:#05080e;">
<div style="display:none;max-height:0;overflow:hidden;">Tu ${nombrePlan} ya está activo. Estos son tus primeros pasos.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#05080e" style="background:#05080e;background-image:radial-gradient(60% 40% at 50% 0%,rgba(40,80,160,.35),rgba(5,8,14,0) 70%);">
<tr><td align="center" class="wrap" style="padding:44px 16px;">

  <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;">

    <!-- tarjeta -->
    <tr><td bgcolor="${CARD}" style="background:${CARD};border:1px solid #22324f;border-radius:22px;overflow:hidden;box-shadow:0 30px 80px rgba(0,0,0,.55),0 0 0 1px rgba(255,255,255,.02);">

      <!-- aurora + logo -->
      <img src="${base}/assets/mail/bienvenida-hero.png" width="560" alt="Manfredi Investment" style="display:block;width:100%;max-width:560px;height:auto;border:0;border-radius:22px 22px 0 0;">

      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr><td align="center" class="px" style="padding:6px 48px 0;">
          <!-- chip del plan -->
          <table role="presentation" cellpadding="0" cellspacing="0"><tr>
            <td style="${VIDRIO}border:1px solid #34507e;border-radius:999px;padding:8px 16px;box-shadow:inset 0 1px 0 rgba(255,255,255,.25),0 0 24px rgba(90,150,255,.25);font:600 11px/1 ${F};color:${W};letter-spacing:.18em;text-transform:uppercase;">
              <span style="color:#7fe3a4;">&#9679;</span>&nbsp;&nbsp;${nombrePlan} activo
            </td>
          </tr></table>
          <h1 class="h1" style="margin:22px 0 0;font:600 36px/42px ${F};color:${W};letter-spacing:-.025em;">Bienvenido a Manfredi</h1>
          <p style="margin:14px auto 0;max-width:400px;font:400 16px/26px ${F};color:${W};">Ya tenés todo abierto. Arrancá por acá.</p>
        </td></tr>

        <tr><td class="pxs" style="padding:30px 40px 8px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            ${paso(1, 'Informes', 'Más de 60 empresas analizadas a fondo, con su valor justo.', SITIO + '/#inversiones')}
            ${paso(2, 'Matriz de activos', 'Encontrá los activos baratos en segundos.', SITIO + '/#pro-matriz')}
            ${paso(3, 'Warren IA', `Preguntale lo que quieras. Tenés ${warren} consultas por mes.`, SITIO + '/#pro-warren')}
          </table>
        </td></tr>

        <!-- botón perla -->
        <tr><td align="center" class="px" style="padding:22px 40px 44px;">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr>
            <td bgcolor="#f4f7fc" style="border-radius:12px;background:#f4f7fc;background-image:linear-gradient(180deg,#ffffff 0%,#eef3fb 48%,#dce5f3 100%);box-shadow:inset 0 1px 0 #ffffff,inset 0 -1px 0 rgba(0,0,0,.08),0 10px 30px rgba(120,170,255,.28),0 0 0 1px rgba(255,255,255,.35);">
              <a target="_blank" rel="noopener" href="${SITIO}" style="display:inline-block;padding:17px 40px;font:600 15px/1 ${F};color:#06090f;text-decoration:none;letter-spacing:.01em;">Entrar a Manfredi&nbsp;&nbsp;&rarr;</a>
            </td>
          </tr></table>
        </td></tr>
      </table>

      ${brillo(1, .55)}

      <!-- tu plan -->
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0a1120;background-image:linear-gradient(180deg,rgba(60,110,200,.10),rgba(10,17,32,0));">
        <tr><td class="px" style="padding:28px 48px 30px;">
          <div style="font:600 11px/1 ${F};color:${W};letter-spacing:.18em;text-transform:uppercase;padding-bottom:8px;">Tu plan</div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            ${filas.map((f, i) => dato(f[0], f[1], i === filas.length - 1)).join('')}
          </table>
        </td></tr>
      </table>
    </td></tr>

    <!-- firma -->
    <tr><td align="center" style="padding:34px 20px 0;font:400 14px/24px ${F};color:${W};">
      Cualquier duda, respondé este mail y te contesto yo.<br>
      <span style="font-weight:600;">Nacho Manfredi</span>
    </td></tr>

    <tr><td align="center" style="padding:28px 20px 0;">${brillo(1, .35)}</td></tr>

    <tr><td align="center" style="padding:20px 20px 0;font:400 12px/20px ${F};color:${W};">
      Podés darte de baja cuando quieras desde tu perfil en <a target="_blank" rel="noopener" href="${SITIO}" style="color:${W};">manfredinvestment.com</a><br>
      Manfredi Investment &middot; Buenos Aires
    </td></tr>

  </table>
</td></tr>
</table>
</body></html>`;
}
