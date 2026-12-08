// Entrega el contenido de un tema (resumen, esquema, tarjetas y test). El tema 1 es gratis.
const fs = require('fs'), path = require('path');
const { usuario, esPremium, json, appDe } = require('./_lib');
const GRATIS = require('./_gratis');

module.exports = async (req, res) => {
  try {
    const id = String((req.query && req.query.id) || '');
    if (!/^(tema-\d{2}|basico)$/.test(id)) return json(res, 400, { error: 'Contenido no válido' });
    const email = await usuario(req);
    if (!email) return json(res, 401, { error: 'Entra con tu email para ver el contenido.' });
    const app = appDe(req);
    if (!GRATIS.includes(id) && !(await esPremium(email, app))) return json(res, 402, { error: 'premium' });
    const f = path.join(process.cwd(), 'contenido', app, id + '.json');
    if (!fs.existsSync(f)) return json(res, 404, { error: 'pronto' });
    return json(res, 200, JSON.parse(fs.readFileSync(f, 'utf8')));
  } catch (e) { return json(res, 500, { error: e.message }); }
};
