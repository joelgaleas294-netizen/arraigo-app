// Reingeniería, etapa 2 (31/12/2026, pedido de Joel Galeas): arranque de cinco preguntas, copia del año anterior sin
// cantidades, menú de ocho entradas, inicio con lo que sigue y ficha única. Guarda imágenes con datos ficticios.
const {chromium}=require('playwright'); const fs=require('fs'); const R=require('path').join(__dirname,'..'); const html=fs.readFileSync(R+'/index.html','utf8');
async function abrir(b,F,DB){ const c=await b.newContext({viewport:{width:1366,height:900}}), p=await c.newPage(), errs=[]; p.on('pageerror',e=>errs.push(String(e)));
 await p.route(/arcgis|openstreetmap|googleapis|open-meteo/, r=>r.fulfill({status:404,body:''}));
 await p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.startsWith('/arraigo-app/vendor/')){ const f=R+path.replace('/arraigo-app',''); if(fs.existsSync(f))return r.fulfill({contentType:f.endsWith('.css')?'text/css':'text/javascript',body:fs.readFileSync(f)}); }
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:DB[x]}:{ok:true,exists:false}; const list=(c)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col))}; else if(q.op==='set')DB[q.ruta]=q.data;
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('leer-factura'))return r.fulfill({contentType:'application/json',body:JSON.stringify({ok:true,disponible:true,datos:{proveedor:'',numero:'',fecha:'',items:[],ilegible:[],confianza:'baja',observacion:''}})});
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true}'});
  return r.fulfill({status:404,body:''}); });
 await p.addInitScript(F=>{ if(sessionStorage.getItem('x'))return; sessionStorage.setItem('x','1'); if(F)localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[F],actual:F.id})); },F);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(6000); return {p,c,errs}; }
const SAL='/tmp/arr-pantallas'; fs.mkdirSync(SAL,{recursive:true});
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}), ch={}; const {p,errs}=await abrir(b,null,{});
 const E=(f,a)=>p.evaluate(f,a), foto=n=>p.screenshot({path:SAL+'/'+n+'.jpg',type:'jpeg',quality:38,scale:'css',fullPage:true}), movil=async n=>{ await p.setViewportSize({width:390,height:844}); await p.waitForTimeout(400); await foto(n+'-telefono'); ch.ancho=(ch.ancho!==false)&&await E(()=>document.documentElement.scrollWidth<=392); await p.setViewportSize({width:1366,height:900}); await p.waitForTimeout(300); };
 await foto('01-arranque');
 await p.fill('[data-arq-c="empresa"]','Cooperativa Demo'); await p.press('[data-arq-c="empresa"]','Tab'); await p.click('[data-arq="anio"][data-v="2027"]'); await p.check('[data-arq-op="compost"]'); await p.waitForTimeout(200); await foto('02-arranque-lleno'); await movil('02-arranque');
 await p.click('[data-arq-abrir]'); await p.waitForTimeout(1500);
 const f1=await E(()=>window.__nucleo.pryActual()); ch.abre=f1&&f1.empresa==='Cooperativa Demo'&&f1.ciclo==='2027';
 const ini=await E(()=>document.getElementById('v-portada').innerText); ch.inicio=/Lo que sigue/.test(ini)&&/Subir la primera factura/.test(ini)&&/Anotar la producción exportada/.test(ini)&&/Aún sin resultado/.test(ini); await foto('03-inicio'); await movil('03-inicio');
 ch.ocho=await E(()=>document.querySelectorAll('#nav .nv-e').length+1===8); ch.plegado=await E(()=>[...document.querySelectorAll('#nav .nv-hijos')].every(x=>x.offsetParent===null));
 await p.click('#nav .nv-ent:nth-of-type(1) .nv-e'); await p.waitForTimeout(500); ch.ficha=await E(()=>!document.getElementById('v-fic').hidden&&document.querySelectorAll('#nav .nv-hijos:not([hidden])').length===1);
 for(const [k,v] of [['responsable','Ana Demo'],['elabora','Ana Demo'],['aprueba','Luis Demo'],['descripcion','Cooperativa ficticia de productores de café.']]){ await p.fill('[data-fic="'+k+'"]',v); await p.press('[data-fic="'+k+'"]','Tab'); await p.waitForTimeout(150); }
 await p.fill('#fic-prod','12400'); await p.press('#fic-prod','Tab'); await p.waitForTimeout(150); await foto('04-ficha'); await movil('04-ficha');
 ch.unaVez=await E(()=>{ const N=window.__nucleo,S=N.estado(); return S.perfil.emp_responsable==='Ana Demo'&&N.pryActual().responsable==='Ana Demo'&&S.prod.inf_elabora==='Ana Demo'&&S.perfil.firmas.elaboraN==='Ana Demo'; });
 await E(()=>{ window.__nucleo.estado().perfil.emp_pais='Guatemala'; window.__nucleo.ir('fic'); }); await p.waitForTimeout(300); ch.distinto=await E(()=>!!document.querySelector('.fic-dif')); await foto('05-ficha-datos-distintos'); await p.click('[data-fic-eli="pais"]'); await p.waitForTimeout(300); ch.elegido=await E(()=>!document.querySelector('.fic-dif')&&window.__nucleo.estado().perfil.emp_pais===window.__nucleo.estado().perfil.pais);
 await E(()=>window.__nucleo.ir('portada')); await p.waitForTimeout(300); await p.click('[data-sig-asig]'); await p.fill('#sig-q','Ana'); await p.fill('#sig-f','2030-03-05'); await p.click('#dialogo [data-dlg="si"]'); await p.waitForTimeout(300); ch.asigna=await E(()=>/Le toca a Ana, vence el 05\/03\/2030/.test(document.getElementById('v-portada').innerText));
 await p.selectOption('#sel-anio-pry','__nuevo__'); await p.waitForTimeout(400); await foto('06-otro-anio'); await p.click('[data-arq-abrir]'); await p.waitForTimeout(1500);
 const n2=await E(()=>{ const N=window.__nucleo,S=N.estado(); return {c:N.pryActual().ciclo,f:S.perfil.firmas.elaboraN,p:S.prod.produccion||'',i:S.prod.per_inicio,o:!!(S.perfil.opera&&S.perfil.opera.compost)}; }); console.log(n2); ch.copia=n2.c==='2028'&&n2.f==='Ana Demo'&&n2.p===''&&n2.i==='2028-01-01'&&n2.o;
 ch.err=!errs.length; if(errs.length)console.log(errs.slice(0,3)); await b.close(); console.log(JSON.stringify(ch)); const mal=Object.keys(ch).filter(k=>!ch[k]); console.log(mal.length?'FALLA: '+mal.join(', '):'OK: arranque, menú, inicio y ficha'); process.exit(mal.length?1:0); })();
