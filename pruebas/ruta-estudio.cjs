// 18/12/2026, pedido de Joel Galeas: línea de pasos del proceso (definir, capturar, calcular, revisar, informar, verificar)
// en la huella y el inventario, con estado calculado y clic para ir al paso.
const {chromium}=require('playwright'); const fs=require('fs'); const html=fs.readFileSync(require('path').join(__dirname,'..')+'/index.html','utf8');
function servir(p,DB){ return p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[x]))}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true,"archivos":[]}'});
  return r.fulfill({status:404,body:''}); }); }
 const A='pry-hue', FA={id:A,codigo:'CFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',_m:1};
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}), ch={};
 const A='pry-hue', FA={id:A,codigo:'CFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',_m:1};
 const DB={[`proyectos/${A}`]:{proyecto:FA},[`beneficio/${A}`]:{proyecto_id:A,beneficio:{uLitros:true,valores:{diesel_org:'1000'},conversiones:{}}},[`gestion/${A}`]:{proyecto_id:A,prod:{produccion:'100',kg:'46',unidad:'quintal de café oro',per_inicio:'2025-01-01',per_fin:'2025-12-31'}}};
 const p=await (await b.newContext({viewport:{width:1300,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await servir(p,DB); await p.addInitScript(([F])=>{ localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[F],actual:F.id})); if(!localStorage.getItem('arraigo-norma-'+F.id))localStorage.setItem('arraigo-norma-'+F.id,'i14067'); },[FA]);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(9000); await p.evaluate(()=>{ try{ CONF.pospuesto='x'; }catch(e){} });
 await p.evaluate(()=>window.__nucleo.ir('hcp')); await p.waitForTimeout(700);
 const r=await p.evaluate(()=>[...document.querySelectorAll('#v-hcp > .ruta-est .ruta-p')].map(x=>({c:x.className,t:x.textContent,v:x.getAttribute('data-vista')})));
 ch.seis=r.length===6&&/Definir/.test(r[0].t)&&/Verificar/.test(r[5].t);
 ch.actual=/act/.test(r[0].c);
 ch.estado=/ok|par/.test(r[1].c)&&/fuente/.test(r[1].t);
 await p.click('#v-hcp > .ruta-est .ruta-p[data-vista="dsh"]'); await p.waitForTimeout(700);
 ch.navega=await p.evaluate(()=>window.__nucleo.verEstado().vista==='dsh'&&!!document.querySelector('#v-dsh > .ruta-est .ruta-p.act'));
 await p.screenshot({path:require('os').tmpdir()+'/40-ruta-estudio.png'});
 // Inventario
 await p.evaluate(()=>{ localStorage.setItem('arraigo-norma-pry-hue','i14064'); }); await p.reload(); await p.waitForTimeout(9000); await p.evaluate(()=>{ try{ CONF.pospuesto='x'; }catch(e){} });
 await p.evaluate(()=>window.__nucleo.ir('cap')); await p.waitForTimeout(700);
 const ri=await p.evaluate(()=>[...document.querySelectorAll('#v-cap > .ruta-est .ruta-p')].map(x=>x.textContent));
 ch.inventario=ri.length===6&&/literales|ISO 14064-1/.test(ri[4]);
 ch.sinErrores=!errs.length; if(errs.length)console.log(errs.slice(0,3));
 await b.close(); console.log(JSON.stringify(ch)); const ok=Object.values(ch).every(Boolean); console.log(ok?'OK: línea de pasos del estudio':'FALLA'); process.exit(ok?0:1); })();
