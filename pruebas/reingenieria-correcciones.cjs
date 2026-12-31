// Reingeniería, etapa 1 (31/12/2026, pedido de Joel Galeas): sin nombre de cliente ni protocolo en pantalla, sin puntos
// intermedios, sin resultados con el estudio vacío, fincas siempre en el menú y medición de biomasa por año.
const {chromium}=require('playwright'); const fs=require('fs'); const R=require('path').join(__dirname,'..'); const html=fs.readFileSync(R+'/index.html','utf8');
const VISTAS=['portada','hcp','dsh','calc','ici','ene','rep','exc','flu','fla','fincas','con','pry','cfg','cds','sgd','ale','sig'];
async function abrir(b,F,DB){ const c=await b.newContext({viewport:{width:1366,height:900}}), p=await c.newPage(), errs=[]; p.on('pageerror',e=>errs.push(String(e)));
 await p.route(/arcgis|openstreetmap|googleapis|open-meteo/, r=>r.fulfill({status:404,body:''}));
 await p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.startsWith('/arraigo-app/vendor/')){ const f=R+path.replace('/arraigo-app',''); if(fs.existsSync(f))return r.fulfill({contentType:f.endsWith('.css')?'text/css':'text/javascript',body:fs.readFileSync(f)}); }
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:DB[x]}:{ok:true,exists:false}; const list=(c)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col))}; else if(q.op==='set')DB[q.ruta]=q.data;
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('leer-factura'))return r.fulfill({contentType:'application/json',body:JSON.stringify({ok:true,disponible:true,datos:{proveedor:'',numero:'',fecha:'',items:[],ilegible:[],confianza:'baja',observacion:''}})});
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true}'});
  return r.fulfill({status:404,body:''}); });
 await p.addInitScript(F=>{ if(sessionStorage.getItem('x'))return; sessionStorage.setItem('x','1'); localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[F],actual:F.id})); },F);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(6000); return {p,c,errs}; }
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}), ch={};
 const F={id:'pry-v',codigo:'DEMO2027',empresa:'Empresa de ejemplo',ciclo:'2027',pais:'HN',orgId:'o',estado:'activo',tipo:'huella',_m:1};
 const DB={'proyectos/pry-v':{proyecto:F}};
 { const {p,c,errs}=await abrir(b,F,DB); const malas=[]; let portada='';
  for(const v of VISTAS){ await p.evaluate(v=>{ try{ window.__nucleo.ir(v); }catch(e){} },v); await p.waitForTimeout(350);
   const t=await p.evaluate(()=>[...document.querySelectorAll('[id^="v-"]')].filter(e=>!e.hidden).map(e=>e.innerText).join('\n')); if(v==='portada')portada=t;
   if(/ · /.test(t))malas.push(v+': '+(t.match(/.{0,30} · .{0,30}/)||[''])[0]); if(/PROT-01|CAFICO/.test(t))malas.push(v+': '+(t.match(/.{0,40}(PROT-01|CAFICO).{0,20}/)||[''])[0]); }
  console.log('malas',malas); console.log(portada.slice(0,700).replace(/\n/g,' | '));
  ch.textos=!malas.length; ch.vacio=/Aún sin resultado/.test(portada)&&/sin datos todavía/.test(portada)&&!/hallazgos? abiertos?\s*\n\s*[1-9]/i.test(portada);
  const nav=await p.evaluate(()=>document.getElementById('nav').textContent); ch.menu=/Fincas y productores/i.test(nav)&&/Panel de resultados/i.test(nav)&&!/Dashboard/.test(nav);
  ch.errV=!errs.length; if(errs.length)console.log(errs.slice(0,3)); await c.close(); }
 { const B={id:'pry-b',codigo:'BIODEMO2027',empresa:'Empresa de ejemplo',ciclo:'2027',pais:'HN',orgId:'o',estado:'activo',tipo:'biomasa',bioEnAlcance:true,_m:1};
  const {p,c,errs}=await abrir(b,B,{'proyectos/pry-b':{proyecto:B}});
  await p.evaluate(()=>window.__nucleo.ir('bio')); await p.waitForTimeout(400);
  await p.evaluate(()=>{ const x=[...document.querySelectorAll('[data-bio="tab"]')].find(x=>x.dataset.t==='tab'); x&&x.click(); }); await p.waitForTimeout(300);
  await p.evaluate(()=>document.querySelector('[data-bio="lev-estudio"]').click()); await p.waitForTimeout(300);
  await p.fill('#lev-anio','27'); await p.click('#dialogo [data-dlg="si"]'); await p.waitForTimeout(300); ch.anioCorto=await p.evaluate(()=>!document.getElementById('dialogo').hidden);
  await p.fill('#lev-anio','2027'); await p.click('#dialogo [data-dlg="si"]'); await p.waitForTimeout(900);
  await p.evaluate(()=>document.querySelector('[data-bio="lev-nueva"]').click()); await p.waitForTimeout(300);
  const t=await p.evaluate(()=>document.getElementById('v-bio').innerText), nav=await p.evaluate(()=>document.getElementById('nav').innerText); console.log(t.slice(0,300).replace(/\n/g,' | '));
  ch.medicion=/Medición 2027/.test(t)&&/M27-001/.test(t)&&/Año base 2026/.test(nav); ch.errB=!errs.length; if(errs.length)console.log(errs.slice(0,3)); await c.close(); }
 await b.close(); console.log(JSON.stringify(ch)); const mal=Object.keys(ch).filter(k=>!ch[k]); console.log(mal.length?'FALLA: '+mal.join(', '):'OK: correcciones de la reingeniería'); process.exit(mal.length?1:0); })();
