// Imagen satelital de Google para el mapa interactivo de biomasa (10/12/2026). Pasa el token de la sesión de ARRAIGO
// (cookie HttpOnly) a la plataforma de gestión, que entrega la sesión de teselas solo a cuentas válidas de ARRAIGO.
const SGD = (process.env.SGD_URL || 'https://sgd.jjglobalsa.com').replace(/\/$/, '');
const COOKIE = 'arraigo_sesion';
const json = (o, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'private, no-store' } });
function leerCookie(req, nombre) {
  const c = req.headers.get('cookie') || '';
  const m = c.split(/;\s*/).find((x) => x.startsWith(nombre + '='));
  return m ? decodeURIComponent(m.slice(nombre.length + 1)) : '';
}
export async function GET(req) {
  const token = leerCookie(req, COOKIE);
  if (!token) return json({ disponible: false }, 401);
  try {
    const r = await fetch(SGD + '/api/arraigo/mapas', { headers: { authorization: 'Bearer ' + token }, cache: 'no-store' });
    return new Response(await r.text(), { status: r.status, headers: { 'content-type': 'application/json', 'cache-control': 'private, no-store' } });
  } catch {
    return json({ disponible: false }, 502);
  }
}
