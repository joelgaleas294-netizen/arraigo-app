// Medición 2026: el número de una parcela nueva lo asigna el servidor al sincronizar. El teléfono la muestra «por
// confirmar» con un número provisional y adopta el que devuelve el servidor (11/12/2026)
const {chromium}=require('playwright'); const fs=require('fs'); const R='/home/claude/arraigo-app'; const html=fs.readFileSync(R+'/index.html','utf8'); const P='pry-bio';
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const p=await (await b.newContext({viewport:{width:390,height:844}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 const F={id:P,codigo:'MEDICION-2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',tipo:'biomasa',bioModo:'lev',bioEnAlcance:true,bioDe:'pry-h'}; const H={id:'pry-h',codigo:'CFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo'};
 const DB={[`proyectos/${P}`]:{proyecto:F},['proyectos/pry-h']:{proyecto:H},['fincas/f1']:{finca:{id:'f1',codigo:'Prueba',nombre:'Prueba',productor:'Prueba',aldea:'A',municipio:'M'},proyecto_id:P}};
 const mk=(n)=>({id:'q'+n,fincaId:'f1',codigo:'M26-00'+n,bioLev:true,superficie:'900',individuos:[],visita:{inicio:'2026-12-10T10:00:00Z'},fecha:'2026-12-10'});
 [1,2,3].forEach(n=>{ DB['parcelas/q'+n]={parcela:mk(n),proyecto_id:P}; }); const BORR=[];
 await p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.startsWith('/arraigo-app/vendor/')){ const f=R+path.replace('/arraigo-app',''); if(fs.existsSync(f))return r.fulfill({contentType:f.endsWith('.css')?'text/css':'text/javascript',body:fs.readFileSync(f)}); }
  if(path.endsWith('/api/mapas'))return r.fulfill({contentType:'application/json',body:'{"disponible":false}'});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:DB[x]}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ if(q.ruta.startsWith('parcelas/')&&q.data.parcela&&q.data.parcela.bioLev&&!DB[q.ruta]){ q.data.parcela.codigo='M26-007'; delete q.data.parcela.codProv; o={ok:true,parcela:{id:q.data.parcela.id,codigo:'M26-007'}}; } DB[q.ruta]=q.data; } else if(q.op==='delete'){ BORR.push(q.ruta); delete DB[q.ruta]; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true}'});
  return r.fulfill({status:404,body:''}); });
 await p.addInitScript(([F,H])=>{ if(sessionStorage.getItem('x'))return; sessionStorage.setItem('x','1'); localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[F,H],actual:F.id})); },[F,H]);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForFunction(()=>document.getElementById('arranque').hidden,null,{timeout:15000}).catch(()=>{}); await p.waitForTimeout(2500);
 await p.evaluate(()=>{ const b=document.querySelector('#v-bio [data-bio="tab"][data-t="lev"]'); b&&b.click(); }); await p.waitForTimeout(400);
 await p.evaluate(()=>document.querySelector('#v-bio [data-bio="lev-nueva"]').click()); await p.waitForTimeout(300);
 await p.fill('#lev-prod','María Romero'); await p.fill('#lev-ald','Las Flores'); await p.fill('#lev-mun','Corquín');
 await p.evaluate(()=>document.querySelector('#v-bio [data-bio="lev-crear"]').click()); await p.waitForTimeout(400);
 const prov=await p.evaluate(()=>document.querySelector('#v-bio .m26-pcab h3').innerText);
 let fin=''; for(let k=0;k<40&&!/M26-007/.test(fin);k++){ await p.waitForTimeout(500); fin=await p.evaluate(()=>{ const h=document.querySelector('#v-bio .m26-pcab h3'); return h?h.innerText:''; }); }
 const res={prov,fin};
 const ok=/M26-004/.test(prov)&&/por confirmar/.test(prov)&&/M26-007/.test(fin)&&!/por confirmar/.test(fin);
 console.log(JSON.stringify(res)); console.log(ok?'OK: el número de la parcela lo asigna el servidor al sincronizar':'FALLA'); console.log('errores',errs.slice(0,5)); await b.close(); process.exit(ok?0:1); })();
