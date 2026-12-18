// 17/12/2026, pedido de Joel Galeas: ISO 14067, 6.4.6. La huella ya no se asigna toda al café exportable: lo exclusivo del
// exportable va completo y lo común hasta la trilla y clasificación se reparte con los coproductos de la reclasificación.
const {chromium}=require('playwright'); const fs=require('fs'); const html=fs.readFileSync(require('path').join(__dirname,'..')+'/index.html','utf8');
function servir(p,DB){ return p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[x]))}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true,"archivos":[]}'});
  return r.fulfill({status:404,body:''}); }); }
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}), ch={};
 const A='pry-hue', FA={id:A,codigo:'CFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',_m:1};
 const DB={[`proyectos/${A}`]:{proyecto:FA},[`beneficio/${A}`]:{proyecto_id:A,beneficio:{uLitros:true,valores:{diesel_org:'1000',yute:'100'},conversiones:{}}},[`gestion/${A}`]:{proyecto_id:A,prod:{produccion:'100',kg:'46',per_inicio:'2025-01-01',per_fin:'2025-12-31'}}};
 const ctx=await b.newContext({viewport:{width:1300,height:900}}), p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await servir(p,DB); await p.addInitScript(([F])=>{ localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[F],actual:F.id})); localStorage.setItem('arraigo-norma-'+F.id,'i14067'); },[FA]);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(9000); await p.evaluate(()=>{ try{ CONF.pospuesto='x'; }catch(e){} });
 const near=(a,b,t)=>Math.abs(a-b)<=(t||1e-6);
 let c=await p.evaluate(()=>window.__nucleo.asigCaso());
 // Sin coproductos declarados: avisa que faltan y no puede repartir
 ch.avisaFalta=c.falta.some(x=>/segunda/.test(x))&&near(c.pct,100,1e-6);
 ch.separaExclusivo=c.Eex>0&&c.Eco>0&&near(c.Eex+c.Eco,c.total,1e-9);
 await p.evaluate(()=>window.__nucleo.ir('hcp')); await p.waitForTimeout(800);
 let t=await p.evaluate(()=>document.getElementById('v-hcp').textContent);
 ch.vista=/Productos que salen del sistema/.test(t)&&/Procesos que solo sirven al café exportable/.test(t)&&/Sensibilidad a la regla/.test(t)&&/Comprobación: suma de lo asignado/.test(t)&&!/Porcentaje asignado al producto principal/.test(t);
 // 1000 kg de café de segunda: factor por masa 4600 / 5600
 await p.fill('#v-hcp [data-asigco="kg"][data-i="0"]','1000'); await p.press('#v-hcp [data-asigco="kg"][data-i="0"]','Tab'); await p.waitForTimeout(600);
 c=await p.evaluate(()=>window.__nucleo.asigCaso());
 const fM=4600/5600;
 ch.masa=near(c.fM,fM,1e-9)&&near(c.f,fM,1e-9)&&near(c.emisAsig,c.Eex+c.Eco*fM,1e-9)&&c.pct<100&&near(c.suma,c.total,1e-9)&&c.falta.length===0;
 ch.porKg=near(c.porKg*46*1000/1000,c.emisAsig*1000/100,1e-6)||near(c.porKg,c.emisAsig*1000/4600,1e-6);
 // Regla económica con precios: exportable 5 por kg, segunda 2 por kg
 await p.evaluate(()=>{ const P=window.__nucleo.estado().prod; P.asignacion='Económica'; P.asigPrecio='5'; P.asigCo[0].precio='2'; });
 c=await p.evaluate(()=>window.__nucleo.asigCaso());
 const fE=4600*5/(4600*5+1000*2);
 ch.economica=near(c.fE,fE,1e-9)&&near(c.f,fE,1e-9)&&c.sens.econ!=null&&c.sens.masa<c.sens.econ&&c.sens.econ<c.sens.sin&&near(c.suma,c.total,1e-9);
 // Un proceso marcado como común cambia el reparto
 await p.evaluate(()=>{ window.__nucleo.estado().prod.asigExcl={yute:false}; });
 c=await p.evaluate(()=>window.__nucleo.asigCaso()); ch.exclusivoEditable=near(c.Eex,0,1e-12)&&near(c.emisAsig,c.total*fE,1e-9);
 ch.texto=/ISO 14067, 6\.4\.6/.test(c.texto)&&/por valor económico/.test(c.texto)&&/la suma de lo asignado/.test(c.texto);
 await p.evaluate(()=>{ window.__nucleo.estado().prod.asignacion='Por masa'; window.__nucleo.estado().prod.asigExcl={}; window.__nucleo.ir('hcp'); }); await p.waitForTimeout(600);
 await p.evaluate(()=>{ const e=[...document.querySelectorAll('#v-hcp h4')].find(x=>/Productos que salen/.test(x.textContent)); e&&e.scrollIntoView(); }); await p.waitForTimeout(300);
 await p.screenshot({path:require('os').tmpdir()+'/37-asignacion-6-4-6.png'});
 ch.sinErrores=!errs.length; if(errs.length)console.log(errs.slice(0,3));
 await b.close(); console.log(JSON.stringify(ch)); const ok=Object.values(ch).every(Boolean); console.log(ok?'OK: asignación ISO 14067 6.4.6 con coproductos de la reclasificación':'FALLA'); process.exit(ok?0:1); })();
