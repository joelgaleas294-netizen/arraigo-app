// Unión del Archivo de evidencias de ARRAIGO (documento gestion/<estudio>__archivo).
// Cada equipo guarda la lista completa de documentos; si el servidor la reemplazara tal cual, un equipo que todavía
// no terminó de abrir (o que tiene una copia vieja) borraría lo que subieron los demás. Aquí se unen por documento:
// lo que llega manda sobre lo que había (ediciones, cambio de carpeta), lo que había y no llega se conserva, y solo
// sale lo que algún equipo retiró a propósito (lista «borrados»).

type Doc = { id?: string; adjuntos?: { id?: string }[] } & Record<string, unknown>;
type Arch = { docs?: Doc[]; borrados?: string[] } & Record<string, unknown>;

export function unirArchivoEvidencias(previo: Record<string, unknown> | null, llega: Record<string, unknown>): Record<string, unknown> {
  const A = (previo?.archivo ?? null) as Arch | null;
  const B = (llega.archivo ?? null) as Arch | null;
  if (!B || typeof B !== 'object') return A ? { ...llega, archivo: A } : llega;
  if (!A || typeof A !== 'object') return llega;
  const borrados = [...new Set([...(A.borrados ?? []), ...(B.borrados ?? [])].filter((x) => typeof x === 'string'))].slice(-1000);
  const fuera = new Set(borrados);
  const porId = new Map<string, Doc>();
  for (const d of A.docs ?? []) if (d && typeof d.id === 'string') porId.set(d.id, d);
  for (const d of B.docs ?? []) {
    if (!d || typeof d.id !== 'string') continue;
    const antes = porId.get(d.id);
    // los adjuntos de ambos lados se conservan (un equipo pudo sumar un archivo que el otro no tiene)
    const adj = new Map<string, { id?: string }>();
    for (const a of antes?.adjuntos ?? []) if (a?.id) adj.set(a.id, a);
    for (const a of d.adjuntos ?? []) if (a?.id) adj.set(a.id, { ...(adj.get(a.id) ?? {}), ...a });
    porId.set(d.id, { ...d, adjuntos: [...adj.values()] });
  }
  const docs = [...porId.values()].filter((d) => !fuera.has(String(d.id)));
  return { ...llega, archivo: { ...A, ...B, docs, borrados } };
}

/** Bitácora del estudio: es un registro que solo crece; lo que guarda un equipo se suma a lo que ya había. */
export function unirBitacoraEstudio(previo: Record<string, unknown> | null, llega: Record<string, unknown>): Record<string, unknown> {
  const A = Array.isArray(previo?.bitacora) ? (previo!.bitacora as Record<string, unknown>[]) : [];
  const B = Array.isArray(llega.bitacora) ? (llega.bitacora as Record<string, unknown>[]) : null;
  if (!B) return A.length ? { ...llega, bitacora: A } : llega;
  const vis = new Set<string>(); const out: Record<string, unknown>[] = [];
  for (const e of [...A, ...B]) {
    if (!e || typeof e !== 'object') continue;
    const k = [e.t, e.u, e.que, e.a].map((x) => String(x ?? '')).join('|');
    if (vis.has(k)) continue; vis.add(k); out.push(e);
  }
  out.sort((x, y) => String(x.t ?? '').localeCompare(String(y.t ?? '')));
  return { ...llega, bitacora: out.slice(-5000) };
}

/** Inventario del estudio (beneficio de la organización e insumos de cada finca): un equipo que guarda el inventario sin alguna fuente no la borra del servidor.
 *  Cada fuente se une por su clave; la que llega manda y la que falta se conserva. Vaciar una fuente se hace dejándola
 *  en blanco, no quitándola (09/12/2026). */
export function unirBeneficio(previo: Record<string, unknown> | null, llega: Record<string, unknown>, clave: 'beneficio' | 'insumo' = 'beneficio'): Record<string, unknown> {
  const A = (previo?.[clave] && typeof previo[clave] === 'object' ? previo[clave] : null) as Record<string, unknown> | null;
  const B = (llega[clave] && typeof llega[clave] === 'object' ? llega[clave] : null) as Record<string, unknown> | null;
  if (!A || !B) return A && !B ? { ...llega, [clave]: A } : llega;
  const out: Record<string, unknown> = { ...A, ...B };
  for (const k of ['valores', 'conversiones', 'factores', 'evi']) {
    const a = A[k], b = B[k];
    if (a && typeof a === 'object' && !Array.isArray(a)) out[k] = { ...(a as object), ...(b && typeof b === 'object' && !Array.isArray(b) ? (b as object) : {}) };
  }
  // Evidencias de cada renglón (15/12/2026): antes el renglón que llegaba reemplazaba al guardado y se perdían los archivos que
  // otro equipo, u otra carga, había sumado. Ahora se suman por identificador; solo sale lo quitado a propósito («quitados»).
  const ea = A.evi, eb = B.evi;
  if (ea && eb && typeof ea === 'object' && typeof eb === 'object' && !Array.isArray(ea) && !Array.isArray(eb)) {
    const evi: Record<string, unknown> = { ...(ea as object), ...(eb as object) };
    for (const lin of Object.keys(eb as object)) {
      const x = (ea as Record<string, Evi>)[lin], y = (eb as Record<string, Evi>)[lin];
      if (!x || !y || typeof x !== 'object' || typeof y !== 'object') continue;
      evi[lin] = unirEvidencia(x, y);
    }
    out.evi = evi;
  }
  return { ...llega, [clave]: out };
}

type Evi = { adjuntos?: { id?: string }[]; quitados?: string[]; [k: string]: unknown };
/** Une la evidencia de un renglón: suma los adjuntos de ambos lados por identificador y respeta los quitados a propósito. */
export function unirEvidencia(x: Evi, y: Evi): Evi {
  const quitados = [...new Set([...(x.quitados ?? []), ...(y.quitados ?? [])].filter((q) => typeof q === 'string'))].slice(-1000);
  const fuera = new Set(quitados);
  const porId = new Map<string, { id?: string }>();
  for (const a of x.adjuntos ?? []) if (a?.id) porId.set(a.id, a);
  for (const a of y.adjuntos ?? []) if (a?.id) porId.set(a.id, { ...(porId.get(a.id) ?? {}), ...a });
  return { ...x, ...y, adjuntos: [...porId.values()].filter((a) => !fuera.has(String(a.id))), quitados };
}
