import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import * as repo from './repo';
import { secretoBytes, huellaClave } from './secreto';
import { frenado as frenadoCuenta, anotarFallo, limpiarFallos } from './frenos';
import { usuariosArraigo } from './arraigo-usuarios';
import { comoUsuario } from './arraigo-usuarios-reglas';


// Acceso a la aplicación ARRAIGO con sus cuentas propias (independientes de Origen desde el 05/12/2026).
// POST {email, clave} → token firmado (12 h, audiencia «arraigo»). GET con «Authorization: Bearer» → comprueba el token.
// El servidor de ARRAIGO consulta aquí antes de entregar la aplicación; las contraseñas se guardan solo como huella bcrypt.
const secreto = secretoBytes;
const json = (o: unknown, status = 200) => Response.json(o, { status, headers: { 'Cache-Control': 'no-store' } });

const intentos = new Map<string, number[]>(); // freno a intentos repetidos, por IP (mejor esfuerzo)
function frenado(ip: string) {
  const ahora = Date.now(), v = (intentos.get(ip) ?? []).filter((t) => ahora - t < 15 * 60_000);
  v.push(ahora); intentos.set(ip, v);
  return v.length > 40; // por IP es amplio: las entradas que llegan por el servidor de ARRAIGO comparten su IP
}

export async function POST(req: Request) {
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'x';
  if (frenado(ip)) return json({ ok: false, error: 'Demasiados intentos. Espere unos minutos.' }, 429);
  let b: { email?: string; clave?: string };
  try { b = await req.json(); } catch { return json({ ok: false, error: 'Solicitud no válida.' }, 400); }
  const email = String(b.email ?? '').trim().toLowerCase(), clave = String(b.clave ?? '');
  const fr = 'arraigo:' + email; // los intentos fallidos de ARRAIGO se cuentan aparte de los de Origen
  if (email && await frenadoCuenta(fr)) return json({ ok: false, error: 'Demasiados intentos fallidos. Espere 15 minutos.' }, 429);
  const u = email ? (await usuariosArraigo()).find((x) => x.email === email && x.activo && x.hash) : undefined;
  if (!u || !clave || !(await bcrypt.compare(clave, u.hash))) { if (email) await anotarFallo(fr); return json({ ok: false, error: 'Credenciales incorrectas.' }, 401); }
  await limpiarFallos(fr);
  const token = await new SignJWT({ uid: u.id, hf: huellaClave(u.hash) }).setProtectedHeader({ alg: 'HS256' }).setAudience('arraigo')
    .setIssuedAt().setExpirationTime('12h').sign(secreto());
  if (u.empresaId) await repo.registrar(u.empresaId, comoUsuario(u), 'Inició sesión en ARRAIGO').catch(() => {});
  return json({ ok: true, token, nombre: u.nombre, rol: u.rol });
}

export async function GET(req: Request) {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return json({ ok: false }, 401);
  try {
    const { payload } = await jwtVerify(token, secreto(), { audience: 'arraigo' });
    const u = (await usuariosArraigo()).find((x) => x.id === payload.uid && x.activo);
    if (!u || typeof payload.hf !== 'string' || payload.hf !== huellaClave(u.hash)) return json({ ok: false }, 401);
    return json({ ok: true, nombre: u.nombre, rol: u.rol, exp: payload.exp });
  } catch {
    return json({ ok: false }, 401);
  }
}
