import { createHash, timingSafeEqual } from 'crypto';

// Clave con la que se firman las sesiones de ARRAIGO. Es propia: no debe ser la misma de Origen.
// En producción debe venir de la variable AUTH_SECRET (32 caracteres o más). La clave de desarrollo solo sirve en local:
// si en producción faltara, se registra el error y el superadministrador ve el aviso en la plataforma.
const DESARROLLO = 'dev-secret-cambiar-en-produccion-0123456789';

export const enProduccion = () => process.env.VERCEL_ENV === 'production';
export const secretoConfigurado = () => (process.env.AUTH_SECRET ?? '').length >= 32;

export function secretoTexto(): string {
  const s = process.env.AUTH_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.VERCEL) throw new Error('Falta AUTH_SECRET (32 caracteres o más) en el proyecto de ARRAIGO.');
  return s || DESARROLLO;
}
export const secretoBytes = () => new TextEncoder().encode(secretoTexto());

/** Huella corta de la contraseña guardada: si la contraseña cambia, las sesiones abiertas dejan de valer. */
export const huellaClave = (hash: string | undefined) => createHash('sha256').update(`${hash ?? ''}|${secretoTexto()}`).digest('hex').slice(0, 16);

/** Comparación de textos en tiempo constante (tokens de enlaces). */
export function igualSeguro(a: string, b: string): boolean {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}
