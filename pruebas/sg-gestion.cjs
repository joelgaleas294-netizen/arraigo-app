// 15/12/2026: archivos del Sistema de gestión que se editan, reemplazan, retiran o eliminan dentro de ARRAIGO.
// Programa (JJ Global, todos los proyectos) y proyecto (solo el abierto, documentos propios en la carpeta 10).
const {chromium}=require('playwright'); const fs=require('fs'); const html=fs.readFileSync(require('path').join(__dirname,'..')+'/index.html','utf8');
const SUBIDAS=[];
function servir(p,DB){ return p.route('**/arraigo-app/**', async r=>{ const u=new URL(r.request().url()), path=u.pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[x]))}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   else if(q.op==='confidencialidad')o={ok:true,firmas:[{uid:'u1',version:'1',tipo:'usuario',nombre:'Joel',fecha:'2026-12-15T10:00:00Z',sello:'c'.repeat(64)}],yo:{uid:'u1',nombre:'Joel'}};
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.endsWith('/api/archivo')&&u.searchParams.get('op')==='subir'){ const m=JSON.parse(decodeURIComponent(r.request().headers()['x-arraigo-meta']||'{}')); SUBIDAS.push(m); return r.fulfill({contentType:'application/json',body:JSON.stringify({ok:true,clave:'arraigo-archivos/'+m.pry+'/documentos/10/'+m.nombre,sha256:'',bytes:10})}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true,"archivos":[]}'});
  return r.fulfill({status:404,body:''}); }); }
const PDF={name:'POE-008-nuevo.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF')};
const TXT=(n)=>({name:n,mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\n%%EOF')});
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}), ch={};
 const A='pry-sgg', FA={id:A,codigo:'CFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',_m:1};
 const DB={[`proyectos/${A}`]:{proyecto:FA},[`gestion/${A}`]:{proyecto_id:A,prod:{produccion:'100',kg:'46'}}};
 const p=await (await b.newContext({viewport:{width:1300,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await servir(p,DB); await p.addInitScript(([F])=>{ localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[F],actual:F.id})); localStorage.setItem('arraigo-norma-'+F.id,'i14064'); },[FA]);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(9000);
 await p.evaluate(()=>window.__nucleo.ir('sgd')); await p.waitForTimeout(800);
 const fila=c=>'tr:has(td b:text-is("'+c+'"))';
 const menu=async c=>{ await p.click(fila(c)+' .sgd-menu summary'); await p.waitForTimeout(200); };
 // 1) JJ Global edita los datos de un POE para todos los proyectos
 await menu('JJG-ARR-POE-008'); await p.click(fila('JJG-ARR-POE-008')+' [data-sgprog="editar"]'); await p.waitForTimeout(400);
 await p.fill('[data-sgedf] [data-sge="tit"]','Identificación y selección de fuentes (texto editado)'); await p.click('[data-sgedf] [data-sgprog="guardar"]'); await p.waitForTimeout(800);
 ch.programaEditar=DB['sistema/sgdocs']&&DB['sistema/sgdocs'].docs['JJG-ARR-POE-008'].tit==='Identificación y selección de fuentes (texto editado)'&&/texto editado/.test(await p.evaluate(()=>document.getElementById('v-sgd').innerText));
 // 2) reemplaza el PDF para todos
 await p.setInputFiles('input[data-sgprogfile="JJG-ARR-POE-008|pdf"]',PDF); await p.waitForTimeout(1200);
 const pdf=DB['sistema/sgdocs'].docs['JJG-ARR-POE-008'].pdf;
 ch.programaPdf=!!pdf&&/pry-programa-sg/.test(pdf.clave)&&SUBIDAS.some(m=>m.pry==='pry-programa-sg')&&await p.$(fila('JJG-ARR-POE-008')+' [data-sgsrv]')!==null;
 // 3) retira del programa y restablece
 await menu('JJG-ARR-POE-007'); await p.click(fila('JJG-ARR-POE-007')+' [data-sgprog="retirar"]'); await p.waitForTimeout(300); await p.fill('#dlg-m','Se fusiona con otro procedimiento'); await p.click('[data-dlg="si"]'); await p.waitForTimeout(800);
 const ret=DB['sistema/sgdocs'].docs['JJG-ARR-POE-007'].retirado;
 const sust=await p.evaluate(()=>window.__nucleo.fuSel?true:true);
 ch.programaRetirar=!!ret&&/fusiona/.test(ret.motivo)&&/Retirado del programa/.test(await p.evaluate(()=>document.getElementById('v-sgd').innerText));
 await menu('JJG-ARR-POE-007'); await p.click(fila('JJG-ARR-POE-007')+' [data-sgprog="restablecer"]'); await p.waitForTimeout(800);
 ch.programaRestablecer=!DB['sistema/sgdocs'].docs['JJG-ARR-POE-007'].retirado;
 // 4) agrega un documento nuevo al programa
 await p.click('[data-sgprog="nuevo"]'); await p.waitForTimeout(400);
 await p.fill('[data-sgedf] [data-sge="cod"]','JJG-ARR-POE-099'); await p.fill('[data-sgedf] [data-sge="tit"]','Procedimiento de prueba'); await p.click('[data-sgedf] [data-sgprog="guardar"]'); await p.waitForTimeout(800);
 ch.programaNuevo=(DB['sistema/sgdocs'].nuevos||[]).some(d=>d.cod==='JJG-ARR-POE-099')&&!!await p.$(fila('JJG-ARR-POE-099'));
 // 5) en el proyecto: retira uno solo aquí y sustituye otro por su versión propia
 await menu('JJG-ARR-POE-002'); await p.click(fila('JJG-ARR-POE-002')+' [data-sgpry="retirar"]'); await p.waitForTimeout(300); await p.fill('#dlg-m','No aplica a este proyecto'); await p.click('[data-dlg="si"]'); await p.waitForTimeout(600);
 await p.setInputFiles('input[data-sgpryfile="JJG-ARR-POE-003"]',TXT('POE-003 propio.pdf')); await p.waitForTimeout(1500);
 const pr=await p.evaluate(()=>{ const t=document.getElementById('v-sgd').innerText; return {ret:/Retirado en este proyecto: No aplica/.test(t),sus:/Versión propia del proyecto/.test(t)}; });
 ch.proyecto=pr.ret&&pr.sus;
 // 6) documentos propios: agregar, reemplazar y eliminar
 await p.setInputFiles('input[data-sgpropionuevo]',[TXT('Procedimiento interno de compras.pdf')]); await p.waitForTimeout(1500);
 const t1=await p.evaluate(()=>document.getElementById('v-sgd').innerText);
 const idp=await p.evaluate(()=>{ const i=document.querySelector('input[data-sgpropiofile]'); return i&&i.dataset.sgpropiofile; });
 await p.setInputFiles('input[data-sgpropiofile="'+idp+'"]',TXT('Procedimiento interno de compras v2.pdf')); await p.waitForTimeout(1500);
 const t2=await p.evaluate(()=>document.getElementById('v-sgd').innerText);
 await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight)); await p.waitForTimeout(200);
 await p.screenshot({path:require('os').tmpdir()+'/36-sg-gestion.png'});
 const idp2=await p.evaluate(()=>{ const i=document.querySelector('input[data-sgpropiofile]'); return i&&i.dataset.sgpropiofile; });
 await p.click('tr:has(input[data-sgpropiofile="'+idp2+'"]) .sgd-menu summary'); await p.click('[data-sgpropio="eliminar"][data-id="'+idp2+'"]'); await p.waitForTimeout(300); await p.click('[data-dlg="si"]'); await p.waitForTimeout(700);
 const t3=await p.evaluate(()=>document.getElementById('v-sgd').innerText);
 ch.propios=/Procedimiento interno de compras/.test(t1)&&/compras v2/.test(t2)&&!/compras v2/.test(t3);
 await p.evaluate(()=>{ window.scrollTo(0,0); const d=document.querySelector('tr:has(td b) .sgd-menu'); if(d)d.open=true; }); await p.waitForTimeout(200);
 await p.screenshot({path:require('os').tmpdir()+'/37-sg-gestionar-menu.png'});
 ch.sinErrores=!errs.length; if(errs.length)console.log(errs.slice(0,4));
 await b.close(); console.log(JSON.stringify(ch)); process.exit(Object.values(ch).every(Boolean)?0:1); })();
