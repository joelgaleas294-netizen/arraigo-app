// Simulación: un teléfono de operario guarda un estudio 2026 que ya no existe en el servidor (duplicado eliminado) con
// facturas cargadas. El servidor rechaza todo lo de ese estudio. Al abrir, las facturas deben pasar al estudio vivo.
const {chromium}=require('playwright'); const fs=require('fs');
const P='pry-vivo-2026', V='pry-viejo-2026';
const html=fs.readFileSync(require('path').join(__dirname,'..')+'/index.html','utf8');
(async()=>{
 const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const ctx=await b.newContext(); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 const DB={ [`proyectos/${P}`]:{proyecto:{id:P,codigo:'CFC2026',empresa:'Cafes Finos Corquin S.A',ciclo:'2026',pais:'HN',orgId:'org-1',estado:'activo',_m:1}},
  [`captura/registros__${P}`]:{registros:[{id:'reg-srv-1',pry:P,fecha:'2026-01-10',cat:'org',linea:'diesel_org',cantidad:10,unidad:'L',adjuntoId:''}],capBase:{},proyecto_id:P} };
 const sets=[], negados=[];
 await p.route('**/arraigo-app/**', async (route)=>{
  const u=new URL(route.request().url()); const path=u.pathname;
  if(path==='/arraigo-app'||path==='/arraigo-app/'||path.endsWith('index.html'))return route.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){
   const q=JSON.parse(route.request().postData()||'{}');
   const get=(r)=>DB[r]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[r]))}:{ok:true,exists:false};
   const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')).map(k=>({id:k.split('/')[1],data:DB[k]})).filter(d=>!w||d.data[w.campo]===w.valor)});
   let o={ok:true}, st=200;
   if(q.op==='empresas')o={ok:true,empresas:[{id:'e1',nombre:'CAFICO',siglas:'CFC'}],superadmin:false,empresaId:'e1',operario:true,nombre:'J. Galeas',rol:'operario'};
   else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where);
   else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))};
   else if(q.op==='set'){
    const pry=(q.data&&q.data.proyecto_id)||'';
    if(q.ruta.startsWith('sistema/')){ DB[q.ruta]=q.data; }
    else if(pry!==P){ negados.push(q.ruta); st=403; o={ok:false,code:'invalid_argument',error:'Sin permiso para este documento.'}; }
    else if(q.ruta===`captura/registros__${P}`){ sets.push(q.ruta); const ya=DB[q.ruta].registros, ids=new Set(ya.map(r=>r.id)); (q.data.registros||[]).forEach(r=>{ if(!ids.has(r.id))ya.push(r); }); }
    else { sets.push(q.ruta); DB[q.ruta]=q.data; }
   }
   return route.fulfill({status:st,contentType:'application/json',body:JSON.stringify(o)});
  }
  if(path.endsWith('/api/archivo'))return route.fulfill({contentType:'application/json',body:JSON.stringify({ok:true,archivos:[]})});
  if(path.includes('/api/'))return route.fulfill({contentType:'application/json',body:'{"ok":true}'});
  if(path.endsWith('sw.js'))return route.fulfill({contentType:'text/javascript',body:''});
  return route.fulfill({status:404,body:''});
 });
 await p.addInitScript(([P,V])=>{ if(sessionStorage.getItem('sembrado'))return; sessionStorage.setItem('sembrado','1');
  const ficha=(id,c)=>({id,codigo:c,empresa:'Cafes Finos Corquin S.A',ciclo:'2026',pais:'HN',orgId:id===V?'org-viejo':'org-1',estado:'activo',_m:1});
  localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[ficha(V,'PRY-001'),ficha(P,'CFC2026')],actual:V}));
  const regs=[1,2,3].map(i=>({id:'reg-tel-'+i,pry:V,fecha:'2026-02-0'+i,cat:'org',linea:'diesel_org',lineaNom:'Diésel',cantidad:20+i,unidad:'L',cantidadLinea:20+i,conversion:1,adjuntoId:'ev-tel-'+i,por:'J. Galeas',cuando:'2026-12-07T15:00:00Z'}));
  localStorage.setItem('arraigo-libreta-v1-'+V,JSON.stringify({perfil:{organizacion:'Cafes Finos Corquin S.A',ciclo:'2026',pais:'HN'},fincas:[],parcelas:[],podas:[],registros:regs,
   beneficio:{valores:{},evi:{diesel_org:{adjuntos:[1,2,3].map(i=>({id:'ev-tel-'+i,nombre:'factura'+i+'.jpg',mime:'image/jpeg',bytes:100,original:true}))}}},insumos:{}}));
 },[P,V]);
 await p.goto('http://localhost/arraigo-app/');
 await p.waitForTimeout(9000);
 const R=await p.evaluate(()=>({pry:window.__central.estado().abierto}));
 console.log('estudio abierto:',R.pry);
 console.log('facturas en el servidor:',DB[`captura/registros__${P}`].registros.map(r=>r.id).join(', '));
 const ben=DB[`beneficio/${P}`]||DB['beneficio/actual__'+P]; const bk=Object.keys(DB).filter(k=>k.startsWith('beneficio'));
 console.log('beneficio:',JSON.stringify(DB['beneficio/'+P]).slice(0,700));
 console.log('rechazados por el servidor:',negados.length?negados.slice(0,5):'ninguno'); console.log('errores',errs.slice(0,3));
 await b.close();})();
