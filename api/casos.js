// Casos prácticos. Se van sumando cada semana y nunca se borran.
// Base: contenido/<app>/casos.json (los iniciales). Nuevos: los añade la administradora desde la app (lista Redis casos:<app>).
const fs = require('fs'), path = require('path');
const { redis, usuario, esPremium, esAdmin, json, appDe } = require('./_lib');

const limpia = (v, n) => String(v || '').trim().slice(0, n);
async function todos(app) {
  const f = path.join(process.cwd(), 'contenido', app, 'casos.json');
  const base = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : [];
  const extra = (await redis('LRANGE', 'casos:' + app, 0, -1) || []).map(x => { try { return JSON.parse(x) } catch { return null } }).filter(Boolean);
  const mapa = new Map();
  for (const c of [...base, ...extra]) mapa.set(c.id, c); // una edición posterior sustituye a la anterior, nunca se elimina
  return [...mapa.values()].sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)) || String(a.id).localeCompare(String(b.id)));
}

module.exports = async (req, res) => {
  try {
    const email = await usuario(req);
    if (!email) return json(res, 401, { error: 'Entra con tu email para ver los casos.' });
    const app = appDe(req);
    if (req.method === 'GET') {
      const lista = await todos(app);
      const prem = await esPremium(email, app);
      // El primer caso es gratis y completo; el resto, solo con el plan premium.
      const casos = lista.map((c, i) => (prem || i === 0) ? { ...c, abierto: true } : { id: c.id, fecha: c.fecha, titulo: c.titulo, tema: c.tema, enunciado: String(c.enunciado || '').slice(0, 220) + '…', abierto: false });
      return json(res, 200, { casos, admin: esAdmin(email) });
    }
    if (req.method === 'POST' || req.method === 'PUT') {
      if (!esAdmin(email)) return json(res, 403, { error: 'Solo la administradora puede añadir casos.' });
      const b = req.body || {};
      const c = {
        id: req.method === 'PUT' && /^[\w-]{3,40}$/.test(b.id || '') ? b.id : 'c' + Date.now().toString(36),
        fecha: /^\d{4}-\d{2}-\d{2}$/.test(b.fecha || '') ? b.fecha : new Date().toISOString().slice(0, 10),
        titulo: limpia(b.titulo, 140), tema: limpia(b.tema, 140), nivel: limpia(b.nivel, 80),
        enunciado: limpia(b.enunciado, 6000), preguntas: (Array.isArray(b.preguntas) ? b.preguntas : String(b.preguntas || '').split('\n')).map(x => limpia(x, 400)).filter(Boolean).slice(0, 12),
        orientaciones: limpia(b.orientaciones, 6000), solucion: limpia(b.solucion, 12000), normativa: limpia(b.normativa, 2000)
      };
      if (!c.titulo || !c.enunciado) return json(res, 400, { error: 'Escribe al menos el título y el enunciado.' });
      await redis('RPUSH', 'casos:' + app, JSON.stringify(c));
      return json(res, 200, { ok: true, caso: c });
    }
    return json(res, 405, { error: 'Método no permitido' });
  } catch (e) { return json(res, 500, { error: e.message }); }
};
