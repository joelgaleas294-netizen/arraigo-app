// Visita de remedición: toma de coordenada y altitud automática al abrir la parcela
const {chromium}=require('playwright'); const fs=require('fs'); const os=require('os'); const html=fs.readFileSync(require('path').join(__dirname,'..')+'/index.html','utf8'); const P='pry-bio';
const hoja=['Finca\tParcela\tSuperficie (m2)\tFecha\tEstrato\tPlaca\tEspecie\tDAP (cm)\tAltura (m)\tEstado\tIntervención\tLatitud\tLongitud\tAltitud (msnm)\tOrigen de la coordenada'];
for(const [pa,la,lo,alt] of [['A07',14.59974,-88.83768,1076],['A08',14.5,-88.8,1326]]) for(let k=1;k<=3;k++) hoja.push(['Adelmo Paz · El Sapote, San Pedro, Copán',pa,900,'16/07/2025',alt<1100?'Zona baja (hasta 1 100 msnm)':'Zona media (1 101 a 1 350 msnm)','A'+k,'Guanijiquil',12+k*4,8,'Vivo','',la,lo,alt,'escrita en el formulario'].join('\t'));
fs.writeFileSync(os.tmpdir()+'/visita.tsv',hoja.join('\n'));
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const ctx=await b.newContext({viewport:{width:390,height:844},geolocation:{latitude:14.59980,longitude:-88.83770,accuracy:3},permissions:['geolocation']}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 const F={id:P,codigo:'BIOCFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',tipo:'biomasa',bioEnAlcance:true}; const DB={[`proyectos/${P}`]:{proyecto:F}};
 await p.route('https://api.open-meteo.com/**', r=>r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{"elevation":[1081.0]}'}));
 await p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:DB[x]}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true}'});
  return r.fulfill({status:404,body:''}); });
 await p.addInitScript(F=>{ localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[F],actual:F.id})); },F);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(4000);
 await p.evaluate(()=>window.__nucleo.ir('bio')); await p.waitForTimeout(400);
 await p.evaluate(()=>{ const b=(document.querySelector('[data-biotab="'+'car'+'"]')||[...document.querySelectorAll('[data-bio="tab"]')].find(x=>x.dataset.t==='car')); b&&b.click(); }); await p.waitForTimeout(300);
 await p.setInputFiles('#bio-archivo', os.tmpdir()+'/visita.tsv'); await p.waitForTimeout(500);
 await p.evaluate(()=>document.querySelector('[data-bio="cargar"]').click()); await p.waitForTimeout(500);
 await p.evaluate(()=>{ const b=(document.querySelector('[data-biotab="'+'rem'+'"]')||[...document.querySelectorAll('[data-bio="tab"]')].find(x=>x.dataset.t==='rem')); b.click(); }); await p.waitForTimeout(400);
 console.log('lista:', await p.evaluate(()=>document.querySelector('#v-bio').innerText.replace(/\n/g,' | ').slice(-500)));
 await p.screenshot({path:os.tmpdir()+'/visita-lista.png',fullPage:true});
 await p.evaluate(()=>document.querySelector('[data-bio="medir"][data-c="A07"]').click()); await p.waitForTimeout(800);
 console.log('buscando:', await p.evaluate(()=>document.querySelector('#bio-gps')?.innerText.replace(/\n/g,' | ')));
 await p.screenshot({path:os.tmpdir()+'/visita-buscando.png',fullPage:true});
 await p.waitForTimeout(17000);
 console.log('lista:', await p.evaluate(()=>document.querySelector('#bio-gps')?.innerText.replace(/\n/g,' | ')));
 console.log('pasos:', await p.evaluate(()=>document.querySelector('.bio-pasos')?.innerText.replace(/\n/g,' ')));
 await p.screenshot({path:os.tmpdir()+'/visita-lista-gps.png',fullPage:true});
 for(let k=0;k<3;k++){ await p.fill('#bio-cap','62,8'); await p.fill('#bio-alt','9'); await p.evaluate(()=>document.querySelector('[data-bio="guardar"][data-e="normal"]').click()); await p.waitForTimeout(200); const fz=await p.$('[data-bio="forzar"]'); if(fz){ await fz.click(); await p.waitForTimeout(200);} }
 console.log('arboles gps:', await p.evaluate(()=>{ const q=(window.__nucleo.estado().parcelas||[]).find(x=>x.codigo==='A07'); return q?q.individuos.map(t=>t.gps?(t.gps.cumple?'ok':'no')+t.gps.precision:'-').join(','):'sin parcela'; })); fs.writeFileSync(os.tmpdir()+'/foto-prueba.png',Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAMCAIAAADkharWAAAAGElEQVR4nGNkaGBgIA0wkah+VMOohqGkAQBxMgEgAvYJYgAAAABJRU5ErkJggg==','base64'));
 for(const t of ['foto-centro','foto-dosel']){ await p.setInputFiles('input[data-tipo="'+t+'"]',os.tmpdir()+'/foto-prueba.png'); await p.waitForTimeout(1500); }
 console.log('fotos:', await p.evaluate(()=>{ const s=document.querySelector('.bio-fotos .bio-e'); const im=[...document.querySelectorAll('.bio-fotos img')]; return (s&&s.innerText)+' · imgs '+im.length+' · con imagen '+im.filter(i=>i.src&&i.src.length>10).length; }));
 console.log('cierre:', await p.evaluate(()=>document.querySelector('.bio-cierre')?.innerText.replace(/\n/g,' ')));
 await p.evaluate(()=>document.querySelector('[data-bio="cerrar-visita"]').click()); await p.waitForTimeout(500);
 console.log('después:', await p.evaluate(()=>[...document.querySelectorAll('.bio-par')].map(x=>x.innerText.replace(/\n/g,' · ')).join(' || ')));
 console.log('errores', errs.slice(0,5)); await b.close(); })();
