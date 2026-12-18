// 14/12/2026: informe interno de control en los tres estudios, criterio por criterio de su norma: huella ISO 14067,
// inventario ISO 14064-1 (9.3.1) y biomasa ISO 14064-2 (6.13 b). Redacción editable, borradores con datos y guardado aparte.
const {chromium}=require('playwright'); const fs=require('fs'); const html=fs.readFileSync(require('path').join(__dirname,'..')+'/index.html','utf8');
function servir(p,DB){ return p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[x]))}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true,"archivos":[]}'});
  return r.fulfill({status:404,body:''}); }); }
async function abrir(b,F,norma,DB){ const p=await (await b.newContext({viewport:{width:1300,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await servir(p,DB); await p.addInitScript(([F,n])=>{ localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[F],actual:F.id})); if(n)localStorage.setItem('arraigo-norma-'+F.id,n); },[F,norma]);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(9000); return {p,errs}; }
// 15/12/2026: la descripción de cada fuente dice el factor exacto que se usó (valor y unidad), no solo la fuente.
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
 const A='pry-fac', FA={id:A,codigo:'CFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',_m:1};
 const regs=[{id:'r1',pry:A,fecha:'2026-03-10',cat:'org',linea:'diesel_org',cantidad:600,unidad:'L',estado:'vigente',proveedor:'Gasolinera',numero:'F-1',adjuntoId:''}];
 const DB={[`proyectos/${A}`]:{proyecto:FA},[`beneficio/${A}`]:{proyecto_id:A,beneficio:{uLitros:true,valores:{diesel_org:'600'},conversiones:{}}},[`gestion/${A}`]:{proyecto_id:A,prod:{produccion:'100',kg:'46'}},[`captura/registros__${A}`]:{proyecto_id:A,registros:regs,capBase:{}}};
 const {p,errs}=await abrir(b,FA,'',DB);
 await p.evaluate(()=>window.__nucleo.ir('calc')); await p.waitForTimeout(800);
 await p.click('#v-calc tr[data-cxrow]'); await p.waitForTimeout(600);
 const pie=await p.evaluate(()=>{ const e=document.querySelector('#v-calc tr.tg-pie'); return e?e.innerText:''; });
 await p.evaluate(()=>{ const e=document.querySelector('#v-calc tr.tg-pie'); if(e)e.scrollIntoView({block:'center'}); }); await p.waitForTimeout(300);
 await p.screenshot({path:require('os').tmpdir()+'/30-factor-en-fuente.png'});
 console.log(pie); const ok=/Factor utilizado: [\d.,]+ kg CO₂e por \S+/.test(pie)&&/Fuente:/.test(pie)&&!errs.length; if(errs.length)console.log(errs);
 await b.close(); console.log(ok?'OK: la fuente dice el factor utilizado':'FALLA'); process.exit(ok?0:1); })();
