// Servidor propio de ARRAIGO, de punta a punta y sin Origen: traslado con comprobación, entrada, permisos por empresa,
// facturas, evidencias, usuarios, empresas y respaldo. Datos ficticios en una carpeta temporal.
// Con PRUEBA_ORIGEN_URL y PRUEBA_ORIGEN_DATOS se hace el traslado contra un Origen local de verdad (npm run dev).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'arraigo-')), PROPIO = path.join(TMP, 'propio');
const REAL = process.env.PRUEBA_ORIGEN_URL, ANT = process.env.PRUEBA_ORIGEN_DATOS || path.join(TMP, 'anterior');
const SECRETO = 'prueba-de-traslado-0123456789-0123456789', CLAVE = 'clave-ficticia-1';
let srv; const pon = (k, d) => { const f = path.join(ANT, k); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.isBuffer(d) ? d : JSON.stringify(d)); };
const cuenta = (id, rol, empresaId) => ({ id, email: id + '@prueba.hn', nombre: 'Persona ' + id, hash: bcrypt.hashSync(CLAVE, 4), rol, empresaId, activo: true, creado: '2026-12-01' });
const PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), randomBytes(4_600_000)]); // mayor que una parte
const FOTO = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), randomBytes(2000)]);
const A = {};

before(async () => {
  pon('sys/arraigo-usuarios/jj.json', cuenta('jj', 'jj', null)); pon('sys/arraigo-usuarios/ana.json', cuenta('ana', 'admin', 'e1')); pon('sys/arraigo-usuarios/beto.json', cuenta('beto', 'operario', 'e2'));
  pon('sys/empresas/e1.json', { id: 'e1', nombre: 'Empresa Uno', siglas: 'UNO', sellos: ['ORG'], rtn: 'dato-privado' }); pon('sys/empresas/e2.json', { id: 'e2', nombre: 'Empresa Dos', siglas: 'DOS', sellos: [] });
  pon('sys/empresas/e3.json', { id: 'e3', nombre: 'Sin ARRAIGO', siglas: 'TRES', sellos: [] });
  pon('sys/usuarios/secreto.json', { id: 'secreto', email: 'o@origen.hn', nombre: 'Cuenta de Origen', hash: 'x', rol: 'lector', empresaId: 'e1', activo: true });
  for (const n of [1, 2]) {
    pon(`arraigo/db/organizaciones/org-${n}.json`, { id: `org-${n}`, data: { organizacion: { id: `org-${n}`, nombre: 'Org ' + n, sgdEmpresaId: 'e' + n } } });
    pon(`arraigo/db/proyectos/pry-est${n}.json`, { id: `pry-est${n}`, data: { proyecto: { id: `pry-est${n}`, orgId: `org-${n}`, codigo: 'EST' + n } } });
  }
  pon('arraigo/db/captura/registros__pry-est1.json', { id: 'registros__pry-est1', data: { proyecto_id: 'pry-est1', registros: [], partes: ['2026-03'] } });
  pon('arraigo/db/captura/registros__pry-est1__2026-03.json', { id: 'registros__pry-est1__2026-03', data: { proyecto_id: 'pry-est1', mes: '2026-03', registros: [{ id: 'f1', fecha: '2026-03-04', cantidad: 10, adjuntoId: 'ev-f1abc', cuando: '2026-03-04' }] } });
  const k = 'arraigo-archivos/pry-est1/documentos/informes/informe__abc.pdf';
  pon(k, PDF); pon('arraigo-archivos/pry-est1/indice.json', { archivos: { [k]: { clave: k, pry: 'pry-est1', mes: 'documentos', fuente: 'informes', bytes: PDF.length, adjuntoId: 'ev-doc1' } } });
  pon('arraigo-respaldos/2026-12-21/proyectos/pry-est1.json', { id: 'pry-est1', data: { proyecto: { id: 'pry-est1' } } });
  if (!REAL) {
    const lista = (d) => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => x.isDirectory() ? lista(path.join(d, x.name)) : [path.join(d, x.name)]) : [];
    srv = http.createServer((q, r) => {
      const u = new URL(q.url, 'http://x').searchParams; if (q.headers['x-traslado'] !== SECRETO) { r.writeHead(404); return r.end(); }
      if (u.get('op') === 'lista') { r.setHeader('content-type', 'application/json'); return r.end(JSON.stringify({ claves: lista(path.join(ANT, u.get('raiz'))).map((f) => path.relative(ANT, f)).filter((c) => !c.includes('e3.json')) })); }
      const b = fs.readFileSync(path.join(ANT, u.get('k'))), d = Number(u.get('desde'));
      r.writeHead(200, { 'x-total': b.length, 'x-sha256': createHash('sha256').update(b).digest('hex'), 'x-tipo': 'application/octet-stream' }); r.end(b.subarray(d, d + 3_500_000));
    }); await new Promise((l) => srv.listen(0, l));
  }
  Object.assign(process.env, { ARRAIGO_DATOS: PROPIO, TRASLADO_SECRETO: SECRETO, SGD_URL: REAL || `http://127.0.0.1:${srv.address().port}`, AUTH_SECRET: 'secreto-propio-de-arraigo-0123456789-abc', CRON_SECRET: 'cron-prueba' });
  for (const n of ['_destino', 'sesion', 'db', 'archivo', 'usuarios', 'respaldo', 'comprobar', 'traslado', 'leer-factura']) A[n] = await import('../../api/' + n + '.mjs');
});
after(() => { srv?.close(); fs.rmSync(TMP, { recursive: true, force: true }); });

const req = (ruta, { cookie, cuerpo, metodo = 'POST', cab = {}, origen = 'http://arraigo.prueba' } = {}) => new Request('http://arraigo.prueba' + ruta, { method: metodo,
  headers: { host: 'arraigo.prueba', ...(origen ? { origin: origen } : {}), ...(cookie ? { cookie } : {}), 'content-type': 'application/json', ...cab }, body: metodo === 'GET' ? undefined : Buffer.isBuffer(cuerpo) ? cuerpo : JSON.stringify(cuerpo) });
const entrar = async (id, clave = CLAVE) => { const r = await A.sesion.POST(req('/api/sesion', { cuerpo: { email: id + '@prueba.hn', clave } })); return { r, cookie: (r.headers.get('set-cookie') || '').split(';')[0] }; };
const db = async (cookie, cuerpo) => (await A.db.POST(req('/api/db', { cookie, cuerpo }))).json();
const usu = async (cookie, cuerpo) => (await A.usuarios.POST(req('/api/usuarios', { cookie, cuerpo }))).json();
const T = async (c) => (await A._destino.directo('/api/arraigo/traslado', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(c) })).json();

test('el traslado copia todo, comprueba cada huella y no trae nada ajeno a ARRAIGO', async () => {
  const L = (await T({ op: 'lista' })).claves;
  assert.equal(L.length, 14); assert.ok(!L.some((k) => /usuarios\/secreto|e3\.json/.test(k)));
  assert.ok((await T({ op: 'comparar', claves: L })).resultados.every((x) => x.estado === 'distinto'));
  assert.deepEqual(new Set((await T({ op: 'copiar', claves: L })).resultados.map((x) => x.estado)), new Set(['copiado']));
  assert.ok((await T({ op: 'comparar', claves: L })).resultados.every((x) => x.estado === 'igual'));
  assert.ok(fs.readFileSync(path.join(PROPIO, 'arraigo-archivos/pry-est1/documentos/informes/informe__abc.pdf')).equals(PDF));
  if (REAL) assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(path.join(PROPIO, 'sys/empresas/e1.json')))).sort(), ['id', 'nombre', 'siglas']);
  fs.writeFileSync(path.join(PROPIO, 'arraigo/db/proyectos/viejo.json'), '{}'); assert.equal((await T({ op: 'sobrantes' })).sobrantes, 1);
  assert.equal((await T({ op: 'copiar', claves: ['sys/usuarios/secreto.json', 'arraigo/db/../../sys/usuarios/secreto.json'] })).resultados.length, 0);
});
test('al activar el servidor propio se apaga Origen y el traslado queda cerrado', async () => {
  srv?.close(); process.env.ARRAIGO_SERVIDOR = 'propio'; process.env.SGD_URL = 'http://127.0.0.1:9';
  assert.equal((await T({ op: 'lista' })).ok, false);
  assert.equal((await A.traslado.POST(req('/api/traslado', { cuerpo: {} }))).status, 409);
});
test('se entra con la misma contraseña; una equivocada se rechaza y se frena', async () => {
  const { r, cookie } = await entrar('ana'); assert.equal(r.status, 200); A.ana = cookie; A.jj = (await entrar('jj')).cookie; A.beto = (await entrar('beto')).cookie;
  const token = 'Bearer ' + decodeURIComponent(cookie.split('=')[1]);
  assert.equal((await A.comprobar.GET(req('/api/comprobar', { metodo: 'GET', cab: { authorization: token } }))).status, 200);
  assert.equal((await A.comprobar.GET(req('/api/comprobar', { metodo: 'GET', cab: { authorization: 'Bearer falso' } }))).status, 401);
  for (let i = 0; i < 5; i++) assert.equal((await entrar('nadie', 'x')).r.status, 401); assert.equal((await entrar('nadie', 'x')).r.status, 429);
});
test('se abre en la dirección de siempre hasta tener dominio propio, y los pases de Origen ya no entran', async () => {
  process.env.SGD_URL = 'https://sgd.jjglobalsa.com';
  const desde = async (origen) => (await A.db.POST(req('/api/db', { cookie: A.jj, cuerpo: { op: 'empresas' }, origen }))).status;
  const D = await import('../../api/_destino.mjs?dominio'); const sitio = (o) => D.mismoSitio(req('/api/db', { cuerpo: {}, origen: o }));
  assert.equal(await desde('https://ajeno.example'), 403);
  assert.equal(sitio('https://sgd.jjglobalsa.com'), true);
  process.env.ARRAIGO_DOMINIO = 'arraigo.prueba'; assert.equal(sitio('https://sgd.jjglobalsa.com'), false); assert.equal(sitio('http://arraigo.prueba'), true); delete process.env.ARRAIGO_DOMINIO;
  const p = await (await import('../../api/sesion.mjs?dominio')).POST(new Request('http://arraigo.prueba/api/entrar', { method: 'POST', headers: { origin: 'https://sgd.jjglobalsa.com', 'content-type': 'application/x-www-form-urlencoded' }, body: 'pase=x&r=/arraigo-app/' }));
  assert.match(p.headers.get('location'), /^\/arraigo-app\/login\.html\?e=/); assert.equal(p.headers.get('set-cookie'), null); process.env.SGD_URL = 'http://127.0.0.1:9';
});
test('cada empresa ve solo lo suyo', async () => {
  assert.deepEqual((await db(A.ana, { op: 'list', col: 'proyectos' })).docs.map((d) => d.id), ['pry-est1']);
  assert.deepEqual((await db(A.beto, { op: 'list', col: 'proyectos' })).docs.map((d) => d.id), ['pry-est2']);
  assert.equal((await db(A.jj, { op: 'list', col: 'proyectos' })).docs.length, 2);
  assert.equal((await db(A.beto, { op: 'get', ruta: 'captura/registros__pry-est1' })).exists, false);
  assert.equal((await db(A.beto, { op: 'set', ruta: 'captura/registros__pry-est1', data: { proyecto_id: 'pry-est1', registros: [] } })).ok, false);
  assert.equal((await db('', { op: 'empresas' })).ok, false);
});
test('las facturas se unen sin perder las anteriores y su foto se guarda y se descarga', async () => {
  assert.equal((await db(A.ana, { op: 'set', ruta: 'captura/registros__pry-est1', data: { proyecto_id: 'pry-est1', registros: [{ id: 'f2', fecha: '2026-04-01', cantidad: 5, adjuntoId: 'ev-f2abc', cuando: '2026-04-01' }] } })).conteo.total, 2);
  assert.deepEqual((await db(A.ana, { op: 'get', ruta: 'captura/registros__pry-est1' })).data.registros.map((x) => x.id).sort(), ['f1', 'f2']);
  const meta = encodeURIComponent(JSON.stringify({ pry: 'pry-est1', mes: '2026-04', fuente: 'diesel', numero: '77', nombre: 'f.jpg', sello: 'abcdef1234', adjuntoId: 'ev-f2abc' }));
  const s = await (await A.archivo.POST(req('/api/archivo?op=subir', { cookie: A.ana, cuerpo: FOTO, cab: { 'content-type': 'image/jpeg', 'x-arraigo-meta': meta } }))).json(); assert.equal(s.ok, true, JSON.stringify(s));
  const b = await A.archivo.POST(req('/api/archivo', { cookie: A.ana, cuerpo: { op: 'bajar', clave: s.clave } })); assert.ok(Buffer.from(await b.arrayBuffer()).equals(FOTO));
  assert.equal((await A.archivo.POST(req('/api/archivo', { cookie: A.beto, cuerpo: { op: 'bajar', clave: s.clave } }))).status, 404);
});
test('JJ Global crea empresas y usuarios propios; nadie más crea empresas', async () => {
  assert.equal((await usu(A.ana, { op: 'empresa', nombre: 'X', siglas: 'XX' })).ok, false);
  const e = await usu(A.jj, { op: 'empresa', nombre: 'Empresa Nueva', siglas: 'nva' }); assert.equal(e.empresa.siglas, 'NVA');
  assert.equal((await usu(A.jj, { op: 'empresa', nombre: 'Otra', siglas: 'NVA' })).ok, false);
  assert.equal((await usu(A.jj, { op: 'crear', nombre: 'Caro', email: 'caro@prueba.hn', rol: 'lector', empresaId: e.empresa.id, clave: CLAVE })).ok, true);
  assert.equal((await entrar('caro')).r.status, 200);
  assert.equal((await usu(A.ana, { op: 'lista' })).usuarios.length, 1);
  await usu(A.jj, { op: 'alternar', id: 'beto' }); assert.equal((await db(A.beto, { op: 'empresas' })).ok, false);
});
test('el respaldo semanal corre con su clave y se puede restaurar', async () => {
  assert.equal((await A.respaldo.GET(req('/api/respaldo', { metodo: 'GET' }))).status, 401);
  const r = await (await A.respaldo.GET(req('/api/respaldo', { metodo: 'GET', cab: { authorization: 'Bearer cron-prueba' } }))).json(); assert.ok(r.res.documentos >= 7);
  await db(A.jj, { op: 'set', ruta: 'proyectos/pry-est2', data: { proyecto: { id: 'pry-est2', orgId: 'org-2', codigo: 'CAMBIADO' } } });
  assert.equal((await db(A.jj, { op: 'restaurar', ruta: 'proyectos/pry-est2', fecha: r.res.fecha })).ok, true);
  assert.equal((await db(A.jj, { op: 'get', ruta: 'proyectos/pry-est2' })).data.proyecto.codigo, 'EST2');
});
test('sin almacén conectado o sin clave de firma, en Vercel no guarda en falso', async () => {
  process.env.VERCEL = '1'; assert.equal((await entrar('ana')).r.status, 503); delete process.env.VERCEL;
});
test('el archivo publicado corresponde al código fuente', async () => {
  const { build } = await import('esbuild'), { opciones } = await import('../construir.mjs');
  const r = await build({ ...opciones, write: false }); assert.equal(fs.readFileSync(new URL('../../api/_servidor.mjs', import.meta.url), 'utf8'), r.outputFiles[0].text);
});
