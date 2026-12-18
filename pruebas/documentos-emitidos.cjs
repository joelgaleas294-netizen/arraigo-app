// 18/12/2026, pedido de Joel Galeas: registro único de documentos emitidos (informes internos, actas, declaraciones, constancias)
// con versión, estado y renovación de las declaraciones (aviso a 90 y 30 días y al vencer).
const {chromium}=require('playwright'); const fs=require('fs'); const html=fs.readFileSync(require('path').join(__dirname,'..')+'/index.html','utf8');
function servir(p,DB){ return p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[x]))}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true,"archivos":[]}'});
  return r.fulfill({status:404,body:''}); }); }
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}), ch={};
 const A='pry-neu', FA={id:A,codigo:'CFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',_m:1};
 const BB='pry-bio', FB={id:BB,codigo:'BIOCFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',tipo:'biomasa',bioModo:'lev'};
 const DB={[`proyectos/${A}`]:{proyecto:FA},[`proyectos/${BB}`]:{proyecto:FB},[`beneficio/${A}`]:{proyecto_id:A,beneficio:{uLitros:true,valores:{diesel_org:'1000'},conversiones:{}}},[`gestion/${A}`]:{proyecto_id:A,prod:{produccion:'100',kg:'46',per_inicio:'2025-01-01',per_fin:'2025-12-31'}},[`captura/registros__${A}`]:{proyecto_id:A,registros:[],capBase:{}}};
 const ctx=await b.newContext({viewport:{width:1300,height:900}}), p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await servir(p,DB); await p.addInitScript(([F,G])=>{ localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[F,G],actual:F.id})); localStorage.setItem('arraigo-norma-'+F.id,'i14068'); },[FA,FB]);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(9000);
 await p.evaluate(()=>window.__nucleo.ir('portada')); await p.waitForTimeout(800);
 await p.evaluate(()=>{ try{ CONF.pospuesto='x'; }catch(e){} const S=window.__nucleo.estado(); S.neu=S.neu||{};
  S.neu.decEmit=[{codigo:'DEC-NEU-CFC2026-2025',version:'01',fecha:'2026-01-10',por:'Joel',reemplazada:true,datos:{hasta:'2025-12-31'}},{codigo:'DEC-NEU-CFC2026-2025',version:'02',fecha:'2026-02-01',por:'Joel',datos:{hasta:'2025-12-31'}}];
  S.perfil=S.perfil||{}; S.perfil.remConst=[{codigo:'CIR-1',fecha:'2026-12-01',emitidaPor:'Ana',anulada:true,motivo:'x'},{codigo:'CIR-2',fecha:'2026-12-02',emitidaPor:'Ana'}];
  S.iciN68={codigo:'INF-NEU-2025',flujo:{estado:'APROBADO',version:1,aprobo:{nombre:'Comité',fecha:'2026-01-05T10:00:00Z'}},acta:{numero:'ACTA-2026-01',fecha:'2026-01-05'}}; });
 await p.evaluate(()=>window.__nucleo.ir('emi')); await p.waitForTimeout(600);
 const t=await p.evaluate(()=>document.getElementById('v-emi').textContent);
 ch.vista=/Documentos emitidos/.test(t);
 ch.declaraciones=/Reemplazada/.test(t)&&/DEC-NEU-CFC2026-2025/.test(t)&&/31\/12\/2026/.test(t);
 const hoy=new Date(); const dias=Math.round((new Date('2026-12-31T12:00:00')-new Date(hoy.toISOString().slice(0,10)+'T12:00:00'))/864e5);
 ch.aviso=dias<=90?/se renueva el 31\/12\/2026|venció el 31\/12\/2026/.test(t):true;
 ch.constancias=/CIR-1/.test(t)&&/Anulada/.test(t)&&/CIR-2/.test(t)&&/Vigente/.test(t);
 ch.informe=/INF-NEU-2025/.test(t)&&/Aprobado/.test(t)&&/ACTA-2026-01/.test(t)&&/Comité/.test(t);
 ch.menu=await p.evaluate(()=>!!document.querySelector('#nav [data-vista="emi"]'));
 await p.click('#v-emi [data-neudec="ver"]').catch(()=>{}); 
 await p.screenshot({path:require('os').tmpdir()+'/39-documentos-emitidos.png'});
 ch.sinErrores=!errs.length; if(errs.length)console.log(errs.slice(0,3));
 await b.close(); console.log(JSON.stringify(ch)); const ok=Object.values(ch).every(Boolean); console.log(ok?'OK: registro de documentos emitidos':'FALLA'); process.exit(ok?0:1); })();
