// 19/12/2026, pedido de Joel Galeas: el membrete de los documentos lleva solo la insignia de ARRAIGO, sin el sello de
// JJ Global, para que no se vea amontonado. Revisa el membrete HTML, la hoja de la neutralidad y los Word de sg/.
const {chromium}=require('playwright'); const fs=require('fs'), path=require('path'), {execFileSync}=require('child_process');
const raiz=path.join(__dirname,'..'), html=fs.readFileSync(raiz+'/index.html','utf8');
function servir(p,DB){ return p.route('**/arraigo-app/**', async r=>{ const u=new URL(r.request().url()).pathname;
  if(u==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(u.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[x]))}:{ok:true,exists:false}; const list=(c)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(u.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true,"archivos":[]}'});
  return r.fulfill({status:404,body:''}); }); }
(async()=>{ const ch={};
 // Word y PDF del Sistema de gestión: el encabezado tiene una sola imagen (la insignia, cuadrada)
 const docs=fs.readdirSync(raiz+'/sg').filter(f=>f.endsWith('.docx'));
 ch.sgWord=docs.length>0&&docs.every(f=>{ const z=raiz+'/sg/'+f; const ls=execFileSync('unzip',['-Z1',z]).toString().split('\n').filter(n=>/^word\/header\d*\.xml$/.test(n));
  return ls.every(h=>{ const x=execFileSync('unzip',['-p',z,h]).toString(); return (x.match(/<w:drawing>/g)||[]).length<=1; }); });
 ch.sgPdf=docs.every(f=>fs.existsSync(raiz+'/sg/'+f.replace('.docx','.pdf')));
 const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
 const A='pry-neu', FA={id:A,codigo:'CFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',_m:1};
 const DB={[`proyectos/${A}`]:{proyecto:FA},[`gestion/${A}`]:{proyecto_id:A,prod:{produccion:'100',kg:'46'}},[`beneficio/${A}`]:{proyecto_id:A,beneficio:{uLitros:true,valores:{diesel_org:'1000'},conversiones:{}}}};
 const p=await (await b.newContext({viewport:{width:1300,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await servir(p,DB); await p.addInitScript(([F])=>{ localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[F],actual:F.id})); localStorage.setItem('arraigo-norma-'+F.id,'i14068'); },[FA]);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(9000); await p.evaluate(()=>{ try{ CONF.pospuesto='x'; }catch(e){} });
 const cab=await p.evaluate(()=>window.__nucleo.isoCabHTML({titulo:'Prueba',codigo:'X-1'}));
 ch.membrete=(cab.match(/<img /g)||[]).length===1&&/Programa ARRAIGO/.test(cab)&&!/JJ Global"/.test(cab)&&!/iso-jj/.test(cab);
 await p.evaluate(()=>window.__nucleo.ir('neu')); await p.waitForTimeout(900);
 ch.neutralidad=await p.evaluate(()=>{ const l=document.querySelector('#v-neu .neu-m-logos'); return !!l&&l.querySelectorAll('img').length===1&&l.querySelector('img').alt==='Programa ARRAIGO'; });
 ch.sinErrores=!errs.length; if(errs.length)console.log(errs.slice(0,3));
 await b.close(); console.log(JSON.stringify(ch)); const ok=Object.values(ch).every(Boolean); console.log(ok?'OK: membrete solo con la insignia de ARRAIGO':'FALLA'); process.exit(ok?0:1); })();
