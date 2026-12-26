import { promises as fs } from 'fs';
import path from 'path';
import { put, get, list, del } from '@vercel/blob';
import { nombrePeligroso, contenidoEjecutable, MENSAJE_PELIGROSO } from './archivos-seguros';

// Almacén propio de ARRAIGO (registros JSON y archivos), separado del de Origen.
// Producción: Vercel Blob privado (BLOB_READ_WRITE_TOKEN). Desarrollo: carpeta local .data/
const useBlob = !!process.env.BLOB_READ_WRITE_TOKEN;
const LOCAL = process.env.ARRAIGO_DATOS || path.join(process.cwd(), '.data');

async function streamToBuffer(stream: ReadableStream<Uint8Array>): Promise<Buffer> {
  const chunks: Uint8Array[] = [];
  const reader = stream.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) chunks.push(value);
  }
  return Buffer.concat(chunks);
}


/** Clave de almacenamiento válida: sin segmentos «.» o «..» (tampoco con barra invertida), sin barra inicial ni carácter nulo.
 *  Evita que una ruta armada con datos del navegador se salga de la carpeta de su empresa (el almacén resuelve «..»). */
export function claveSegura(key: string): string {
  const k = String(key ?? '');
  if (!k || k.startsWith('/') || k.includes('\u0000') || k.split(/[/\\]/).some((x) => x === '..' || x === '.')) throw new Error('Ruta de almacenamiento no válida.');
  return k;
}
const prefijoSeguro = (p: string) => (p ? claveSegura(p) : p);

export async function readJSON<T>(key: string): Promise<T | null> {
  claveSegura(key);
  if (useBlob) {
    const res = await get(key, { access: 'private', useCache: false });
    if (!res || res.statusCode !== 200) return null;
    return JSON.parse((await streamToBuffer(res.stream)).toString('utf8')) as T;
  }
  try {
    return JSON.parse(await fs.readFile(path.join(LOCAL, key), 'utf8')) as T;
  } catch {
    return null;
  }
}


export async function writeJSON(key: string, data: unknown): Promise<void> {
  claveSegura(key);
  const body = JSON.stringify(data);
  CACHE.delete(key);
  if (useBlob) {
    await put(key, body, {
      access: 'private', allowOverwrite: true, addRandomSuffix: false,
      contentType: 'application/json', cacheControlMaxAge: 60,
    });
    return;
  }
  const file = path.join(LOCAL, key);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, body);
}

export async function listKeys(prefix: string): Promise<string[]> {
  prefijoSeguro(prefix);
  return _keys(prefix);
}
async function _keys(prefix: string): Promise<string[]> {
  if (useBlob) {
    const keys: string[] = [];
    let cursor: string | undefined;
    do {
      const res = await list({ prefix, cursor, limit: 1000 });
      keys.push(...res.blobs.map((b) => b.pathname));
      cursor = res.hasMore ? res.cursor : undefined;
    } while (cursor);
    return keys;
  }
  const dir = path.join(LOCAL, prefix);
  try {
    const files = await fs.readdir(dir);
    return files.map((f) => path.posix.join(prefix, f));
  } catch {
    return [];
  }
}

// Lista recursiva (todas las subcarpetas) de un prefijo
export async function listKeysDeep(prefix: string): Promise<string[]> {
  prefijoSeguro(prefix);
  return _deep(prefix);
}
async function _deep(prefix: string): Promise<string[]> {
  if (useBlob) return _keys(prefix);
  const out: string[] = [];
  const walk = async (rel: string) => {
    let ents: import('fs').Dirent[] = [];
    try { ents = await fs.readdir(path.join(LOCAL, rel), { withFileTypes: true }); } catch { return; }
    for (const d of ents) { const k = path.posix.join(rel, d.name); if (d.isDirectory()) await walk(k); else out.push(k); }
  };
  await walk(prefix.replace(/\/$/, ''));
  return out;
}

export async function removeKey(key: string): Promise<void> {
  claveSegura(key);
  CACHE.delete(key);
  if (useBlob) {
    await del(key);
    return;
  }
  await fs.rm(path.join(LOCAL, key), { force: true });
}

// Caché en memoria de los registros leídos (por instancia del servidor): se guarda el texto junto con la fecha de
// subida del blob; si el blob no cambió, no se vuelve a descargar. Cada lectura devuelve una copia nueva (JSON.parse).
const CACHE = new Map<string, { v: string; t: number }>();
const MAX_CACHE = 30000;
async function listBlobs(prefix: string) {
  const out: { k: string; t: number }[] = [];
  let cursor: string | undefined;
  do {
    const res = await list({ prefix, cursor, limit: 1000 });
    out.push(...res.blobs.map((b) => ({ k: b.pathname, t: new Date(b.uploadedAt).getTime() })));
    cursor = res.hasMore ? res.cursor : undefined;
  } while (cursor);
  return out;
}
async function leerTexto(key: string): Promise<string | null> {
  const res = await get(key, { access: 'private', useCache: false });
  if (!res || res.statusCode !== 200) return null;
  return (await streamToBuffer(res.stream)).toString('utf8');
}

export async function readAll<T>(prefix: string): Promise<T[]> {
  prefijoSeguro(prefix);
  if (useBlob) {
    const bs = (await listBlobs(prefix)).filter((b) => b.k.endsWith('.json'));
    const out: T[] = [];
    const faltan = bs.filter((b) => CACHE.get(b.k)?.t !== b.t);
    // Solo se descargan los registros nuevos o modificados (lotes de 50 en paralelo)
    for (let i = 0; i < faltan.length; i += 50) {
      await Promise.all(faltan.slice(i, i + 50).map(async (b) => { const v = await leerTexto(b.k).catch(() => null); if (v !== null) CACHE.set(b.k, { v, t: b.t }); }));
    }
    if (CACHE.size > MAX_CACHE) for (const k of [...CACHE.keys()].slice(0, CACHE.size - MAX_CACHE)) CACHE.delete(k);
    for (const b of bs) { const c = CACHE.get(b.k); if (c) { try { out.push(JSON.parse(c.v) as T); } catch { /* registro dañado */ } } }
    return out;
  }
  const keys = (await listKeys(prefix)).filter((k) => k.endsWith('.json'));
  const out: T[] = [];
  for (let i = 0; i < keys.length; i += 20) {
    const batch = await Promise.all(keys.slice(i, i + 20).map((k) => readJSON<T>(k)));
    batch.forEach((b) => b && out.push(b));
  }
  return out;
}

export async function putFile(key: string, data: Buffer, contentType: string): Promise<void> {
  claveSegura(key);
  // Ningún programa entra al almacén, ni por nombre ni por contenido (lib/archivos-seguros.ts)
  if (nombrePeligroso(key) || contenidoEjecutable(data)) throw new Error(MENSAJE_PELIGROSO);
  if (useBlob) {
    await put(key, data, { access: 'private', addRandomSuffix: false, contentType });
    return;
  }
  const file = path.join(LOCAL, key);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, data);
}

export async function getFile(key: string): Promise<Buffer | null> {
  claveSegura(key);
  const buf = await leerArchivo(key);
  // Un programa guardado antes de los controles de carga no se entrega a nadie: se trata como inexistente
  if (buf && (nombrePeligroso(key) || contenidoEjecutable(buf))) { console.warn('[seguridad] archivo ejecutable bloqueado:', key); return null; }
  return buf;
}
async function leerArchivo(key: string): Promise<Buffer | null> {
  if (useBlob) {
    const res = await get(key, { access: 'private' });
    if (!res || res.statusCode !== 200) return null;
    return streamToBuffer(res.stream);
  }
  try {
    return await fs.readFile(path.join(LOCAL, key));
  } catch {
    return null;
  }
}

export const storageMode = useBlob ? 'Vercel Blob (privado)' : 'Local (.data)';

// Lee, cambia y guarda un registro sin pisar lo que otra persona guardó al mismo tiempo : se lee y se guarda en el momento.
export async function modificarJSON<T>(key: string, fn: (actual: T | null) => T | null): Promise<T | null> {
  const n = fn(await readJSON<T>(key));
  if (n !== null) await writeJSON(key, n);
  return n ?? await readJSON<T>(key);
}


/** Inventario del almacén bajo un prefijo (solo lectura): clave, tamaño en bytes y fecha de subida. Para el Centro de datos. */
export async function inventarioAlmacen(prefix: string): Promise<{ k: string; bytes: number; t: number }[]> {
  if (useBlob) {
    const out: { k: string; bytes: number; t: number }[] = [];
    let cursor: string | undefined;
    do {
      const res = await list({ prefix, cursor, limit: 1000 });
      out.push(...res.blobs.map((b) => ({ k: b.pathname, bytes: b.size, t: new Date(b.uploadedAt).getTime() })));
      cursor = res.hasMore ? res.cursor : undefined;
    } while (cursor);
    return out;
  }
  const out: { k: string; bytes: number; t: number }[] = [];
  const walk = async (rel: string) => {
    let ents: import('fs').Dirent[] = [];
    try { ents = await fs.readdir(path.join(LOCAL, rel), { withFileTypes: true }); } catch { return; }
    for (const d of ents) {
      const k = path.posix.join(rel, d.name);
      if (d.isDirectory()) await walk(k);
      else { const st = await fs.stat(path.join(LOCAL, k)).catch(() => null); if (st) out.push({ k, bytes: st.size, t: st.mtimeMs }); }
    }
  };
  await walk(prefix.replace(/\/$/, ''));
  return out;
}

/** Guarda el contenido tal como llega (solo lo usa el traslado desde el servidor anterior). */
export async function ponerTalCual(key: string, datos: Buffer, tipo: string): Promise<void> {
  claveSegura(key); CACHE.delete(key);
  if (!key.endsWith('.json') && (nombrePeligroso(key) || contenidoEjecutable(datos))) throw new Error(MENSAJE_PELIGROSO);
  if (useBlob) { await put(key, datos, { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: tipo, cacheControlMaxAge: 60 }); return; }
  const file = path.join(LOCAL, key); await fs.mkdir(path.dirname(file), { recursive: true }); await fs.writeFile(file, datos);
}
/** Lee el contenido tal como está guardado, sin la caché del almacén. */
export async function leerTalCual(key: string): Promise<Buffer | null> {
  claveSegura(key);
  if (useBlob) { const r = await get(key, { access: 'private', useCache: false }).catch(() => null); return r && r.statusCode === 200 ? streamToBuffer(r.stream) : null; }
  return fs.readFile(path.join(LOCAL, key)).catch(() => null);
}
export const almacenPropio = useBlob;
