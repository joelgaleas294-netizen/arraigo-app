// 15/12/2026: acuerdo de confidencialidad JJG-ARR-FOR-001 firmado dentro de ARRAIGO. Bloquea el estudio hasta firmar,
// la firma la arma el servidor (aquí simulado como Origen) y el módulo muestra el registro y la constancia. El acuerdo es
// del Programa ARRAIGO: se firma una sola vez en el espacio del programa, sin nombre de empresa ni de estudio.
const {chromium}=require('playwright'); const fs=require('fs'); const html=fs.readFileSync(require('path').join(__dirname,'..')+'/index.html','utf8');
const FIRMAS=[]; let firmarPedido=null;
function servir(p,DB){ return p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[x]))}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}, st=200; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Ana Pérez'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   else if(q.op==='confidencialidad')o={ok:true,firmas:FIRMAS.filter(f=>f.pry===q.pry),yo:{uid:'usr_ana',nombre:'Ana Pérez',rol:'admin',superadmin:true}};
   else if(q.op==='firmarConf'){ firmarPedido=q.firma; const d=q.firma.datos; if(!d.acepta){ st=400; o={ok:false,error:'Debe aceptar'}; } else { const f=Object.assign({uid:'usr_ana',cuenta:'Ana Pérez',email:'ana@x.hn',tipo:q.firma.tipo,version:q.firma.version,textoSha256:q.firma.textoSha256,fecha:'2026-12-15T17:00:00.000Z',ip:'1.2.3.4',trazo:q.firma.trazo,pry:q.firma.pry,sello:'b'.repeat(64)},d); FIRMAS.push(f); o={ok:true,firma:f}; } }
   return r.fulfill({status:st,contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true,"archivos":[]}'});
  return r.fulfill({status:404,body:''}); }); }
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}), ch={};
 const A='pry-conf', FA={id:A,codigo:'CFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',_m:1};
 const DB={[`proyectos/${A}`]:{proyecto:FA},[`beneficio/${A}`]:{proyecto_id:A,beneficio:{uLitros:true,valores:{diesel_org:'1000'},conversiones:{}}},[`gestion/${A}`]:{proyecto_id:A,prod:{produccion:'100',kg:'46'}}};
 const p=await (await b.newContext({viewport:{width:1300,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await servir(p,DB); await p.addInitScript(([F])=>{ localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[F],actual:F.id})); },[FA]);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(9000);
 const gate=await p.evaluate(()=>{ const g=document.getElementById('conf-gate'); return g?{vis:getComputedStyle(g).display!=='none',txt:g.innerText.slice(0,300)}:null; });
 await p.screenshot({path:require('os').tmpdir()+'/33-confidencialidad-bloqueo.png'});
 // cerrar el acuerdo y volver al panel: el programa sigue abierto, los datos ocultos, la franja ofrece firmar
 const tieneVolver=await p.evaluate(()=>!!document.querySelector('#conf-gate [data-confact="volver"]'));
 await p.click('#conf-gate .conf-barra [data-confact="volver"]'); await p.waitForTimeout(600);
 const volver=await p.evaluate(()=>{ const f=document.getElementById('conf-franja'), s=document.querySelector('#contenido>section:not([hidden])');
  return {sinPuerta:!document.getElementById('conf-gate'),franja:!!f&&/Falta firmar el acuerdo/.test(f.innerText)&&/No es un error/.test(f.innerText),borroso:!!s&&getComputedStyle(s).display==='none',sesion:!!document.getElementById('nav')}; });
 await p.screenshot({path:require('os').tmpdir()+'/38-confidencialidad-volver.png'});
 await p.screenshot({path:require('os').tmpdir()+'/33b-confidencialidad-volver.png'});
 await p.evaluate(()=>window.__nucleo.ir('sgd')); await p.waitForTimeout(400);
 const sgLibre=await p.evaluate(()=>{ const s=document.getElementById('v-sgd'); return !/blur/.test(getComputedStyle(s).filter); });
 await p.click('#conf-franja [data-confact="reabrir"]'); await p.waitForTimeout(500);
 const reabre=await p.evaluate(()=>!!document.getElementById('conf-gate'));
 // intentar firmar sin aceptar
 await p.fill('#conf-gate [data-cf="identidad"]','0401-1990-00001');
 await p.click('#conf-gate [data-confact="firmar"]'); await p.waitForTimeout(300);
 const err=await p.evaluate(()=>{ const e=document.querySelector('#conf-gate [data-conferr]'); return e&&!e.hidden?e.textContent:''; });
 // dibujar la firma y aceptar
 const c=await p.$('#conf-gate canvas'); const bx=await c.boundingBox();
 await p.mouse.move(bx.x+30,bx.y+100); await p.mouse.down(); for(let i=0;i<12;i++)await p.mouse.move(bx.x+40+i*25,bx.y+60+(i%2?30:-10)); await p.mouse.up();
 await p.check('#conf-gate [data-cf="acepta"]');
 await p.click('#conf-gate [data-confact="firmar"]'); await p.waitForTimeout(1200);
 const libre=await p.evaluate(()=>!document.getElementById('conf-gate')&&!document.getElementById('conf-franja')&&!document.body.classList.contains('conf-pend'));
 await p.evaluate(()=>window.__nucleo.ir('conf')); await p.waitForTimeout(800);
 const vistaTxt=await p.evaluate(()=>document.getElementById('v-conf').innerText);
 await p.screenshot({path:require('os').tmpdir()+'/34-confidencialidad-modulo.png'});
 // firma de la organización desde el módulo
 await p.click('[data-confact="nueva"][data-tipo="verificador"]'); await p.waitForTimeout(500);
 await p.fill('#v-conf [data-cf="identidad"]','0401-1980-00002'); await p.fill('#v-conf [data-cf="organizacion"]','Organismo verificador de prueba'); await p.check('#v-conf [data-cf="acepta"]');
 await p.click('#v-conf [data-confact="firmar"]'); await p.waitForTimeout(1000);
 const vista2=await p.evaluate(()=>document.getElementById('v-conf').innerText);
 const [pop]=await Promise.all([p.waitForEvent('popup'),p.click('[data-confact="constancia"] >> nth=0')]); await pop.waitForTimeout(500);
 const cons=await pop.evaluate(()=>document.body.innerText); await pop.screenshot({path:require('os').tmpdir()+'/35-confidencialidad-constancia.png',fullPage:false});
 const sg=await p.evaluate(()=>{ window.__nucleo.ir('sgd'); return new Promise(r=>setTimeout(()=>r(document.getElementById('v-sgd').innerText),600)); });
 console.log(JSON.stringify({gate,err,libre,firma:firmarPedido&&{tipo:firmarPedido.tipo,sha:firmarPedido.textoSha256,trazo:(firmarPedido.trazo||'').slice(0,30)}}));
 ch.bloquea=!!gate&&gate.vis&&/acuerdo de confidencialidad del Programa ARRAIGO/i.test(gate.txt);
 ch.sinEmpresaNiPuntos=!!gate&&!/Cafes Finos|CFC2026/.test(gate.txt)&&!/·/.test(gate.txt)&&!/·/.test(vistaTxt);
 ch.programa=firmarPedido&&FIRMAS.every(f=>f.pry==='pry-programa-sg');
 ch.validaAcepta=/acepta/i.test(err);
 ch.volverAlPanel=tieneVolver&&volver.sinPuerta&&volver.franja&&volver.borroso&&volver.sesion&&sgLibre&&reabre; console.log('volver',JSON.stringify(volver),sgLibre,reabre);
 ch.firma=libre&&/^[a-f0-9]{64}$/.test(firmarPedido.textoSha256)&&FIRMAS.length===2&&FIRMAS[0].trazo.startsWith('data:image/png');
 ch.modulo=/Registro de firmas/.test(vistaTxt)&&/Firmado el 15\/12\/2026/.test(vistaTxt);
 ch.verificador=/Verificador externo/.test(vista2)&&/Organismo verificador de prueba/.test(vista2)&&FIRMAS[1].tipo==='verificador';
 ch.constancia=/Código de verificación/.test(cons)&&/JJG-ARR-FOR-001/.test(cons)&&/Cerrar y volver a ARRAIGO/.test(cons);
 ch.formato=/JJG-ARR-FOR-001/.test(sg)&&/Formatos/.test(sg);
 ch.sinErrores=!errs.length; if(errs.length)console.log(errs.slice(0,3));
 await b.close(); console.log(JSON.stringify(ch)); process.exit(Object.values(ch).every(Boolean)?0:1); })();
