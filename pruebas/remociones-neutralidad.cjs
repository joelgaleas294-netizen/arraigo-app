// 18/12/2026, pedido de Joel Galeas (ISO 14068, 3.2.4, 8.1 y 10.2; ISO 14067, 6.4.9.6): las remociones no se restan por defecto y el
// criterio se justifica en informes y declaración; pueden restarse solo con las cinco condiciones, mostrando huella sin restar y neta.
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
 const near=(a,b)=>Math.abs(a-b)<1e-6, caso=()=>p.evaluate(()=>window.__nucleo.neuRemCaso());
 await p.evaluate(()=>{ try{ CONF.pospuesto='x'; }catch(e){} const N=window.__nucleo.estado().neu=window.__nucleo.estado().neu||{};
  N.remConst={codigo:'CIR-BIO-2026-01',fecha:'2026-12-15',estudio:'BIO2026',neta:3,aN:2,aT:1,cont:1.5,ha:2.5,res:20,n:12}; N.remPeriodo='2'; });
 let c=await caso();
 ch.porDefecto=!c.inc&&near(c.En,c.E)&&c.E>0&&/no se restan de la huella/.test(c.just)&&/8\.1/.test(c.just)&&/riesgo de reversión/.test(c.just);
 ch.informe=/no se restan de la huella/.test(c.bor)&&/no se restan de la huella/.test(c.cua);
 ch.huella14067=/6\.4\.9\.6/.test(c.hue)&&/ISO 14064-2/.test(c.hue);
 // Pide restar sin cumplir las condiciones: no se aplica
 await p.evaluate(()=>{ window.__nucleo.estado().neu.remIncluir='Sí, si se cumplen las cinco condiciones'; });
 c=await caso(); ch.sinCondiciones=c.pedido&&!c.inc&&near(c.En,c.E)&&c.cond.filter(Boolean).length===2;
 await p.evaluate(()=>document.querySelector('#nav [data-neutab="remociones"]').click()); await p.waitForTimeout(500);
 let t=await p.evaluate(()=>document.getElementById('v-neu').textContent);
 ch.pantalla=/Remociones en la huella/.test(t)&&/falta cumplir 3 de las cinco condiciones/.test(t)&&/Justificación que va al informe/.test(t);
 // Se cumplen las cinco: resta 2, suma 0,5 de reversión
 await p.evaluate(()=>{ Object.assign(window.__nucleo.estado().neu,{remCiclos:'2',remRev:'0.5',remVerOrg:'Verificador S.A.',remVerFecha:'2026-12-10',remVerConcl:'Favorable sin salvedades'}); });
 c=await caso();
 ch.aplica=c.inc&&near(c.remInc,2)&&near(c.rev,0.5)&&near(c.En,Math.max(0,c.E+0.5-2))&&near(c.Ec,c.En*(1+0))&&/se restan 2\.00 t CO₂e/.test(c.just)&&/la neta/.test(c.just);
 // Solo lo asignado a la neutralidad: la cifra del período no puede pasar de la constancia
 await p.evaluate(()=>{ window.__nucleo.estado().neu.remPeriodo='5'; }); c=await caso(); ch.soloNeutralidad=!c.inc;
 await p.evaluate(()=>{ window.__nucleo.estado().neu.remPeriodo='2'; });
 await p.evaluate(()=>document.querySelector('#nav [data-neutab="balance"]').click()); await p.waitForTimeout(300); await p.evaluate(()=>document.querySelector('#nav [data-neutab="remociones"]').click()); await p.waitForTimeout(500);
 t=await p.evaluate(()=>document.getElementById('v-neu').textContent); ch.pantallaNeta=/Huella neta/.test(t)&&/se restan, verificadas/.test(t);
 await p.evaluate(()=>{ const e=[...document.querySelectorAll('#v-neu th')].find(x=>/Condición/.test(x.textContent)); e&&e.scrollIntoView({block:'start'}); window.scrollBy(0,-260); });
 await p.waitForTimeout(300); await p.screenshot({path:require('os').tmpdir()+'/38-remociones-condiciones.png'});
 ch.sinErrores=!errs.length; if(errs.length)console.log(errs.slice(0,3));
 await b.close(); console.log(JSON.stringify(ch)); const ok=Object.values(ch).every(Boolean); console.log(ok?'OK: remociones con criterio justificado y opción condicionada':'FALLA'); process.exit(ok?0:1); })();
