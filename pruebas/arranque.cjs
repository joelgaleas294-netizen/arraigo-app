// Arranque: el equipo guardó como abierto un estudio viejo (PRY-001, ya no está en el servidor). Mientras llegan los
// datos se ve el velo, no la portada de otro estudio en 0.00; al quitarse el velo ya está abierto CFC2026 (10/12/2026)
const {chromium}=require('playwright'); const fs=require('fs'); const html=fs.readFileSync(require('path').join(__dirname,'..')+'/index.html','utf8'); const P='pry-cfc';
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const p=await (await b.newContext({viewport:{width:390,height:844}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 const DB={[`proyectos/${P}`]:{proyecto:{id:P,codigo:'CFC2026',empresa:'Cafes Finos Corquin S.A',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo'}},
  [`beneficio/${P}`]:{beneficio:{valores:{elec_org:'1000'}},proyecto_id:P}};
 await p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){ await new Promise(z=>setTimeout(z,700)); const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[x]))}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true,"archivos":[]}'});
  return r.fulfill({status:404,body:''}); });
 await p.addInitScript(P=>{ if(sessionStorage.getItem('x'))return; sessionStorage.setItem('x','1'); localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[{id:'pry-viejo',codigo:'PRY-001',empresa:'CAFES FINOS CORQUIN S.A',ciclo:'2026-2027',pais:'Honduras',estado:'activo'},{id:P,codigo:'CFC2026',empresa:'Cafes Finos Corquin S.A',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo'}],actual:'pry-viejo'})); },P);
 await p.goto('http://localhost/arraigo-app/');
 await p.waitForTimeout(400); const velo1=await p.evaluate(()=>!document.getElementById('arranque').hidden);
 await p.waitForFunction(()=>document.getElementById('arranque').hidden,null,{timeout:15000}).catch(()=>{});
 const r1=await p.evaluate(()=>({velo:!document.getElementById('arranque').hidden,abierto:window.__central.estado().abierto}));
 await p.screenshot({path:process.argv[2]||'/tmp/arranque.png'});
 // segunda apertura: ya debe quedar en CFC2026 desde el principio
 await p.reload(); await p.waitForTimeout(400); const velo2=await p.evaluate(()=>!document.getElementById('arranque').hidden);
 await p.waitForFunction(()=>document.getElementById('arranque').hidden,null,{timeout:15000}).catch(()=>{});
 const r2=await p.evaluate(()=>window.__central.estado().abierto);
 const ok=velo1&&!r1.velo&&r1.abierto===P&&velo2&&r2===P;
 console.log(JSON.stringify({velo1,r1,velo2,r2})); console.log(ok?'OK: velo durante la carga y estudio correcto al quitarse':'FALLA'); console.log('errores',errs.slice(0,3)); await b.close(); process.exit(ok?0:1); })();
