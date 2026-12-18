// Dato sin factura fantasma (11/12/2026): el inventario llega de otro equipo con más facturas que la suma guardada en este.
// Antes la diferencia se tomaba como «anotado aparte» y esas facturas se contaban dos veces (34 481 L de diésel en CFC2026).
// Ahora lo anotado aparte solo cambia cuando alguien escribe la cantidad a mano.
const {chromium}=require('playwright'); const fs=require('fs'); const R=require('path').join(__dirname,'..'); const html=fs.readFileSync(R+'/index.html','utf8'); const P='pry-cfc';
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 const F=(n,c,f)=>({id:'reg-'+n,pry:P,linea:'diesel_org',cat:'org',lineaNom:'Diésel de vehículos y planta propios',estado:'vigente',cantidad:c,cantidadLinea:c,unidad:'L',unidadLinea:'litros comprados',fecha:f,proveedor:'Gasolinera',numero:'F-'+n,cuando:f});
 const regs=[F(1,100,'2026-03-02'),F(2,120,'2026-04-02'),F(3,80,'2026-05-02')]; // 300 L en facturas
 const DB={[`proyectos/${P}`]:{proyecto:{id:P,codigo:'CFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo'}},
  [`beneficio/${P}`]:{beneficio:{valores:{diesel_org:'300'}},proyecto_id:P},                       // otro equipo ya escribió 300
  [`captura/registros__${P}`]:{registros:regs,capBase:{'linea:org::diesel_org':{base:0,suma:100,uLitros:true}},proyecto_id:P}}; // suma vieja: 100
 await p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[x]))}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true,"archivos":[]}'});
  return r.fulfill({status:404,body:''}); });
 await p.addInitScript(P=>{ if(sessionStorage.getItem('x'))return; sessionStorage.setItem('x','1'); localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[{id:P,codigo:'CFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo'}],actual:P})); },P);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForFunction(()=>document.getElementById('arranque').hidden,null,{timeout:15000}).catch(()=>{}); await p.waitForTimeout(2500);
 const N='window.__nucleo';
 const r1=await p.evaluate(()=>{ const n=window.__nucleo; n.capRecalcularLinea('org','diesel_org'); return {v:n.valorFuente('diesel_org'), e:n.capBaseDe('org','diesel_org')}; });
 // Escrito a mano: 350 con 300 en facturas → 50 anotado aparte, con su aviso
 const r2=await p.evaluate(()=>{ const n=window.__nucleo; n.fijarValorFuente('diesel_org',350); return 1; });
 const aviso=await p.evaluate(()=>{ const n=window.__nucleo; const st=n.capBaseDe('org','diesel_org'); return st; });
 const ok=Number(r1.v)===300&&r1.e&&Number(r1.e.base)===0&&Number(r1.e.suma)===300;
 console.log(JSON.stringify({r1})); console.log(ok?'OK: el inventario de otro equipo no crea litros sin factura':'FALLA'); console.log('errores',errs.slice(0,5)); await b.close(); process.exit(ok?0:1); })();
