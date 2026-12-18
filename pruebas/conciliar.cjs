// Inventario y facturas: si otro equipo guardó el inventario sin las fuentes de combustible, al abrir el estudio quien
// edita las repone con lo anotado aparte más la suma de sus facturas (09/12/2026)
const {chromium}=require('playwright'); const fs=require('fs'); const html=fs.readFileSync(require('path').join(__dirname,'..')+'/index.html','utf8'); const P='pry-cfc';
const reg=(id,linea,c,f)=>({id,cat:'org',linea,lineaNom:linea,cantidad:c,unidad:'L',cantidadLinea:c,unidadLinea:'L',fecha:f,mes:f.slice(0,7),estado:'vigente',pry:P,cuando:f+'T10:00:00Z'});
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const p=await (await b.newContext()).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 const DB={[`proyectos/${P}`]:{proyecto:{id:P,codigo:'CFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo'}},
  [`beneficio/${P}`]:{beneficio:{valores:{elec_org:'1000'}},proyecto_id:P},
  [`captura/registros__${P}`]:{proyecto_id:P,registros:[reg('r1','diesel_org',100,'2026-01-05'),reg('r2','diesel_org',50,'2026-02-05'),reg('r3','gasolina_org',20,'2026-02-07'),reg('r4','diesel_gen',30,'2026-03-01'),reg('r5','lubricantes',12,'2026-03-02')],
   capBase:{'linea:org::diesel_org':{base:10,suma:100,uLitros:true},'linea:org::gasolina_org':{base:5,suma:20,uLitros:true}}}};
 await p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[x]))}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true,"archivos":[]}'});
  return r.fulfill({status:404,body:''}); });
 await p.addInitScript(P=>{ localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[{id:P,codigo:'CFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo'}],actual:P})); },P);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(9000);
 const v=await p.evaluate(()=>JSON.stringify(window.__nucleo.estado().beneficio.valores));
 const srv=JSON.stringify(((DB[`beneficio/${P}`]||{}).beneficio||{}).valores);
 const ok=srv.includes('"diesel_org":"160"')&&v.includes('"diesel_org":"160"')&&v.includes('"gasolina_org":"25"')&&v.includes('"diesel_gen":"30"')&&v.includes('"elec_org":"1000"')&&v.includes('"lubricantes":"12"');
 console.log('equipo',v); console.log('servidor',srv); console.log(ok?'OK: inventario repuesto (diésel 10+150, gasolina 5+20, planta 30, electricidad sin cambio)':'FALLA'); console.log('errores',errs.slice(0,3)); await b.close(); process.exit(ok?0:1); })();
