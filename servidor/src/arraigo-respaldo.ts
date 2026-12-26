import { listKeysDeep, readJSON, writeJSON, removeKey, listKeys } from './store';

// Respaldo semanal de la base de ARRAIGO (todos los estudios: facturas por mes, perfil, factores, producción, bitácora).
// Corre cada lunes a las 12:00 a. m. de Honduras (vercel.json, lunes 06:00 UTC) en segundo plano: copia cada documento de
//   arraigo/db/<col>/<id>.json  →  arraigo-respaldos/<AAAA-MM-DD>/<col>/<id>.json
// Se conservan 90 días. Los originales de las facturas (fotos y PDF) no se copian: no cambian una vez guardados y
// cada uno lleva su sello. Restaurar un documento primero respalda el estado actual, para poder deshacerlo.
const ORIGEN = 'arraigo/db/';
const DESTINO = 'arraigo-respaldos/';
export const DIAS_RESPALDO = 90;
export const fechaValida = (f: string) => /^\d{4}-\d{2}-\d{2}(-[a-z0-9-]{1,40})?$/.test(f);

/** Fecha de Honduras (UTC−6) para nombrar el respaldo. */
export function fechaHonduras(d = new Date()): string {
  return new Date(d.getTime() - 6 * 3600_000).toISOString().slice(0, 10);
}

const pausa = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** Repite una operación del almacén cuando este responde que hay demasiadas solicitudes (429); otro error se entrega tal cual. */
export async function conReintento<T>(fn: () => Promise<T>, esperas = [5000, 15_000, 40_000]): Promise<T> {
  for (let i = 0; ; i++) {
    try { return await fn(); } catch (e) {
      const limite = /\b429\b|too many requests|rate limit/i.test(e instanceof Error ? e.message : String(e));
      if (!limite || i >= esperas.length) throw e;
      await pausa(esperas[i]);
    }
  }
}

export async function respaldarArraigo(fecha = fechaHonduras()): Promise<{ fecha: string; documentos: number; borrados: number }> {
  if (!fechaValida(fecha)) throw new Error('Fecha no válida');
  const claves = (await conReintento(() => listKeysDeep(ORIGEN))).filter((k) => k.endsWith('.json'));
  let n = 0;
  for (const k of claves) {
    const d = await conReintento(() => readJSON<unknown>(k));
    if (d == null) continue;
    await conReintento(() => writeJSON(DESTINO + fecha + '/' + k.slice(ORIGEN.length), d));
    n++;
  }
  await conReintento(() => writeJSON(DESTINO + fecha + '/_resumen.json', { fecha, documentos: n, hecho: new Date().toISOString() }));
  // Respaldos de más de 90 días
  const limite = fechaHonduras(new Date(Date.now() - DIAS_RESPALDO * 86400_000));
  let borrados = 0;
  for (const f of await fechasRespaldo()) {
    if (f.slice(0, 10) >= limite) continue;
    for (const k of await listKeysDeep(DESTINO + f + '/')) { await removeKey(k); borrados++; }
  }
  return { fecha, documentos: n, borrados };
}

export async function fechasRespaldo(): Promise<string[]> {
  const ks = await listKeysDeep(DESTINO);
  const fs = new Set<string>();
  for (const k of ks) { const f = k.slice(DESTINO.length).split('/')[0]; if (fechaValida(f)) fs.add(f); }
  return [...fs].sort().reverse();
}

/** Restaura un documento (y sus meses, si es el de facturas) tal como estaba en la fecha indicada. */
export async function restaurarDoc(fecha: string, col: string, id: string): Promise<{ restaurados: number }> {
  if (!fechaValida(fecha) || !/^[A-Za-z0-9_.-]{1,160}$/.test(col) || !/^[A-Za-z0-9_.-]{1,160}$/.test(id)) throw new Error('Datos no válidos');
  const base = `${DESTINO}${fecha}/${col}/`;
  const del = (await listKeys(base)).filter((k) => { const n = k.slice(base.length); return n === id + '.json' || n.startsWith(id + '__'); });
  if (!del.length) throw new Error('Ese documento no está en el respaldo de esa fecha');
  // Antes de restaurar, se respalda lo que hay hoy
  const antes = `${fechaHonduras()}-antes-de-restaurar-${Date.now().toString(36)}`;
  const actual = (await listKeys(`${ORIGEN}${col}/`)).filter((k) => { const n = k.slice(`${ORIGEN}${col}/`.length); return n === id + '.json' || n.startsWith(id + '__'); });
  for (const k of actual) { const d = await readJSON<unknown>(k); if (d != null) await writeJSON(`${DESTINO}${antes}/${k.slice(ORIGEN.length)}`, d); }
  let n = 0;
  for (const k of del) { const d = await readJSON<unknown>(k); if (d == null) continue; await writeJSON(`${ORIGEN}${col}/${k.slice(base.length)}`, d); n++; }
  return { restaurados: n };
}
