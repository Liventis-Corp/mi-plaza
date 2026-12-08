// Paso 1 del alta o del acceso: envía un código de 6 cifras al email.
const { redis, secreto, emailOk, limpiaEmail, json, crypto } = require('./_lib');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return json(res, 405, { error: 'Método no permitido' });
  try {
    const email = limpiaEmail(req.body && req.body.email);
    if (!emailOk(email)) return json(res, 400, { error: 'Escribe un email válido.' });
    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
    const n1 = await redis('INCR', 'rl:e:' + email); if (n1 === 1) await redis('EXPIRE', 'rl:e:' + email, 3600);
    const n2 = await redis('INCR', 'rl:i:' + ip); if (n2 === 1) await redis('EXPIRE', 'rl:i:' + ip, 3600);
    if (n1 > 5 || n2 > 30) return json(res, 429, { error: 'Has pedido muchos códigos. Espera un rato y vuelve a intentarlo.' });

    const codigo = String(crypto.randomInt(0, 1e6)).padStart(6, '0');
    const h = crypto.createHash('sha256').update(codigo + (await secreto())).digest('hex');
    await redis('SET', 'cod:' + email, JSON.stringify({ h, n: 0 }), 'EX', 900);

    const key = process.env.RESEND_API_KEY;
    if (!key) return json(res, 500, { error: 'El envío de emails aún no está configurado.' });
    const from = process.env.MAIL_FROM || 'La Profe Escarlata <hola@laprofeescarlata.es>';
    const html = `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto;padding:24px;background:#fbf5ec;border-radius:16px;color:#4a3540">
<h2 style="color:#b4566e;margin:0 0 8px">Mi plaza · La Profe Escarlata</h2>
<p>Tu código para entrar en la app es:</p>
<p style="font-size:34px;font-weight:800;letter-spacing:6px;color:#3f7183;margin:8px 0">${codigo}</p>
<p>Caduca en 15 minutos. Si no lo has pedido tú, ignora este mensaje.</p>
<p style="color:#8a7480;font-size:13px">Fawkis y La Profe Escarlata te acompañan en tu camino a la plaza.</p></div>`;
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [email], subject: 'Tu código para Mi plaza: ' + codigo, html })
    });
    if (!r.ok) return json(res, 502, { error: 'No hemos podido enviar el email. Inténtalo de nuevo en un momento.' });
    return json(res, 200, { ok: true });
  } catch (e) { return json(res, 500, { error: e.message }); }
};
