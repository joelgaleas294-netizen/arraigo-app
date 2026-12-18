// Coordenadas manuales (botón por árbol y por esquina, y escritas desde un GPS de mano) y mapa satelital interactivo (10/12/2026)
const {chromium}=require('playwright'); const fs=require('fs'); const os=require('os'); const path_=require('path'); const R=require('path').join(__dirname,'..'); const html=fs.readFileSync(R+'/index.html','utf8'); const P='pry-bio';
const SAL=process.argv[2]||os.tmpdir();
const hoja=['Finca\tParcela\tSuperficie (m2)\tFecha\tEstrato\tPlaca\tEspecie\tDAP (cm)\tAltura (m)\tEstado\tIntervención\tLatitud\tLongitud\tAltitud (msnm)\tOrigen de la coordenada'];
for(const [pa,la,lo,alt] of [['A07',14.59974,-88.83768,1076],['A08',14.5912,-88.8244,1326],['A09',14.6105,-88.8501,1420]]) for(let k=1;k<=3;k++) hoja.push(['Adelmo Paz · El Sapote, San Pedro, Copán',pa,900,'16/07/2025',alt<1100?'Zona baja (hasta 1 100 msnm)':alt<1350?'Zona media (1 101 a 1 350 msnm)':'Zona alta (más de 1 350 msnm)','A'+k,'Guanijiquil',12+k*4,8,'Vivo','',la,lo,alt,'GPS'].join('\t'));
fs.writeFileSync(os.tmpdir()+'/mapa.tsv',hoja.join('\n'));
const tesela=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk2PL/PwAFkAKLqdDyRAAAAABJRU5ErkJggg==','base64');
(async()=>{ const b=await chromium.launch(Object.assign({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']},process.env.CHROME?{executablePath:process.env.CHROME}:{})); const ctx=await b.newContext({viewport:{width:390,height:844},geolocation:{latitude:14.59980,longitude:-88.83770,accuracy:2},permissions:['geolocation','camera']}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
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
 await p.evaluate(()=>{ const b=(document.querySelector('[data-biotab="'+'car'+'"]')||[...document.querySelectorAll('[data-bio="tab"]')].find(x=>x.dataset.t==='car')); b&&b.click(); }); await p.waitForTimeout(300);
 await p.setInputFiles('#bio-archivo', os.tmpdir()+'/mapa.tsv'); await p.waitForTimeout(500);
 await p.evaluate(()=>document.querySelector('[data-bio="cargar"]').click()); await p.waitForTimeout(500);
 await p.evaluate(()=>{ const b=(document.querySelector('[data-biotab="'+'rem'+'"]')||[...document.querySelectorAll('[data-bio="tab"]')].find(x=>x.dataset.t==='rem')); b.click(); }); await p.waitForTimeout(400);
 await p.evaluate(()=>document.querySelector('[data-bio="medir"][data-c="A07"]').click()); await p.waitForTimeout(18000);
 
 const est=()=>p.evaluate(()=>{ const q=(window.__nucleo.estado().parcelas||[]).find(x=>x.codigo==='A07'); return q.individuos.map(t=>({alt:t.altura,met:t.altMetodo})); });
 // 1) clinómetro en grados: 15 m, copa 31°, base −5° → 10.3 m
 await p.evaluate(()=>document.querySelector('[data-bio="hm"][data-t="bio-alt"]').click()); await p.waitForTimeout(200);
 await p.fill('[data-hm="dist"]','15'); await p.fill('[data-hm="copa"]','31'); await p.fill('[data-hm="base"]','-5'); await p.waitForTimeout(100);
 const r1=await p.evaluate(()=>document.querySelector('.bio-hm-r').innerText);
 await p.evaluate(()=>{ document.querySelector('.bio-hm').scrollIntoView({block:'start'}); window.scrollBy(0,-120); }); await p.screenshot({path:SAL+'/altura-clino.png'});
 await p.evaluate(()=>document.querySelector('[data-bio="hm-usar"]').click()); await p.waitForTimeout(200);
 const v1=await p.inputValue('#bio-alt'); await p.fill('#bio-cap','62,8');
 await p.evaluate(()=>document.querySelector('[data-bio="guardar"][data-e="normal"]').click()); await p.waitForTimeout(300);
 // 2) porcentaje: 15 m, 60 %, −8 % → 10.2 m
 await p.evaluate(()=>document.querySelector('[data-bio="hm"][data-t="bio-alt"]').click()); await p.waitForTimeout(200);
 await p.evaluate(()=>document.querySelector('[data-bio="hm-u"][data-u="pct"]').click()); await p.waitForTimeout(100);
 await p.fill('[data-hm="dist"]','15'); await p.fill('[data-hm="copa"]','60'); await p.fill('[data-hm="base"]','-8'); await p.waitForTimeout(100);
 const r2=await p.evaluate(()=>document.querySelector('.bio-hm-r').innerText);
 // ángulo cerrado avisa
 await p.fill('[data-hm="dist"]','4'); await p.fill('[data-hm="copa"]','250'); await p.waitForTimeout(100); const av=await p.evaluate(()=>(document.querySelector('.bio-hm-c .bio-alerta')||{}).innerText||'');
 await p.fill('[data-hm="dist"]','15'); await p.fill('[data-hm="copa"]','60');
 // 3) teléfono: copa beta 121 (31°), base beta 85 (−5°)
 await p.evaluate(()=>document.querySelector('[data-bio="hm-modo"][data-m="telefono"]').click()); await p.waitForTimeout(100);
 await p.evaluate(()=>document.querySelector('[data-bio="hm-cam"]').click()); await p.waitForTimeout(1500);
 const dist=await p.inputValue('[data-hm="dist"]');
 const disp=b=>p.evaluate(b=>{ for(let k=0;k<12;k++)window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{beta:b,gamma:0,alpha:0})); },b);
 await disp(121); await p.evaluate(()=>document.querySelector('[data-bio="hm-tomar"][data-p="copa"]').click()); await p.waitForTimeout(150);
 await disp(85); await p.evaluate(()=>document.querySelector('[data-bio="hm-tomar"][data-p="base"]').click()); await p.waitForTimeout(300);
 const r3=await p.evaluate(()=>document.querySelector('.bio-hm-r').innerText); const video=await p.evaluate(()=>{ const v=document.getElementById('bio-hm-v'); return !!(v&&v.srcObject); });
 await p.evaluate(()=>{ document.querySelector('.bio-hm').scrollIntoView({block:'start'}); window.scrollBy(0,-120); }); await p.screenshot({path:SAL+'/altura-telefono.png'});
 await p.evaluate(()=>document.querySelector('[data-bio="hm-usar"]').click()); await p.waitForTimeout(200); const v3=await p.inputValue('#bio-alt'); await p.fill('#bio-cap','70');
 await p.evaluate(()=>document.querySelector('[data-bio="guardar"][data-e="normal"]').click()); await p.waitForTimeout(300);
 // 4) escrita a mano
 await p.fill('#bio-cap','50'); await p.fill('#bio-alt','7'); await p.evaluate(()=>document.querySelector('[data-bio="guardar"][data-e="normal"]').click()); await p.waitForTimeout(300);
 const E=await est(); const camApagada=await p.evaluate(()=>!document.getElementById('bio-hm-v'));
 const ok=/10\.3/.test(r1)&&v1==='10.3'&&/10\.2/.test(r2)&&/aléjese/i.test(av)&&/10\.3/.test(r3)&&v3==='10.3'&&E[0].met&&E[0].met.metodo==='clino'&&E[0].met.dist===15&&E[1].met&&E[1].met.metodo==='telefono'&&E[2].met&&E[2].met.metodo==='escrita'&&camApagada;
 console.log(JSON.stringify({r1,v1,r2,av:av.slice(0,60),r3,video,v3,E,camApagada,dist}));
 console.log(ok?'OK: altura con clinómetro, porcentaje y teléfono, con el método guardado':'FALLA'); console.log('errores',errs.slice(0,5)); await b.close(); process.exit(ok?0:1); })();
