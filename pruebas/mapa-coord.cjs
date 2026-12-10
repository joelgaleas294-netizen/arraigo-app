// Coordenadas manuales (botón por árbol y por esquina, y escritas desde un GPS de mano) y mapa satelital interactivo (10/12/2026)
const {chromium}=require('playwright'); const fs=require('fs'); const os=require('os'); const path_=require('path'); const R='/home/claude/arraigo-app'; const html=fs.readFileSync(R+'/index.html','utf8'); const P='pry-bio';
const SAL=process.argv[2]||os.tmpdir();
const hoja=['Finca\tParcela\tSuperficie (m2)\tFecha\tEstrato\tPlaca\tEspecie\tDAP (cm)\tAltura (m)\tEstado\tIntervención\tLatitud\tLongitud\tAltitud (msnm)\tOrigen de la coordenada'];
for(const [pa,la,lo,alt] of [['A07',14.59974,-88.83768,1076],['A08',14.5912,-88.8244,1326],['A09',14.6105,-88.8501,1420]]) for(let k=1;k<=3;k++) hoja.push(['Adelmo Paz · El Sapote, San Pedro, Copán',pa,900,'16/07/2025',alt<1100?'Zona baja (hasta 1 100 msnm)':alt<1350?'Zona media (1 101 a 1 350 msnm)':'Zona alta (más de 1 350 msnm)','A'+k,'Guanijiquil',12+k*4,8,'Vivo','',la,lo,alt,'GPS'].join('\t'));
fs.writeFileSync(os.tmpdir()+'/mapa.tsv',hoja.join('\n'));
const tesela=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk2PL/PwAFkAKLqdDyRAAAAABJRU5ErkJggg==','base64');
(async()=>{ const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:390,height:844},geolocation:{latitude:14.59980,longitude:-88.83770,accuracy:2},permissions:['geolocation']}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 const F={id:P,codigo:'BIOCFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',tipo:'biomasa',bioEnAlcance:true}; const DB={[`proyectos/${P}`]:{proyecto:F}};
 await p.route('https://api.open-meteo.com/**', r=>r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{"elevation":[1081.0]}'}));
 await p.route(/arcgis|openstreetmap|googleapis\.com\/v1\/2dtiles/, r=>r.fulfill({contentType:'image/png',body:tesela}));
 let pidioMapas=0;
 await p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.startsWith('/arraigo-app/vendor/')){ const f=R+path.replace('/arraigo-app',''); if(fs.existsSync(f))return r.fulfill({contentType:f.endsWith('.css')?'text/css':f.endsWith('.png')?'image/png':'text/javascript',body:fs.readFileSync(f)}); }
  if(path.endsWith('/api/mapas')){ pidioMapas++; return r.fulfill({contentType:'application/json',body:'{"disponible":false}'}); }
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:DB[x]}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true}'});
  return r.fulfill({status:404,body:''}); });
 await p.addInitScript(F=>{ localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[F],actual:F.id})); },F);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForFunction(()=>document.getElementById('arranque').hidden,null,{timeout:15000}).catch(()=>{}); await p.waitForTimeout(2500);
 await p.evaluate(()=>window.__nucleo.ir('bio')); await p.waitForTimeout(400);
 await p.evaluate(()=>{ const b=[...document.querySelectorAll('[data-bio="tab"]')].find(x=>x.dataset.t==='car'); b&&b.click(); }); await p.waitForTimeout(300);
 await p.setInputFiles('#bio-archivo', os.tmpdir()+'/mapa.tsv'); await p.waitForTimeout(500);
 await p.evaluate(()=>document.querySelector('[data-bio="cargar"]').click()); await p.waitForTimeout(500);
 await p.evaluate(()=>{ const b=[...document.querySelectorAll('[data-bio="tab"]')].find(x=>x.dataset.t==='rem'); b.click(); }); await p.waitForTimeout(400);
 await p.evaluate(()=>document.querySelector('[data-bio="medir"][data-c="A07"]').click()); await p.waitForTimeout(18000);
 const arb=()=>p.evaluate(()=>{ const q=(window.__nucleo.estado().parcelas||[]).find(x=>x.codigo==='A07'); return q.individuos.map(t=>t.gps?(t.gps.manual?'man':'gps')+t.gps.precision:'-').join(','); });
 const sinAuto=await arb(); // nada se toma solo
 const boton=await p.evaluate(()=>{ const b=document.querySelector('#bio-ag [data-bio="ag"]'); return b?b.innerText:''; });
 await p.screenshot({path:SAL+'/coord-arbol.png',fullPage:false});
 await p.evaluate(()=>document.querySelector('#bio-ag [data-bio="ag"]').click()); await p.waitForTimeout(14000);
 const trasBoton=await arb();
 for(let k=0;k<1;k++){ await p.fill('#bio-cap','62,8'); await p.fill('#bio-alt','9'); await p.evaluate(()=>document.querySelector('[data-bio="guardar"][data-e="normal"]').click()); await p.waitForTimeout(200); const fz=await p.$('[data-bio="forzar"]'); if(fz){ await fz.click(); await p.waitForTimeout(200);} }
 // árbol 2: escrito a mano; primero un número mal copiado, que se rechaza
 await p.evaluate(()=>{ document.querySelector('#bio-ag .bio-man').open=true; }); await p.fill('#bcm-ag-0-la','15.59990'); await p.fill('#bcm-ag-0-lo','-88.83775'); await p.fill('#bcm-ag-0-pr','1.5');
 await p.evaluate(()=>document.querySelector('[data-bio="coord-man"][data-t="ag"]').click()); await p.waitForTimeout(300); const rechazo=await arb();
 await p.fill('#bcm-ag-0-la','14,59990'); await p.fill('#bcm-ag-0-eq','Garmin GPSMAP 65'); await p.evaluate(()=>document.querySelector('[data-bio="coord-man"][data-t="ag"]').click()); await p.waitForTimeout(300); const aMano=await arb();
 await p.evaluate(()=>{ document.querySelector('#bio-ag .bio-man').open=true; }); await p.screenshot({path:SAL+'/coord-mano.png',fullPage:false});
 // esquinas: dos con el botón y dos escritas
 const esq=()=>p.evaluate(()=>{ const q=(window.__nucleo.estado().parcelas||[]).find(x=>x.codigo==='A07'); return ((q.visita||{}).esquinas||[]).map(e=>e?(e.manual?'man':'gps'):'-').join(','); });
 const rotulo=await p.evaluate(()=>{ const b=document.querySelector('#bio-es [data-bio="es"][data-k="0"]'); return b?b.innerText:''; });
 const ptsE=[[14.59961,-88.83782],[14.59961,-88.83754],[14.59988,-88.83754],[14.59988,-88.83782]];
 for(let k=0;k<4;k++){ await p.evaluate(k=>{ const d=document.querySelectorAll('#bio-es .bio-man')[k]; if(d)d.open=true; },k);
  await p.fill('#bcm-es-'+k+'-la',String(ptsE[k][0])); await p.fill('#bcm-es-'+k+'-lo',String(ptsE[k][1])); await p.fill('#bcm-es-'+k+'-pr','2'); await p.evaluate(k=>document.querySelector('[data-bio="coord-man"][data-t="es"][data-k="'+k+'"]').click(),k); await p.waitForTimeout(200); }
 const esquinas=await esq(); const area=await p.evaluate(()=>document.querySelector('#bio-es summary .bio-e').innerText);
 // mapa interactivo desde la visita
 await p.evaluate(()=>{ const d=document.querySelector('.bio-mapa-v'); if(d)d.open=true; }); await p.evaluate(()=>document.querySelector('[data-bio="ver-mapa"]').click()); await p.waitForTimeout(2500);
 const mapa=await p.evaluate(()=>({leaflet:!!document.querySelector('#blm-mapa.leaflet-container'),parcelas:document.querySelectorAll('.blm-et:not(.blm-et-a)').length,arboles:document.querySelectorAll('#blm-mapa path.leaflet-interactive').length,capas:!!document.querySelector('.leaflet-control-layers'),zoom:window.L&&document.querySelector('#blm-mapa')?1:0}));
 await p.screenshot({path:SAL+'/mapa-parcela.png',fullPage:false});
 await p.evaluate(()=>document.querySelector('[data-blm="todo"]').click()); await p.waitForTimeout(1200); await p.screenshot({path:SAL+'/mapa-todo.png',fullPage:false});
 // ficha técnica al tocar el número de la parcela
 await p.evaluate(()=>{ const t=[...document.querySelectorAll('.blm-et-p')].find(x=>x.textContent.trim()==='A08'); t.dispatchEvent(new MouseEvent('click',{bubbles:true})); }); await p.waitForTimeout(800);
 const ficha1=await p.evaluate(()=>{ const f=document.getElementById('blm-ficha'); return f&&!f.hidden?f.innerText:''; });
 await p.evaluate(()=>document.querySelector('[data-blm="ficha-yo"]').click()); await p.waitForTimeout(1500);
 const ficha2=await p.evaluate(()=>document.getElementById('blm-ficha').innerText);
 await p.evaluate(()=>document.querySelector('#blm').scrollIntoView({block:'start'})); await p.evaluate(()=>window.scrollBy(0,-70)); await p.waitForTimeout(500); await p.screenshot({path:SAL+'/mapa-ficha.png',fullPage:false});
 await p.evaluate(()=>document.querySelector('[data-blm="ficha-cerrar"]').click()); await p.waitForTimeout(200);
 const cerrada=await p.evaluate(()=>document.getElementById('blm-ficha').hidden);
 const fichaOk=/Parcela A08/.test(ficha1)&&/Productor\s+Adelmo Paz/.test(ficha1)&&/Aldea\s+El Sapote/.test(ficha1)&&/Municipio\s+San Pedro, Copán/.test(ficha1)&&/Centro de la parcela/.test(ficha1)&&/Cómo llegar/.test(ficha1)&&/Desde donde está/.test(ficha2)&&/al (norte|noreste|este|sureste|sur|suroeste|oeste|noroeste)/.test(ficha2)&&cerrada;
 console.log('ficha:',fichaOk,ficha2.replace(/\n/g,' | ').slice(0,500));
 // un repintado no rehace el mapa
 const mismo=await p.evaluate(()=>{ const a=document.getElementById('blm-mapa'); window.__nucleo.ir('bio'); return new Promise(r=>setTimeout(()=>r(document.getElementById('blm-mapa')===a),500)); });
 await p.evaluate(()=>document.querySelector('[data-blm="full"]').click()); await p.waitForTimeout(500); await p.screenshot({path:SAL+'/mapa-completo.png',fullPage:false});
 const ok=fichaOk&&sinAuto==='-,-,-'&&/Tomar la coordenada del árbol/.test(boton)&&/^gps/.test(trasBoton)&&rechazo.split(',')[1]==='-'&&aMano.split(',')[1]==='man1.5'&&/esquina 1/.test(rotulo)&&esquinas==='man,man,man,man'&&/4 de 4/.test(area)&&mapa.leaflet&&mapa.parcelas===3&&mapa.capas&&mismo&&pidioMapas>0;
 console.log(JSON.stringify({sinAuto,boton,trasBoton,rechazo,aMano,rotulo,esquinas,area,mapa,mismo,pidioMapas}));
 console.log(ok?'OK: coordenadas solo con el botón o escritas a mano, y mapa satelital interactivo':'FALLA'); console.log('errores',errs.slice(0,5)); await b.close(); process.exit(ok?0:1); })();
