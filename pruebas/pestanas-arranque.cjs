// (14/12/2026: las secciones de la Medición 2026 están en el menú lateral) Pestañas de Biomasa al arrancar en el teléfono: el estudio abre directo en Biomasa de sombra y las pestañas
// Campo, Parcelas, Mapa y Tablero deben responder sin tener que volver a entrar al módulo (11/12/2026)
const {chromium}=require('playwright'); const fs=require('fs'); const R=require('path').join(__dirname,'..'); const html=fs.readFileSync(R+'/index.html','utf8'); const P='pry-bio';
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const p=await (await b.newContext({viewport:{width:390,height:844}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 const F={id:P,codigo:'MEDICION-2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',tipo:'biomasa',bioModo:'lev',bioEnAlcance:true,bioDe:'pry-h'}; const H={id:'pry-h',codigo:'CFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo'};
 const DB={[`proyectos/${P}`]:{proyecto:F},['proyectos/pry-h']:{proyecto:H}};
 await p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.startsWith('/arraigo-app/vendor/')){ const f=R+path.replace('/arraigo-app',''); if(fs.existsSync(f))return r.fulfill({contentType:f.endsWith('.css')?'text/css':'text/javascript',body:fs.readFileSync(f)}); }
  if(path.endsWith('/api/mapas'))return r.fulfill({contentType:'application/json',body:'{"disponible":false}'});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:DB[x]}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true}'});
  return r.fulfill({status:404,body:''}); });
 await p.addInitScript(([F,H])=>{ if(sessionStorage.getItem('x'))return; sessionStorage.setItem('x','1'); localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[F,H],actual:F.id})); },[F,H]);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForFunction(()=>document.getElementById('arranque').hidden,null,{timeout:15000}).catch(()=>{}); await p.waitForTimeout(2500);
 const vis=await p.evaluate(()=>[...document.querySelectorAll('main > section[id^="v-"], [id^="v-"]')].filter(e=>!e.hidden&&e.offsetParent!==null).map(e=>e.id));
 const res={vis};
 for(const t of ['lev','par','map','tab']){
  const hay=await p.evaluate(t=>{ const b=document.querySelector('#nav [data-biotab="'+t+'"]'); if(!b)return false; b.click(); return true; },t); await p.waitForTimeout(500);
  res[t]=hay&&await p.evaluate(t=>{ const b=document.querySelector('#nav [data-biotab="'+t+'"]'); return !!b&&b.getAttribute('aria-current')==='page'&&!document.getElementById('v-bio').hidden; },t); }
 const ok=res.lev&&res.par&&res.map&&res.tab;
 console.log(JSON.stringify(res)); console.log(ok?'OK: pestañas de Biomasa responden al arrancar':'FALLA'); console.log('errores',errs.slice(0,5)); await b.close(); process.exit(ok?0:1); })();
