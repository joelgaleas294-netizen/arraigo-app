// 16/12/2026 (pedido de Joel Galeas): el módulo «Informe ISO 14067» lleva la autoevaluación de la norma criterio por criterio
// y genera el reporte de cumplimiento membretado.
const {chromium}=require('playwright'); const fs=require('fs'); const html=fs.readFileSync(require('path').join(__dirname,'..')+'/index.html','utf8');
function servir(p,DB){ return p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[x]))}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true,"archivos":[]}'});
  return r.fulfill({status:404,body:''}); }); }
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const A='pry-ae67';
 const F={id:A,codigo:'AE2026',empresa:'Demo',ciclo:'2026',pais:'Honduras',orgId:'o',estado:'activo',_m:1};
 const DB={[`proyectos/${A}`]:{proyecto:F},[`beneficio/${A}`]:{proyecto_id:A,beneficio:{uLitros:true,valores:{diesel_org:'600',elec_org:'20000'},conversiones:{}}},[`gestion/${A}`]:{proyecto_id:A,prod:{produccion:'100',kg:'46',limites:'De la cuna al puerto de destino'}}};
 const p=await (await b.newContext({viewport:{width:1300,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await servir(p,DB); await p.addInitScript(F=>{ localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[F],actual:F.id})); },F);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(9000);
 await p.evaluate(()=>window.__nucleo.ir('inf')); await p.waitForTimeout(800);
 await p.evaluate(()=>document.querySelector('[data-inf="tab"][data-t="ae"]').click()); await p.waitForTimeout(800);
 const r={};
 r.criterios=await p.evaluate(()=>document.querySelectorAll('#v-inf .ae-crit').length);
 r.preguntas=await p.evaluate(()=>[...document.querySelectorAll('#v-inf .ae-crit .ae-preg')].length);
 await p.evaluate(()=>document.querySelector('[data-inf="ae-prop"]').click()); await p.waitForTimeout(800);
 r.sinEvaluar=await p.evaluate(()=>[...document.querySelectorAll('#v-inf .ae-crit .cds-est')].filter(x=>/Sin evaluar/.test(x.textContent)).length);
 /* el evaluador cambia un criterio a «No cumple» y escribe la acción */
 await p.evaluate(()=>{ const s=document.querySelector('[data-ruta="ae67.5_7.est"]'); s.value='nocumple'; s.dispatchEvent(new Event('input',{bubbles:true})); s.dispatchEvent(new Event('change',{bubbles:true})); }); await p.waitForTimeout(800);
 r.campoAccion=await p.evaluate(()=>!!document.querySelector('[data-ruta="ae67.5_7.acc"]'));
 await p.evaluate(()=>{ const t=document.querySelector('[data-ruta="ae67.5_7.acc"]'); t.value='Incluir el transporte del café cereza a la planta'; t.dispatchEvent(new Event('input',{bubbles:true})); t.dispatchEvent(new Event('change',{bubbles:true})); }); await p.waitForTimeout(300);
 const txt=await p.evaluate(()=>document.querySelector('#v-inf').innerText);
 r.dictamen=/No conforme/.test(txt); r.porClausula=/Cumplimiento por cláusula/.test(txt)&&/6\.4\. Análisis del inventario/.test(txt);
 await p.evaluate(()=>{ const e=document.getElementById('ae-5_7'); e&&e.scrollIntoView({block:'center'}); }); await p.waitForTimeout(300);
 await p.screenshot({path:require('os').tmpdir()+'/44-autoevaluacion-14067.png'});
 await p.evaluate(()=>window.scrollTo(0,0)); await p.waitForTimeout(200);
 await p.screenshot({path:require('os').tmpdir()+'/45-autoevaluacion-14067-resumen.png'});
 await p.waitForTimeout(3500);
 const g=DB[`gestion/${A}`]||{}; const dd=Object.keys(DB).filter(k=>/declaraciones/.test(k)).map(k=>DB[k]);
 r.guardado=dd.some(d=>d&&d.prod&&d.prod.ae67&&d.prod.ae67.c&&d.prod.ae67.c['5_7']&&d.prod.ae67.c['5_7'].est==='nocumple')||!!(g.prod&&g.prod.ae67);
 await p.evaluate(()=>document.querySelector('[data-inf="ae-rep"]').click()); await p.waitForTimeout(1200);
 const rep=await p.evaluate(()=>{ const m=document.getElementById('modal'); return m?m.innerText:''; });
 r.reporte=/Reporte de cumplimiento con ISO 14067:2018/.test(rep)&&/Evaluación criterio por criterio/.test(rep)&&/Plan de acción/.test(rep)&&/Incluir el transporte del café cereza/.test(rep)&&/No conforme/.test(rep);
 r.membrete=await p.evaluate(()=>!!document.querySelector('#modal .rep-membrete'));
 await p.evaluate(()=>{ const x=[...document.querySelectorAll('#modal h2,#modal h3')].find(h=>/Resultado y dictamen/.test(h.textContent)); x&&x.scrollIntoView({block:'start'}); }); await p.waitForTimeout(300);
 await p.screenshot({path:require('os').tmpdir()+'/46-reporte-cumplimiento-14067.png'});
 /* 16/12/2026: sin duplicar trabajo: el informe interno usa la misma evaluación y la tabla de cumplimiento del informe la refleja */
 await p.evaluate(()=>{ const c=document.querySelector('[data-accion="modal-cerrar"]'); c&&c.click(); });
 await p.evaluate(()=>window.__nucleo.ir('ici')); await p.waitForTimeout(1500);
 r.ici=await p.evaluate(()=>{ const sel=[...document.querySelectorAll('#ici-crit select[data-icicrit]')]; const s57=document.querySelector('#ici-crit select[data-icicrit="ae:5_7"]');
  return {n:sel.length, s57:s57?s57.value:null, ed:s57?!s57.disabled:false}; });
 if(r.ici.ed){ await p.evaluate(()=>{ const s=document.querySelector('#ici-crit select[data-icicrit="ae:6_3_6"]'); s.value='parcial'; s.dispatchEvent(new Event('change',{bubbles:true})); }); await p.waitForTimeout(800); }
 await p.evaluate(()=>window.__nucleo.ir('inf')); await p.waitForTimeout(900);
 r.vuelta=await p.evaluate(()=>{ const s=document.querySelector('[data-ruta="ae67.6_3_6.est"]'); return s?s.value:null; });
 await p.evaluate(()=>document.querySelector('[data-inf="tab"][data-t="inf"]').click()); await p.waitForTimeout(900); await p.evaluate(()=>document.querySelectorAll('#v-inf details').forEach(d=>d.open=true));
 r.tablaInforme=await p.evaluate(()=>{ const t=document.querySelector('#inf-anCum'); const tx=t?t.innerText:''; return /No cumple/.test(tx)&&/Cumple en parte/.test(tx); });
 r.errores=errs; await b.close(); console.log(JSON.stringify(r));
 const ok=r.criterios===72&&r.preguntas===72&&r.sinEvaluar===0&&r.campoAccion&&r.dictamen&&r.porClausula&&r.guardado&&r.reporte&&r.membrete&&r.ici.n===72&&r.ici.s57==='no'&&(!r.ici.ed||r.vuelta==='parcial')&&r.tablaInforme&&!errs.length;
 console.log(ok?'OK: autoevaluación ISO 14067 criterio por criterio y reporte de cumplimiento':'FALLA'); process.exit(ok?0:1); })();
