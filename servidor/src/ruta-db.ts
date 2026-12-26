import { unirArchivoEvidencias, unirBitacoraEstudio, unirBeneficio } from './arraigo-archivo-union';
import * as repo from './repo';
import { usuariosArraigo } from './arraigo-usuarios';
import {
  usuarioDeToken, alcanceDe, unirRegistros, esIndiceRegistros, leerRegistrosCompletos, guardarRegistrosPorMes, puedeLeer, puedeEscribir, partir, partirCol,
  leerDoc, escribirDoc, borrarDoc, leerColeccion,
} from './arraigo-db';
import { notificar } from './notificaciones';
import { fechasRespaldo, restaurarDoc } from './arraigo-respaldo';
import { reiniciarFacturas } from './arraigo-reinicio';
import { filtrarReiniciadas, type Reinicio } from './arraigo-reinicio-reglas';
import { pryValido } from './arraigo-archivos';
import { numerarParcela, corregirChoque } from './arraigo-parcela-numero';
import { revisarParcela, protegerEmitidos, borradoProhibido, quienDe } from './arraigo-protecciones';
import { armarFirma, firmaPublica, esDocConfidencialidad, PRY_PROGRAMA, type FirmaEntrada } from './arraigo-confidencialidad';

// Base central de ARRAIGO. La aplicación llama por medio de su propio servidor (que añade el token de la sesión).
// POST { op: 'get'|'set'|'delete', ruta: 'coleccion/id', data? }
// POST { op: 'list', col, where?: { campo, valor } }
// POST { op: 'empresas' } → empresas a las que la cuenta puede vincular una organización
// Un rechazo de permiso responde code «invalid_argument», que la aplicación ya trata como «sin acceso de edición».
const json = (o: unknown, status = 200) => Response.json(o, { status, headers: { 'Cache-Control': 'no-store' } });
const negado = () => json({ ok: false, code: 'invalid_argument', error: 'Sin permiso para este documento.' }, 403);
const MAX = 4_000_000; // bytes por documento (las facturas de un estudio de un año completo pasan del millón)
const ultimoAviso = new Map<string, number>(); // uid → último aviso (ms), mejor esfuerzo por instancia

export async function POST(req: Request) {
  const u = await usuarioDeToken(req);
  if (!u) return json({ ok: false, code: 'unauthenticated' }, 401);
  let b: { op?: string; ruta?: string; col?: string; data?: unknown; where?: { campo?: string; valor?: unknown } };
  try { b = await req.json(); } catch { return json({ ok: false, error: 'Solicitud no válida.' }, 400); }
  const a = await alcanceDe(u);

  // Lectura en paquete (06/12/2026): al abrir un estudio la aplicación hacía unas 35 lecturas una tras otra (≈ 350 ms
  // cada una, más de 10 s en total) y mientras tanto veía su archivo y sus datos vacíos. Ahora pide todo en una sola
  // llamada; el servidor lee en paralelo con los mismos permisos de siempre. Solo lectura: get y list.
  if (b.op === 'varios') {
    const pedidos = Array.isArray((b as { pedidos?: unknown }).pedidos) ? ((b as { pedidos: unknown[] }).pedidos).slice(0, 80) : [];
    const cols = new Map<string, ReturnType<typeof leerColeccion>>();
    const coleccion = (c: string) => { if (!cols.has(c)) cols.set(c, leerColeccion(c)); return cols.get(c)!; };
    const respuestas = await Promise.all(pedidos.map(async (x) => {
      const q = (x ?? {}) as { op?: string; ruta?: string; col?: string; where?: { campo?: unknown; valor?: unknown } };
      try {
        if (q.op === 'list') {
          const col = partirCol(q.col ?? ''); if (!col) return { ok: false };
          let docs = (await coleccion(col)).filter((d) => puedeLeer(a, col, d.id, d.data));
          const w = q.where; if (w && typeof w.campo === 'string') docs = docs.filter((d) => d.data[w.campo as string] === w.valor);
          return { ok: true, docs };
        }
        if (q.op === 'get') {
          const r = partir(q.ruta ?? ''); if (!r) return { ok: false };
          const [col, id] = r; const previo = await leerDoc(col, id);
          if (!previo || !puedeLeer(a, col, id, previo.data)) return { ok: true, exists: false };
          if (esIndiceRegistros(col, id) && Array.isArray(previo.data.partes)) {
            const completo = await leerRegistrosCompletos(id, previo.data);
            if (JSON.stringify(completo).length < 3_500_000) return { ok: true, exists: true, data: completo };
          }
          return { ok: true, exists: true, data: previo.data };
        }
      } catch { return { ok: false }; }
      return { ok: false };
    }));
    return json({ ok: true, respuestas });
  }

  if (b.op === 'empresas') {
    const es = await repo.empresas();
    const lista = (a.todo ? es : es.filter((e) => e.id === u.empresaId)).map((e) => ({ id: e.id, nombre: e.nombre, siglas: e.siglas }));
    return json({ ok: true, empresas: lista, superadmin: a.todo, empresaId: u.empresaId, operario: !!a.operario, nombre: u.nombre, rol: u.arraigoRol ?? null });
  }

  // Acuerdo de confidencialidad (15/12/2026): firmas del estudio y quién es la cuenta que pregunta
  if (b.op === 'confidencialidad') {
    const pry = String((b as { pry?: unknown }).pry ?? '');
    const yo = { uid: u.id, nombre: u.nombre, rol: u.arraigoRol ?? u.rol, superadmin: a.todo };
    // El acuerdo es del Programa ARRAIGO (15/12/2026): se firma una sola vez en el espacio del programa y vale para todos los
    // proyectos. Cada cuenta ve sus propias firmas; el registro completo, solo JJ Global.
    const programa = pry === PRY_PROGRAMA;
    if (!/^pry-[a-z0-9-]{3,40}$/.test(pry) || (!programa && !puedeLeer(a, 'gestion', pry, { proyecto_id: pry }))) return json({ ok: true, firmas: [], yo });
    const firmas = (await leerColeccion('gestion')).filter((d) => d.id.startsWith(pry + '__conf__') && esDocConfidencialidad(d.id) && (a.todo || !programa || d.id.endsWith('__' + u.id))).map((d) => firmaPublica(d.data));
    return json({ ok: true, firmas, yo });
  }
  // La firma la arma el servidor con la identidad de la sesión y su hora; firma quien puede ver el estudio, aunque solo lea
  if (b.op === 'firmarConf') {
    const e = ((b as { firma?: unknown }).firma ?? {}) as FirmaEntrada;
    const pry = String(e.pry ?? '');
    if (!/^pry-[a-z0-9-]{3,40}$/.test(pry) || (pry !== PRY_PROGRAMA && !puedeLeer(a, 'gestion', pry, { proyecto_id: pry }))) return negado();
    const r = armarFirma(e, { id: u.id, nombre: u.nombre, email: u.email, rol: u.arraigoRol ?? u.rol }, new Date().toISOString(),
      (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim(), req.headers.get('user-agent') ?? '');
    if (!r.ok) return json({ ok: false, error: r.error }, 400);
    if (await leerDoc('gestion', r.id)) return json({ ok: false, code: 'ya_firmado', error: 'Ya firmó esta versión del acuerdo.' }, 409);
    await escribirDoc('gestion', r.id, r.data);
    if (u.empresaId) await repo.registrar(u.empresaId, u, 'Firmó el acuerdo de confidencialidad de ARRAIGO (' + pry + ')').catch(() => undefined);
    return json({ ok: true, firma: firmaPublica(r.data) });
  }

  // Alerta a JJ Global cuando algo falla en un equipo (facturas que no suben, originales rechazados, lecturas de la IA
  // que fallan): llega al correo de las cuentas de JJ Global, a lo sumo una cada 30 minutos por cuenta.
  if (b.op === 'alerta') {
    const t = String((b as { titulo?: unknown }).titulo ?? '').trim().slice(0, 160);
    const x = String((b as { texto?: unknown }).texto ?? '').trim().slice(0, 800);
    if (!t) return json({ ok: false, error: 'Alerta no válida.' }, 400);
    const ahora = Date.now(), clave = 'alerta:' + u.id, ult = ultimoAviso.get(clave) ?? 0;
    if (ahora - ult < 30 * 60_000) return json({ ok: true, omitido: true });
    ultimoAviso.set(clave, ahora);
    const jj = (await usuariosArraigo()).filter((v) => v.activo && v.rol === 'jj');
    await notificar(jj.map((v) => v.id), 'ARRAIGO, ' + t, `${u.nombre}: ${x}`).catch(() => undefined);
    return json({ ok: true });
  }

  // Respaldos semanales (solo JJ Global): fechas disponibles y restauración de un documento
  if (b.op === 'respaldos') {
    if (!a.todo) return negado();
    return json({ ok: true, fechas: await fechasRespaldo() });
  }
  if (b.op === 'restaurar') {
    if (!a.todo) return negado();
    const r = partir(String(b.ruta ?? '')); const fecha = String((b as { fecha?: unknown }).fecha ?? '');
    if (!r) return json({ ok: false, error: 'Ruta no válida.' }, 400);
    try { return json({ ok: true, ...(await restaurarDoc(fecha, r[0], r[1])) }); } catch (e) { return json({ ok: false, error: e instanceof Error ? e.message : 'No se pudo restaurar.' }, 400); }
  }

  // Reinicio de la carga de facturas de un estudio (solo JJ Global, con la palabra BORRAR): respaldo completo primero
  if (b.op === 'reiniciar') {
    if (!a.todo) return negado();
    const x = b as { pry?: unknown; confirmar?: unknown; motivo?: unknown };
    const pry = String(x.pry ?? '');
    if (!pryValido(pry)) return json({ ok: false, error: 'Estudio no válido.' }, 400);
    if (x.confirmar !== 'BORRAR') return json({ ok: false, error: 'Falta la confirmación BORRAR.' }, 400);
    if (!(await leerDoc('proyectos', pry))) return json({ ok: false, error: 'El estudio no existe.' }, 404);
    try { return json({ ok: true, ...(await reiniciarFacturas(pry, u.nombre, String(x.motivo ?? ''))) }); }
    catch (e) { return json({ ok: false, error: e instanceof Error ? e.message : 'No se pudo reiniciar.' }, 500); }
  }

  // Aviso al responsable cuando un operario termina de subir un lote de facturas (correo).
  // Lo recibe la propia cuenta que entró a ARRAIGO; a lo sumo uno por minuto.
  if (b.op === 'aviso') {
    const t = String((b as { titulo?: unknown }).titulo ?? '').trim().slice(0, 160);
    const x = String((b as { texto?: unknown }).texto ?? '').trim().slice(0, 600);
    if (!t || !u.empresaId) return json({ ok: false, error: 'Aviso no válido.' }, 400);
    const ahora = Date.now(), ult = ultimoAviso.get(u.id) ?? 0;
    if (ahora - ult < 60_000) return json({ ok: true, omitido: true });
    ultimoAviso.set(u.id, ahora);
    await notificar([u.id], t, x).catch(() => undefined);
    return json({ ok: true });
  }

  if (b.op === 'list') {
    const col = partirCol(b.col ?? '');
    if (!col) return json({ ok: false, error: 'Colección no válida.' }, 400);
    let docs = (await leerColeccion(col)).filter((d) => puedeLeer(a, col, d.id, d.data));
    const w = b.where;
    if (w && typeof w.campo === 'string') docs = docs.filter((d) => d.data[w.campo as string] === w.valor);
    return json({ ok: true, docs });
  }

  const r = partir(b.ruta ?? '');
  if (!r) return json({ ok: false, error: 'Ruta no válida.' }, 400);
  const [col, id] = r;
  const previo = await leerDoc(col, id);

  if (b.op === 'get') {
    if (!previo) return json({ ok: true, exists: false });
    if (!puedeLeer(a, col, id, previo.data)) return json({ ok: true, exists: false });
    // Facturas guardadas por mes: se entrega la lista completa mientras quepa en una respuesta; si no, el índice
    // (meses y conteo) y el equipo pide cada mes aparte
    if (esIndiceRegistros(col, id) && Array.isArray(previo.data.partes)) {
      const completo = await leerRegistrosCompletos(id, previo.data);
      if (JSON.stringify(completo).length < 3_500_000) return json({ ok: true, exists: true, data: completo });
    }
    return json({ ok: true, exists: true, data: previo.data });
  }
  if (b.op === 'set') {
    const data = b.data;
    if (!data || typeof data !== 'object' || Array.isArray(data)) return json({ ok: false, error: 'Documento no válido.' }, 400);
    if (JSON.stringify(data).length > MAX) return json({ ok: false, error: 'Documento demasiado grande.' }, 413);
    if (!puedeEscribir(a, col, id, data as Record<string, unknown>, previo?.data ?? null)) {
      console.warn('[arraigo-db] escritura rechazada', JSON.stringify({ uid: u.id, rol: u.rol, empresa: u.empresaId, col, id, pry: (data as { proyecto_id?: unknown }).proyecto_id ?? null, escribe: a.escribe, operario: !!a.operario, orgs: [...a.orgs], prys: [...a.prys] }));
      return negado();
    }
    // Reglas del servidor (18/12/2026): una parcela cerrada no cambia sin reabrirse, y solo la reabre quien puede corregirla
    if (col === 'parcelas') {
      const motivo = revisarParcela(quienDe(u as unknown as { nombre?: string; rol?: string; arraigoRol?: string }), data as Record<string, unknown>, previo?.data ?? null);
      if (motivo) return json({ ok: false, error: motivo, protegido: true }, 403);
    }
    // Facturas: dos equipos pueden cargar a la vez (tableta y computadora). Lo que guarda uno nunca borra lo que ya
    // subió el otro: se suman las facturas por su identificador y, si una está en ambos, queda la versión más reciente.
    if (esIndiceRegistros(col, id)) {
      // Después de un reinicio, las facturas borradas no vuelven aunque un equipo viejo las reenvíe; la marca se conserva
      const reinicio = (previo?.data.reinicio ?? null) as Reinicio | null;
      const antes = previo ? await leerRegistrosCompletos(id, previo.data) : null;
      let llega = filtrarReiniciadas(data as Record<string, unknown>, reinicio);
      // Un equipo que todavía no vio el reinicio no puede devolver las cantidades base viejas de cada fuente
      if (reinicio && llega.reinicioVisto !== reinicio.en) llega = { ...llega, capBase: (antes?.capBase as Record<string, unknown>) ?? {} };
      const unidos = unirRegistros(antes, llega);
      const conteo = await guardarRegistrosPorMes(id, reinicio ? { ...unidos, reinicio } : unidos, previo?.data ?? null);
      return json({ ok: true, conteo, reinicio: reinicio ? reinicio.en : null });
    }
    // Archivo de evidencias: lo que guarda un equipo nunca borra los documentos que ya subió otro (o el mismo equipo
    // antes de terminar de abrir); solo sale lo retirado a propósito, que viaja en «borrados»
    // Parcelas de la Medición 2026: el número lo asigna el servidor (11/12/2026), nunca el teléfono
    if (col === 'parcelas') {
      const conNumero = numerarParcela(id, data as Record<string, unknown>, previo?.data ?? null, await leerColeccion('parcelas'));
      if (conNumero) {
        await escribirDoc(col, id, conNumero);
        const choque = corregirChoque(id, conNumero, await leerColeccion('parcelas'));
        const final = choque ?? conNumero;
        if (choque) await escribirDoc(col, id, choque);
        return json({ ok: true, parcela: { id, codigo: (final.parcela as { codigo: string }).codigo } });
      }
    }
    const datos = col === 'captura' && /^registros(__|$)/.test(id) ? unirRegistros(previo?.data ?? null, data as Record<string, unknown>)
      : col === 'gestion' && id.endsWith('__archivo') ? unirArchivoEvidencias(previo?.data ?? null, data as Record<string, unknown>)
      : col === 'bitacora' ? unirBitacoraEstudio(previo?.data ?? null, data as Record<string, unknown>)
      : col === 'beneficio' ? unirBeneficio(previo?.data ?? null, data as Record<string, unknown>)
      : col === 'insumos' ? unirBeneficio(previo?.data ?? null, data as Record<string, unknown>, 'insumo')
      : (data as Record<string, unknown>);
    // Declaraciones y constancias emitidas: quedan congeladas aunque un equipo envíe una lista distinta
    await escribirDoc(col, id, protegerEmitidos(col, id, previo?.data ?? null, datos));
    return json({ ok: true });
  }
  if (b.op === 'delete') {
    if (!previo) return json({ ok: true });
    if (!puedeEscribir(a, col, id, null, previo.data)) return negado();
    if (!a.todo) {
      const motivo = borradoProhibido(col, previo.data) ?? (col === 'parcelas' ? revisarParcela(quienDe(u as unknown as { nombre?: string; rol?: string; arraigoRol?: string }), null, previo.data) : null);
      if (motivo) return json({ ok: false, error: motivo, protegido: true }, 403);
    }
    await borrarDoc(col, id);
    return json({ ok: true });
  }
  return json({ ok: false, error: 'Operación no válida.' }, 400);
}
