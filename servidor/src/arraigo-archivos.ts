import { putFile, getFile, modificarJSON, readJSON, removeKey } from './store';
import { nombrePeligroso, contenidoEjecutable } from './archivos-seguros';
import { createHash } from 'node:crypto';

// Originales de las facturas de ARRAIGO (foto o PDF), guardados en el almacén privado de la plataforma por estudio,
// mes y fuente, con el número de la factura como nombre:
//   arraigo-archivos/<proyecto>/<AAAA-MM>/<fuente>/<numero>__<sello>.<ext>
// Así cualquier equipo con acceso al estudio los ve y los descarga, aunque el teléfono que los tomó se pierda.

export type MetaArchivo = {
  clave: string; pry: string; mes: string; fuente: string; numero: string; nombre: string; mime: string;
  bytes: number; sello: string; adjuntoId: string; por: string; cuando: string; sha256?: string;
};

const RAIZ = 'arraigo-archivos';
export const MAX_ARCHIVO = 4_000_000;
/** Documentos del estudio grandes (informes completos): llegan en partes de hasta 4 MB y se unen en el servidor. */
export const MAX_DOCUMENTO = 60_000_000;
const PARTES = 'arraigo-archivos-partes';
const TIPOS: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heif', 'application/pdf': 'pdf' };

/** Documentos del estudio (no facturas): cualquier formato de trabajo menos programas. Extensión → tipo. */
const TIPOS_DOC: Record<string, string> = {
  pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', heic: 'image/heic', heif: 'image/heif', tif: 'image/tiff', tiff: 'image/tiff', bmp: 'image/bmp',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', odt: 'application/vnd.oasis.opendocument.text', rtf: 'application/rtf',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', xlsm: 'application/vnd.ms-excel.sheet.macroEnabled.12', ods: 'application/vnd.oasis.opendocument.spreadsheet', csv: 'text/csv', tsv: 'text/tab-separated-values',
  ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', odp: 'application/vnd.oasis.opendocument.presentation',
  txt: 'text/plain', md: 'text/markdown', json: 'application/json', geojson: 'application/geo+json', wkt: 'text/plain', kml: 'application/vnd.google-earth.kml+xml', kmz: 'application/vnd.google-earth.kmz',
  gpx: 'application/gpx+xml', xml: 'application/xml', zip: 'application/zip', shp: 'application/octet-stream', dbf: 'application/octet-stream', shx: 'application/octet-stream', prj: 'text/plain',
  mp4: 'video/mp4', mov: 'video/quicktime', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav',
};
/** Extensión limpia de un nombre de archivo (o «dat» si no tiene). */
export function extDoc(nombre: string): string {
  const e = (String(nombre ?? '').split('/').pop() ?? '').toLowerCase().split('.').slice(1).pop()?.trim().replace(/[^a-z0-9]/g, '').slice(0, 10) ?? '';
  return e || 'dat';
}
/** Tipo con que se entrega un archivo guardado, por su extensión. */
export function mimeDeClave(clave: string): string { return TIPOS_DOC[extDoc(clave)] ?? 'application/octet-stream'; }
/** Solo se muestran en el navegador las imágenes, los PDF y el texto simple; todo lo demás se descarga. */
export const verEnNavegador = (mime: string) => /^(image\/(jpeg|png|webp|gif)|application\/pdf|text\/plain)$/.test(mime);

/** Texto apto para nombre de carpeta o archivo: sin tildes, sin barras ni caracteres raros, corto. */
export function segmento(t: string, max = 60): string {
  const s = String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/-+/g, '-').replace(/^[-.]+|[-.]+$/g, '');
  return s.slice(0, max) || 'sin-dato';
}
export const pryValido = (p: string) => /^pry-[a-z0-9-]{3,40}$/.test(p);
export const mesValido = (m: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m) || m === 'sin-fecha' || m === MES_DOCUMENTOS;
/** Los documentos del estudio que no son facturas (carpetas del archivo de evidencias, soportes de fuentes, informes de
 *  laboratorio) se guardan aparte: arraigo-archivos/<proyecto>/documentos/<carpeta>/<nombre>__<sello>.<ext> */
export const MES_DOCUMENTOS = 'documentos';

/** ¿El contenido es de verdad una imagen o un PDF? (por sus primeros bytes, no por el nombre) */
export function tipoReal(b: Uint8Array): string | null {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return 'application/pdf';
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'image/webp';
  if (b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) return 'image/heic';
  return null;
}

export function claveArchivo(m: { pry: string; mes: string; fuente: string; numero: string; sello: string; adjuntoId: string }, mime: string, extForzada?: string): string {
  const ext = extForzada ?? TIPOS[mime] ?? 'dat';
  const num = m.numero ? segmento(m.numero, 40) : 'sin-numero-' + segmento(m.adjuntoId, 24);
  const sello = segmento(m.sello, 64).slice(0, 10) || segmento(m.adjuntoId, 12);
  return `${RAIZ}/${m.pry}/${m.mes}/${segmento(m.fuente, 50)}/${num}__${sello}.${ext}`;
}
/** Proyecto al que pertenece una clave (o null si no es de este almacén). */
export function pryDeClave(clave: string): string | null {
  const p = String(clave ?? '').split('/');
  return p.length === 5 && p[0] === RAIZ && pryValido(p[1]) && mesValido(p[2]) && !clave.includes('..') ? p[1] : null;
}

export async function guardarOriginal(datos: Buffer, meta: Omit<MetaArchivo, 'clave' | 'mime' | 'bytes' | 'sha256'> & { mime?: string }): Promise<MetaArchivo> {
  const tope = meta.mes === MES_DOCUMENTOS ? MAX_DOCUMENTO : MAX_ARCHIVO;
  if (!datos.length || datos.length > tope) throw new Error(meta.mes === MES_DOCUMENTOS ? 'El documento está vacío o pasa de 60 MB.' : 'El archivo está vacío o pasa de 4 MB.');
  const esDoc = meta.mes === MES_DOCUMENTOS;
  if (nombrePeligroso(meta.nombre) || contenidoEjecutable(datos)) throw new Error('Por seguridad no se guardan programas ni instaladores.');
  const real = tipoReal(datos);
  // Facturas: solo foto o PDF. Documentos del estudio: cualquier formato de trabajo (Office, mapas, datos, imágenes…)
  if (!esDoc && !real) throw new Error('Solo se guardan fotos (JPG, PNG, WEBP, HEIC) y PDF.');
  const ext = esDoc ? (real ? TIPOS[real] : extDoc(meta.nombre)) : undefined;
  const mime = real ?? TIPOS_DOC[ext ?? ''] ?? 'application/octet-stream';
  const clave = claveArchivo(meta, mime, ext);
  await putFile(clave, datos, mime);
  // Se vuelve a leer lo guardado y se calcula su huella: el equipo la compara con la de lo que envió
  const guardado = await getFile(clave);
  if (!guardado || guardado.length !== datos.length) throw new Error('El servidor no pudo confirmar el archivo guardado.');
  const sha256 = createHash('sha256').update(guardado).digest('hex').toUpperCase();
  const m: MetaArchivo = { ...meta, clave, mime, bytes: datos.length, sha256 };
  await modificarJSON<{ archivos: Record<string, MetaArchivo> }>(`${RAIZ}/${meta.pry}/indice.json`, (a) => {
    const x = a && a.archivos ? a : { archivos: {} };
    x.archivos[clave] = m;
    return x;
  });
  return m;
}
export async function listaOriginales(pry: string, mes?: string): Promise<MetaArchivo[]> {
  const a = await readJSON<{ archivos: Record<string, MetaArchivo> }>(`${RAIZ}/${pry}/indice.json`);
  const l = Object.values(a?.archivos ?? {});
  return (mes ? l.filter((x) => x.mes === mes) : l).sort((x, y) => x.clave.localeCompare(y.clave));
}
/** Aparta originales del almacén activo: se copian a arraigo-respaldos-archivos/<etiqueta>/ y solo después salen del índice. */
export async function apartarOriginales(pry: string, claves: string[], etiqueta: string): Promise<number> {
  let n = 0;
  for (const clave of claves) {
    if (pryDeClave(clave) !== pry) continue;
    const d = await getFile(clave);
    if (d) await putFile(`arraigo-respaldos-archivos/${etiqueta}/${clave.slice(RAIZ.length + 1)}`, d, tipoReal(d) ?? 'application/octet-stream');
    await modificarJSON<{ archivos: Record<string, MetaArchivo> }>(`${RAIZ}/${pry}/indice.json`, (a) => {
      const x = a && a.archivos ? a : { archivos: {} };
      delete x.archivos[clave];
      return x;
    });
    if (d) await removeKey(clave);
    n++;
  }
  return n;
}
export async function leerOriginal(clave: string): Promise<{ datos: Buffer; mime: string } | null> {
  if (!pryDeClave(clave)) return null;
  const d = await getFile(clave);
  if (!d) return null;
  return { datos: d, mime: tipoReal(d) ?? mimeDeClave(clave) };
}

/** Una parte de un documento grande. Devuelve el documento completo cuando llegó la última parte (y borra las partes). */
export async function guardarParte(pry: string, subida: string, i: number, n: number, datos: Buffer): Promise<Buffer | null> {
  if (!pryValido(pry) || !/^[a-z0-9-]{6,80}$/.test(subida) || !(n >= 1 && n <= 20) || !(i >= 0 && i < n)) throw new Error('Parte no válida.');
  if (!datos.length || datos.length > MAX_ARCHIVO) throw new Error('Parte vacía o mayor de 4 MB.');
  await putFile(`${PARTES}/${pry}/${subida}/${i}`, datos, 'application/octet-stream');
  if (i !== n - 1) return null;
  const trozos: Buffer[] = [];
  for (let k = 0; k < n; k++) {
    const t = await getFile(`${PARTES}/${pry}/${subida}/${k}`);
    if (!t) throw new Error('Falta la parte ' + (k + 1) + ' de ' + n + '; se vuelve a enviar.');
    trozos.push(t);
  }
  for (let k = 0; k < n; k++) await removeKey(`${PARTES}/${pry}/${subida}/${k}`).catch(() => undefined);
  return Buffer.concat(trozos);
}
