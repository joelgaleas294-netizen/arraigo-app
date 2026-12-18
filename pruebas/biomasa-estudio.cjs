const {chromium}=require('playwright'); const fs=require('fs'); const os=require('os'); const html=fs.readFileSync(require('path').join(__dirname,'..')+'/index.html','utf8'); const P='pry-huella';
const hoja=['Finca\tParcela\tSuperficie (m2)\tFecha\tEstrato\tPlaca\tEspecie\tDAP (cm)\tAltura (m)\tEstado\tIntervención\tSuperficie de la finca (ha)'];
let n=1; for(const pa of ['P-01','P-02']) for(let k=0;k<10;k++) hoja.push(['El Aruco',pa,900,'12/03/2025','Piso medio',String(n++).padStart(4,'0'),['Inga punctata','Cordia alliodora'][k%2],(12+k*3).toFixed(1),7+k%5,'Vivo','I0',12].join('\t'));
fs.writeFileSync(os.tmpdir()+'/primera2.tsv',hoja.join('\n'));
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const p=await (await b.newContext({viewport:{width:390,height:844}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 const F={id:P,codigo:'CFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo'};
 const DB={[`proyectos/${P}`]:{proyecto:F}};
 await p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:DB[x]}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true}'});
  return r.fulfill({status:404,body:''}); });
 await p.addInitScript(F=>{ localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[F],actual:F.id})); },F);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(4000);
 await p.evaluate(()=>window.__nucleo.ir('bio')); await p.waitForTimeout(500);
 console.log('huella → tarjeta:', await p.evaluate(()=>document.querySelector('#v-bio')?.innerText.replace(/\n/g,' | ').slice(0,500)));
 await p.screenshot({path:os.tmpdir()+'/bioest-1.png',fullPage:true});
 await p.evaluate(()=>document.querySelector('[data-bio="crear"][data-alc="1"]').click()); await p.waitForTimeout(800);
 console.log('estudio abierto:', await p.evaluate(()=>{ const f=window.__nucleo.pryActual?window.__nucleo.pryActual():null; return JSON.stringify(f&&{c:f.codigo,t:f.tipo,a:f.bioEnAlcance}); }), 'vista bio visible:', await p.evaluate(()=>!document.querySelector('#v-bio').hidden));
 await p.setInputFiles('#bio-archivo', os.tmpdir()+'/primera2.tsv'); await p.waitForTimeout(600);
 await p.evaluate(()=>document.querySelector('[data-bio="cargar"]').click()); await p.waitForTimeout(800);
 console.log('panel:', await p.evaluate(()=>document.querySelector('.bio-alc')?.innerText.replace(/\n/g,' ')+' || '+(document.querySelector('.bio-cifras')?.innerText.replace(/\n/g,' | ')||'')));
 await p.evaluate(()=>document.querySelector('[data-bio="alc"][data-v="0"]').click()); await p.waitForTimeout(400);
 console.log('alcance tras No:', await p.evaluate(()=>document.querySelector('.bio-alc button.act')?.innerText));
 console.log('menú:', await p.evaluate(()=>[...document.querySelectorAll('#nav-movil button')].filter(x=>x.offsetParent).map(x=>x.innerText.trim()).filter(Boolean).slice(0,20).join(' / ')));
 await p.evaluate(()=>window.__nucleo.ir('portada')); await p.waitForTimeout(300);
 console.log('portada redirige a bio:', await p.evaluate(()=>!document.querySelector('#v-bio').hidden));
 await p.screenshot({path:os.tmpdir()+'/bioest-2.png',fullPage:true});
 await p.waitForTimeout(6000);
 const bioF=Object.keys(DB).filter(k=>k.startsWith('proyectos/')&&DB[k].proyecto.tipo==='biomasa').map(k=>DB[k].proyecto);
 console.log('servidor:', JSON.stringify(bioF.map(f=>({c:f.codigo,alc:f.bioEnAlcance,res:f.bioResumen}))));
 // volver a la huella
 await p.evaluate(P=>{ window.__nucleo.abrirProyecto?window.__nucleo.abrirProyecto(P):null; window.__nucleo.ir('bio'); },P); await p.waitForTimeout(600);
 await p.waitForTimeout(1500); console.log('estado huella:', await p.evaluate(()=>{ const f=window.__nucleo.pryActual(); return f.codigo+' fincas='+(window.__nucleo.fincasN?window.__nucleo.fincasN():'?')+' LS='+Object.keys(localStorage).filter(k=>/arraigo/.test(k)).map(k=>k+':'+(localStorage.getItem(k)||'').length).join(','); }));
 console.log('huella → lista:', await p.evaluate(()=>document.querySelector('#v-bio')?.innerText.replace(/\n/g,' | ').slice(0,400)));
 await p.screenshot({path:os.tmpdir()+'/bioest-3.png',fullPage:true});
 console.log('errores', errs.slice(0,5)); await b.close(); })();
