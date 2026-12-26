import { listKeysDeep, getFile, putFile, removeKey, readJSON } from './store';
import { leerDoc, escribirDoc, borrarDoc, leerRegistrosCompletos } from './arraigo-db';
import { respaldarArraigo, fechaHonduras } from './arraigo-respaldo';
import { valoresSinFacturas, type Reinicio } from './arraigo-reinicio-reglas';

// Reinicio de la carga de facturas de un estudio (05/12/2026), para volver a cargarlas de cero.
// Orden: 1) respaldo completo de la base (todos los documentos) y copia de cada original (foto o PDF) a
// arraigo-respaldos-archivos/<etiqueta>/; 2) se vacían las facturas, los originales, los cierres mensuales y la
// evolución del estudio; 3) las cantidades de cada fuente vuelven a lo anotado aparte (se quita lo que sumaban las
// facturas). Se conservan el perfil, el estudio, las fuentes, los factores, las fincas y la bitácora.
// El documento de facturas guarda la marca «reinicio» con los identificadores borrados: el servidor ya no acepta
// esas facturas aunque un equipo viejo las tenga guardadas y las vuelva a enviar.

const ARCH = 'arraigo-archivos/';
const RESP_ARCH = 'arraigo-respaldos-archivos/';

export async function reiniciarFacturas(pry: string, por: string, motivo: string) {
  const etiqueta = `${fechaHonduras()}-${Date.now().toString(36)}-antes-de-reiniciar-${pry.replace(/^pry-/, '').slice(0, 24)}`;
  // 1) Respaldo de la base completa
  const resp = await respaldarArraigo(etiqueta);
  // 1b) Copia de los originales del estudio, y después se quitan del almacén activo
  const claves = await listKeysDeep(`${ARCH}${pry}/`);
  let copiados = 0;
  for (const k of claves) {
    const d = await getFile(k);
    if (!d) continue;
    await putFile(`${RESP_ARCH}${etiqueta}/${k.slice(ARCH.length)}`, d, k.endsWith('.json') ? 'application/json' : 'application/octet-stream');
    copiados++;
  }
  if (copiados !== claves.filter(Boolean).length) throw new Error('No se pudo copiar cada original al respaldo; no se borró nada.');
  for (const k of claves) await removeKey(k);

  // 2) Facturas del estudio
  const id = `registros__${pry}`;
  const previo = await leerDoc('captura', id);
  const completo = previo ? await leerRegistrosCompletos(id, previo.data) : { registros: [] };
  const regs = Array.isArray(completo.registros) ? (completo.registros as { id?: unknown }[]) : [];
  const ids = regs.map((r) => (r && typeof r.id === 'string' ? r.id : '')).filter(Boolean);
  const anterior = (previo?.data.reinicio as Reinicio | undefined)?.ids ?? [];
  const capBase = (completo.capBase ?? {}) as Record<string, { suma?: number }>;
  for (const m of Array.isArray(previo?.data.partes) ? (previo!.data.partes as string[]) : []) await borrarDoc('captura', `${id}__${m}`);
  const ahora = new Date().toISOString();
  const reinicio: Reinicio = { en: ahora, por, motivo: motivo.slice(0, 300), etiqueta, facturas: ids.length, originales: claves.length, ids: [...new Set([...anterior, ...ids])] };
  await escribirDoc('captura', id, {
    proyecto_id: pry, ciclo: previo?.data.ciclo ?? '', registros: [], capBase: {}, partes: [],
    conteo: { total: 0, vigentes: 0, porMes: {} }, actualizado: ahora, capturadoPor: por, _m: Date.now(), reinicio,
  });

  // 3) Cantidades de cada fuente sin lo que sumaban las facturas
  const ben = await leerDoc('beneficio', pry);
  if (ben && ben.data.beneficio && typeof ben.data.beneficio === 'object') {
    const b = ben.data.beneficio as { valores?: Record<string, unknown> };
    b.valores = valoresSinFacturas(b.valores ?? {}, capBase, 'org', null);
    await escribirDoc('beneficio', pry, { ...ben.data, beneficio: b, _m: Date.now() });
  }
  const fincas = new Set(Object.keys(capBase).map((k) => k.split(':')).filter((p) => p[1] === 'finca' && p[2]).map((p) => p[2]));
  for (const fid of fincas) {
    const ins = await leerDoc('insumos', `${pry}__${fid}`);
    if (!ins || !ins.data.insumo || typeof ins.data.insumo !== 'object') continue;
    const x = ins.data.insumo as { valores?: Record<string, unknown> };
    x.valores = valoresSinFacturas(x.valores ?? {}, capBase, 'finca', fid);
    await escribirDoc('insumos', `${pry}__${fid}`, { ...ins.data, insumo: x, _m: Date.now() });
  }
  // Cierres mensuales y evolución del estudio
  const ges = await leerDoc('gestion', pry);
  if (ges && ges.data.prod && typeof ges.data.prod === 'object') {
    const prod = { ...(ges.data.prod as Record<string, unknown>), mesesRev: {}, evo: [] };
    await escribirDoc('gestion', pry, { ...ges.data, prod, _m: Date.now() });
  }
  const indice = await readJSON(`${ARCH}${pry}/indice.json`);
  return { etiqueta, documentosRespaldados: resp.documentos, facturas: ids.length, originales: claves.length, indiceVacio: !indice };
}
