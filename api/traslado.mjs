// Traslado de los datos desde Origen al almacén propio de ARRAIGO: solo JJ Global, y solo antes de activar el servidor propio.
import { llamar, directo, propio, mismoSitio } from './_destino.mjs';
export const maxDuration = 300;
const json = (o, status = 200) => Response.json(o, { status, headers: { 'cache-control': 'no-store' } });
const habilitado = () => !propio() && (process.env.TRASLADO_SECRETO || '').length >= 32;
async function esJJ(req) {
  const m = /(?:^|;\s*)arraigo_sesion=([^;]+)/.exec(req.headers.get('cookie') || '');
  if (!m) return false;
  try { const r = await llamar('/api/arraigo/sesion', { headers: { authorization: 'Bearer ' + decodeURIComponent(m[1]) }, cache: 'no-store' }); return r.ok && (await r.json()).rol === 'jj'; } catch { return false; }
}
export async function GET(req) { return json({ habilitado: habilitado() && (await esJJ(req)) }); }
export async function POST(req) {
  if (!mismoSitio(req)) return json({ ok: false, error: 'Origen no permitido.' }, 403);
  if (!habilitado()) return json({ ok: false, error: 'El traslado no está habilitado.' }, 409);
  if (!(await esJJ(req))) return json({ ok: false, error: 'Solo JJ Global traslada los datos.' }, 403);
  return directo('/api/arraigo/traslado', { method: 'POST', headers: { 'content-type': 'application/json' }, body: await req.text() });
}
