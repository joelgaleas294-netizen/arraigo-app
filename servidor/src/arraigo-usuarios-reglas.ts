// Usuarios propios de ARRAIGO, independientes de los de Origen (05/12/2026).
// Reglas sin acceso al almacén, para poder probarlas: quién administra a quién y qué cuenta equivale en permisos.
import type { Usuario } from './acceso';

export type RolArraigo = 'jj' | 'admin' | 'revisor' | 'operario' | 'lector' | 'auditor';
export const ROLES_ARRAIGO: Record<RolArraigo, string> = {
  jj: 'Administrador de JJ Global (todo el programa)',
  admin: 'Administrador de la empresa (estudios y usuarios de su empresa)',
  revisor: 'Técnico y revisor (sube, corrige y verifica facturas)',
  operario: 'Operario de facturas (solo sube facturas)',
  lector: 'Lector (solo consulta)',
  auditor: 'Auditor externo (consulta y registra sus hallazgos)',
};
export const esRolArraigo = (r: unknown): r is RolArraigo => typeof r === 'string' && r in ROLES_ARRAIGO;

export type UsuarioArraigo = {
  id: string; email: string; nombre: string; cargo?: string; hash: string;
  rol: RolArraigo; empresaId: string | null; activo: boolean;
  creado: string; creadoPor?: string; actualizado?: string; migradoDeOrigen?: boolean;
};
export type UsuarioArraigoPublico = Omit<UsuarioArraigo, 'hash'>;
export const publico = ({ hash: _h, ...x }: UsuarioArraigo): UsuarioArraigoPublico => x;

/** Roles que una cuenta puede dar. JJ Global, todos; el administrador de la empresa, todos menos el de JJ Global. */
export const rolesAsignables = (a: Pick<UsuarioArraigo, 'rol'>): RolArraigo[] =>
  a.rol === 'jj' ? ['jj', 'admin', 'revisor', 'operario', 'lector', 'auditor'] : a.rol === 'admin' ? ['admin', 'revisor', 'operario', 'lector', 'auditor'] : [];

export const administraUsuarios = (a: Pick<UsuarioArraigo, 'rol' | 'activo'>) => a.activo && (a.rol === 'jj' || a.rol === 'admin');

/** ¿Puede ver y cambiar la cuenta «x»? JJ Global, cualquiera; el administrador, solo las de su empresa y nunca las de JJ Global. */
export function administraA(a: Pick<UsuarioArraigo, 'rol' | 'activo' | 'empresaId'>, x: Pick<UsuarioArraigo, 'rol' | 'empresaId'>) {
  if (!administraUsuarios(a)) return false;
  if (a.rol === 'jj') return true;
  return !!a.empresaId && x.empresaId === a.empresaId && x.rol !== 'jj';
}

/** Empresa de una cuenta nueva o editada: JJ Global la elige (ninguna para otra cuenta de JJ Global); el administrador, siempre la suya. */
export function empresaDeCuenta(a: Pick<UsuarioArraigo, 'rol' | 'empresaId'>, rol: RolArraigo, pedida: string | null | undefined): string | null {
  if (rol === 'jj') return null;
  if (a.rol === 'jj') return pedida ? String(pedida) : null;
  return a.empresaId;
}

/** Siempre queda al menos una cuenta activa de JJ Global. */
export function quedaJJ(todos: Pick<UsuarioArraigo, 'id' | 'rol' | 'activo'>[], id: string, rolNuevo: RolArraigo, activoNuevo: boolean) {
  return todos.some((y) => (y.id === id ? rolNuevo === 'jj' && activoNuevo : y.rol === 'jj' && y.activo));
}

/** Equivalencia con los permisos de la base central de ARRAIGO (alcance por empresa, escritura y operario). */
export function comoUsuario(x: UsuarioArraigo): Usuario {
  const base = { id: x.id, email: x.email, nombre: x.nombre, hash: x.hash, activo: x.activo, creado: x.creado, arraigoRol: x.rol } as unknown as Usuario;
  if (x.rol === 'jj') return { ...base, rol: 'superadmin', empresaId: null };
  if (x.rol === 'admin' || x.rol === 'revisor') return { ...base, rol: 'editor', empresaId: x.empresaId, arraigoCompleto: true };
  if (x.rol === 'operario') return { ...base, rol: 'lector', empresaId: x.empresaId, operarioArraigo: true };
  if (x.rol === 'auditor') return { ...base, rol: 'lector', empresaId: x.empresaId, arraigoLector: true, auditorArraigo: true };
  return { ...base, rol: 'lector', empresaId: x.empresaId, arraigoLector: true };
}

export const claveValida = (c: string) => typeof c === 'string' && c.length >= 8 && c.length <= 200;
export const correoValido = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 200;
