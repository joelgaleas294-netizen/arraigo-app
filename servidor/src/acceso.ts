// Cuentas de ARRAIGO expresadas en permisos: alcance por empresa, escritura y operario.
export type Usuario = {
  id: string; email: string; nombre: string; hash: string; activo: boolean; creado: string; empresaId: string | null;
  rol: 'superadmin' | 'editor' | 'lector'; arraigoRol?: string; arraigoCompleto?: boolean; operarioArraigo?: boolean; arraigoLector?: boolean; auditorArraigo?: boolean; cargo?: string;
};
export type Empresa = { id: string; nombre: string; siglas: string; creado?: string; actualizado?: string };
type UA = { rol: string; operarioArraigo?: boolean; arraigoCompleto?: boolean; arraigoLector?: boolean };
/** ARRAIGO completo de su empresa: trabaja todos los estudios de su empresa, sin ver otras empresas. */
export const arraigoDeEmpresa = (u: UA) => u.rol !== 'superadmin' && !!u.arraigoCompleto;
export const accesoArraigo = (u: UA) => u.rol === 'superadmin' || !!u.operarioArraigo || arraigoDeEmpresa(u) || !!u.arraigoLector;
/** Operario: solo sube facturas. */
export const esOperarioArraigo = (u: UA) => u.rol !== 'superadmin' && !!u.operarioArraigo && !arraigoDeEmpresa(u);
export const esEditor = (u: UA) => u.rol === 'superadmin' || u.rol === 'editor';
