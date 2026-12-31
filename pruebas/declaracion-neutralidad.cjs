// 17/12/2026, pedido de Joel Galeas: la declaración de neutralidad es un documento imprimible propio en hoja membretada
// (ISO 14068:2026, cláusula 13; ISO 14021). Borrador con marca y requisitos pendientes; al cumplir los ocho requisitos se emite y sus datos quedan congelados.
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
 await p.evaluate(()=>{ window.__dec=[]; const o=URL.createObjectURL.bind(URL); URL.createObjectURL=function(x){ if(x&&x.text)x.text().then(t=>window.__dec.push(t)); return o(x); }; window.open=()=>({}); try{ CONF.pospuesto='x'; }catch(e){} });
 const ultimo=async()=>{ await p.waitForTimeout(400); return p.evaluate(()=>window.__dec[window.__dec.length-1]||''); };
 await p.evaluate(()=>document.querySelector('#nav [data-neutab="declaracion"]').click()); await p.waitForTimeout(500);
 let t=await p.evaluate(()=>document.getElementById('v-neu').innerText);
 ch.tarjeta=/Documento de la declaración/.test(t)&&/Ver el proyecto de declaración/.test(t)&&!/Emitir la declaración/.test(t);
 await p.click('#v-neu [data-neudec="ver"]'); let d=await ultimo();
 ch.borrador=/Proyecto de declaración de neutralidad de carbono/.test(d)&&/BORRADOR, NO DECLARABLE/.test(d)&&/Faltan los siguientes requisitos/.test(d)&&/Verificación independiente/.test(d)&&/iso-cab/.test(d)&&/Times New Roman/.test(d);
 ch.contenido=['1. Declaración','2. Organización, objeto y período','3. Cuantificación de la huella','4. Reducciones de emisiones','5. Compensación de la huella residual','6. Remociones de la sombra','7. Validación y verificación','8. Compromiso y plan de gestión','9. Informe de respaldo y comunicación','10. Alcance y limitaciones','11. Firma de la alta dirección'].every(x=>d.includes(x));
 // Se cumplen los ocho requisitos
 await p.evaluate(()=>{ const S=window.__nucleo.estado(), N=S.neu=S.neu||{};
  Object.assign(N,{firmante:'Sergio Romero',cargo:'Gerente General',fechaCompromiso:'2026-12-01',compromiso:'La gerencia se compromete a alcanzar y mantener la neutralidad.',desde:'2025-01-01',hasta:'2025-12-31',limite:'Café oro exportado desde la recepción hasta el puerto.',
   metaCorta:'Reducir 10 % al 2028',metaLarga:'Reducir 50 % al 2035',anioBase:'2025',responsablePlan:'Joel Galeas',verTipo:'Verificación de tercera parte',verOrg:'Organismo Verificador S.A.',verAcred:'ISO 14065, acreditación 123',verNivel:'Razonable',verMat:'5 %',verFecha:'2026-12-10',verNum:'VER-001',verConcl:'Favorable sin salvedades',medio:'el sitio web de la organización',
   red:[{medida:'Cambio a secado solar',t:'1',estado:'Implementada'}],cred:[{programa:'Verra VCS',proyecto:'VCS 1234',registro:'registry.verra.org',serie:'1234-5678',anada:'2024',cantidad:'5000',fechaRetiro:'2026-11-30',adicional:true,permanente:true,unico:true,verificado:true,reconocido:true,retirado:true}]});
  const I=S.iciN68=S.iciN68||{}; I.redaccion=I.redaccion||{}; ['introduccion','principios','compromiso','objeto','cuantificacion','remociones','plan','ambicion','revision','reducciones','compensacion','creditos','balance','verificacion','declaracion','comite','conclusiones','recomendaciones','dictamen'].forEach(k=>{ I.redaccion[k]='Texto de la sección.'; }); });
 await p.evaluate(()=>document.querySelector('#nav [data-neutab="balance"]').click()); await p.waitForTimeout(300); await p.evaluate(()=>document.querySelector('#nav [data-neutab="declaracion"]').click()); await p.waitForTimeout(500);
 t=await p.evaluate(()=>document.getElementById('v-neu').innerText);
 ch.habilitada=/Emitir la declaración/.test(t)&&/Ver la declaración actual/.test(t);
 await p.click('#v-neu [data-neudec="emitir"]'); await p.waitForTimeout(500);
 ch.confirma=/Emitir la declaración de neutralidad/.test(await p.evaluate(()=>document.getElementById('dialogo').innerText));
 await p.click('[data-dlg="si"]'); d=await ultimo();
 const em=await p.evaluate(()=>window.__nucleo.estado().neu.decEmit);
 ch.emitida=em&&em.length===1&&em[0].codigo==='DEC-NEU-CFC2026-2025'&&em[0].version==='01'&&em[0].datos.Cv===5000;
 ch.documento=/<h1>Declaración de neutralidad de carbono<\/h1>/.test(d)&&!/BORRADOR, NO DECLARABLE/.test(d)&&/1234-5678/.test(d)&&/Organismo Verificador S.A./.test(d)&&/Sergio Romero, Gerente General/.test(d)&&/se informan aparte/.test(d)&&/DEC-NEU-CFC2026-2025/.test(d);
 // Los datos de la emitida quedan congelados
 await p.evaluate(()=>{ window.__nucleo.estado().neu.cred[0].cantidad='10'; });
 await p.evaluate(()=>document.querySelector('#nav [data-neutab="balance"]').click()); await p.waitForTimeout(300); await p.evaluate(()=>document.querySelector('#nav [data-neutab="declaracion"]').click()); await p.waitForTimeout(500);
 await p.click('#v-neu [data-neudec="ver"][data-i="0"]'); d=await ultimo();
 ch.congelada=/5,000\.00|5 000,00|5000,00|5,000/.test(d.replace(/\u00a0/g,' '))&&/emitida/.test(d);
 await p.screenshot({path:require('os').tmpdir()+'/36-declaracion-neutralidad.png'});
 fs.writeFileSync(require('os').tmpdir()+'/declaracion-neutralidad.html',d);
 ch.sinErrores=!errs.length; if(errs.length)console.log(errs.slice(0,3));
 await b.close(); console.log(JSON.stringify(ch)); const ok=Object.values(ch).every(Boolean); console.log(ok?'OK: declaración de neutralidad imprimible':'FALLA'); process.exit(ok?0:1); })();
