// 16/12/2026 (pedido de Joel Galeas): la versión nueva se aplica en segundo plano sin sacar al usuario: solo con la pestaña
// oculta al menos tres minutos y sin trabajo en curso, y al recargar vuelve a la misma pantalla, pestaña y altura.
const {chromium}=require('playwright'); const fs=require('fs'); const html=fs.readFileSync(require('path').join(__dirname,'..')+'/index.html','utf8');
function servir(p,DB){ return p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[x]))}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true,"archivos":[]}'});
  return r.fulfill({status:404,body:''}); }); }
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const A='pry-act';
 const F={id:A,codigo:'AC2026',empresa:'Demo',ciclo:'2026',pais:'Honduras',orgId:'o',estado:'activo',_m:1};
 const DB={[`proyectos/${A}`]:{proyecto:F},[`beneficio/${A}`]:{proyecto_id:A,beneficio:{uLitros:true,valores:{diesel_org:'600',elec_org:'20000'},conversiones:{}}},[`gestion/${A}`]:{proyecto_id:A,prod:{produccion:'100',kg:'46',limites:'De la cuna al puerto de destino'}}};
 const p=await (await b.newContext({viewport:{width:1300,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await servir(p,DB); await p.addInitScript(F=>{ if(!sessionStorage.getItem('prueba-ya')){ localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[F],actual:F.id})); sessionStorage.setItem('prueba-ya','1'); }
  window.__oculta=false; Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>window.__oculta?'hidden':'visible'}); },F);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(9000);
 await p.evaluate(()=>window.__nucleo.ir('inf')); await p.waitForTimeout(600);
 await p.evaluate(()=>document.querySelector('[data-inf="tab"][data-t="ae"]').click()); await p.waitForTimeout(700);
 await p.evaluate(()=>{ document.activeElement&&document.activeElement.blur&&document.activeElement.blur(); window.scrollTo(0,1500); }); await p.waitForTimeout(300);
 const antes=await p.evaluate(()=>window.__nucleo.verEstado());
 const r={antes}; await p.evaluate(()=>{ window.__marca=1; });
 /* visible: nunca recarga */
 r.visibleNo=await p.evaluate(()=>window.__nucleo.verPrueba(10*60000))===false;
 /* oculta solo un minuto: no recarga */
 r.unMinutoNo=await p.evaluate(()=>{ window.__oculta=true; return window.__nucleo.verPrueba(60000); })===false;
 /* oculta cuatro minutos y sin trabajo en curso: recarga y vuelve a la misma pantalla */
 const nav=p.waitForNavigation({timeout:30000}).catch(()=>null);
 r.cuatroMinSi=await p.evaluate(()=>window.__nucleo.verPrueba(4*60000))===true;
 await nav; await p.waitForTimeout(9000);
 await p.evaluate(()=>{ window.__oculta=false; }); await p.waitForTimeout(1500);
 const despues=await p.evaluate(()=>window.__nucleo.verEstado()); r.despues=despues; r.recargo=await p.evaluate(()=>window.__marca!==1);
 r.mismaPantalla=despues.vista==='inf'&&despues.infTab==='ae'&&despues.pry===antes.pry&&Math.abs(despues.y-antes.y)<200;
 await p.screenshot({path:require('os').tmpdir()+'/50-despues-actualizar.png'});
 r.errores=errs; await b.close(); console.log(JSON.stringify(r));
 const ok=r.visibleNo&&r.unMinutoNo&&r.cuatroMinSi&&r.recargo&&r.mismaPantalla&&!errs.length;
 console.log(ok?'OK: la actualización entra en segundo plano y el usuario vuelve a donde estaba':'FALLA'); process.exit(ok?0:1); })();
