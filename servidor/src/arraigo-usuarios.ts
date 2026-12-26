import { readAll, writeJSON } from './store';
import type { UsuarioArraigo } from './arraigo-usuarios-reglas';

// Directorio de usuarios de ARRAIGO, en su propio almacén. No tiene ninguna relación con las cuentas de Origen.
const RAIZ = 'sys/arraigo-usuarios/';
export const guardarUsuarioArraigo = (u: UsuarioArraigo) => writeJSON(`${RAIZ}${u.id}.json`, u);
export const usuariosArraigo = () => readAll<UsuarioArraigo>(RAIZ);
