// 15/12/2026, pedido de Joel Galeas: la matriz de evaluación por criterios del inventario ISO 14064-1 es editable por completo:
// magnitud ajustable con justificación, escala de cada criterio reescribible y fuentes que se arrastran en la matriz de magnitud e influencia.
const {chromium}=require('playwright'); const ch={}; const fs=require('fs'); const html=fs.readFileSync(require('path').join(__dirname,'..')+'/index.html','utf8');
const B='pry-i'; const fic=(id,cod,m)=>({id,codigo:cod,empresa:'Cafes Finos',ciclo:'2025',pais:'HN',orgId:'o',estado:'activo',_m:m});
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const p=await (await b.newContext({viewport:{width:1300,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 const DB={[`proyectos/${B}`]:{proyecto:fic(B,'CFC2026',1000)},
  [`beneficio/${B}`]:{proyecto_id:B,beneficio:{uLitros:true,valores:{},conversiones:{}}},
  [`gestion/${B}`]:{proyecto_id:B,prod:{produccion:'106812',kg:'46',limites:'De la cuna al puerto de destino'}},
  [`captura/registros__${B}`]:{proyecto_id:B,registros:[],capBase:{}}};
 await p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[x]))}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true,"archivos":[]}'});
  return r.fulfill({status:404,body:''}); });
 await p.addInitScript(([B,fb])=>{ localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[fb],actual:B})); },[B,fic(B,'CFC2026',1000)]);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(9000);
 const N=f=>p.evaluate(f);
 await N(()=>window.__nucleo.prepararInv()); await p.waitForTimeout(4000);
 const opts=await N(()=>{ const s=document.querySelector('#sel-prog-pry'); return s?[...s.options].map(o=>o.textContent+'='+o.value):[]; });
 const h0=await N(()=>window.__nucleo.invCaso());
 await p.selectOption('#sel-prog-pry',{label:'Inventario, ISO 14064-1'}); await p.waitForTimeout(2500);
 const i1=await N(()=>window.__nucleo.invCaso());
 const calc=await N(()=>document.body.innerText); const navInv=await N(()=>document.getElementById('nav').textContent); const pInv={}; for(const [k,v] of [['lim','invlim'],['ab','invab'],['cat','invcat'],['dsh','dsh']]){ await p.evaluate(v=>window.__nucleo.ir(v),v); await p.waitForTimeout(800); pInv[k]=await p.evaluate(v=>document.getElementById('v-'+v).innerText,v); if(k==='lim')await p.screenshot({path:require('os').tmpdir()+'/9-limites.png'}); if(k==='cat')await p.screenshot({path:require('os').tmpdir()+'/10-categorias.png'}); if(k==='dsh')await p.screenshot({path:require('os').tmpdir()+'/11-dashboard-inventario.png',fullPage:true}); } await N(()=>window.__nucleo.ir('inv')); await p.waitForTimeout(800); await p.screenshot({path:require('os').tmpdir()+'/8-panel-inventario.png'}); await N(()=>window.__nucleo.ir('invcat')); await p.waitForTimeout(800);

 await N(()=>window.__nucleo.ir('invsig')); await p.waitForTimeout(1000);
 const k=await N(()=>{ const s=document.querySelector('#v-invsig select[data-c="mag"]'); return s?s.dataset.sigf:''; });
 ch.selector=!!k;
 // 1. magnitud ajustada en la tabla
 const magCalc=await p.evaluate(k=>{ const s=document.querySelector(`#v-invsig select[data-sigf="${k}"][data-c="mag"]`); return s.options[0].textContent; },k), nuevo=/Alta/.test(magCalc)?'1':'3';
 await p.selectOption(`#v-invsig select[data-sigf="${k}"][data-c="mag"]`,nuevo); await p.waitForTimeout(900);
 let t=await N(()=>document.getElementById('v-invsig').innerText);
 ch.magnitud=/ajustada; calculada/.test(t)&&/magnitud ajustada sin justificación/.test(t);
 await p.fill(`#v-invsig textarea[data-sigj="${k}"]`,'La fuente crece con el volumen exportado; se trata como alta por conservadurismo.'); await p.press(`#v-invsig textarea[data-sigj="${k}"]`,'Tab'); await p.waitForTimeout(900);
 t=await N(()=>document.getElementById('v-invsig').innerText); ch.justificada=!/magnitud ajustada sin justificación/.test(t);
 // 2. escala editable
 await p.fill('#v-invsig textarea[data-sigcrit="rie|3"]','Riesgo alto para contratos con compradores de Europa'); await p.press('#v-invsig textarea[data-sigcrit="rie|3"]','Tab'); await p.waitForTimeout(600);
 await N(()=>window.__nucleo.ir('invsig')); await p.waitForTimeout(800);
 ch.escala=await N(()=>{ const x=document.querySelector('#v-invsig textarea[data-sigcrit="rie|3"]'); return !!x&&x.value==='Riesgo alto para contratos con compradores de Europa'; });
 // 3. arrastre en la matriz de magnitud e influencia
 const ini=await p.evaluate(k=>{ const c=document.querySelector(`#v-invsig [data-sigfk="${k}"]`); return c?c.closest('[data-sigmi]').dataset.sigmi:''; },k);
 const dest=ini!=='1|3'?'1|3':'2|1';
 await p.dragAndDrop(`#v-invsig [data-sigfk="${k}"]`,`#v-invsig [data-sigmi="${dest}"]`); await p.waitForTimeout(1000);
 const fin=await p.evaluate(k=>{ const c=document.querySelector(`#v-invsig [data-sigfk="${k}"]`); return c?c.closest('[data-sigmi]').dataset.sigmi:''; },k);
 ch.arrastre=fin===dest;
 await N(()=>{ const e=document.querySelector('#v-invsig .sig-mat'); if(e)e.scrollIntoView({block:'center'}); }); await p.waitForTimeout(300);
 await p.screenshot({path:require('os').tmpdir()+'/29-matriz-criterios.png'});
 await N(()=>{ const e=document.querySelector('#v-invsig .sig-tab'); if(e)e.scrollIntoView({block:'start'}); }); await p.waitForTimeout(300);
 await p.screenshot({path:require('os').tmpdir()+'/30-evaluacion-por-fuente.png'});
 ch.errores=!errs.length; if(errs.length)console.log(errs.slice(0,3));
 await b.close(); console.log(JSON.stringify(ch)); const ok=Object.values(ch).every(Boolean); console.log(ok?'OK: matriz de evaluación por criterios editable':'FALLA'); process.exit(ok?0:1); })();
