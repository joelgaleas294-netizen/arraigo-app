import bcrypt from 'bcryptjs';
import * as repo from './repo';
import { usuarioArraigoDeToken } from './arraigo-db';
import { usuariosArraigo, guardarUsuarioArraigo } from './arraigo-usuarios';
import {
  ROLES_ARRAIGO, esRolArraigo, rolesAsignables, administraUsuarios, administraA, empresaDeCuenta, quedaJJ, comoUsuario, publico,
  claveValida, correoValido, type UsuarioArraigo,
} from './arraigo-usuarios-reglas';

// Usuarios de ARRAIGO, administrados desde la propia aplicación (independientes de Origen).
// JJ Global administra todas las cuentas; el administrador de una empresa, solo las de su empresa.
// POST { op: 'yo' | 'lista' | 'crear' | 'editar' | 'alternar' | 'clave' | 'miClave', ... }
const json = (o: unknown, status = 200) => Response.json(o, { status, headers: { 'Cache-Control': 'no-store' } });
const no = (error: string, status = 400) => json({ ok: false, error }, status);
const txt = (v: unknown, n = 200) => String(v ?? '').trim().slice(0, n);

export async function POST(req: Request) {
  const a = await usuarioArraigoDeToken(req);
  if (!a) return json({ ok: false, code: 'unauthenticated' }, 401);
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return no('Solicitud no válida.'); }
  const op = txt(b.op, 20), ahora = new Date().toISOString();
  const registrar = (e: string | null, que: string, ref: string) => (e ? repo.registrar(e, comoUsuario(a), que, ref).catch(() => {}) : Promise.resolve());

  if (op === 'yo') return json({ ok: true, yo: publico(a), administra: administraUsuarios(a), roles: ROLES_ARRAIGO, asignables: rolesAsignables(a) });

  // Cambio de la propia contraseña: cualquiera, con la contraseña actual
  if (op === 'miClave') {
    const actual = String(b.actual ?? ''), nueva = String(b.nueva ?? '');
    if (!(await bcrypt.compare(actual, a.hash))) return no('La contraseña actual no es correcta.', 403);
    if (!claveValida(nueva)) return no('La contraseña nueva debe tener al menos 8 caracteres.');
    await guardarUsuarioArraigo({ ...a, hash: await bcrypt.hash(nueva, 10), actualizado: ahora });
    return json({ ok: true, aviso: 'Contraseña cambiada. Vuelva a entrar con la nueva.' });
  }

  if (!administraUsuarios(a)) return no('Solo JJ Global y el administrador de la empresa administran usuarios.', 403);
  const todos = await usuariosArraigo();
  const empresas = await repo.empresas();
  const nomEmpresa = (id: string | null) => (id ? empresas.find((e) => e.id === id)?.nombre ?? id : 'JJ Global');

  if (op === 'lista') {
    const lista = todos.filter((x) => administraA(a, x) || x.id === a.id).map(publico).sort((x, y) => x.nombre.localeCompare(y.nombre));
    const es = (a.rol === 'jj' ? empresas : empresas.filter((e) => e.id === a.empresaId)).map((e) => ({ id: e.id, nombre: e.nombre, siglas: e.siglas }));
    return json({ ok: true, usuarios: lista, empresas: es, empresasPropias: a.rol === 'jj', roles: ROLES_ARRAIGO, asignables: rolesAsignables(a), yo: a.id });
  }

  // Empresas de ARRAIGO: solo JJ Global las crea o les cambia el nombre (ya no vienen de Origen)
  if (op === 'empresa') {
    if (a.rol !== 'jj') return no('Solo JJ Global administra las empresas.', 403);
    const nombre = txt(b.nombre, 160), siglas = txt(b.siglas, 8).toUpperCase(), id = txt(b.id, 80);
    if (!nombre || !/^[A-Z0-9]{2,8}$/.test(siglas)) return no('Indique el nombre y las siglas de la empresa (2 a 8 letras o números).');
    if (empresas.some((e) => e.siglas === siglas && e.id !== id)) return no('Ya existe una empresa con esas siglas.');
    const previa = id ? empresas.find((e) => e.id === id) : undefined;
    if (id && !previa) return no('La empresa no existe.', 404);
    const e = { ...(previa ?? { id: repo.nuevoId(), creado: ahora }), nombre, siglas, actualizado: ahora };
    await repo.guardarEmpresa(e);
    await registrar(e.id, previa ? 'Cambió los datos de la empresa' : 'Creó la empresa en ARRAIGO', siglas);
    return json({ ok: true, empresa: { id: e.id, nombre, siglas }, aviso: previa ? 'Empresa actualizada.' : 'Empresa creada en ARRAIGO.' });
  }

  if (op === 'crear') {
    const nombre = txt(b.nombre, 120), email = txt(b.email).toLowerCase(), cargo = txt(b.cargo, 120), clave = String(b.clave ?? '');
    const rol = b.rol;
    if (!esRolArraigo(rol) || !rolesAsignables(a).includes(rol)) return no('Rol no permitido.', 403);
    if (!nombre || !correoValido(email)) return no('Indique nombre y correo válidos.');
    if (todos.some((x) => x.email === email)) return no('Ya existe un usuario de ARRAIGO con ese correo.');
    if (!claveValida(clave)) return no('La contraseña inicial debe tener al menos 8 caracteres.');
    const empresaId = empresaDeCuenta(a, rol, txt(b.empresaId, 80) || null);
    if (rol !== 'jj' && (!empresaId || !empresas.some((e) => e.id === empresaId))) return no('Seleccione la empresa del usuario.');
    const x: UsuarioArraigo = { id: repo.nuevoId(), email, nombre, cargo: cargo || undefined, hash: await bcrypt.hash(clave, 10), rol, empresaId, activo: true, creado: ahora, creadoPor: a.nombre };
    await guardarUsuarioArraigo(x);
    await registrar(empresaId, 'Creó un usuario de ARRAIGO', `${nombre} · ${ROLES_ARRAIGO[rol]}`);
    return json({ ok: true, usuario: publico(x), aviso: `Usuario creado en ARRAIGO (${nomEmpresa(empresaId)}). Entregue la contraseña inicial por un canal seguro.` });
  }

  const x = todos.find((y) => y.id === txt(b.id, 80));
  if (!x || !administraA(a, x)) return no('Operación no permitida.', 403);

  if (op === 'editar') {
    if (x.id === a.id) return no('No puede cambiar su propio acceso desde aquí.', 403);
    const nombre = txt(b.nombre, 120) || x.nombre, cargo = txt(b.cargo, 120);
    const rol = b.rol ?? x.rol;
    if (!esRolArraigo(rol) || (rol !== x.rol && !rolesAsignables(a).includes(rol))) return no('Rol no permitido.', 403);
    const empresaId = empresaDeCuenta(a, rol, txt(b.empresaId, 80) || x.empresaId);
    if (rol !== 'jj' && (!empresaId || !empresas.some((e) => e.id === empresaId))) return no('Seleccione la empresa del usuario.');
    if (!quedaJJ(todos, x.id, rol, x.activo)) return no('Debe quedar al menos un administrador de JJ Global.');
    await guardarUsuarioArraigo({ ...x, nombre, cargo: cargo || undefined, rol, empresaId, actualizado: ahora });
    await registrar(empresaId, 'Cambió el acceso de un usuario de ARRAIGO', `${nombre} · ${ROLES_ARRAIGO[rol]}`);
    return json({ ok: true, aviso: `Acceso de ${nombre} actualizado: ${ROLES_ARRAIGO[rol]}.` });
  }

  if (op === 'alternar') {
    if (x.id === a.id) return no('No puede desactivar su propia cuenta.', 403);
    if (!quedaJJ(todos, x.id, x.rol, !x.activo)) return no('Debe quedar al menos un administrador de JJ Global.');
    await guardarUsuarioArraigo({ ...x, activo: !x.activo, actualizado: ahora });
    await registrar(x.empresaId, x.activo ? 'Desactivó un usuario de ARRAIGO' : 'Reactivó un usuario de ARRAIGO', x.nombre);
    return json({ ok: true, aviso: x.activo ? 'Usuario desactivado: ya no puede entrar a ARRAIGO.' : 'Usuario reactivado.' });
  }

  if (op === 'clave') {
    const clave = String(b.clave ?? '');
    if (!claveValida(clave)) return no('La contraseña nueva debe tener al menos 8 caracteres.');
    await guardarUsuarioArraigo({ ...x, hash: await bcrypt.hash(clave, 10), actualizado: ahora });
    await registrar(x.empresaId, 'Restableció la contraseña de un usuario de ARRAIGO', x.nombre);
    return json({ ok: true, aviso: 'Contraseña restablecida. Entréguela por un canal seguro; sus sesiones abiertas se cierran.' });
  }

  return no('Operación no válida.');
}
