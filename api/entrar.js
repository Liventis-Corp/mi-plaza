// Paso 2: comprueba el código y devuelve la sesión (válida 90 días).
const { redis, secreto, firma, emailOk, limpiaEmail, json, crypto } = require('./_lib');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return json(res, 405, { error: 'Método no permitido' });
  try {
    const email = limpiaEmail(req.body && req.body.email);
    const codigo = String((req.body && req.body.codigo) || '').replace(/\D/g, '');
    if (!emailOk(email) || codigo.length !== 6) return json(res, 400, { error: 'Revisa el email y el código de 6 cifras.' });
    const raw = await redis('GET', 'cod:' + email);
    if (!raw) return json(res, 400, { error: 'El código ha caducado. Pide uno nuevo.' });
    const d = JSON.parse(raw);
    if (d.n >= 5) { await redis('DEL', 'cod:' + email); return json(res, 429, { error: 'Demasiados intentos. Pide un código nuevo.' }); }
    const h = crypto.createHash('sha256').update(codigo + (await secreto())).digest('hex');
    if (h !== d.h) { d.n++; await redis('SET', 'cod:' + email, JSON.stringify(d), 'KEEPTTL'); return json(res, 400, { error: 'El código no es correcto.' }); }
    await redis('DEL', 'cod:' + email);
    const nuevo = await redis('SADD', 'usuarios', email);
    if (nuevo) await redis('HSET', 'alta', email, new Date().toISOString());
    return json(res, 200, { token: await firma(email), email });
  } catch (e) { return json(res, 500, { error: e.message }); }
};
