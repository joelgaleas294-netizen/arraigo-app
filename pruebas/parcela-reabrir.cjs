// 15/12/2026, pedido de Joel Galeas: una parcela cerrada de la Medición 2026 se reabre para corregir productor, lugar, nombre,
// circunferencia o DAP y altura. Solo la reabren y modifican quien la reportó, el administrador de la empresa y el de JJ Global;
// reabrir pide el motivo y queda en la bitácora y en q.reaperturas.
const {chromium}=require('playwright'); const fs=require('fs'); const html=fs.readFileSync(require('path').join(__dirname,'..')+'/index.html','utf8');
async function abrir(b,cuenta){
 const P='pry-bio', F={id:P,codigo:'BIOCFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',tipo:'biomasa',bioModo:'lev',bioEnAlcance:true};
 const DB={[`proyectos/${P}`]:{proyecto:F}};
 const p=await (await b.newContext({viewport:{width:1300,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[x]))}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o=Object.assign({ok:true,empresas:[]},cuenta); else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true,"archivos":[]}'});
  return r.fulfill({status:404,body:''}); });
 await p.addInitScript(([F])=>{ localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[F],actual:F.id})); },[F]);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(8000);
 await p.evaluate(()=>{ try{ CONF.pospuesto='x'; }catch(e){} const S=window.__nucleo.estado(); S.fincas=S.fincas||[]; S.parcelas=S.parcelas||[];
  S.fincas.push({id:'f1',codigo:'Jose Hernandez · Llanito Redondo, Corquín',nombre:'Jose Hernandez · Llanito Redondo, Corquín',productor:'Jose Hernandez',aldea:'Llanito Redondo',municipio:'Corquín',departamento:'Copán'});
  S.parcelas.push({id:'q1',fincaId:'f1',codigo:'M26-007',bioLev:true,superficie:'900',medidor:'Jorge Luis Estevez',fecha:'2026-12-10',
   individuos:[{placa:'1',nombre:'Guama',especie:'Inga spp.',cap:'60',altura:'8'},{placa:'2',nombre:'Laurel',especie:'Cordia alliodora',cap:'80',altura:'12'}],
   visita:{inicio:'2026-12-10T10:00:00Z',lat:14.6,lng:-88.84,precision:4,cierre:'2026-12-10T12:00:00Z'}}); });
 await p.evaluate(()=>window.__nucleo.ir('bio')); await p.waitForTimeout(600);
 await p.evaluate(()=>{ const b=document.querySelector('[data-biotab="par"]'); b&&b.click(); }); await p.waitForTimeout(700);
 return {p,errs}; }
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}), ch={};
 // 1. otro técnico: no puede reabrir
 let {p,errs}=await abrir(b,{superadmin:false,rol:'revisor',nombre:'Pedro Lopez',empresaId:'e1'});
 ch.tecnicoSinBoton=!(await p.$('#v-bio [data-bio="lev-reabrir-lista"]'));
 await p.evaluate(()=>{ const r=document.querySelector('#v-bio tr[data-id="q1"]'); r&&r.click(); }); await p.waitForTimeout(600);
 let t=await p.evaluate(()=>document.getElementById('v-bio').innerText);
 ch.tecnicoAviso=/Solo pueden reabrirla quien la reportó \(Jorge Luis Estevez\)/.test(t)&&!(await p.$('#v-bio [data-bio="lev-reabrir"]'));
 ch.errTec=!errs.length; if(errs.length)console.log(errs.slice(0,3)); await p.context().close();
 // 2. quien la reportó: reabre, corrige el árbol y el productor
 ({p,errs}=await abrir(b,{superadmin:false,rol:'revisor',nombre:'Jorge Luis Estevez',empresaId:'e1'}));
 ch.autorBoton=!!(await p.$('#v-bio [data-bio="lev-reabrir-lista"][data-id="q1"]'));
 await p.click('#v-bio [data-bio="lev-reabrir-lista"][data-id="q1"]'); await p.waitForTimeout(400);
 await p.fill('#dlg-m','El DAP del árbol 2 se anotó mal en la boleta'); await p.click('[data-dlg="si"]'); await p.waitForTimeout(900);
 let q=await p.evaluate(()=>{ const q=window.__nucleo.estado().parcelas.find(x=>x.id==='q1'); return {cierre:q.visita.cierre||'',re:(q.reaperturas||[]).length,mot:(q.reaperturas||[])[0]&&q.reaperturas[0].motivo}; });
 ch.reabierta=!q.cierre&&q.re===1&&/DAP del árbol 2/.test(q.mot||'');
 // corregir productor
 await p.click('#v-bio [data-bio="lev-cab"]'); await p.waitForTimeout(300);
 await p.fill('#lev-e-prod','José Bernardo Hernández'); await p.click('#v-bio [data-bio="lev-cab-guardar"]'); await p.waitForTimeout(500);
 const prod=await p.evaluate(()=>window.__nucleo.estado().fincas.find(f=>f.id==='f1').productor);
 ch.productor=prod==='José Bernardo Hernández';
 // corregir un árbol: nombre y altura
 await p.evaluate(()=>{ const x=document.querySelectorAll('#v-bio [data-bio="lev-arbol"]')[1]; x&&x.click(); }); await p.waitForTimeout(500);
 await p.fill('#lev-nom','Laurel negro'); await p.fill('#bio-alt','13'); await p.fill('#bio-cap','85');
 await p.evaluate(()=>{ const x=document.querySelector('#v-bio [data-bio="lev-guardar"]'); x&&x.click(); }); await p.waitForTimeout(800);
 await p.evaluate(()=>{ const x=document.querySelector('#v-bio [data-bio="lev-forzar"]'); x&&x.click(); }); await p.waitForTimeout(500);
 const arb=await p.evaluate(()=>{ const t=window.__nucleo.estado().parcelas.find(x=>x.id==='q1').individuos.find(i=>i.placa==='2'); return {n:t.nombre,h:t.altura,c:t.cap}; });
 ch.arbol=arb.n==='Laurel negro'&&String(arb.h)==='13'&&String(arb.c)==='85';
 await p.evaluate(()=>{ const x=document.querySelector('#v-bio [data-bio="lev-arbol-salir"]'); x&&x.click(); }); await p.waitForTimeout(500);
 t=await p.evaluate(()=>document.getElementById('v-bio').innerText);
 ch.volverCerrar=/Volver a cerrar la parcela/.test(t);
 await p.screenshot({path:require('os').tmpdir()+'/33-parcela-reabierta.png'});
 ch.errAutor=!errs.length; if(errs.length)console.log(errs.slice(0,3)); await p.context().close();
 // 3. administrador de la empresa: puede reabrir
 ({p,errs}=await abrir(b,{superadmin:false,rol:'admin',nombre:'Ana Admin',empresaId:'e1'}));
 ch.adminBoton=!!(await p.$('#v-bio [data-bio="lev-reabrir-lista"][data-id="q1"]'));
 await p.screenshot({path:require('os').tmpdir()+'/34-lista-reabrir.png'});
 await p.context().close();
 await b.close(); console.log(JSON.stringify(ch)); const ok=Object.values(ch).every(Boolean); console.log(ok?'OK: reabrir y corregir una parcela cerrada con permisos':'FALLA'); process.exit(ok?0:1); })();
