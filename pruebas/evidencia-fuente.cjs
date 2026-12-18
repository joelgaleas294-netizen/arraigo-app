// 14/12/2026: informe interno de control en los tres estudios, criterio por criterio de su norma: huella ISO 14067,
// inventario ISO 14064-1 (9.3.1) y biomasa ISO 14064-2 (6.13 b). Redacción editable, borradores con datos y guardado aparte.
const {chromium}=require('playwright'); const SRV=[]; const fs=require('fs'); const html=fs.readFileSync(require('path').join(__dirname,'..')+'/index.html','utf8');
function servir(p,DB){ return p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[x]))}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.endsWith('/api/archivo')){ const q=JSON.parse(r.request().postData()||'{}'); if(q.op==='lista')return r.fulfill({contentType:'application/json',body:JSON.stringify({ok:true,archivos:SRV})}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true,"archivos":[]}'});
  return r.fulfill({status:404,body:''}); }); }
async function abrir(b,F,norma,DB){ const p=await (await b.newContext({viewport:{width:1300,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await servir(p,DB); await p.addInitScript(([F,n])=>{ localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[F],actual:F.id})); if(n)localStorage.setItem('arraigo-norma-'+F.id,n); },[F,norma]);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(9000); return {p,errs}; }
// 15/12/2026: la ficha de la fuente muestra todas sus evidencias (las que se habían quedado fuera al sincronizar vuelven a
// su fuente) y las facturas de «Facturas y registros»; y explica cómo se obtuvo el factor de la red eléctrica.
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}), ch={};
 const A='pry-evi', FA={id:A,codigo:'DEMO2026',empresa:'Organización de ejemplo',ciclo:'2025',pais:'Honduras',orgId:'o',estado:'activo',_m:1};
 const adj=[1,2,3,4,5].map(n=>({id:'ev-mi'+n+'-aa'+n,tipo:'documento',nombre:'factura-luz-'+n+'.pdf',mime:'application/pdf',bytes:1500000,fecha:'2026-12-15T10:00:00Z',assetId:'srv:x'+n,claveSrv:'x'+n}));
 for(let n=6;n<=10;n++)SRV.push({clave:'arraigo-archivos/'+A+'/documentos/f/'+n+'.pdf',pry:A,mes:'documentos',fuente:'Beneficio · Electricidad de red de planta, bodega y oficinas',numero:'x',nombre:'factura-luz-'+n+'.pdf',mime:'application/pdf',bytes:1500000,sello:'',adjuntoId:'ev-mj'+n+'-bb'+n,por:'Joel',cuando:'2026-12-15T11:00:00Z'});
 SRV.push({clave:'arraigo-archivos/'+A+'/documentos/f/otro.pdf',pry:A,mes:'documentos',fuente:'Archivo 03 Factores',numero:'x',nombre:'otro.pdf',mime:'application/pdf',bytes:1,sello:'',adjuntoId:'ev-mk1-cc1',por:'Joel',cuando:''});
 const regs=[1,2,3].map(n=>({id:'reg-e'+n,pry:A,fecha:'2025-0'+n+'-20',cat:'org',linea:'elec_org',cantidad:9000+n,unidad:'kWh',estado:'vigente',proveedor:'Distribuidora de energía',numero:'E-'+n,adjuntoId:'ev-r'+n+'-dd'+n}));
 const DB={[`proyectos/${A}`]:{proyecto:FA},[`beneficio/${A}`]:{proyecto_id:A,beneficio:{valores:{elec_org:'27006'},conversiones:{},evi:{elec_org:{adjuntos:adj}}}},[`gestion/${A}`]:{proyecto_id:A,prod:{produccion:'100',kg:'46'}},[`org/${A}`]:{perfil:{pais:'Honduras',ciclo:'2025',organizacion:'Organización de ejemplo'}},[`captura/registros__${A}`]:{proyecto_id:A,registros:regs,capBase:{}}};
 const {p,errs}=await abrir(b,FA,'',DB); await p.waitForTimeout(6000);
 const n=await p.evaluate(()=>window.__nucleo.eviN('elec_org'));
 const como=await p.evaluate(()=>window.__nucleo.facComo('elec_org'));
 const fac=await p.evaluate(()=>window.__nucleo.eviFact('elec_org'));
 await p.evaluate(()=>window.__nucleo.ir('calc')); await p.waitForTimeout(800);
 await p.click('#v-calc tr[data-cxrow]:has-text("Electricidad")'); await p.waitForTimeout(500);
 await p.evaluate(()=>{ const d=document.querySelector('#v-calc .fac-como'); if(d){ d.open=true; d.scrollIntoView({block:'center'}); } }); await p.waitForTimeout(300);
 await p.screenshot({path:require('os').tmpdir()+'/39-factor-red-como.png'});
 console.log(JSON.stringify({n,como:como.replace(/<[^>]+>/g,' ').slice(0,300),fac:fac.replace(/<[^>]+>/g,' ').slice(0,160)}));
 ch.recupera=n===10;
 ch.noAjeno=await p.evaluate(()=>window.__nucleo.eviN('elec_org'))===10;
 ch.explica=/promedio de la red eléctrica nacional del año 2025/.test(como)&&/3 936,0 miles de t CO₂e entre 10 818,51 GWh = 0,364/.test(como)&&/0,348/.test(como);
 ch.facturas=/3 facturas/.test(fac)&&/E-1/.test(fac);
 ch.sinErrores=!errs.length; if(errs.length)console.log(errs.slice(0,3));
 await b.close(); console.log(JSON.stringify(ch)); process.exit(Object.values(ch).every(Boolean)?0:1); })();
