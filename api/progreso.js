// Guarda y devuelve el progreso de cada persona (temas, tarjetas, rachas, medallas).
const { usuario, redis, json, appDe } = require('./_lib');

module.exports = async (req, res) => {
  try {
    const email = await usuario(req);
    if (!email) return json(res, 401, { error: 'Sesión caducada' });
    if (req.method === 'GET') {
      const raw = await redis('GET', 'prog:' + appDe(req) + ':' + email);
      return json(res, 200, raw ? JSON.parse(raw) : { t: 0, data: null });
    }
    if (req.method === 'PUT') {
      const b = req.body || {};
      const txt = JSON.stringify({ t: Number(b.t) || Date.now(), data: b.data });
      if (txt.length > 900000) return json(res, 413, { error: 'Tus datos ocupan demasiado. Borra algún texto largo.' });
      await redis('SET', 'prog:' + appDe(req) + ':' + email, txt);
      return json(res, 200, { ok: true });
    }
    return json(res, 405, { error: 'Método no permitido' });
  } catch (e) { return json(res, 500, { error: e.message }); }
};
