// A qué servidor llama ARRAIGO. Con ARRAIGO_SERVIDOR=propio usa el suyo (api/_servidor.mjs, construido desde servidor/);
// sin esa variable sigue usando el de Origen, como hasta ahora. Para volver atrás basta con quitar la variable.
const SGD = (process.env.SGD_URL || 'https://sgd.jjglobalsa.com').replace(/\/$/, '');
export const propio = () => process.env.ARRAIGO_SERVIDOR === 'propio';
export async function llamar(ruta, init = {}) {
  if (!propio()) return fetch(SGD + ruta, init);
  return directo(ruta, init);
}
/** Llama siempre al servidor propio, aunque todavía no esté activo (respaldo y traslado). */
export async function directo(ruta, init = {}) {
  const { cache: _c, ...i } = init;
  const { atender } = await import('./_servidor.mjs');
  return atender(new Request('http://arraigo.local' + ruta, i));
}
/** Mismo sitio. Mientras ARRAIGO se sirve dentro de Origen también se acepta ese dominio; con servidor propio, solo el suyo. */
export function mismoSitio(req) {
  const o = req.headers.get('origin');
  if (!o) return true;
  try { const h = new URL(o).host; return h === req.headers.get('host') || h === req.headers.get('x-forwarded-host') || (!propio() && h === new URL(SGD).host); } catch { return false; }
}
