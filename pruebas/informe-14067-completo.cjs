// 15/12/2026 (pedido de Joel Galeas): el informe ISO 14067 recorre la norma completa, de la cláusula 5 a la 8 y sus anexos
// normativos, con la tabla de cumplimiento al inicio; no solo los apartados 7.2 y 7.3.
const {chromium}=require('playwright'); const fs=require('fs'); const html=fs.readFileSync(require('path').join(__dirname,'..')+'/index.html','utf8');
function servir(p,DB){ return p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[x]))}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true,"archivos":[]}'});
  return r.fulfill({status:404,body:''}); }); }
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const A='pry-i67';
 const F={id:A,codigo:'IN2026',empresa:'Demo',ciclo:'2026',pais:'Honduras',orgId:'o',estado:'activo',_m:1};
 const DB={[`proyectos/${A}`]:{proyecto:F},[`beneficio/${A}`]:{proyecto_id:A,beneficio:{uLitros:true,valores:{diesel_org:'600',elec_org:'20000'},conversiones:{}}},[`gestion/${A}`]:{proyecto_id:A,prod:{produccion:'100',kg:'46',limites:'De la cuna al puerto de destino'}}};
 const p=await (await b.newContext({viewport:{width:1300,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await servir(p,DB); await p.addInitScript(F=>{ localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[F],actual:F.id})); },F);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(9000);
 const r=await p.evaluate(()=>window.__nucleo.inf67Completo());
 await p.evaluate(()=>window.__nucleo.ir('inf')); await p.waitForTimeout(1200); await p.evaluate(()=>document.querySelectorAll('#v-inf details').forEach(d=>d.open=true));
 const t=await p.evaluate(()=>{ const v=document.querySelector('#v-inf'); return v?v.innerText:''; });
 r.vista=/Tabla de cumplimiento de ISO 14067:2018/.test(t)&&/Principios aplicados/.test(t)&&/Análisis del inventario del ciclo de vida/i.test(t)&&/Evaluación del impacto/i.test(t)&&/Revisión crítica/.test(t)&&/Limitaciones de la huella de carbono/.test(t);
 await p.evaluate(()=>{ const e=document.querySelector('#inf-anCum'); if(e)e.scrollIntoView({block:'start'}); }); await p.waitForTimeout(300);
 await p.screenshot({path:require('os').tmpdir()+'/42-informe-14067-cumplimiento.png'});
 r.word=await p.evaluate(async()=>{ try{ await window.__nucleo.inf67Word(); return true; }catch(e){ return String(e); } });
 r.errores=errs; await b.close(); console.log(JSON.stringify(r,null,1));
 const ok=r.primero==='anCum'&&!r.sinSec.length&&r.cubre&&r.ordenado&&r.priNum==='2'&&r.revNum==='9.1'&&/6\.4\.9\.4/.test(r.eleCl)&&r.vista&&r.word===true&&!errs.length;
 console.log(ok?'OK: el informe ISO 14067 sigue la norma completa':'FALLA'); process.exit(ok?0:1); })();
