// Puente para los originales de las facturas (foto o PDF): el navegador no ve el token, viaja en la cookie HttpOnly
// y este servidor lo pasa a la plataforma de gestión (SGD), que decide los permisos y guarda el archivo.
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
  try { const h = new URL(o).host; return h === req.headers.get('host') || h === req.headers.get('x-forwarded-host') || h === new URL(process.env.SGD_URL || 'https://sgd.jjglobalsa.com').host; } catch { return false; }
}
export async function POST(req) {
  if (!mismoOrigen(req)) return json({ ok: false, error: 'Origen no permitido.' }, 403);
  const token = leerCookie(req, COOKIE);
  if (!token) return json({ ok: false, code: 'unauthenticated', error: 'Inicie sesión de nuevo.' }, 401);
  const q = new URL(req.url).searchParams.get('op'); const op = q === 'subir' || q === 'parte' ? q : '';
  const cuerpo = await req.arrayBuffer();
  if (cuerpo.byteLength > 4_200_000) return json({ ok: false, error: 'El archivo pasa de 4 MB.' }, 413);
  const h = { authorization: 'Bearer ' + token, 'content-type': req.headers.get('content-type') || 'application/octet-stream' };
  const meta = req.headers.get('x-arraigo-meta'); if (meta) h['x-arraigo-meta'] = meta.slice(0, 4000);
  try {
    const r = await fetch(SGD + '/api/arraigo/archivo' + (op ? '?op=' + op : ''), { method: 'POST', headers: h, body: cuerpo, cache: 'no-store' });
    const hs = { 'content-type': r.headers.get('content-type') || 'application/json', 'cache-control': 'private, no-store' };
    for (const k of ['x-partes', 'x-parte', 'x-tipo']) { const v = r.headers.get(k); if (v) hs[k] = v; }
    return new Response(await r.arrayBuffer(), { status: r.status, headers: hs });
  } catch {
    return json({ ok: false, code: 'unavailable', error: 'Almacén central no disponible.' }, 502);
  }
}
export async function GET() { return json({ ok: true, servicio: 'originales de facturas ARRAIGO' }); }
