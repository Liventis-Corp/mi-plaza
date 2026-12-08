// Utilidades compartidas · Mi plaza (La Profe Escarlata)
const crypto = require('crypto');

const R_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const R_TOK = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

async function redis(...cmd) {
  if (!R_URL || !R_TOK) throw new Error('Falta conectar la base de datos (Upstash Redis).');
  const r = await fetch(R_URL, { method: 'POST', headers: { Authorization: 'Bearer ' + R_TOK, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}

// Clave de firma: se genera sola la primera vez y se guarda en la base de datos.
let _sec;
async function secreto() {
  if (_sec) return _sec;
  let s = await redis('GET', 'cfg:secreto');
  if (!s) {
    const nuevo = crypto.randomBytes(32).toString('hex');
    await redis('SET', 'cfg:secreto', nuevo, 'NX');
    s = await redis('GET', 'cfg:secreto');
  }
  return (_sec = s);
}

const b64 = b => Buffer.from(b).toString('base64url');
async function firma(email, dias = 90) {
  const p = b64(JSON.stringify({ e: email, x: Date.now() + dias * 864e5 }));
  const h = crypto.createHmac('sha256', await secreto()).update(p).digest('base64url');
  return p + '.' + h;
}
async function usuario(req) {
  const a = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const [p, h] = a.split('.');
  if (!p || !h) return null;
  const ok = crypto.createHmac('sha256', await secreto()).update(p).digest('base64url');
  if (ok.length !== h.length || !crypto.timingSafeEqual(Buffer.from(ok), Buffer.from(h))) return null;
  try { const d = JSON.parse(Buffer.from(p, 'base64url').toString()); return d.x > Date.now() ? d.e : null; } catch { return null; }
}

const emailOk = e => typeof e === 'string' && e.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
const limpiaEmail = e => String(e || '').trim().toLowerCase();

function json(res, code, data) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.status(code).send(JSON.stringify(data));
}

// Cada app tiene su producto de Stripe y su espacio de datos
const PRODUCTOS = {
  infantil: process.env.STRIPE_PRODUCTO_INFANTIL || 'prod_VlwJZDvwRpeQe1',
  primaria: process.env.STRIPE_PRODUCTO_PRIMARIA || 'prod_Vlwo9o2ViCO7NH'
};
const appDe = req => (String(req.headers['x-app'] || (req.query && req.query.app) || 'infantil') === 'primaria' ? 'primaria' : 'infantil');
// Administradoras: pueden regalar acceso. Se pueden cambiar en Vercel con ADMINS (emails separados por comas).
const ADMINS = (process.env.ADMINS || 'info@liventiscorp.com,aranza@desentierratutalento.com,aranzazu.rodriguez.psicoedu@gmail.com').toLowerCase().split(',').map(x => x.trim()).filter(Boolean);
const esAdmin = email => ADMINS.includes(email);

// Regalo: acceso premium sin pagar. Valor = fecha de caducidad en ms, o 0 si es para siempre.
async function regalo(email, app) {
  const v = await redis('HGET', 'regalo:' + app, email);
  if (v === null) return null;
  const hasta = Number(v);
  if (hasta && hasta < Date.now()) return null;
  return { hasta };
}

async function esPremium(email, app = 'infantil') {
  if (esAdmin(email)) return true;
  if (await regalo(email, app)) return true;
  const PRODUCTO = PRODUCTOS[app];
  const cache = await redis('GET', 'prem:' + app + ':' + email);
  if (cache !== null) return cache === '1';
  const key = process.env.STRIPE_KEY;
  if (!key) return false;
  const u = 'https://api.stripe.com/v1/customers?limit=10&email=' + encodeURIComponent(email) + '&expand[]=data.subscriptions';
  const r = await fetch(u, { headers: { Authorization: 'Bearer ' + key } });
  const j = await r.json();
  let si = false;
  for (const c of j.data || []) for (const s of (c.subscriptions && c.subscriptions.data) || []) {
    if (['active', 'trialing', 'past_due'].includes(s.status) && s.items.data.some(i => i.price.product === PRODUCTO)) si = true;
  }
  await redis('SET', 'prem:' + app + ':' + email, si ? '1' : '0', 'EX', si ? 3600 : 120);
  return si;
}

module.exports = { redis, secreto, firma, usuario, emailOk, limpiaEmail, json, esPremium, regalo, esAdmin, appDe, crypto };
