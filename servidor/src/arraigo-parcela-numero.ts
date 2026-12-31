// Número de las parcelas medidas en campo en ARRAIGO (M26-001, M27-001…): lo asigna el servidor al guardar
// (11/12/2026). Desde el 31/12/2026 lleva el año de la medición, que la parcela trae en anioMed; sin él, 2026. Así dos técnicos que crean parcelas a la vez, aun sin conexión, nunca quedan con el mismo número.
// - Parcela nueva en el servidor: el número más alto vigente del mismo estudio, más uno (una parcela eliminada no cuenta).
// - Parcela que ya estaba: conserva su número aunque un equipo viejo envíe otro.
type Doc = { id: string; data: Record<string, unknown> };
const PATRON = /^M\d\d-(\d+)$/i;

const parcelaDe = (d: Record<string, unknown> | null | undefined) =>
  (d && typeof d.parcela === 'object' && d.parcela ? (d.parcela as Record<string, unknown>) : null);
const numero = (c: unknown) => { const m = String(c ?? '').match(PATRON); return m ? parseInt(m[1], 10) : 0; };
const anioDe = (p: Record<string, unknown> | null | undefined) => { const a = String(p?.anioMed ?? ''); return /^20\d\d$/.test(a) ? a : '2026'; };
export const codigoMedicion = (n: number, anio: string) => 'M' + anio.slice(2) + '-' + String(n).padStart(3, '0');

/** Parcelas de levantamiento (medición en campo) del mismo estudio, sin la que se guarda */
function hermanas(id: string, pry: unknown, docs: Doc[]) {
  return docs.filter((d) => {
    if (d.id === id || d.data.proyecto_id !== pry) return false;
    const p = parcelaDe(d.data); return !!(p && p.bioLev && !p.borrada);
  });
}

/** Devuelve el documento con el número que corresponde, o null si no es una parcela medida en campo */
export function numerarParcela(id: string, data: Record<string, unknown>, previo: Record<string, unknown> | null, docs: Doc[]) {
  const p = parcelaDe(data);
  if (!p || !p.bioLev) return null;
  const antes = parcelaDe(previo);
  let n = antes && antes.bioLev ? numero(antes.codigo) : 0;
  if (!n) n = hermanas(id, data.proyecto_id, docs).reduce((mx, d) => Math.max(mx, numero(parcelaDe(d.data)!.codigo)), 0) + 1;
  const codigo = antes && antes.bioLev && numero(antes.codigo) ? String(antes.codigo) : codigoMedicion(n, anioDe(p));
  const parcela = { ...p, codigo, codServidor: true };
  delete (parcela as { codProv?: unknown }).codProv;
  return { ...data, parcela };
}

/** Dos parcelas nuevas guardadas al mismo tiempo pueden recibir el mismo número: la de identificador mayor se corre al
 *  siguiente libre. Devuelve el documento corregido, o null si el número no choca con otra parcela. */
export function corregirChoque(id: string, data: Record<string, unknown>, docs: Doc[]) {
  const p = parcelaDe(data); if (!p || !p.bioLev) return null;
  const otras = hermanas(id, data.proyecto_id, docs);
  const choca = otras.some((d) => numero(parcelaDe(d.data)!.codigo) === numero(p.codigo) && d.id < id);
  if (!choca) return null;
  const mx = otras.reduce((m, d) => Math.max(m, numero(parcelaDe(d.data)!.codigo)), numero(p.codigo));
  return { ...data, parcela: { ...p, codigo: codigoMedicion(mx + 1, anioDe(p)), codServidor: true } };
}
