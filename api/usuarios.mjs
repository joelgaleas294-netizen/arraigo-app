// Puente para administrar los usuarios propios de ARRAIGO (independientes de Origen); el directorio vive en el SGD.
// El navegador no ve el token: viaja en la cookie HttpOnly y este servidor lo pasa al SGD, que decide los permisos.
const SGD = (process.env.SGD_URL || 'https://sgd.jjglobalsa.com').replace(/\/$/, '');
const COOKIE = 'arraigo_sesion';
const json = (o, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

function leerCookie(req, nombre) {
  const c = req.headers.get('cookie') || '';
  const m = c.split(/;\s*/).find((x) => x.startsWith(nombre + '='));
  return m ? decodeURIComponent(m.slice(nombre.length + 1)) : '';
}
function mismoOrigen(req) {
  const o = req.headers.get('origin');
  if (!o) return true;
  // También se acepta Origen: ARRAIGO se sirve dentro de sgd.jjglobalsa.com/arraigo-app (mismo sitio de JJ Global)
  try { const h = new URL(o).host; return h === req.headers.get('host') || h === req.headers.get('x-forwarded-host') || h === new URL(process.env.SGD_URL || 'https://sgd.jjglobalsa.com').host; } catch { return false; }
}

export async function POST(req) {
  if (!mismoOrigen(req)) return json({ ok: false, error: 'Origen no permitido.' }, 403);
  const token = leerCookie(req, COOKIE);
  if (!token) return json({ ok: false, code: 'unauthenticated', error: 'Inicie sesión de nuevo.' }, 401);
  const cuerpo = await req.text();
  if (cuerpo.length > 20_000) return json({ ok: false, error: 'Solicitud demasiado grande.' }, 413);
  try {
    const r = await fetch(SGD + '/api/arraigo/usuarios', {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token }, body: cuerpo, cache: 'no-store',
    });
    return new Response(await r.text(), { status: r.status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  } catch {
    return json({ ok: false, code: 'unavailable', error: 'Servicio de usuarios no disponible.' }, 502);
  }
}

export async function GET() {
  return json({ ok: true, servicio: 'usuarios de ARRAIGO' });
}
