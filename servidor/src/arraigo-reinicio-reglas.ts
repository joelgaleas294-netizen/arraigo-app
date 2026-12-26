// Reglas puras del reinicio de facturas de ARRAIGO (sin acceso al almacén, para probarlas).

export type Reinicio = { en: string; por: string; motivo: string; etiqueta: string; facturas: number; originales: number; ids: string[] };
type Reg = { id?: unknown } & Record<string, unknown>;

/** Cantidad de cada fuente sin lo que sumaban las facturas: queda solo lo anotado aparte (capBase[ref].suma se resta). */
export function valoresSinFacturas(valores: Record<string, unknown>, capBase: Record<string, { suma?: number }>, cat: 'org' | 'finca', fid: string | null) {
  const out: Record<string, unknown> = { ...valores };
  for (const [ref, e] of Object.entries(capBase)) {
    const p = ref.split(':');
    if (p[0] !== 'linea' || p[1] !== cat || (cat === 'finca' && p[2] !== fid)) continue;
    const lid = p.slice(3).join(':'), suma = Number(e?.suma) || 0;
    if (!lid || !suma) continue;
    const actual = Number(String(out[lid] ?? '0').replace(',', '.')) || 0;
    const v = Math.max(0, Math.round((actual - suma) * 1e6) / 1e6);
    out[lid] = String(v);
  }
  return out;
}

/** Facturas que llegan de un equipo después de un reinicio: las borradas en el reinicio no vuelven a entrar. */
export function filtrarReiniciadas<T extends Record<string, unknown>>(data: T, reinicio: Reinicio | null | undefined): T {
  if (!reinicio || !Array.isArray(reinicio.ids) || !reinicio.ids.length || !Array.isArray(data.registros)) return data;
  const fuera = new Set(reinicio.ids);
  return { ...data, registros: (data.registros as Reg[]).filter((r) => !(r && typeof r.id === 'string' && fuera.has(r.id))) };
}

/** Identificador del archivo de origen de un adjunto (sin la página «#pN» de un PDF). */
export const origenDeAdjunto = (adj: string) => String(adj || '').split('#')[0];

/** Adjuntos de las facturas vigentes de un estudio (las anuladas no cuentan). */
export function adjuntosVigentes(regs: Record<string, unknown>[]) {
  const s = new Set<string>();
  for (const r of regs) if (r && r.estado !== 'anulado' && typeof r.adjuntoId === 'string' && r.adjuntoId) s.add(origenDeAdjunto(r.adjuntoId));
  return s;
}
