// Landing de descarga: guarda nombre + email + app elegida y envía un email bonito con el botón de descarga.
const { redis, emailOk, limpiaEmail, json } = require('./_lib');

const APPS = {
  infantil: { nombre: 'Mi plaza · Infantil', sub: 'Oposiciones de Educación Infantil · Andalucía', ruta: '/infantil/', color: '#d9668a', fondo: '#fbe3ea' },
  primaria: { nombre: 'Mi plaza · Primaria', sub: 'Oposiciones de Educación Primaria · Andalucía', ruta: '/primaria/', color: '#4f8fc0', fondo: '#e3f2fb' }
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function correo(nombre, lista, base) {
  const botones = lista.map(k => {
    const a = APPS[k];
    return `<tr><td style="padding:8px 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${a.fondo};border-radius:18px"><tr><td style="padding:18px 20px">
<p style="margin:0;font-size:19px;font-weight:800;color:#4a3540">${a.nombre}</p>
<p style="margin:2px 0 14px;font-size:14px;color:#7d5a68">${a.sub}</p>
<a href="${base}${a.ruta}?utm_source=landing&amp;utm_medium=email" style="display:inline-block;background:${a.color};color:#ffffff;text-decoration:none;font-weight:800;font-size:17px;padding:14px 26px;border-radius:14px">Descargar la app →</a>
</td></tr></table></td></tr>`;
  }).join('');
  return `<!DOCTYPE html><html lang="es"><body style="margin:0;background:#fbf5ec;font-family:'Nunito','SF Pro Rounded',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#4a3540">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fbf5ec"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fffdf9;border-radius:24px;overflow:hidden;border:1px solid #efe3d8">
<tr><td style="height:8px;background:linear-gradient(90deg,#f4a7b9,#f8b99a,#f6d77f,#9fd8bd,#a9d4ee,#c9b6ec);background-color:#f6d77f;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td align="center" style="padding:26px 24px 4px"><img src="${base}/fawkis-mail.png" width="110" height="110" alt="Fawkis, la mascota" style="display:block;border:0"></td></tr>
<tr><td style="padding:6px 28px 0;text-align:center">
<h1 style="margin:0;font-size:28px;line-height:1.15"><span style="color:#d9668a">¡Ho</span><span style="color:#e8925f">la</span>, <span style="color:#4f9f78">${esc(nombre)}</span><span style="color:#4f8fc0">!</span></h1>
<p style="font-size:16px;line-height:1.55;margin:12px 0 4px">Soy Fawkis y te acompaño en tu camino a la plaza. Aquí tienes tu enlace para instalar la app:</p>
</td></tr>
<tr><td style="padding:12px 24px 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff4d6;border:2px solid #f6d77f;border-radius:16px"><tr><td style="padding:16px 18px;font-size:16px;line-height:1.55;color:#4a3540">
<p style="margin:0 0 8px;font-size:17px"><b>⚠️ Importante para tenerla como una app</b></p>
<p style="margin:0 0 8px">Abre el enlace en <b>Safari</b> (iPhone) o en <b>Chrome</b> (Android), <b>no dentro del correo</b>.</p>
<p style="margin:0">👉 Si al pulsar el botón se abre dentro del correo, <b>mantén pulsado el botón</b> y elige «Abrir en Safari» o «Abrir en el navegador». Después pulsa <b>«Añadir a pantalla de inicio»</b> (los pasos están más abajo).</p>
</td></tr></table>
</td></tr>
<tr><td style="padding:10px 24px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${botones}</table></td></tr>
<tr><td style="padding:4px 28px 8px;font-size:15px;line-height:1.55">
<p style="margin:0 0 8px"><b>Cómo instalarla en el móvil (desde Safari o Chrome):</b></p>
<p style="margin:0 0 4px">📱 <b>iPhone (Safari):</b> pulsa Compartir ⬆️ y luego «Añadir a pantalla de inicio».</p>
<p style="margin:0 0 4px">🤖 <b>Android (Chrome):</b> pulsa los tres puntos ⋮ y luego «Instalar aplicación».</p>
<p style="margin:10px 0 0">Entra con este mismo email. <b>El tema 1 es gratis y completo</b>: resumen, esquema, tarjetas, tests y juegos.</p>
</td></tr>
<tr><td style="padding:16px 28px 26px;text-align:center;font-size:14px;color:#8a7480">
<p style="margin:0 0 6px">«Todo lo puedo en Cristo que me fortalece» (Flp 4,13)</p>
<p style="margin:0">Con cariño, La Profe Escarlata 🍎</p>
</td></tr></table>
<p style="font-size:12px;color:#8a7480;max-width:520px;margin:14px auto 0">Recibes este email porque lo has pedido en ${esc(base.replace(/^https?:\/\//, ''))}. Si no has sido tú, ignóralo. <a href="${base}/privacidad.html" style="color:#8a7480">Privacidad</a></p>
</td></tr></table></body></html>`;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return json(res, 405, { error: 'Método no permitido' });
  try {
    const b = req.body || {};
    if (b.web) return json(res, 200, { ok: true }); // trampa para robots
    const nombre = String(b.nombre || '').trim().slice(0, 60);
    const email = limpiaEmail(b.email);
    const app = String(b.app || '');
    const lista = app === 'ambas' ? ['infantil', 'primaria'] : APPS[app] ? [app] : null;
    if (!nombre) return json(res, 400, { error: 'Escribe tu nombre.' });
    if (!emailOk(email)) return json(res, 400, { error: 'Escribe un email válido.' });
    if (!lista) return json(res, 400, { error: 'Elige una app.' });
    if (!b.acepto) return json(res, 400, { error: 'Necesitamos que aceptes la política de privacidad.' });

    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
    const n1 = await redis('INCR', 'rl:reg:' + email); if (n1 === 1) await redis('EXPIRE', 'rl:reg:' + email, 3600);
    const n2 = await redis('INCR', 'rl:regip:' + ip); if (n2 === 1) await redis('EXPIRE', 'rl:regip:' + ip, 3600);
    if (n1 > 3 || n2 > 20) return json(res, 429, { error: 'Ya te hemos enviado el email. Mira en tu bandeja (y en spam).' });

    const fecha = new Date().toISOString();
    for (const k of lista) await redis('HSET', 'registro:' + k, email, JSON.stringify({ nombre, fecha, origen: b.origen || 'landing' }));

    const key = process.env.RESEND_API_KEY;
    if (!key) return json(res, 500, { error: 'El envío de emails aún no está configurado.' });
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    const base = process.env.APP_URL || ('https://' + host);
    const from = process.env.MAIL_FROM || 'La Profe Escarlata <hola@laprofeescarlata.es>';
    const titulo = lista.length > 1 ? 'Tus apps Mi plaza (Infantil y Primaria)' : 'Tu app ' + APPS[lista[0]].nombre;
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [email], subject: '🎁 ' + nombre + ', aquí tienes ' + titulo.charAt(0).toLowerCase() + titulo.slice(1), html: correo(nombre, lista, base) })
    });
    if (!r.ok) return json(res, 502, { error: 'No hemos podido enviar el email. Inténtalo de nuevo en un momento.' });
    return json(res, 200, { ok: true, enlaces: lista.map(k => base + APPS[k].ruta) });
  } catch (e) { return json(res, 500, { error: e.message }); }
};
