import { createHash } from 'crypto';
import { readJSON, writeJSON } from './store';

// Freno a intentos repetidos de inicio de sesión. Se guarda en el almacén (no en la memoria de un servidor), así vale
// para todas las instancias. Solo se guardan huellas del correo y de la IP, nunca el correo ni la contraseña.
export const VENTANA_MS = 15 * 60_000;
export const MAX_CORREO = 5;   // fallos por cuenta en 15 minutos
export const MAX_IP = 30;      // fallos por dirección IP en 15 minutos

type Freno = { fallos: number[] };
const clave = (tipo: 'correo' | 'ip', v: string) => `sys/frenos/${tipo}-${createHash('sha256').update(v.trim().toLowerCase()).digest('hex').slice(0, 32)}.json`;

export const vigentes = (fallos: number[], ahora = Date.now()) => fallos.filter((t) => ahora - t < VENTANA_MS);

async function fallos(k: string) {
  const f = await readJSON<Freno>(k).catch(() => null);
  return vigentes(Array.isArray(f?.fallos) ? f!.fallos : []);
}

/** ¿Está frenado este correo o esta IP? (la IP es opcional: tras otro servidor todas llegan con la misma) */
export async function frenado(correo: string, ip?: string) {
  const [a, b] = await Promise.all([correo ? fallos(clave('correo', correo)) : [], ip ? fallos(clave('ip', ip)) : []]);
  return a.length >= MAX_CORREO || b.length >= MAX_IP;
}

export async function anotarFallo(correo: string, ip?: string) {
  const ks = [correo ? clave('correo', correo) : '', ip ? clave('ip', ip) : ''].filter(Boolean);
  for (const k of ks) {
    const v = await fallos(k); v.push(Date.now());
    await writeJSON(k, { fallos: v.slice(-60) } satisfies Freno).catch(() => undefined);
  }
}

export async function limpiarFallos(correo: string) {
  if (correo) await writeJSON(clave('correo', correo), { fallos: [] } satisfies Freno).catch(() => undefined);
}

/** IP del cliente según la plataforma (Vercel la fija en x-forwarded-for; no se acepta la que mande el navegador). */
export const ipDe = (h: Headers) => (h.get('x-real-ip') || (h.get('x-forwarded-for') ?? '').split(',')[0]).trim().slice(0, 64);
