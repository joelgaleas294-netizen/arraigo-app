
// Teselas de Google Maps (Map Tiles API, oficial): imagen satelital más reciente que la de Esri en zonas rurales.
// Requiere la variable GOOGLE_MAPS_API_KEY (Google Cloud → «Map Tiles API» habilitada, clave restringida por sitio
// web a el dominio de ARRAIGO y a la API Map Tiles). Sin clave, el mapa sigue con las capas de Esri.
// La sesión de Google dura unas dos semanas: se reutiliza en memoria hasta un día antes de vencer.
export type TipoGoogle = 'satelite' | 'hibrido';
type Sesion = { session: string; expira: number; tileWidth?: number };
const cache = new Map<TipoGoogle, Sesion>();

export const claveGoogle = () => process.env.GOOGLE_MAPS_API_KEY?.trim() || '';

async function crear(tipo: TipoGoogle): Promise<Sesion> {
  const cuerpo = { mapType: 'satellite', language: 'es-419', region: 'HN', ...(tipo === 'hibrido' ? { layerTypes: ['layerRoadmap'] } : {}) };
  const r = await fetch(`https://tile.googleapis.com/v1/createSession?key=${encodeURIComponent(claveGoogle())}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Referer: process.env.SITIO_URL || 'https://arraigo.jjglobalsa.com/' }, body: JSON.stringify(cuerpo), cache: 'no-store',
  });
  if (!r.ok) throw new Error(`Google Map Tiles respondió ${r.status}`);
  const j = (await r.json()) as { session: string; expiry: string; tileWidth?: number };
  return { session: j.session, expira: Number(j.expiry) * 1000, tileWidth: j.tileWidth };
}

export async function sesionesGoogle(): Promise<{ key: string; satelite: string; hibrido: string } | null> {
  if (!claveGoogle()) return null;
  const una = async (t: TipoGoogle) => {
    const c = cache.get(t);
    if (c && c.expira - Date.now() > 86_400_000) return c.session;
    const s = await crear(t); cache.set(t, s); return s.session;
  };
  const [satelite, hibrido] = await Promise.all([una('satelite'), una('hibrido')]);
  return { key: claveGoogle(), satelite, hibrido };
}
