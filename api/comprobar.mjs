// Comprueba la sesión con el servidor propio. La usa middleware.js, que corre en un entorno sin acceso al almacén.
import { propio, directo } from './_destino.mjs';
export async function GET(req) {
  if (!propio()) return new Response(null, { status: 404 });
  const r = await directo('/api/arraigo/sesion', { headers: { authorization: req.headers.get('authorization') || '' } });
  return new Response(null, { status: r.status, headers: { 'cache-control': 'no-store' } });
}
