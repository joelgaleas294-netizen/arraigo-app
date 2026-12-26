import { randomUUID } from 'node:crypto';
import { readAll, writeJSON } from './store';
import type { Empresa, Usuario } from './acceso';

// Empresas y bitácora de accesos de ARRAIGO, en su propio almacén.
export const nuevoId = () => randomUUID().replace(/-/g, '').slice(0, 16);
export const empresas = () => readAll<Empresa>('sys/empresas/');
export const guardarEmpresa = (e: Empresa) => writeJSON(`sys/empresas/${e.id}.json`, e);
export async function registrar(e: string, u: Pick<Usuario, 'id' | 'nombre'>, accion: string, ref?: string) {
  const ts = new Date().toISOString(), id = `${ts.replace(/[:.]/g, '-')}-${nuevoId().slice(0, 6)}`;
  await writeJSON(`t/${e}/bitacora/${id}.json`, { id, ts, uid: u.id, nombre: u.nombre, accion, ref });
}
