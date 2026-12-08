// Regalar acceso premium (solo administradoras). Quien recibe un regalo no puede regalar.
const { usuario, esAdmin, appDe, redis, json, emailOk, limpiaEmail } = require('./_lib');
const DUR = { '1m': 31, '3m': 92, '6m': 183, '1a': 366, 'siempre': 0 };

module.exports = async (req, res) => {
  try {
    const yo = await usuario(req);
    if (!yo) return json(res, 401, { error: 'Sesión caducada' });
    if (!esAdmin(yo)) return json(res, 403, { error: 'Solo la administradora puede regalar accesos.' });
    const app = appDe(req), clave = 'regalo:' + app;
    if (req.method === 'GET') {
      const raw = await redis('HGETALL', clave) || [];
      const lista = [];
      for (let i = 0; i < raw.length; i += 2) lista.push({ email: raw[i], hasta: Number(raw[i + 1]) });
      return json(res, 200, { lista: lista.sort((a, b) => a.email.localeCompare(b.email)) });
    }
    const email = limpiaEmail(req.body && req.body.email);
    if (!emailOk(email)) return json(res, 400, { error: 'Escribe un email válido.' });
    if (req.method === 'POST') {
      const d = req.body.duracion;
      if (!(d in DUR)) return json(res, 400, { error: 'Duración no válida.' });
      const hasta = DUR[d] ? Date.now() + DUR[d] * 864e5 : 0;
      await redis('HSET', clave, email, String(hasta));
      await redis('DEL', 'prem:' + app + ':' + email);
      return json(res, 200, { ok: true, email, hasta });
    }
    if (req.method === 'DELETE') {
      await redis('HDEL', clave, email);
      await redis('DEL', 'prem:' + app + ':' + email);
      return json(res, 200, { ok: true });
    }
    return json(res, 405, { error: 'Método no permitido' });
  } catch (e) { return json(res, 500, { error: e.message }); }
};
