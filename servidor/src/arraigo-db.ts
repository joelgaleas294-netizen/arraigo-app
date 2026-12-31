import { jwtVerify } from 'jose';
import { readJSON, writeJSON, removeKey, readAll } from './store';
import { accesoArraigo, arraigoDeEmpresa, esOperarioArraigo, esEditor, type Usuario } from './acceso';
import { secretoBytes, huellaClave } from './secreto';
import { usuariosArraigo } from './arraigo-usuarios';
import { comoUsuario, type UsuarioArraigo } from './arraigo-usuarios-reglas';
import { esDocConfidencialidad } from './arraigo-confidencialidad';

// Base central de la aplicación ARRAIGO, guardada en su propio almacén privado.
// La aplicación trabaja sin conexión y sincroniza aquí documento por documento (colección/id).
// Acceso: el superadministrador (JJ Global) ve todo el programa; cualquier otra cuenta solo ve
// las organizaciones de ARRAIGO vinculadas a su empresa y los proyectos de esas organizaciones.

export type DocDb = { id: string; data: Record<string, unknown> };
const RAIZ = 'arraigo/db';
const SEG = /^[A-Za-z0-9_.-]{1,160}$/;
const clave = (col: string, id: string) => `${RAIZ}/${col}/${id}.json`;

export function partir(ruta: string): [string, string] | null {
  const p = String(ruta || '').split('/');
  if (p.length !== 2 || !SEG.test(p[0]) || !SEG.test(p[1]) || p.some((x) => x === '.' || x === '..')) return null;
  return [p[0], p[1]];
}
export const partirCol = (col: string) => (SEG.test(String(col || '')) && col !== '.' && col !== '..' ? col : null);

const secreto = secretoBytes;

// Cuenta de ARRAIGO a partir del token (Authorization: Bearer). Desde el 05/12/2026 ARRAIGO tiene su propio
// directorio de usuarios, independiente de Origen: el token se valida contra ese directorio.
export async function usuarioArraigoDeToken(req: Request): Promise<UsuarioArraigo | null> {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secreto(), { audience: 'arraigo' });
    const x = (await usuariosArraigo()).find((y) => y.id === payload.uid && y.activo);
    // Contraseña cambiada o cuenta desactivada: el token deja de valer
    if (!x || typeof payload.hf !== 'string' || payload.hf !== huellaClave(x.hash)) return null;
    return x;
  } catch {
    return null;
  }
}

// La misma cuenta, expresada con los permisos de la base central (alcance por empresa, escritura, operario)
export async function usuarioDeToken(req: Request): Promise<Usuario | null> {
  const x = await usuarioArraigoDeToken(req);
  if (!x) return null;
  const u = comoUsuario(x);
  return accesoArraigo(u) ? u : null;
}

export const leerDoc = (col: string, id: string) => readJSON<DocDb>(clave(col, id));
export const escribirDoc = (col: string, id: string, data: Record<string, unknown>) => writeJSON(clave(col, id), { id, data });
export const borrarDoc = (col: string, id: string) => removeKey(clave(col, id));
export const leerColeccion = (col: string) => readAll<DocDb>(`${RAIZ}/${col}/`);

// --- vínculos organización ↔ empresa ---
export type OrgArraigo = { id: string; codigo?: string; nombre?: string; pais?: string; cultivo?: string; estado?: string; sgdEmpresaId?: string; registro?: string; _m?: number };
export type PryArraigo = { id: string; codigo?: string; empresa?: string; ciclo?: string; cultivo?: string; pais?: string; orgId?: string; alcance?: string; estado?: string; creado?: string; _m?: number };

export async function organizaciones(): Promise<OrgArraigo[]> {
  return (await leerColeccion('organizaciones')).map((d) => d.data.organizacion as OrgArraigo).filter((o) => o && o.id);
}
export async function proyectos(): Promise<PryArraigo[]> {
  return (await leerColeccion('proyectos')).map((d) => d.data.proyecto as PryArraigo).filter((p) => p && p.id);
}

// Proyecto al que pertenece un documento de captura
const UNICOS = new Set(['org', 'bitacora', 'nc', 'beneficio', 'ods']);
export function proyectoDeDoc(col: string, id: string, data?: Record<string, unknown> | null): string | null {
  if (col === 'proyectos') return id;
  const d = data ?? {};
  if (typeof d.proyecto_id === 'string' && d.proyecto_id) return d.proyecto_id;
  const pry = d.pry as { id?: string } | undefined;
  if (pry && typeof pry.id === 'string' && pry.id) return pry.id;
  if (id.includes('__')) return id.split('__')[0];
  if (UNICOS.has(col) || col === 'gestion') return id;
  return null;
}

export type Alcance = { todo: boolean; orgs: Set<string>; prys: Set<string>; empresaId: string | null; escribe: boolean; operario?: boolean; auditor?: boolean };
// Lo que un operario de ARRAIGO puede escribir al subir facturas: sus registros, el recálculo de la fuente, la bitácora, el archivo
// y el estado de su equipo (cuántas facturas tiene sin subir), que ve quien administra el estudio
const COL_OPERARIO = new Set(['captura', 'beneficio', 'insumos', 'bitacora', 'gestion', 'sistema', 'equipos']);

export async function alcanceDe(u: Usuario): Promise<Alcance> {
  const operario = esOperarioArraigo(u);
  const escribe = esEditor(u) || operario || arraigoDeEmpresa(u);
  if (u.rol === 'superadmin') return { todo: true, orgs: new Set(), prys: new Set(), empresaId: u.empresaId, escribe: true };
  const orgs = new Set((await organizaciones()).filter((o) => u.empresaId && o.sgdEmpresaId === u.empresaId).map((o) => o.id));
  const prys = new Set((await proyectos()).filter((p) => p.orgId && orgs.has(p.orgId)).map((p) => p.id));
  return { todo: false, orgs, prys, empresaId: u.empresaId, escribe, operario, auditor: !!u.auditorArraigo };
}

export function puedeLeer(a: Alcance, col: string, id: string, data?: Record<string, unknown> | null): boolean {
  if (a.todo) return true;
  // «proteccion» guarda solo la huella SHA-512 con sal de la clave de JJ Global (nunca la clave); se lee para proteger los libros exportados
  // «biblioteca»: factores de emisión aprobados por JJ Global, por país y año (31/12/2026); solo JJ Global la escribe
  // «sgdocs»: cambios de JJ Global a los POE y manuales del programa, que valen para todos los proyectos
  if (col === 'sistema') return ['sonda', 'paises', 'acceso', 'proteccion', 'sgdocs', 'biblioteca'].includes(id);
  if (col === 'organizaciones') return a.orgs.has(id);
  if (col === 'proyectos') { const p = data?.proyecto as PryArraigo | undefined; return a.prys.has(id) || !!(p?.orgId && a.orgs.has(p.orgId)); }
  const pry = proyectoDeDoc(col, id, data);
  return !!pry && a.prys.has(pry);
}

// Escritura: se comprueban el documento nuevo y el que ya existe (nadie se apropia de lo ajeno)
export function puedeEscribir(a: Alcance, col: string, id: string, nuevo: Record<string, unknown> | null, previo: Record<string, unknown> | null): boolean {
  // Las firmas del acuerdo de confidencialidad solo las crea el servidor (op «firmarConf»); nadie las cambia ni las borra
  if (col === 'gestion' && esDocConfidencialidad(id)) return false;
  if (a.todo) return true;
  // Los hallazgos del auditor los escribe solo el auditor (y JJ Global); la empresa los lee y responde en su estudio (31/12/2026)
  if (col === 'gestion' && id.endsWith('__hallazgos')) return !!a.auditor && a.prys.has(id.split('__')[0]);
  if (!a.escribe) return false;
  if (a.operario && (!COL_OPERARIO.has(col) || (col === 'gestion' && !id.endsWith('__archivo')))) return false; // de «gestion», solo el archivo de evidencias
  if (col === 'sistema') return id === 'sonda';
  if (col === 'organizaciones') {
    const o = (nuevo?.organizacion ?? previo?.organizacion) as OrgArraigo | undefined;
    const pre = previo?.organizacion as OrgArraigo | undefined;
    return !!a.empresaId && (!nuevo || (nuevo.organizacion as OrgArraigo)?.sgdEmpresaId === a.empresaId) && (!pre || pre.sgdEmpresaId === a.empresaId) && !!o;
  }
  if (col === 'proyectos') {
    const p = nuevo?.proyecto as PryArraigo | undefined, pre = previo?.proyecto as PryArraigo | undefined;
    return (!nuevo || !!(p?.orgId && a.orgs.has(p.orgId))) && (!pre || !!(pre.orgId && a.orgs.has(pre.orgId)));
  }
  const pn = nuevo ? proyectoDeDoc(col, id, nuevo) : null, pp = previo ? proyectoDeDoc(col, id, previo) : null;
  return (!nuevo || (!!pn && a.prys.has(pn))) && (!previo || (!!pp && a.prys.has(pp)));
}

// --- resultados que la aplicación deja al sincronizar (instantánea de auditoría) ---
export type ResultadoArraigo = {
  pry: string; ciclo?: string; sello?: string;
  emisiones?: number; remociones?: number; existencia?: number; declarable?: number; superficie?: number;
  fincas?: number; parcelas?: number; individuos?: number; huellaKg?: number; conformidad?: number;
};
export async function resultados(): Promise<Map<string, ResultadoArraigo>> {
  const m = new Map<string, ResultadoArraigo>();
  for (const d of await leerColeccion('gestion')) {
    if (!d.id.endsWith('__auditoria')) continue;
    const s = d.data as { pry?: { id?: string }; ciclo?: string; sello?: string; cifras?: Record<string, number>; resumen?: { conformidad?: number } };
    const id = s.pry?.id; if (!id) continue;
    const c = s.cifras ?? {};
    m.set(id, { pry: id, ciclo: s.ciclo, sello: s.sello, emisiones: c.emisiones, remociones: c.remociones, existencia: c.existencia,
      declarable: c.declarable, superficie: c.superficie, fincas: c.fincas, parcelas: c.parcelas, individuos: c.individuos,
      huellaKg: c.huellaKg, conformidad: s.resumen?.conformidad });
  }
  return m;
}

export const nuevoIdArraigo = (pref: string) => `${pref}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

// Une las facturas guardadas con las que llegan de un equipo: ninguna factura del servidor se pierde porque otro
// equipo guarde una lista más vieja o solo sus cambios. Si la misma factura viene en ambas, gana la marca de tiempo más
// reciente (corrección o anulación) y la anulación nunca se pierde. Las que el equipo eliminó a propósito llegan en
// «borrados» y se quitan. El orden es el de la lista que llega, con las demás al final.
type Reg = { id?: string; cuando?: string; editado?: string; anulado?: string; estado?: string; fecha?: string; [k: string]: unknown };
const marcaReg = (r: Reg) => String(r.editado ?? r.anulado ?? r.cuando ?? '');
export function unirRegistros(previo: Record<string, unknown> | null, nuevo: Record<string, unknown>): Record<string, unknown> {
  const viejos = Array.isArray(previo?.registros) ? (previo!.registros as Reg[]) : [];
  const llegan = Array.isArray(nuevo.registros) ? (nuevo.registros as Reg[]) : [];
  const borr = new Set(Array.isArray(nuevo.borrados) ? (nuevo.borrados as unknown[]).filter((x): x is string => typeof x === 'string') : []);
  const { borrados: _b, parcial: _p, ...resto } = nuevo;
  const porId = new Map<string, Reg>();
  for (const r of viejos) if (r && typeof r.id === 'string') porId.set(r.id, r);
  const vistos = new Set<string>();
  const salida: Reg[] = [];
  for (const r of llegan) {
    if (!r || typeof r.id !== 'string') { salida.push(r); continue; }
    if (vistos.has(r.id)) continue;
    vistos.add(r.id);
    const v = porId.get(r.id);
    salida.push(!v ? r : v.estado === 'anulado' && r.estado !== 'anulado' ? v : marcaReg(v) > marcaReg(r) ? v : r);
  }
  for (const r of viejos) if (r && typeof r.id === 'string' && !vistos.has(r.id)) salida.push(r);
  return { ...resto, registros: borr.size ? salida.filter((r) => !(r && typeof r.id === 'string' && borr.has(r.id))) : salida };
}

// Facturas de un estudio guardadas por mes: el documento del estudio (registros__<proyecto>) queda como índice y cada
// mes va en su propio documento (registros__<proyecto>__AAAA-MM). Así ningún estudio choca con el tamaño máximo,
// aunque tenga miles de facturas. Lo que lee un equipo sigue siendo la lista completa.
export const esIndiceRegistros = (col: string, id: string) => col === 'captura' && id.startsWith('registros__') && id.split('__').length === 2;
const mesDeReg = (r: Reg) => (typeof r?.fecha === 'string' && /^\d{4}-\d{2}/.test(r.fecha) ? r.fecha.slice(0, 7) : 'sin-fecha');
export function conteoRegistros(regs: Reg[]) {
  const porMes: Record<string, number> = {};
  let vigentes = 0;
  for (const r of regs) { if (!r || r.estado === 'anulado') continue; vigentes++; const m = mesDeReg(r); porMes[m] = (porMes[m] ?? 0) + 1; }
  return { total: regs.length, vigentes, porMes };
}
export async function leerRegistrosCompletos(id: string, data: Record<string, unknown>): Promise<Record<string, unknown>> {
  const partes = Array.isArray(data.partes) ? (data.partes as string[]) : [];
  if (!partes.length) return data;
  const regs: Reg[] = Array.isArray(data.registros) ? [...(data.registros as Reg[])] : [];
  for (const m of partes) { const d = await leerDoc('captura', `${id}__${m}`); if (d && Array.isArray(d.data.registros)) regs.push(...(d.data.registros as Reg[])); }
  const { partes: _p, ...resto } = data;
  return { ...resto, registros: regs };
}
export async function guardarRegistrosPorMes(id: string, data: Record<string, unknown>, previo: Record<string, unknown> | null) {
  const regs = Array.isArray(data.registros) ? (data.registros as Reg[]) : [];
  const grupos = new Map<string, Reg[]>();
  for (const r of regs) { const m = mesDeReg(r); if (!grupos.has(m)) grupos.set(m, []); grupos.get(m)!.push(r); }
  const partes = [...grupos.keys()].sort();
  for (const m of partes) await escribirDoc('captura', `${id}__${m}`, { proyecto_id: data.proyecto_id, mes: m, registros: grupos.get(m) });
  const antes = Array.isArray(previo?.partes) ? (previo!.partes as string[]) : [];
  for (const m of antes) if (!grupos.has(m)) await borrarDoc('captura', `${id}__${m}`);
  const conteo = conteoRegistros(regs);
  await escribirDoc('captura', id, { ...data, registros: [], partes, conteo });
  return conteo;
}
