import { pedirAlAnterior, clavesDelAnterior, trasladar, sobrantes } from './traslado';

// Lo llama api/traslado.mjs, que antes comprueba que la sesión sea de JJ Global. Deja de responder cuando el servidor
// propio ya está activo, para que nadie sobrescriba datos nuevos con los del servidor anterior.
const json = (o: unknown, status = 200) => Response.json(o, { status, headers: { 'Cache-Control': 'no-store' } });
export async function POST(req: Request) {
  const pedir = pedirAlAnterior();
  if (process.env.ARRAIGO_SERVIDOR === 'propio' || !pedir) return json({ ok: false, error: 'El traslado no está habilitado.' }, 409);
  const b = (await req.json().catch(() => ({}))) as { op?: string; claves?: unknown };
  const claves = Array.isArray(b.claves) ? b.claves.map(String).slice(0, 40) : [];
  try {
    if (b.op === 'lista') return json({ ok: true, claves: await clavesDelAnterior(pedir) });
    if (b.op === 'copiar' || b.op === 'comparar') return json({ ok: true, resultados: await trasladar(pedir, claves, b.op === 'comparar') });
    if (b.op === 'sobrantes') return json({ ok: true, sobrantes: (await sobrantes(await clavesDelAnterior(pedir), true)).length });
  } catch (e) { return json({ ok: false, error: (e as Error).message }, 502); }
  return json({ ok: false, error: 'Operación no válida.' }, 400);
}
