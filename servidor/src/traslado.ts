import { createHash } from 'node:crypto';
import { listKeysDeep, ponerTalCual, leerTalCual, removeKey } from './store';

// Traslado de los datos de ARRAIGO desde el servidor anterior (Origen) a su almacén propio. Se usa una sola vez.
// Solo lee del servidor anterior: allá no se borra ni se cambia nada, y queda como copia para poder volver.
// Cada registro y cada archivo se copia, se vuelve a leer y se compara por su huella SHA-256.
export const RAICES = ['sys/empresas/', 'sys/arraigo-usuarios/', 'arraigo/db/', 'arraigo-archivos/', 'arraigo-respaldos/', 'arraigo-respaldos-archivos/'];
const enRaiz = (k: unknown): k is string => typeof k === 'string' && RAICES.some((r) => k.startsWith(r)) && !k.split('/').some((x) => x === '..' || x === '.');
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');

type Pedir = (consulta: string) => Promise<Response>;
export function pedirAlAnterior(): Pedir | null {
  const s = process.env.TRASLADO_SECRETO ?? '', base = (process.env.SGD_URL || 'https://sgd.jjglobalsa.com').replace(/\/$/, '');
  return s.length >= 32 ? (q) => fetch(`${base}/api/arraigo/traslado?${q}`, { headers: { 'x-traslado': s }, cache: 'no-store' }) : null;
}

export async function clavesDelAnterior(pedir: Pedir): Promise<string[]> {
  const out: string[] = [];
  for (const r of RAICES) {
    const x = await pedir('op=lista&raiz=' + encodeURIComponent(r));
    if (!x.ok) throw new Error('El servidor anterior no entregó la lista de ' + r + ' (' + x.status + ').');
    out.push(...((await x.json()) as { claves: string[] }).claves.filter(enRaiz));
  }
  return out;
}
async function traer(pedir: Pedir, k: string): Promise<{ datos: Buffer; tipo: string }> {
  const trozos: Buffer[] = []; let total = 1, van = 0, huella = '', tipo = 'application/octet-stream';
  while (van < total) {
    const r = await pedir('op=dato&k=' + encodeURIComponent(k) + '&desde=' + van);
    if (!r.ok) throw new Error('No se pudo leer (' + r.status + ')');
    const b = Buffer.from(await r.arrayBuffer()), h = r.headers.get('x-sha256') ?? '';
    if (huella && h !== huella) throw new Error('Cambió durante la copia; se repite');
    huella = h; total = Number(r.headers.get('x-total')); tipo = r.headers.get('x-tipo') || tipo;
    if (!Number.isFinite(total) || (!b.length && total > 0)) throw new Error('Respuesta incompleta');
    trozos.push(b); van += b.length; if (!total) break;
  }
  const datos = Buffer.concat(trozos);
  if (datos.length !== total || sha(datos) !== huella) throw new Error('La huella no coincide');
  return { datos, tipo };
}
export type Resultado = { clave: string; estado: 'igual' | 'copiado' | 'distinto' | 'error'; detalle?: string };
/** Copia (o solo compara) un grupo de claves. */
export async function trasladar(pedir: Pedir, claves: string[], soloComparar: boolean): Promise<Resultado[]> {
  const cola = claves.filter(enRaiz), out: Resultado[] = [];
  const uno = async () => {
    for (let k = cola.shift(); k; k = cola.shift()) {
      try {
        const { datos, tipo } = await traer(pedir, k), h = sha(datos);
        const hay = await leerTalCual(k);
        if (hay && sha(hay) === h) { out.push({ clave: k, estado: 'igual' }); continue; }
        if (soloComparar) { out.push({ clave: k, estado: 'distinto', detalle: hay ? 'contenido diferente' : 'falta en el servidor propio' }); continue; }
        await ponerTalCual(k, datos, tipo);
        const g = await leerTalCual(k);
        out.push(g && sha(g) === h ? { clave: k, estado: 'copiado' } : { clave: k, estado: 'error', detalle: 'no se pudo confirmar lo guardado' });
      } catch (e) { out.push({ clave: k, estado: 'error', detalle: (e as Error).message }); }
    }
  };
  await Promise.all(Array.from({ length: 6 }, uno));
  return out;
}
/** Registros que están en el almacén propio y ya no existen en el anterior (se eliminaron entre una copia y otra). */
export async function sobrantes(claves: string[], quitar: boolean): Promise<string[]> {
  const hay = new Set(claves), s: string[] = [];
  for (const r of RAICES) for (const k of await listKeysDeep(r)) if (!hay.has(k)) s.push(k);
  if (quitar) for (const k of s) await removeKey(k);
  return s;
}
