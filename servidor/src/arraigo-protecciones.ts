// Reglas que el servidor de ARRAIGO hace cumplir (18/12/2026, pedido de Joel Galeas).
// Antes solo las controlaba la pantalla de la aplicación; un error de programa o un equipo con una versión vieja
// podía saltarlas. Ahora el servidor es la última barrera:
// 1) Parcelas de la Medición 2026: los datos de campo de una parcela cerrada (árboles, medidas, ubicación, productor)
//    no cambian si no se reabre; reabrirla exige un motivo nuevo en «reaperturas» y solo la puede reabrir y corregir
//    quien la reportó, el administrador de la empresa o JJ Global. Una parcela cerrada no se elimina.
// 2) Documentos emitidos: las declaraciones de neutralidad emitidas (neu.decEmit) y las constancias internas de
//    remociones (perfil.remConst) quedan congeladas; un equipo puede agregar nuevas y marcar una como reemplazada o
//    anulada, pero no puede cambiar ni quitar las que ya existen: el servidor las restituye.
// 3) La bitácora no se borra (su unión ya era solo de suma).

export type RolArraigoCorto = 'jj' | 'admin' | 'revisor' | 'operario' | 'lector' | 'auditor';
export type Quien = { nombre: string; rol: RolArraigoCorto };
type R = Record<string, unknown>;

const obj = (x: unknown): R | null => (x && typeof x === 'object' && !Array.isArray(x) ? (x as R) : null);
const norm = (s: unknown) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
const parcelaDe = (d: R | null | undefined) => obj(d?.parcela);
const cerrada = (p: R | null) => !!(p && obj(p.visita)?.cierre);
const nReap = (p: R | null) => (p && Array.isArray(p.reaperturas) ? p.reaperturas.length : 0);

export function puedeCorregirParcela(q: Quien, p: R | null): boolean {
  if (q.rol === 'jj' || q.rol === 'admin') return true;
  const m = norm(p?.medidor);
  return !!m && m === norm(q.nombre);
}

/** Datos de campo de la parcela: lo que un verificador revisaría contra la boleta. Lo que la aplicación recalcula
 *  (densidad, grupo, biomasa) o anota después (aprobación de discrepancias) no forma parte. */
export function firmaCampo(p: R | null): string {
  if (!p) return '';
  const v = obj(p.visita) ?? {};
  const pos = (g: unknown) => { const o = obj(g); return o ? [o.lat ?? null, o.lng ?? null] : null; };
  const arb = (Array.isArray(p.individuos) ? p.individuos : []).map((t) => {
    const o = obj(t) ?? {};
    return [o.placa ?? null, o.nombre ?? null, o.especie ?? null, o.cap ?? null, o.dap ?? null, o.altura ?? null, pos(o.gps), o.pendiente ?? null];
  });
  return JSON.stringify({
    finca: p.fincaId ?? null, sup: p.superficie ?? null, med: p.medidor ?? null, fecha: p.fecha ?? null,
    visita: [v.inicio ?? null, v.lat ?? null, v.lng ?? null, v.cierre ?? null, (Array.isArray(v.esquinas) ? v.esquinas : []).map(pos)],
    arb,
  });
}

/** Devuelve el motivo del rechazo, o null si el cambio se acepta. `nuevo` null significa eliminar. */
export function revisarParcela(q: Quien, nuevo: R | null, previo: R | null): string | null {
  const a = parcelaDe(previo);
  if (!a || !a.bioLev) return null;
  if (q.rol === 'jj') return null;
  const b = nuevo ? parcelaDe(nuevo) : null;
  if (!nuevo) return cerrada(a) ? 'Una parcela cerrada no se elimina.' : null;
  if (!b) return null;
  if (cerrada(a)) {
    if (cerrada(b) && nReap(b) === nReap(a)) {
      return firmaCampo(a) === firmaCampo(b) ? null : 'La parcela está cerrada: para corregir sus datos de campo hay que reabrirla con un motivo.';
    }
    if (!puedeCorregirParcela(q, a)) return 'Solo quien reportó la parcela, el administrador de la empresa o JJ Global pueden reabrirla.';
    if (nReap(b) <= nReap(a)) return 'Para reabrir una parcela cerrada hay que registrar el motivo de la corrección.';
    return null;
  }
  if (nReap(a) > 0 && !puedeCorregirParcela(q, a) && firmaCampo(a) !== firmaCampo(b)) {
    return 'La parcela está reabierta para corrección: solo quien la reportó o un administrador puede modificarla.';
  }
  return null;
}

/** Restituye una lista de documentos emitidos: lo que ya existía no cambia, salvo los campos de estado permitidos. */
function congelar(prev: unknown, llega: unknown, clave: (x: R) => string, estado: string[]): R[] | null {
  const A = Array.isArray(prev) ? (prev.map(obj).filter(Boolean) as R[]) : [];
  if (!A.length) return null;
  const B = Array.isArray(llega) ? (llega.map(obj).filter(Boolean) as R[]) : [];
  const porK = new Map(B.map((x) => [clave(x), x]));
  const vistos = new Set<string>();
  const out: R[] = A.map((x) => {
    const k = clave(x); vistos.add(k);
    const n = porK.get(k);
    const r: R = { ...x };
    if (n) for (const e of estado) if (n[e] != null && r[e] == null) r[e] = n[e]; // el estado solo se agrega, no se quita
    return r;
  });
  for (const x of B) if (!vistos.has(clave(x))) out.push(x);
  return out;
}

const kDec = (x: R) => `${x.codigo ?? ''}|${x.version ?? ''}`;
const kConst = (x: R) => String(x.codigo ?? '');

/** Protege los documentos emitidos dentro de un documento que se guarda. Devuelve el documento corregido. */
export function protegerEmitidos(col: string, id: string, previo: R | null, nuevo: R): R {
  if (!previo) return nuevo;
  if (col === 'gestion' && id.endsWith('__ici')) {
    const pn = obj(previo.neu), nn = obj(nuevo.neu);
    const L = congelar(pn?.decEmit, nn?.decEmit, kDec, ['reemplazada']);
    if (L) return { ...nuevo, neu: { ...(nn ?? {}), decEmit: L } };
  }
  if (col === 'org') {
    const pp = obj(previo.perfil), np = obj(nuevo.perfil);
    const L = congelar(pp?.remConst, np?.remConst, kConst, ['anulada', 'motivo', 'anuladaPor', 'anuladaFecha']);
    if (L) return { ...nuevo, perfil: { ...(np ?? {}), remConst: L } };
  }
  return nuevo;
}

/** Documentos que una cuenta que no es de JJ Global no puede eliminar. */
export function borradoProhibido(col: string, previo: R | null): string | null {
  if (col === 'bitacora') return 'La bitácora no se elimina.';
  if (col === 'gestion' && previo && Array.isArray(obj(previo.neu)?.decEmit) && (obj(previo.neu)!.decEmit as unknown[]).length) return 'Este documento tiene declaraciones emitidas y no se elimina.';
  if (col === 'org' && previo && Array.isArray(obj(previo.perfil)?.remConst) && (obj(previo.perfil)!.remConst as unknown[]).length) return 'Este documento tiene constancias emitidas y no se elimina.';
  return null;
}

export function quienDe(u: { nombre?: string; rol?: string; arraigoRol?: string }): Quien {
  const r = (u.arraigoRol ?? (u.rol === 'superadmin' ? 'jj' : 'lector')) as RolArraigoCorto;
  return { nombre: String(u.nombre ?? ''), rol: r };
}
