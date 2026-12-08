// Quién soy, qué plan tengo y si puedo regalar accesos.
const { usuario, esPremium, regalo, esAdmin, appDe, redis, json } = require('./_lib');
const GRATIS = require('./_gratis');

module.exports = async (req, res) => {
  try {
    const email = await usuario(req);
    if (!email) return json(res, 401, { error: 'Sesión caducada' });
    const app = appDe(req);
    if (req.query && req.query.refrescar) await redis('DEL', 'prem:' + app + ':' + email);
    const premium = await esPremium(email, app);
    const r = await regalo(email, app);
    return json(res, 200, { email, app, premium, regalo: r, admin: esAdmin(email), gratis: GRATIS });
  } catch (e) { return json(res, 500, { error: e.message }); }
};
