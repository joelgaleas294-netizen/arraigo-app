// Simulación del servidor de ARRAIGO en memoria: comprueba la carga en paquete, que un cambio sin subir no lo pise el
// servidor y que el archivo de evidencias aparezca de inmediato.
const {chromium}=require('playwright'); const fs=require('fs');
const P='pry-test-cfc2026';
const html=fs.readFileSync(require('path').join(__dirname,'..')+'/index.html','utf8');
(async()=>{
 const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const ctx=await b.newContext(); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 const DB={ [`proyectos/${P}`]:{proyecto:{id:P,codigo:'CFC2026',empresa:'Cafés Finos',ciclo:'2026',pais:'HN',orgId:'org-1',_m:1}},
  [`gestion/${P}__archivo`]:{archivo:{docs:[{id:'arc-1',carpeta:'02.1',nombre:'Análisis de laboratorio del compost FHIA',adjuntos:[{id:'ev-1',nombre:'Sol.48713.CAFICO.pdf',mime:'application/pdf',claveSrv:'k1',assetId:'srv:k1',bytes:10}]},{id:'arc-2',carpeta:'02.1',nombre:'Segunda copia',adjuntos:[]}],borrados:[]},proyecto_id:P},
  [`gestion/${P}`]:{prod:{limites:'Del servidor',nota:'vieja'},proyecto_id:P},
  [`bitacora/${P}`]:{bitacora:[{t:'2026-12-01T00:00:00Z',u:'Servidor',que:'entrada del servidor',de:'',a:''}],proyecto_id:P} };
 const llamadas=[]; const sets=[];
 await p.route('**/arraigo-app/**', async (route)=>{
  const u=new URL(route.request().url()); const path=u.pathname;
  if(path==='/arraigo-app'||path==='/arraigo-app/'||path.endsWith('index.html'))return route.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){
   const q=JSON.parse(route.request().postData()||'{}'); llamadas.push(q.op+(q.ruta?' '+q.ruta:'')+(q.col?' '+q.col:''));
   const get=(r)=>DB[r]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[r]))}:{ok:true,exists:false};
   const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')).map(k=>({id:k.split('/')[1],data:DB[k]})).filter(d=>!w||d.data[w.campo]===w.valor)});
   let o={ok:true};
   if(q.op==='empresas')o={ok:true,empresas:[{id:'e1',nombre:'CAFICO',siglas:'CFC'}],superadmin:true,empresaId:'e1',nombre:'Prueba'};
   else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where);
   else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))};
   else if(q.op==='set'){ sets.push(q.ruta); DB[q.ruta]=q.data; }
   return route.fulfill({contentType:'application/json',body:JSON.stringify(o)});
  }
  if(path.endsWith('/api/archivo'))return route.fulfill({contentType:'application/json',body:JSON.stringify({ok:true,archivos:[]})});
  if(path.includes('/api/'))return route.fulfill({contentType:'application/json',body:'{"ok":true}'});
  if(path.endsWith('sw.js'))return route.fulfill({contentType:'text/javascript',body:''});
  return route.fulfill({status:404,body:''});
 });
 // equipo: el proyecto abierto, un cambio local en «declaraciones» que no alcanzó a subir y el archivo vacío
 await p.addInitScript(([P])=>{ if(sessionStorage.getItem('sembrado'))return; sessionStorage.setItem('sembrado','1');
  localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[{id:P,codigo:'CFC2026',empresa:'Cafés Finos',ciclo:'2026',pais:'HN',orgId:'org-1',_m:1}],actual:P}));
  localStorage.setItem('arraigo-libreta-v1-'+P,JSON.stringify({perfil:{organizacion:'Cafés Finos',ciclo:'2026',pais:'HN'},fincas:[],parcelas:[],podas:[],prod:{limites:'Del servidor',nota:'CAMBIO LOCAL SIN SUBIR'},archivo:{docs:[]},bitacora:[{t:'2026-12-06T20:00:00Z',u:'Equipo',que:'entrada local',de:'',a:''}]}));
  localStorage.setItem('arraigo-pend-'+P,JSON.stringify(['gestion/declaraciones']));
 },[P]);
 const t0=Date.now();
 await p.goto('http://localhost/arraigo-app/');
 let listo=0; for(let i=0;i<40;i++){ await p.waitForTimeout(250); const n=await p.evaluate(()=>window.__nucleo&&window.__nucleo.arcDocs?window.__nucleo.arcDocs().length:-1).catch(()=>-1); if(n===2){ listo=Date.now()-t0; break; } }
 await p.waitForTimeout(4500);
 const S=await p.evaluate(()=>({docs:window.__nucleo.arcDocs().map(d=>d.nombre)}));
 console.log('documentos visibles a los',listo,'ms:',JSON.stringify(S.docs));
 console.log('lecturas al servidor:',llamadas.filter(x=>!x.startsWith('set')).length,'→',JSON.stringify(llamadas.filter(x=>!x.startsWith('set')).slice(0,6)));
 console.log('nota en el servidor tras subir:',DB[`gestion/${P}`].prod&&DB[`gestion/${P}`].prod.nota);
 console.log('bitácora en el servidor:',(DB[`bitacora/${P}`].bitacora||[]).map(e=>e.que).join(' | '));
 console.log('guardados:',JSON.stringify(sets)); console.log('errores',errs.slice(0,3));
 await b.close();})();
