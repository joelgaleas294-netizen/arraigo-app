// 15/12/2026, pedido de Joel Galeas: el análisis de riesgos es un módulo aparte en el menú de cada estudio, vinculado al
// informe interno: mismos datos (I.v3.riesgo), mapa de riesgos con arrastre, evaluación por área y pruebas.
const {chromium}=require('playwright'); const fs=require('fs'); const html=fs.readFileSync(require('path').join(__dirname,'..')+'/index.html','utf8');
function servir(p,DB){ return p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[x]))}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true,"archivos":[]}'});
  return r.fulfill({status:404,body:''}); }); }
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}), ch={};
 const A='pry-r', FA={id:A,codigo:'CFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',_m:1};
 const BB='pry-rb', FB={id:BB,codigo:'BIOCFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',tipo:'biomasa',bioModo:'lev'};
 const DB={[`proyectos/${A}`]:{proyecto:FA},[`proyectos/${BB}`]:{proyecto:FB},[`beneficio/${A}`]:{proyecto_id:A,beneficio:{uLitros:true,valores:{diesel_org:'1000',gasolina_org:'300'},conversiones:{}}},[`gestion/${A}`]:{proyecto_id:A,prod:{produccion:'100',kg:'46'}},[`captura/registros__${A}`]:{proyecto_id:A,registros:[],capBase:{}}};
 const ctx=await b.newContext({viewport:{width:1300,height:900}}), p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await servir(p,DB); await p.addInitScript(([F,G])=>{ localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[F,G],actual:F.id})); },[FA,FB]);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(9000);
 // huella
 let nav=await p.evaluate(()=>document.getElementById('nav').textContent); ch.menuHuella=/Análisis de riesgos/.test(nav);
 await p.evaluate(()=>document.querySelector('#nav [data-vista="rsg"]').click()); await p.waitForTimeout(900);
 let t=await p.evaluate(()=>document.getElementById('v-rsg').innerText);
 const tc=await p.evaluate(()=>document.getElementById('v-rsg').textContent);
 ch.vista=/Mapa de riesgos/i.test(t)&&/Evaluación por área/i.test(t)&&/vinculado al informe interno/.test(tc)&&/Ver en el informe/.test(t);
 const k=await p.evaluate(()=>{ const s=document.querySelector('#v-rsg select[data-v3$=".ri"]'); return s?s.dataset.v3.replace(/^riesgo\./,'').replace(/\.ri$/,''):''; });
 // cambio en el módulo
 await p.selectOption(`#v-rsg select[data-v3="riesgo.${k}.ri"]`,'alto'); await p.waitForTimeout(500);
 await p.selectOption(`#v-rsg select[data-v3="riesgo.${k}.rc"]`,'alto'); await p.waitForTimeout(700);
 await p.fill(`#v-rsg textarea[data-v3="riesgo.${k}.resp"]`,'Cotejar todas las facturas del diésel con su registro.'); await p.press(`#v-rsg textarea[data-v3="riesgo.${k}.resp"]`,'Tab'); await p.waitForTimeout(500);
 const cel=await p.evaluate(()=>{ const c=document.querySelector('#v-rsg [data-rsgk]'); return c?c.closest('[data-rsgc]').dataset.rsgc:''; });
 await p.screenshot({path:require('os').tmpdir()+'/31-analisis-riesgos.png'});
 // arrastre a otra casilla
 const k2=await p.evaluate(()=>{ const c=[...document.querySelectorAll('#v-rsg [data-rsgk]')].pop(); return c?c.dataset.rsgk:''; });
 await p.dragAndDrop(`#v-rsg [data-rsgk="${k2}"]`,'#v-rsg [data-rsgc="bajo|medio"]'); await p.waitForTimeout(800);
 const cel2=await p.evaluate(k=>{ const c=document.querySelector(`#v-rsg [data-rsgk="${k}"]`); return c?c.closest('[data-rsgc]').dataset.rsgc:''; },k2);
 ch.arrastre=cel2==='bajo|medio';
 await p.evaluate(()=>window.scrollTo(0,0)); await p.waitForTimeout(300); await p.screenshot({path:require('os').tmpdir()+'/32-mapa-riesgos.png'});
 // el informe muestra lo mismo
 await p.click('#v-rsg [data-vista="ici"][data-rsgir="ici-v3riesgos"]'); await p.waitForTimeout(1200);
 const inf=await p.evaluate(k=>({ri:(document.querySelector(`#v-ici select[data-v3="riesgo.${k}.ri"]`)||{}).value,rc:(document.querySelector(`#v-ici select[data-v3="riesgo.${k}.rc"]`)||{}).value,resp:(document.querySelector(`#v-ici textarea[data-v3="riesgo.${k}.resp"]`)||{}).value,enlace:!!document.querySelector('#v-ici [data-vista="rsg"]')}),k);
 ch.vinculo=inf.ri==='alto'&&inf.rc==='alto'&&/Cotejar todas las facturas/.test(inf.resp||'')&&inf.enlace;
 // inventario, biomasa y neutralidad
 for(const [nor,et] of [['i14064','inv'],['i14068','neu']]){ await p.evaluate(n=>{ localStorage.setItem('arraigo-norma-pry-r',n); window.__nucleo.ir('portada'); },nor); await p.waitForTimeout(800);
  await p.evaluate(()=>{ try{ pintarNav(); }catch(e){} }); nav=await p.evaluate(()=>document.getElementById('nav').textContent); ch['menu_'+et]=/Análisis de riesgos/.test(nav);
  await p.evaluate(()=>window.__nucleo.ir('rsg')); await p.waitForTimeout(800); t=await p.evaluate(()=>document.getElementById('v-rsg').innerText); ch['vista_'+et]=/Mapa de riesgos/i.test(t); }
 ch.neuAreas=/Créditos de carbono: criterios de calidad/.test(t);
 ch.errores=!errs.length; if(errs.length)console.log(errs.slice(0,3));
 await b.close(); console.log(JSON.stringify(ch)); const ok=Object.values(ch).every(Boolean); console.log(ok?'OK: análisis de riesgos como módulo vinculado al informe':'FALLA'); process.exit(ok?0:1); })();
