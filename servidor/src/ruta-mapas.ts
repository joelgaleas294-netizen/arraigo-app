import { usuarioDeToken } from './arraigo-db';
import { sesionesGoogle } from './google-teselas';


// Imagen satelital de Google para el mapa interactivo de biomasa de ARRAIGO (10/12/2026). Misma sesión de teselas que
// los mapas del programa, con la cuenta de ARRAIGO (token «Bearer» que añade el servidor de la aplicación).
// La clave va restringida por sitio web a dominio de ARRAIGO. Sin sesión válida no se entrega.
export async function GET(req: Request) {
  const u = await usuarioDeToken(req);
  if (!u) return Response.json({ disponible: false }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  try {
    const s = await sesionesGoogle();
    return Response.json(s ? { disponible: true, ...s } : { disponible: false }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (x) {
    return Response.json({ disponible: false, error: (x as Error).message }, { headers: { 'Cache-Control': 'no-store' } });
  }
}
