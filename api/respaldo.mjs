// Respaldo semanal de ARRAIGO en su propio almacén (vercel.json). Sin efecto mientras los datos sigan en Origen,
// que hace su propio respaldo.
import { propio, directo } from './_destino.mjs';
export const maxDuration = 300;
export async function GET(req) {
  if (!propio()) return Response.json({ ok: true, omitido: 'Los datos todavía están en Origen.' });
  return directo('/api/arraigo/respaldo', { headers: { authorization: req.headers.get('authorization') || '' } });
}
