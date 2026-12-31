// 14/12/2026: estudio «Neutralidad, ISO 14068» sobre el proyecto de la huella. Menú por etapas del proceso, pasos con
// datos propios, créditos con sus criterios, balance conservador, declaración bloqueada sin verificación independiente
// e informe de neutralidad criterio por criterio (ISO 14068:2026, cláusula 12). La biomasa se llama «ISO 14064-2».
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
 const nav=await p.evaluate(()=>document.getElementById('nav').innerText);
 const sel=await p.evaluate(()=>{ const s=document.getElementById('sel-prog-pry'); return s?[].map.call(s.options,o=>o.textContent):[]; });
 let t=await p.evaluate(()=>document.getElementById('v-neu').innerText);
 await p.screenshot({path:require('os').tmpdir()+'/23-neutralidad-ruta.png',fullPage:false});
 ch.menu=/Panel de la neutralidad/.test(nav)&&/1\. Comprometerse y delimitar/i.test(nav)&&/5\. Informar, verificar y declarar/i.test(nav)&&/Créditos de carbono/.test(nav)&&/Informe de neutralidad/.test(nav);
 ch.selector=sel.includes('Neutralidad, ISO 14068')&&sel.includes('ISO 14064-2')&&!sel.some(x=>/Biomasa de sombra/.test(x));
 const tc=await p.evaluate(()=>document.getElementById('v-neu').textContent);
 ch.ruta=/Ruta hacia la neutralidad/.test(t)&&/ISO 14064-3:2019/.test(tc)&&/ISO 14065:2020/.test(tc)&&/Conceptos del proceso/i.test(t)&&/Informe preparatorio/i.test(t)&&/Qué falta para declarar/.test(t)&&/paso 1 de 12/i.test(t);
 // 14/12/2026: la limpieza antigua de remociones ya no vacía la pestaña; pasos con anterior y siguiente
 await p.evaluate(()=>document.querySelector('#nav [data-neutab="remociones"]').click()); await p.waitForTimeout(500);
 ch.remociones=!!(await p.$('#v-neu [data-ruta="neu.remPeriodo"]'))&&!!(await p.$('#v-neu .neu-pie [data-neutab="plan"]'));
 await p.click('#v-neu .neu-pie [data-neutab="plan"]'); await p.waitForTimeout(400);
 ch.siguiente=!!(await p.$('#v-neu [data-ruta="neu.metaCorta"]'));
 // compromiso
 await p.evaluate(()=>document.querySelector('#nav [data-neutab="compromiso"]').click()); await p.waitForTimeout(500);
 await p.fill('#v-neu [data-ruta="neu.firmante"]','Sergio Romero'); await p.press('#v-neu [data-ruta="neu.firmante"]','Tab');
 await p.fill('#v-neu [data-ruta="neu.fechaCompromiso"]','2026-12-01'); await p.press('#v-neu [data-ruta="neu.fechaCompromiso"]','Tab');
 await p.fill('#v-neu [data-ruta="neu.compromiso"]','La gerencia se compromete a alcanzar y mantener la neutralidad.'); await p.press('#v-neu [data-ruta="neu.compromiso"]','Tab'); await p.waitForTimeout(400);
 // créditos: uno completo
 await p.evaluate(()=>document.querySelector('#nav [data-neutab="creditos"]').click()); await p.waitForTimeout(400);
 await p.click('#v-neu [data-neuacc="agregar"][data-tipo="cred"]'); await p.waitForTimeout(400);
 for(const [k,v] of [['programa','Verra VCS'],['serie','1234-5678'],['cantidad','5000']]){ await p.fill(`#v-neu [data-neufila="cred"][data-k="${k}"]`,v); await p.press(`#v-neu [data-neufila="cred"][data-k="${k}"]`,'Tab'); await p.waitForTimeout(300); }
 await p.fill('#v-neu [data-neufila="cred"][data-k="fechaRetiro"]','2026-11-30'); await p.press('#v-neu [data-neufila="cred"][data-k="fechaRetiro"]','Tab'); await p.waitForTimeout(300);
 for(const k of ['adicional','permanente','unico','verificado','reconocido','retirado']){ await p.check(`#v-neu [data-neufila="cred"][data-k="${k}"]`); await p.waitForTimeout(250); }
 await p.screenshot({path:require('os').tmpdir()+'/24-neutralidad-creditos.png'});
 let c=await p.evaluate(()=>window.__nucleo.neuCaso());
 ch.creditos=c.modo&&c.tipo==='neu'&&c.Cv===5000&&c.neu.firmante==='Sergio Romero'&&c.req[0]===true;
 ch.sinDeclarar=c.declarable===false&&c.req[7]===false;
 // balance y declaración bloqueada
 await p.evaluate(()=>document.querySelector('#nav [data-neutab="balance"]').click()); await p.waitForTimeout(400); t=await p.evaluate(()=>document.getElementById('v-neu').innerText);
 ch.balance=/Balance del período/.test(t)&&/Existencias de carbono en la sombra/.test(t);
 await p.evaluate(()=>document.querySelector('#nav [data-neutab="declaracion"]').click()); await p.waitForTimeout(400); t=await p.evaluate(()=>document.getElementById('v-neu').innerText);
 ch.bloqueo=/La declaración no está habilitada/.test(t);
 // sistema de gestión propio: sin POE ni manuales de la huella o del inventario
 await p.evaluate(()=>document.querySelector('#nav [data-vista="sgd"]').click()); await p.waitForTimeout(600);
 const tsg=await p.evaluate(()=>document.getElementById('v-sgd').innerText);
 ch.sgPropio=!/JJG-ARR-POE/.test(tsg)&&/Todavía no hay documentos de este estudio/.test(tsg)&&/ISO 14068:2026/.test(tsg)&&/ISO 14064-3:2019/.test(tsg);
 await p.screenshot({path:require('os').tmpdir()+'/27-neutralidad-sistema-gestion.png'});
 // informe de neutralidad
 await p.evaluate(()=>document.querySelector('#nav [data-vista="ici"]').click()); await p.waitForTimeout(800);
 t=await p.evaluate(()=>document.getElementById('v-ici').innerText);
 await p.click('#v-ici [data-ici="borradores"]'); await p.waitForTimeout(800);
 const ci=await p.evaluate(()=>window.__nucleo.iciCaso());
 const tx=await p.evaluate(()=>[].map.call(document.querySelectorAll('#v-ici textarea'),x=>x.value).join(' '));
 await p.evaluate(()=>{ const e=document.getElementById('ici-balance'); if(e)e.scrollIntoView({block:'start'}); }); await p.waitForTimeout(300);
 await p.screenshot({path:require('os').tmpdir()+'/25-informe-neutralidad.png'});
 console.log(JSON.stringify({a:/Informe de neutralidad de carbono/.test(t),b:/ISO 14068:2026/.test(t),c:/Sergio Romero/.test(tx),d:/no constituye declaración de neutralidad/i.test(tx)}));
 ch.informe=/Informe de neutralidad de carbono/.test(t)&&/ISO 14068:2026/.test(t)&&ci.tipo==='neu'&&ci.var_==='n68'&&ci.n===26&&ci.red===26 /* 19 de ISO 14068 más 7 de la verificación ISO 14064-3 */&&/^INF-NEU-/.test(ci.codigo)&&/NEU-FOR-003$/.test(ci.formato)&&/Sergio Romero/.test(tx)&&/no constituye declaración de neutralidad/i.test(tx);
 const [pop]=await Promise.all([ctx.waitForEvent('page'),p.click('#v-ici [data-ici="imprimir"]')]); await pop.waitForLoadState(); await pop.waitForTimeout(600);
 const tp=await pop.evaluate(()=>document.body.innerText); await pop.screenshot({path:require('os').tmpdir()+'/26-informe-neutralidad-impreso.png'}); await pop.close();
 ch.impreso=/INFORME DE NEUTRALIDAD DE CARBONO/i.test(tp)&&/Informe preparatorio/.test(tp)&&!/Informe interno de control/i.test(tp.split('\n').slice(0,40).join(' '));
 // 15/12/2026: el análisis de riesgos de la neutralidad incluye sus áreas propias, calculadas con los datos de la ruta
 const triesgos=await p.evaluate(()=>{ const e=document.getElementById('ici-v3riesgos'); return e?e.textContent:''; });
 ch.riesgos=/Créditos de carbono: criterios de calidad/.test(triesgos)&&/Balance: huella por compensar/.test(triesgos)&&/1 de 1 créditos cumplen/.test(triesgos);
 // 14/12/2026: el botón Acta funciona siempre; antes de aprobar sale como proyecto de acta en borrador
 const [pa]=await Promise.all([ctx.waitForEvent('page'),p.click('#v-ici [data-ici="acta"]')]); await pa.waitForLoadState(); await pa.waitForTimeout(400);
 const ta=await pa.evaluate(()=>document.body.innerText); await pa.close();
 ch.acta=/ACTA DE APROBACIÓN INTERNA/i.test(ta)&&/BORRADOR/.test(ta)&&/Proyecto de acta/.test(ta);
 // los otros estudios siguen como estaban
 await p.evaluate(()=>{ localStorage.setItem('arraigo-norma-pry-neu','i14067'); window.__nucleo.ir('ici'); }); await p.waitForTimeout(700);
 const ch_=await p.evaluate(()=>window.__nucleo.iciCaso());
 ch.huella=ch_.tipo==='huella'&&ch_.var_==='h67'&&ch_.red===0;
 ch.errores=!errs.length; if(errs.length)console.log(errs.slice(0,4));
 await b.close(); console.log(JSON.stringify({c,ci})); console.log(JSON.stringify(ch));
 const ok=Object.values(ch).every(Boolean); console.log(ok?'OK: neutralidad ISO 14068 con su ruta, su balance y su informe':'FALLA'); process.exit(ok?0:1); })();
