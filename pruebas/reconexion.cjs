// 13/12/2026: el teléfono que arranca sin poder hablar con el servidor (señal débil, servidor lento) se quedaba para
// siempre en la copia del equipo: abría un estudio local viejo (PRY-001) y mostraba la huella en 0,00 con el punto verde.
// Ahora reintenta solo, avisa que no está conectado y, al conectar, abre el estudio vivo del año (CFC2026) con su huella.
const {chromium}=require('playwright'); const fs=require('fs'); const html=fs.readFileSync(process.argv[2]||require('path').join(__dirname,'..')+'/index.html','utf8'); const P='pry-cfc', L='pry-local1';
let n=0; const reg=(linea,c,f)=>({id:'r'+(++n),cat:'org',linea,lineaNom:linea,proveedor:'Prov '+linea,numero:'001-001-01-'+String(10000+n),cantidad:c,unidad:'L',cantidadLinea:c,unidadLinea:'L',fecha:f,mes:f.slice(0,7),estado:'vigente',origen:'manual',pry:P,cuando:f+'T10:00:00Z',archivo:'f'+n+'.jpg',hash:'H'+n});
const R=[]; ['01','02','03','04'].forEach(m=>{ R.push(reg('diesel_org',3000,'2026-'+m+'-05')); R.push(reg('gasolina_org',800,'2026-'+m+'-06')); });
const FALLAS=+(process.env.FALLAS||4);
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const p=await (await b.newContext({...require('playwright').devices['iPhone 13']})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 const DB={[`proyectos/${P}`]:{proyecto:{id:P,codigo:'CFC2026',empresa:'Cafes Finos Corquin S.A',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo'}},
  [`beneficio/${P}`]:{beneficio:{uLitros:true,valores:{}},proyecto_id:P},
  [`captura/registros__${P}`]:{proyecto_id:P,registros:R,capBase:{}}};
 let caidas=0;
 await p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}');
   if(caidas<FALLAS){ caidas++; return r.fulfill({status:502,contentType:'application/json',body:'{"ok":false,"code":"unavailable","error":"Base central no disponible."}'}); }
   const get=x=>DB[x]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[x]))}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel Galeas'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true,"archivos":[]}'});
  return r.fulfill({status:404,body:''}); });
 await p.addInitScript(([P,L])=>{ if(sessionStorage.getItem('x'))return; sessionStorage.setItem('x','1');
  localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[{id:L,codigo:'PRY-001',empresa:'CAFES FINOS CORQUIN S.A',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo'},{id:P,codigo:'CFC2026',empresa:'Cafes Finos Corquin S.A',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo'}],actual:L})); },[P,L]);
 await p.goto('http://localhost/arraigo-app/');
 const lee=()=>p.evaluate(()=>({chip:[...document.querySelectorAll('.chip-hero')].map(e=>e.textContent)[0]||'', huella:((document.querySelector('.mv-huella b')||{}).textContent||''), punto:(document.getElementById('tb-punto')||{}).className, aviso:!!document.querySelector('.aviso-sin-central'), portal:!document.getElementById('portal').hidden}));
 await p.waitForTimeout(4000); const antes=await lee();
 await p.waitForTimeout(40000); const despues=await lee();
 console.log(JSON.stringify({caidas,antes,despues,errs:errs.slice(0,3)}));
 const ok=caidas===FALLAS&&/CFC2026/.test(despues.chip)&&!/^0\.00/.test(despues.huella)&&/ok/.test(despues.punto)&&!despues.aviso&&!errs.length;
 console.log(ok?'OK: reintenta, avisa mientras no conecta y abre CFC2026 con su huella':'FALLA'); await b.close(); process.exit(ok?0:1); })();
