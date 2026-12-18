// Mejoras del 09/12/2026: factura repetida aparte, dato sin factura, parcelas necesarias
const {chromium}=require('playwright'); const fs=require('fs'); const html=fs.readFileSync(require('path').join(__dirname,'..')+'/index.html','utf8'); const P='pry-cfc';
const reg=(id,linea,c,f,num)=>({id,cat:'org',linea,lineaNom:linea,proveedor:'Gasolinera Uno S.A.',numero:num,cantidad:c,unidad:'L',cantidadLinea:c,unidadLinea:'L',fecha:f,mes:f.slice(0,7),estado:'vigente',pry:P,cuando:f+'T10:00:00Z'});
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const p=await (await b.newContext()).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 const DB={[`proyectos/${P}`]:{proyecto:{id:P,codigo:'CFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo'}},
  [`beneficio/${P}`]:{beneficio:{uLitros:true,valores:{diesel_org:'110'}},proyecto_id:P},
  [`captura/registros__${P}`]:{proyecto_id:P,registros:[reg('r1','diesel_org',100,'2026-01-05','001-001-01-00012345')],capBase:{'linea:org::diesel_org':{base:10,suma:100,uLitros:true}}}};
 await p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[x]))}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true,"archivos":[]}'});
  return r.fulfill({status:404,body:''}); });
 await p.addInitScript(P=>{ localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[{id:P,codigo:'CFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo'}],actual:P})); },P);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(8000);
 const r=await p.evaluate(()=>{ const N=window.__nucleo;
  const igual=N.capPosibleRepetida({id:'x',cat:'org',linea:'diesel_org',proveedor:'GASOLINERA UNO, S.A.',numero:'001-001-01-00012345',cantidad:100});
  const otraCant=N.capPosibleRepetida({id:'y',cat:'org',linea:'diesel_org',proveedor:'Gasolinera Uno S.A.',numero:'001-001-01-00012345',cantidad:40});
  const sinNum=N.capPosibleRepetida({id:'z',cat:'org',linea:'diesel_org',proveedor:'Gasolinera Uno S.A.',numero:'',cantidad:100});
  const evi=N.capSinEvidencia().map(x=>x.l.id+':'+x.base);
  const aviso=!!document.querySelector('.aviso-evi');
  return {igual:!!igual, otraCant:!!otraCant, sinNum:!!sinNum, evi, aviso, n15:N.bioNReq(40,15), n30:N.bioNReq(40,30)}; });
 console.log(JSON.stringify(r));
 const ok=r.igual&&!r.otraCant&&!r.sinNum&&r.evi.join()==='diesel_org:10'&&r.aviso&&r.n15>=21&&r.n15<=23&&r.n30>=6&&r.n30<=8;
 console.log(ok?'OK: repetida detectada (y no las distintas), dato sin factura avisado, parcelas necesarias calculadas':'FALLA'); console.log('errores',errs.slice(0,3)); await b.close(); process.exit(ok?0:1); })();
