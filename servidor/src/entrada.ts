import * as archivo from './ruta-archivo';
import * as db from './ruta-db';
import * as mapas from './ruta-mapas';
import * as respaldo from './ruta-respaldo';
import * as sesion from './ruta-sesion';
import * as traslado from './ruta-traslado';
import * as usuarios from './ruta-usuarios';
import { almacenPropio } from './store';

// Entrada única del servidor propio de ARRAIGO. Las rutas conservan los nombres del servidor anterior.
type Ruta = Partial<Record<'GET' | 'POST', (r: Request) => Promise<Response>>>;
const RUTAS: Record<string, Ruta> = { archivo, db, mapas, respaldo, sesion, traslado, usuarios };
const json = (o: unknown, status: number) => Response.json(o, { status, headers: { 'Cache-Control': 'no-store' } });

export async function atender(req: Request): Promise<Response> {
  // En Vercel sin almacén conectado los datos se perderían al reiniciar: se rechaza en vez de guardar en falso
  if (process.env.VERCEL && !almacenPropio) return json({ ok: false, code: 'unavailable', error: 'El almacén propio de ARRAIGO no está conectado.' }, 503);
  const r = RUTAS[new URL(req.url).pathname.replace(/^\/api\/arraigo\//, '')]?.[req.method as 'GET' | 'POST'];
  if (!r) return json({ ok: false, error: 'No encontrado.' }, 404);
  try { return await r(req); } catch (e) {
    console.error('[arraigo-servidor]', (e as Error).message);
    return json({ ok: false, code: 'unavailable', error: 'El servidor de ARRAIGO no pudo completar la operación.' }, 500);
  }
}
