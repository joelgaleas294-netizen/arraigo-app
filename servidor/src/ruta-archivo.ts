import { usuarioDeToken, alcanceDe, puedeLeer, puedeEscribir, leerDoc, leerRegistrosCompletos, leerColeccion } from './arraigo-db';
import { guardarOriginal, guardarParte, listaOriginales, leerOriginal, apartarOriginales, pryDeClave, pryValido, mesValido, MAX_ARCHIVO, MES_DOCUMENTOS, verEnNavegador } from './arraigo-archivos';
import { adjuntosVigentes, origenDeAdjunto } from './arraigo-reinicio-reglas';
import { PRY_PROGRAMA } from './arraigo-confidencialidad';

/** ¿El adjunto de un documento del estudio (no factura) está anotado en alguno de sus documentos? Se busca en los
 *  documentos de gestión, beneficio, insumos y fincas del estudio. */
async function documentoDelEstudio(pry: string, adjuntoId: string) {
  if (!/^ev-[a-z0-9-]{4,40}$/.test(adjuntoId)) return false;
  for (const col of ['gestion', 'beneficio', 'insumos', 'fincas', 'parcelas', 'podas', 'perfil']) {
    let docs: { id: string; data: Record<string, unknown> }[] = [];
    try { docs = await leerColeccion(col); } catch { continue; }
    for (const d of docs) if ((d.id.includes(pry) || col === 'fincas' || col === 'parcelas' || col === 'podas' || col === 'perfil') && JSON.stringify(d.data).includes('"' + adjuntoId + '"')) return true;
  }
  return false;
}

/** Adjuntos de las facturas que hoy existen en el estudio: un original solo entra si pertenece a una de ellas. */
async function adjuntosDelEstudio(pry: string) {
  const id = 'registros__' + pry;
  const d = await leerDoc('captura', id);
  const c = d ? await leerRegistrosCompletos(id, d.data) : { registros: [] };
  return adjuntosVigentes(Array.isArray(c.registros) ? (c.registros as Record<string, unknown>[]) : []);
}

// Originales de las facturas de ARRAIGO. La aplicación llama por medio de su propio servidor, que añade el token.
// POST ?op=subir  (cuerpo: el archivo; cabecera x-arraigo-meta: JSON con pry, mes, fuente, numero, nombre, sello, adjuntoId)
// POST { op: 'lista', pry, mes? }   → archivos guardados del estudio
// POST { op: 'bajar', clave }       → el archivo
// Solo quien puede escribir en el estudio sube; solo quien puede leerlo ve y descarga.
const json = (o: unknown, status = 200) => Response.json(o, { status, headers: { 'Cache-Control': 'no-store' } });
const docPry = (pry: string) => ({ proyecto_id: pry });

export async function POST(req: Request) {
  const u = await usuarioDeToken(req);
  if (!u) return json({ ok: false, code: 'unauthenticated' }, 401);
  const a = await alcanceDe(u);
  const op = new URL(req.url).searchParams.get('op');

  if (op === 'subir' || op === 'parte') {
    let m: Record<string, unknown>;
    try { m = JSON.parse(decodeURIComponent(req.headers.get('x-arraigo-meta') ?? '')); } catch { return json({ ok: false, error: 'Datos del archivo no válidos.' }, 400); }
    const pry = String(m.pry ?? ''), mes = String(m.mes ?? '');
    if (!pryValido(pry) || !mesValido(mes)) return json({ ok: false, error: 'Estudio o mes no válido.' }, 400);
    // Documentos del programa (POE y manuales, 15/12/2026): solo JJ Global los sube, y valen para todos los proyectos
    const programa = pry === PRY_PROGRAMA;
    if (programa && (!a.todo || mes !== MES_DOCUMENTOS)) return json({ ok: false, code: 'invalid_argument', error: 'Solo JJ Global cambia los documentos del programa.' }, 403);
    if (!programa && !puedeEscribir(a, 'captura', 'registros__' + pry, docPry(pry), null)) {
      console.warn('[arraigo-archivo] subida rechazada', JSON.stringify({ uid: u.id, rol: u.rol, empresa: u.empresaId, pry, mes, escribe: a.escribe, operario: !!a.operario, orgs: [...a.orgs], prys: [...a.prys] }));
      return json({ ok: false, code: 'invalid_argument', error: 'Sin permiso en este estudio.' }, 403);
    }
    // Solo entra el original de una factura que existe en el estudio (así un equipo con datos viejos no repuebla un
    // estudio reiniciado con fotos de facturas que ya no están)
    const adj = String(m.adjuntoId ?? '');
    const pertenece = programa ? /^ev-[a-z0-9-]{4,40}$/.test(adj) : mes === MES_DOCUMENTOS ? await documentoDelEstudio(pry, adj) : (await adjuntosDelEstudio(pry)).has(origenDeAdjunto(adj));
    if (!pertenece) return json({ ok: false, code: 'sin_factura', error: mes === MES_DOCUMENTOS ? 'El documento no está anotado en el estudio.' : 'La factura de este archivo no está registrada en el estudio.' }, 409);
    const largo = Number(req.headers.get('content-length') ?? 0);
    if (largo > MAX_ARCHIVO) return json({ ok: false, error: 'El archivo pasa de 4 MB.' }, 413);
    let datos: Buffer = Buffer.from(await req.arrayBuffer());
    // Documentos grandes: llegan en partes de hasta 4 MB (solo documentos del estudio, no facturas)
    if (op === 'parte') {
      if (mes !== MES_DOCUMENTOS) return json({ ok: false, error: 'Solo los documentos del estudio se envían en partes.' }, 400);
      try {
        const completo = await guardarParte(pry, String(m.subida ?? ''), Number(m.i), Number(m.n), datos);
        if (!completo) return json({ ok: true, parte: Number(m.i) + 1, de: Number(m.n) });
        datos = completo;
      } catch (e) { return json({ ok: false, error: e instanceof Error ? e.message : 'No se pudo guardar la parte.' }, 400); }
    }
    try {
      const g = await guardarOriginal(datos, {
        pry, mes, fuente: String(m.fuente ?? ''), numero: String(m.numero ?? ''), nombre: String(m.nombre ?? 'factura'),
        sello: String(m.sello ?? ''), adjuntoId: String(m.adjuntoId ?? ''), por: u.nombre, cuando: new Date().toISOString(),
      });
      return json({ ok: true, clave: g.clave, bytes: g.bytes, sha256: g.sha256, mes: g.mes });
    } catch (e) {
      return json({ ok: false, error: e instanceof Error ? e.message : 'No se pudo guardar.' }, 400);
    }
  }

  let b: { op?: string; pry?: string; mes?: string; clave?: string; parte?: number };
  try { b = await req.json(); } catch { return json({ ok: false, error: 'Solicitud no válida.' }, 400); }
  if (b.op === 'lista') {
    const pry = String(b.pry ?? '');
    if (!pryValido(pry) || !puedeLeer(a, 'captura', 'registros__' + pry, docPry(pry))) return json({ ok: true, archivos: [] });
    return json({ ok: true, archivos: await listaOriginales(pry, b.mes && mesValido(b.mes) ? b.mes : undefined) });
  }
  // JJ Global: los originales que no pertenecen a ninguna factura del estudio pasan a la carpeta de respaldos (no se borran)
  if (b.op === 'apartarSueltos') {
    const pry = String(b.pry ?? '');
    if (!a.todo || !pryValido(pry)) return json({ ok: false, error: 'Sin permiso.' }, 403);
    const vig = await adjuntosDelEstudio(pry);
    const sueltos = (await listaOriginales(pry)).filter((o) => o.mes !== MES_DOCUMENTOS && !vig.has(origenDeAdjunto(o.adjuntoId)));
    return json({ ok: true, apartados: await apartarOriginales(pry, sueltos.map((o) => o.clave), 'sueltos-' + new Date().toISOString().slice(0, 10)) });
  }
  if (b.op === 'bajar') {
    const clave = String(b.clave ?? ''), pry = pryDeClave(clave);
    // Los documentos del programa los lee cualquier cuenta de ARRAIGO; los de un estudio, solo quien puede verlo
    if (!pry || (pry !== PRY_PROGRAMA && !puedeLeer(a, 'captura', 'registros__' + pry, docPry(pry)))) return json({ ok: false, error: 'No encontrado.' }, 404);
    const f = await leerOriginal(clave);
    if (!f) return json({ ok: false, error: 'No encontrado.' }, 404);
    // Documentos grandes: se entregan en partes de 3,5 MB (límite de respuesta de la plataforma); el equipo las une
    const TAM = 3_500_000, total = Math.max(1, Math.ceil(f.datos.length / TAM));
    const parte = (b as { parte?: unknown }).parte;
    if (parte != null || total > 1) {
      const k = Math.min(Math.max(0, Number(parte ?? 0) | 0), total - 1);
      return new Response(new Uint8Array(f.datos.subarray(k * TAM, (k + 1) * TAM)), { headers: { 'content-type': 'application/octet-stream', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'x-partes': String(total), 'x-parte': String(k), 'x-tipo': f.mime } });
    }
    const ver = verEnNavegador(f.mime);
    return new Response(new Uint8Array(f.datos), { headers: { 'content-type': ver ? f.mime : 'application/octet-stream', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': 'sandbox', 'content-disposition': (ver ? 'inline' : 'attachment') + '; filename="' + (clave.split('/').pop() ?? 'archivo').replace(/[^A-Za-z0-9._-]/g, '_') + '"' } });
  }
  return json({ ok: false, error: 'Operación no válida.' }, 400);
}
