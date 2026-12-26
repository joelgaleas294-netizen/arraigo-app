// Acuerdo de confidencialidad del Programa ARRAIGO (15/12/2026, pedido de Joel Galeas). Protege los datos y la información
// de los clientes del programa; lo de cada empresa se maneja en sus contratos aparte. Cada persona con acceso a la plataforma,
// incluidos los verificadores externos, lo firma una sola vez en el espacio del programa (PRY_PROGRAMA) y vale para todos
// los proyectos. La firma la arma el servidor con la identidad de la sesión y su propia
// hora: el equipo no puede firmar por otra persona ni cambiar la fecha. Una firma no se modifica ni se borra; si el acuerdo
// cambia de versión, se firma de nuevo. Reglas puras para poder probarlas sin servidor.
import { createHash } from 'node:crypto';

export const CONF_TIPOS = ['usuario', 'organizacion', 'verificador'] as const;
export type ConfTipo = (typeof CONF_TIPOS)[number];
const PRY = /^pry-[a-z0-9-]{3,40}$/;
const UID = /^[A-Za-z0-9_-]{3,80}$/;
export const confTipoValido = (t: unknown): t is ConfTipo => typeof t === 'string' && (CONF_TIPOS as readonly string[]).includes(t);
export const confVersionValida = (v: unknown) => typeof v === 'string' && /^\d{1,3}$/.test(v);

/** Identificador del documento de una firma: un documento por persona, tipo de firma y versión del acuerdo */
export function confId(pry: string, tipo: ConfTipo, version: string, uid: string): string | null {
  if (!PRY.test(pry) || !confTipoValido(tipo) || !confVersionValida(version) || !UID.test(uid)) return null;
  return `${pry}__conf__${tipo}__v${version}__${uid}`;
}
export const esDocConfidencialidad = (id: string) => /__conf__(usuario|organizacion|verificador)__v\d{1,3}__[A-Za-z0-9_-]{3,80}$/.test(id);

const txt = (v: unknown, n = 200) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

export type FirmaEntrada = { pry: string; tipo: unknown; version: unknown; textoSha256: unknown; trazo?: unknown; datos?: Record<string, unknown> };
export type Firmante = { id: string; nombre: string; email?: string; rol?: string | null };

/** Arma el documento de la firma, o explica por qué no. La identidad, la hora y la dirección vienen del servidor. */
export function armarFirma(e: FirmaEntrada, u: Firmante, cuando: string, ip = '', agente = ''):
  { ok: true; id: string; data: Record<string, unknown> } | { ok: false; error: string } {
  if (!PRY.test(String(e.pry ?? ''))) return { ok: false, error: 'Estudio no válido.' };
  if (!confTipoValido(e.tipo)) return { ok: false, error: 'Tipo de firma no válido.' };
  const version = String(e.version ?? '');
  if (!confVersionValida(version)) return { ok: false, error: 'Versión del acuerdo no válida.' };
  const sha = String(e.textoSha256 ?? '');
  if (!/^[a-f0-9]{64}$/.test(sha)) return { ok: false, error: 'Falta la huella del texto firmado.' };
  const trazo = String(e.trazo ?? '');
  if (trazo && (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(trazo) || trazo.length > 80_000)) return { ok: false, error: 'La firma dibujada no es válida.' };
  const d = e.datos ?? {};
  const datos = {
    nombre: txt(d.nombre, 120) || txt(u.nombre, 120), cargo: txt(d.cargo, 120), organizacion: txt(d.organizacion, 160),
    identidad: txt(d.identidad, 40), lugar: txt(d.lugar, 120), acepta: d.acepta === true,
  };
  if (!datos.acepta) return { ok: false, error: 'Debe marcar que leyó y acepta el acuerdo.' };
  if (!datos.nombre) return { ok: false, error: 'Escriba su nombre completo.' };
  if (!trazo && !datos.identidad) return { ok: false, error: 'Dibuje su firma o escriba su número de identidad.' };
  if (e.tipo === 'organizacion') return { ok: false, error: 'El acuerdo del programa lo firman las personas; lo de cada empresa va en su contrato.' };
  if (e.tipo === 'verificador' && !datos.organizacion) return { ok: false, error: 'Escriba el organismo verificador.' };
  const id = confId(e.pry, e.tipo, version, u.id);
  if (!id) return { ok: false, error: 'Firma no válida.' };
  const firma = { uid: u.id, cuenta: txt(u.nombre, 120), email: txt(u.email, 160), rol: txt(u.rol ?? '', 40), tipo: e.tipo, version,
    textoSha256: sha, fecha: cuando, ip: txt(ip, 60), agente: txt(agente, 200), trazo, ...datos };
  const sello = createHash('sha256').update(JSON.stringify(firma)).digest('hex');
  return { ok: true, id, data: { proyecto_id: e.pry, conf: e.pry, firma: { ...firma, sello } } };
}

/** Lo que se entrega al leer las firmas de un estudio (sin el agente del navegador) */
export function firmaPublica(data: Record<string, unknown>) {
  const f = (data?.firma ?? {}) as Record<string, unknown>;
  const { agente: _a, ...resto } = f; void _a;
  return resto;
}

// Documentos del programa (POE y manuales) que JJ Global cambia desde ARRAIGO para todos los proyectos: sus archivos se
// guardan en un espacio propio del almacén de originales, que cualquier cuenta de ARRAIGO puede leer y solo JJ Global escribe.
export const PRY_PROGRAMA = 'pry-programa-sg';
