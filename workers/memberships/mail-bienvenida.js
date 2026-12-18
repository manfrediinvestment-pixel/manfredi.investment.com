// Mail de bienvenida para un socio nuevo (Plan Pro / Pro Max).
// Estilo de la web actual: fondo #06090f, texto todo blanco, letra recta,
// dorado solo en el logo, líneas finas y botón blanco con un brillo sutil.
// Hecho con tablas y estilos en línea para que se vea igual en Gmail, Outlook y Apple Mail.

const SITIO = 'https://manfredinvestment.com';
const fmt = n => '$' + Math.round(n).toLocaleString('es-AR');

export function mailBienvenidaSocio({ plan = 'pro', meses = 1, monto, consultas } = {}) {
    const max = plan === 'promax';
    const nombrePlan = max ? 'Pro Max' : 'Plan Pro';
    const periodo = { 1: 'Mensual', 6: 'Semestral', 12: 'Anual' }[meses] || 'Mensual';
    const cada = { 1: 'por mes', 6: 'cada 6 meses', 12: 'por año' }[meses] || 'por mes';
    const warren = consultas || (max ? 100 : 10);

    const F = "'Instrument Sans','Helvetica Neue',Helvetica,Arial,sans-serif";
    const W = '#f4f6fa';
    const LINEA = 'border-top:1px solid #1a2130;';

    const paso = (n, titulo, texto, href) => `
<tr><td style="${LINEA}padding:22px 0;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td width="44" valign="top" style="font:500 13px/22px ${F};color:${W};letter-spacing:.04em;">0${n}</td>
    <td valign="top">
      <a href="${href}" style="text-decoration:none;color:${W};">
        <div style="font:600 16px/22px ${F};color:${W};">${titulo}&nbsp;&nbsp;&rarr;</div>
        <div style="font:400 14px/22px ${F};color:${W};margin-top:4px;">${texto}</div>
      </a>
    </td>
  </tr></table>
</td></tr>`;

    const dato = (k, v) => `
<tr>
  <td style="padding:7px 0;font:400 14px/20px ${F};color:${W};">${k}</td>
  <td align="right" style="padding:7px 0;font:600 14px/20px ${F};color:${W};">${v}</td>
</tr>`;

    return `<!DOCTYPE html>
<html lang="es"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark">
<title>Bienvenido a Manfredi</title>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600&display=swap" rel="stylesheet">
<style>
  body{margin:0;padding:0;background:#06090f;}
  a{color:${W};}
  @media (max-width:600px){ .px{padding-left:26px!important;padding-right:26px!important;} .h1{font-size:28px!important;line-height:34px!important;} }
</style>
</head>
<body style="margin:0;padding:0;background:#06090f;">
<div style="display:none;max-height:0;overflow:hidden;">Tu ${nombrePlan} ya está activo. Estos son los tres primeros pasos.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#06090f" style="background:#06090f;">
<tr><td align="center" style="padding:48px 16px;">

  <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;">

    <!-- logo -->
    <tr><td style="padding:0 4px 28px;">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td valign="middle"><img src="${SITIO}/assets/img/logo-mark-512.png" width="34" height="34" alt="Manfredi" style="display:block;border:0;border-radius:50%;"></td>
        <td valign="middle" style="padding-left:12px;font:600 15px/1 ${F};color:${W};letter-spacing:.01em;">Manfredi Investment</td>
      </tr></table>
    </td></tr>

    <!-- tarjeta -->
    <tr><td bgcolor="#0b0f17" style="background:#0b0f17;border:1px solid #1a2130;border-radius:18px;">

      <!-- brillo de arriba -->
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        <td height="1" style="height:1px;line-height:1px;font-size:0;border-radius:18px 18px 0 0;background:#1a2130;background-image:linear-gradient(90deg,rgba(255,255,255,0) 8%,rgba(255,255,255,.55) 50%,rgba(255,255,255,0) 92%);">&nbsp;</td>
      </tr></table>

      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr><td class="px" style="padding:44px 48px 8px;">
          <div style="font:500 12px/1 ${F};color:${W};letter-spacing:.14em;text-transform:uppercase;">${nombrePlan} &middot; activo</div>
          <h1 class="h1" style="margin:18px 0 0;font:600 32px/38px ${F};color:#ffffff;letter-spacing:-.02em;">Bienvenido a Manfredi.</h1>
          <p style="margin:16px 0 0;font:400 16px/26px ${F};color:${W};">Ya tenés todo abierto. Para arrancar, esto es lo que te recomiendo mirar primero.</p>
        </td></tr>

        <tr><td class="px" style="padding:22px 48px 6px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            ${paso(1, 'Informes', 'Más de 50 empresas analizadas a fondo, con valor justo.', SITIO + '/#informes')}
            ${paso(2, 'Matriz de activos', 'Filtrá y encontrá los activos baratos en segundos.', SITIO + '/#herramientas')}
            ${paso(3, 'Warren IA', `Preguntale lo que quieras. Tenés ${warren} consultas por mes.`, SITIO + '/#inicio')}
          </table>
        </td></tr>

        <!-- botón -->
        <tr><td class="px" style="padding:22px 48px 40px;">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr>
            <td bgcolor="#f4f6fa" style="border-radius:11px;background:#f4f6fa;background-image:linear-gradient(180deg,#ffffff 0%,#e9edf3 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 8px 24px rgba(255,255,255,.06);">
              <a href="${SITIO}" style="display:inline-block;padding:15px 30px;font:600 15px/1 ${F};color:#06090f;text-decoration:none;letter-spacing:.01em;">Entrar a Manfredi</a>
            </td>
          </tr></table>
        </td></tr>
      </table>
    </td></tr>

    <!-- tu plan -->
    <tr><td style="padding:28px 4px 0;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #1a2130;border-bottom:1px solid #1a2130;">
        <tr><td colspan="2" style="padding:18px 0 6px;font:500 12px/1 ${F};color:${W};letter-spacing:.14em;text-transform:uppercase;">Tu plan</td></tr>
        ${dato('Plan', nombrePlan + ' &middot; ' + periodo)}
        ${monto ? dato('Pago', fmt(monto) + ' ' + cada) : ''}
        ${dato('Renovación', 'Automática')}
        <tr><td colspan="2" style="height:12px;line-height:12px;font-size:0;">&nbsp;</td></tr>
      </table>
    </td></tr>

    <!-- firma -->
    <tr><td style="padding:28px 4px 0;font:400 14px/24px ${F};color:${W};">
      Cualquier duda, respondé este mail y te contesto yo.<br>
      <span style="font-weight:600;">Nacho Manfredi</span>
    </td></tr>

    <tr><td style="padding:36px 4px 0;font:400 12px/20px ${F};color:${W};">
      Podés darte de baja cuando quieras desde tu perfil en <a href="${SITIO}" style="color:${W};">manfredinvestment.com</a>.<br>
      Manfredi Investment &middot; Buenos Aires
    </td></tr>

  </table>
</td></tr>
</table>
</body></html>`;
}
