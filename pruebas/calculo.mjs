// Pruebas automáticas del cálculo de ARRAIGO: se corren antes de cada publicación (node pruebas/calculo.mjs).
// Abren la aplicación en un navegador sin pantalla y comparan resultados contra valores calculados a mano.
// Si un cambio altera un factor, una fórmula o el reparto por gas, la prueba falla y no se publica.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const srv = http.createServer((q, r) => {
  const f = path.join(raiz, decodeURIComponent(q.url.split('?')[0]) === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(raiz) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(0);
const puerto = srv.address().port;
const casos = [];
const cerca = (a, b, tol) => Math.abs(a - b) <= tol;
function caso(nombre, ok, detalle) { casos.push({ nombre, ok: !!ok, detalle }); }

const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); const p = await b.newPage(); const errores = [];
p.on('pageerror', (e) => errores.push(e.message));
await p.route(/fonts\.g|gstatic|googleapis/, (r) => r.abort());
await p.goto(`http://127.0.0.1:${puerto}/index.html`); await p.waitForTimeout(4000);
const R = await p.evaluate(() => {
  const N = window.__nucleo, g = (id, t) => N.gasesDeId(id, t);
  const e25 = N.facBase('HN', 'elec_org');
  return {
    hay: !!N,
    pcg: [N.pcg('co2'), N.pcg('ch4'), N.pcg('ch4f'), N.pcg('n2o')],
    fDiesel: N.lineaF('diesel_org'), fGas: N.lineaF('gasolina_org'), fGen: N.lineaF('diesel_gen'),
    elec: e25 && [e25.porAnio['2024'].f, e25.porAnio['2025'].f, N.facDelAnio({ f: 1, porAnio: { '2024': { f: 0.397 }, '2025': { f: 0.364 } } }).f],
    retirado: N.facRetirado('HN', 'elec_org', { f: 0.6092, anio: '2018' }),
    am: N.amFactor({ dqoIn: '64,5', dqoOut: '', m3qq: '0,005', sist: 'tanque_venteo' }),
    gDiesel: g('diesel_org', 2.7191), gElec: g('elec_org', 0.364), gAm: g('aguas_mieles', 1), gComp: g('compostaje', 1),
    delta: N.capDeltaDe([{ id: 'a', x: 1 }, { id: 'b', x: 2 }], { a: N.firmaReg({ id: 'a', x: 1 }), b: N.firmaReg({ id: 'b', x: 9 }) }),
  };
});
caso('La aplicación carga sin errores', R.hay && !errores.length, errores.slice(0, 3).join(' | '));
caso('Potenciales AR6: CO₂ 1, CH₄ biogénico 27, CH₄ fósil 29,8, N₂O 273', R.pcg.join() === '1,27,29.8,273', R.pcg.join());
caso('Diésel de vehículos 2,7191 kg CO₂e/L (tres gases)', R.fDiesel === 2.7191, R.fDiesel);
caso('Gasolina de vehículos 2,3484 kg CO₂e/L', R.fGas === 2.3484, R.fGas);
caso('Diésel de planta 2,6856 kg CO₂e/L', R.fGen === 2.6856, R.fGen);
caso('Red eléctrica de Honduras: 0,397 (2024) y 0,364 (2025), por año del estudio', R.elec && R.elec[0] === 0.397 && R.elec[1] === 0.364, JSON.stringify(R.elec));
caso('El 0,6092 vencido del MDL se reemplaza si un estudio lo tenía guardado', R.retirado === true, R.retirado);
caso('Aguas mieles: DQO 64,5 kg/m³, tanque con venteo → 348,30 kg CO₂e/m³', R.am && cerca(R.am.f, 348.3, 0.01), R.am && R.am.f);
caso('1 000 L de diésel: 2 676,4 kg de CO₂, 0,141 kg de CH₄ y 0,141 kg de N₂O', R.gDiesel && cerca(R.gDiesel.co2, 2676.45, 0.1) && cerca(R.gDiesel.ch4, 0.14087, 1e-4) && cerca(R.gDiesel.n2o, 0.14087, 1e-4), R.gDiesel && [R.gDiesel.co2, R.gDiesel.ch4, R.gDiesel.n2o].join());
caso('1 MWh de la red de Honduras: unos 362,7 kg de CO₂', R.gElec && cerca(R.gElec.co2, 362.7, 0.2), R.gElec && R.gElec.co2);
caso('Agua miel: todo metano biogénico (1 t CO₂e = 37,04 kg de CH₄)', R.gAm && R.gAm.co2 === 0 && R.gAm.n2o === 0 && cerca(R.gAm.ch4, 37.037, 0.01) && R.gAm.fos === false, R.gAm && R.gAm.ch4);
caso('Compostaje: CH₄ y N₂O en la proporción del IPCC (4 y 0,24 g/kg)', R.gComp && cerca(R.gComp.ch4 / R.gComp.n2o, 4 / 0.24, 0.01), R.gComp && R.gComp.ch4 / R.gComp.n2o);
caso('El reparto por gas suma el total en CO₂e', R.gDiesel && cerca(R.gDiesel.eCo2 + R.gDiesel.eCh4 + R.gDiesel.eN2o, 2.7191, 1e-6), '');
caso('Solo se sube lo que cambió desde la última confirmación del servidor', JSON.stringify(R.delta) === '["b"]', JSON.stringify(R.delta));
const R2 = await p.evaluate(async () => ({ pdf: await window.__nucleo.lectorPdf().catch((e) => 'error: ' + e.message), img: window.__nucleo.pasosImg() }));
caso('El lector de PDF carga desde su archivo aparte', R2.pdf === true, R2.pdf);
caso('Las imágenes de las lecciones cargan en segundo plano', R2.img > 0, R2.img);
const R3 = await p.evaluate(() => {
  const reg = (id, o) => Object.assign({ id, estado: 'vigente', cat: 'org', linea: 'diesel_org', lineaNom: 'Diésel', unidad: 'L', unidadLinea: 'litros', conversion: 1, proveedor: 'Power Gas', cuando: '2026-03-0' + id.length + 'T10:00:00Z', por: 'Ana', fecha: '2026-03-1' + id.length, porVerificar: true }, o);
  const T = window.__nucleo.interfazPrueba([reg('a', { numero: '002-003-01-00187657', cantidad: 36, cantidadLinea: 36, importe: 900 }), reg('bb', { numero: '002-003-01-00187657', cantidad: 36, cantidadLinea: 36, importe: 900 }),
    reg('ccc', { numero: '190000', cantidad: 0, cantidadLinea: 0, importe: 500 }), reg('dddd', { numero: '190001', cantidad: 30, cantidadLinea: 30, importe: 750 }), reg('eeeee', { numero: '190002', cantidad: 40, cantidadLinea: 40, importe: 1000, por: 'Revisor' }),
    reg('ffffff', { numero: '190003', cantidad: 20, cantidadLinea: 20, importe: 500, fecha: '2025-12-30' })], { per_inicio: '2026-01-01', per_fin: '2026-12-31' }, 'Revisor');
  return { rep: T.rep, clas: T.clas('2026-03'), b1: T.buscar('187657'), b2: T.buscar('revisión del mes'), b3: T.buscar('DIESEL VEHICULOS'), meses: T.meses.length };
});
caso('Revisión del mes: la segunda copia de una factura es la repetida, y la de fuera del período no cuenta', JSON.stringify(R3.rep) === '["bb"]', JSON.stringify(R3.rep));
caso('Revisión del mes: dudosas primero, limpias en bloque, y quien cargó no aprueba la suya', R3.clas.du.includes('bb') && R3.clas.du.includes('ccc') && JSON.stringify(R3.clas.li) === '["dddd"]' && JSON.stringify(R3.clas.prop) === '["eeeee"]', JSON.stringify(R3.clas));
caso('Buscador: por número encuentra la factura, su repetida, su original y su aporte al cálculo', R3.b1.filter((x) => x.startsWith('Facturas:')).length === 2 && R3.b1.some((x) => x.startsWith('Cálculo:')), JSON.stringify(R3.b1));
caso('Buscador: sin tildes ni mayúsculas encuentra pantallas y factores', R3.b2.includes('Pantallas:rvm') && R3.b3.includes('Factores:diesel_org'), JSON.stringify([R3.b2, R3.b3.slice(-2)]));
caso('Avance: el estudio 2026 se muestra en 12 meses', R3.meses === 12, R3.meses);
const R4 = await p.evaluate(() => { const N = window.__nucleo; return [N.incUadPrueba(1, false), N.incUadPrueba(0, false), N.incUadPrueba(0, true), N.incUadPrueba(0.5, false), N.incUadPrueba(0.5, true)]; });
caso('Incertidumbre del dato según su respaldo: 5 % con factura, 10 % con otro documento, 20 % sin respaldo, en proporción', JSON.stringify(R4) === '[5,20,10,12.5,7.5]', JSON.stringify(R4));
await b.close(); srv.close();

const malos = casos.filter((c) => !c.ok);
for (const c of casos) console.log((c.ok ? '✔ ' : '✘ ') + c.nombre + (c.ok ? '' : '  → obtenido: ' + c.detalle));
console.log(`\n${casos.length - malos.length} de ${casos.length} pruebas del cálculo correctas.`);
process.exit(malos.length ? 1 : 0);
