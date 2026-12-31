// 13/12/2026: teléfono con encabezado verde (menú, logo con punto de estado, título), cámara al centro de la barra y sin desbordes
const {chromium}=require('playwright'); const fs=require('fs'); const html=fs.readFileSync(require('path').join(__dirname,'..')+'/index.html','utf8'); const P='pry-cfc';
let n=0; const reg=(linea,c,f)=>({id:'r'+(++n),cat:'org',linea,lineaNom:linea,proveedor:'Prov '+linea,numero:'001-001-01-'+String(10000+n),cantidad:c,unidad:'L',cantidadLinea:c,unidadLinea:'L',fecha:f,mes:f.slice(0,7),estado:'vigente',origen:'manual',pry:P,cuando:f+'T10:00:00Z',archivo:'f'+n+'.jpg',hash:'H'+n});
const R=[]; ['01','02','03','04'].forEach(m=>{ R.push(reg('diesel_org',3000,'2026-'+m+'-05')); R.push(reg('gasolina_org',800,'2026-'+m+'-06')); R.push(reg('diesel_gen',400,'2026-'+m+'-07')); R.push(reg('glp',200,'2026-'+m+'-08')); R.push(reg('lubricantes',30,'2026-'+m+'-09')); R.push(reg('refrigerante_org',1,'2026-'+m+'-10')); });
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const p=await (await b.newContext({...require("playwright").devices["iPhone 13"]})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 const DB={[`proyectos/${P}`]:{proyecto:{id:P,codigo:'CFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo'}},
  [`beneficio/${P}`]:{beneficio:{uLitros:true,valores:{}},proyecto_id:P},
  [`captura/registros__${P}`]:{proyecto_id:P,registros:R,capBase:{}}};
 await p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[x]))}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true,"archivos":[]}'});
  return r.fulfill({status:404,body:''}); });
 await p.addInitScript(P=>{ localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[{id:P,codigo:'CFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo'}],actual:P})); },P);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(8000);
 await p.waitForTimeout(7000);
 const r=await p.evaluate(()=>({tb:getComputedStyle(document.querySelector('.topbar')).backgroundColor, tit:(document.getElementById('tb-tit')||{}).textContent, logo:!!(document.getElementById('tb-logo')||{}).src, punto:(document.getElementById('tb-punto')||{}).className, nav:[...document.getElementById('nav-movil').children].map(c=>c.textContent.trim()), ancho:document.documentElement.scrollWidth, flot:getComputedStyle(document.getElementById('btn-factura-flot')).display, ver:[...document.querySelectorAll('.mv-act-ver')].filter(e=>e.offsetParent).length}));
 await p.context().setOffline(true); await p.evaluate(()=>window.dispatchEvent(new Event('offline'))); await p.waitForTimeout(300);
 r.sinred=await p.evaluate(()=>!document.getElementById('tb-sinred').hidden);
 console.log(JSON.stringify(r));
 const ok=r.tb==='rgb(34, 76, 64)'&&/Inicio/.test(r.tit)&&r.logo&&/ok|pend/.test(r.punto)&&r.nav.join('|')==='Inicio|Facturas|Subir|Fincas|Resultados'&&r.ancho<=390&&r.flot==='none'&&r.ver===0&&r.sinred;
 console.log(ok?'OK: encabezado verde, barra con cámara, sin desborde y aviso sin señal':'FALLA'); await b.close(); process.exit(ok?0:1); })();
