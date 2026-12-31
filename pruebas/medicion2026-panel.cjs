// Panel profesional de la Medición 2026 (14/12/2026): KPIs con valor contabilizable al 90 %, siete pestañas (Resumen,
// Campo, Parcelas, Mapa, Resultados, Calidad, Informe), alertas, trazabilidad, estratos, composición y color por existencias
const {chromium}=require('playwright'); const fs=require('fs'); const os=require('os'); const R=require('path').join(__dirname,'..'); const html=fs.readFileSync(R+'/index.html','utf8'); const P='pry-bio';
const SAL=process.argv[2]||os.tmpdir();
const hoja=['Finca\tParcela\tSuperficie (m2)\tFecha\tEstrato\tPlaca\tEspecie\tDAP (cm)\tAltura (m)\tEstado\tIntervención\tLatitud\tLongitud\tAltitud (msnm)\tOrigen de la coordenada'];
for(let k=1;k<=3;k++) hoja.push(['Adelmo Paz · El Sapote, San Pedro, Copán','A07',900,'16/07/2025','Zona baja (hasta 1 100 msnm)','A'+k,'Guanijiquil',12+k*4,8,'Vivo','',14.59974,-88.83768,1076,'GPS'].join('\t'));
fs.writeFileSync(os.tmpdir()+'/m26.tsv',hoja.join('\n'));
const tesela=fs.existsSync('/tmp/claude-0/-home-claude/50bc9491-bd0b-522c-bcdd-327e121031ae/scratchpad/tesela.png')?fs.readFileSync('/tmp/claude-0/-home-claude/50bc9491-bd0b-522c-bcdd-327e121031ae/scratchpad/tesela.png'):Buffer.alloc(0);
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const ctx=await b.newContext({viewport:{width:390,height:844},geolocation:{latitude:14.61010,longitude:-88.84020,accuracy:3},permissions:['geolocation']}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 const F={id:P,codigo:'BIOCFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',tipo:'biomasa',bioEnAlcance:true,bioDe:'pry-h'}; const H={id:'pry-h',codigo:'CFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo'};
 const DB={[`proyectos/${P}`]:{proyecto:F},['proyectos/pry-h']:{proyecto:H}};
 await p.route('https://api.open-meteo.com/**', r=>r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{"elevation":[1180.0]}'}));
 await p.route(/arcgis|openstreetmap|googleapis\.com\/v1\/2dtiles/, r=>r.fulfill({contentType:'image/png',body:tesela}));
 await p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.startsWith('/arraigo-app/vendor/')){ const f=R+path.replace('/arraigo-app',''); if(fs.existsSync(f))return r.fulfill({contentType:f.endsWith('.css')?'text/css':f.endsWith('.png')?'image/png':'text/javascript',body:fs.readFileSync(f)}); }
  if(path.endsWith('/api/mapas'))return r.fulfill({contentType:'application/json',body:'{"disponible":false}'});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:DB[x]}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true}'});
  return r.fulfill({status:404,body:''}); });
 await p.addInitScript(([F,H])=>{ if(sessionStorage.getItem('x'))return; sessionStorage.setItem('x','1'); localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[F,H],actual:F.id})); },[F,H]);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForFunction(()=>document.getElementById('arranque').hidden,null,{timeout:15000}).catch(()=>{}); await p.waitForTimeout(2500);
 await p.evaluate(()=>window.__nucleo.ir('bio')); await p.waitForTimeout(400);
 await p.evaluate(()=>{ const b=(document.querySelector('[data-biotab="'+'car'+'"]')||[...document.querySelectorAll('[data-bio="tab"]')].find(x=>x.dataset.t==='car')); b&&b.click(); }); await p.waitForTimeout(300);
 await p.setInputFiles('#bio-archivo', os.tmpdir()+'/m26.tsv'); await p.waitForTimeout(500);
 await p.evaluate(()=>document.querySelector('[data-bio="cargar"]').click()); await p.waitForTimeout(500);
 // iniciar la Medición 2026
 await p.evaluate(()=>{ const b=(document.querySelector('[data-biotab="'+'tab'+'"]')||[...document.querySelectorAll('[data-bio="tab"]')].find(x=>x.dataset.t==='tab')); b&&b.click(); }); await p.waitForTimeout(300);
 const hayBoton=await p.evaluate(()=>!!document.querySelector('[data-bio="lev-estudio"]'));
 await p.evaluate(()=>document.querySelector('[data-bio="lev-estudio"]').click()); await p.waitForTimeout(300);
 // 31/12/2026: el estudio pide el año de la medición
 await p.fill('#lev-anio','2026'); await p.click('#dialogo [data-dlg="si"]'); await p.waitForTimeout(800);
 const est=await p.evaluate(()=>{ const f=window.__nucleo.pryActual(); return {cod:f.codigo,modo:f.bioModo,nombre:f.nombre,parcelas:(window.__nucleo.estado().parcelas||[]).length,fincas:(window.__nucleo.estado().fincas||[]).length,txt:document.querySelector('#v-bio').innerText.slice(0,200)}; });
 await p.screenshot({path:SAL+'/m26-lista.png'});
 // parcela nueva
 await p.evaluate(()=>document.querySelector('[data-bio="lev-nueva"]').click()); await p.waitForTimeout(200);
 await p.fill('#lev-prod','María Elena Romero'); await p.fill('#lev-ald','Las Flores'); await p.fill('#lev-mun','Corquín'); await p.fill('#lev-dep','Copán');
 await p.screenshot({path:SAL+'/m26-nueva.png'});
 await p.evaluate(()=>document.querySelector('[data-bio="lev-crear"]').click()); await p.waitForTimeout(16000);
 const par=await p.evaluate(()=>{ const q=(window.__nucleo.estado().parcelas||[]).find(x=>x.bioLev); return {cod:q.codigo,lat:q.visita&&q.visita.lat,alt:q.visita&&(q.visita.altDem||q.visita.altGps)}; });
 // árboles
 const arbol=async(nom,cap,alt,sig)=>{ await p.fill('#lev-nom',nom); await p.fill('#bio-cap',cap); await p.fill('#bio-alt',alt); await p.evaluate(s=>document.querySelector('[data-bio="lev-guardar"]'+(s?'[data-sig="1"]':':not([data-sig])')).click(),sig); await p.waitForTimeout(300); };
 await p.evaluate(()=>document.querySelector('[data-bio="lev-arbol-nuevo"]').click()); await p.waitForTimeout(300);
 const placa1=await p.inputValue('#lev-placa');
 await p.screenshot({path:SAL+'/m26-arbol-vacio.png'});
 await p.fill('#lev-nom','Guama'); await p.fill('#bio-cap','94,2'); await p.fill('#bio-alt','11,5'); await p.evaluate(()=>{ document.querySelector('#lev-placa').scrollIntoView({block:'start'}); window.scrollBy(0,-90); }); await p.waitForTimeout(150); await p.screenshot({path:SAL+'/m26-arbol.png'});
 await p.evaluate(()=>document.querySelector('[data-bio="lev-guardar"][data-sig="1"]').click()); await p.waitForTimeout(300);
 const placa2=await p.inputValue('#lev-placa');
 await arbol('Laurel','62,8','14',true);
 await arbol('Árbol desconocido','40','7',true);
 await p.fill('#lev-nom','Nogal'); await p.fill('#bio-cap','26'); await p.fill('#bio-alt','6'); await p.waitForTimeout(150);
 global.ROJO=await p.evaluate(()=>({rojo:!!document.querySelector('.bio-in.bio-rojo'),boton:document.querySelector('[data-bio="lev-guardar"]').disabled,txt:(document.querySelector('.bio-dapf-x')||{}).innerText||''}));
 await p.evaluate(()=>{ document.querySelector('#bio-cap').scrollIntoView({block:'center'}); }); await p.waitForTimeout(100); await p.screenshot({path:SAL+'/m26-rojo.png'});
 await p.evaluate(()=>{ const b=document.querySelector('[data-bio="lev-guardar"]:not([data-sig])'); b.disabled=false; b.click(); }); await p.waitForTimeout(300);
 await p.fill('#bio-cap','31,4'); await p.waitForTimeout(100); global.ROJO.ok314=await p.evaluate(()=>!document.querySelector('.bio-in.bio-rojo')&&!document.querySelector('[data-bio="lev-guardar"]').disabled);
 await p.evaluate(()=>document.querySelector('[data-bio="lev-arbol-salir"]').click()); await p.waitForTimeout(200); console.log('rojo',JSON.stringify(global.ROJO));
 const arb=await p.evaluate(()=>{ const q=(window.__nucleo.estado().parcelas||[]).find(x=>x.bioLev); return q.individuos.map(t=>[t.placa,t.nombre,t.especie,t.cap,t.dap,t.altura,!!t.pendiente]); });
 await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight)); await p.waitForTimeout(150); await p.screenshot({path:SAL+'/m26-parcela.png'});
 await p.evaluate(()=>document.querySelector('[data-bio="lev-cerrar"]').click()); await p.waitForTimeout(300);
 // ocho parcelas más, cerradas, con árboles distintos (una abierta que no debe entrar en los resultados)
 await p.evaluate(()=>{ const N=window.__nucleo, S=N.estado(), q0=S.parcelas.find(x=>x.bioLev);
  const noms=[['Guama',94,11],['Laurel',70,14],['Aguacate',55,9],['Banano',45,4],['Cedro',120,16],['Madreado',40,7],['Guama',60,9],['Naranja',38,5]];
  for(let k=2;k<=10;k++){ const q=JSON.parse(JSON.stringify(q0)); q.id='p'+k; q.codigo='M26-'+String(k).padStart(3,'0'); delete q.codProv;
   q.visita.lat+=k*0.003; q.visita.lng+=k*0.002; q.visita.precision=k===4?8:3; q.visita.tecnico=k%2?'Jorge Estevez':'Ana López';
   q.visita.altDem=900+k*60; if(k===10)delete q.visita.cierre; else q.visita.cierrePor='joel';
   const m=k===7?3.2:1; q.individuos=Array.from({length:4+k},(_,i)=>{ const n=noms[(i+k)%noms.length]; const cap=Math.round(n[1]*m*(0.7+((i*37+k*11)%60)/100)); return Object.assign({},q0.individuos[0],{placa:String(i+1),nombre:n[0],especie:i%5?q0.individuos[0].especie:'',cap:String(cap),dap:String(Math.round(cap/Math.PI*10)/10),altura:String(n[2]),pendiente:false}); });
   S.parcelas.push(q); }
  N.pintar&&N.pintar(); });
 await p.waitForTimeout(300);
 const R={}; const SAL2=SAL;
 const tab=async(t,ancho)=>{ await p.setViewportSize({width:ancho,height:ancho>500?900:844}); await p.evaluate(t=>{ const b=(document.querySelector('[data-biotab="'+t+'"]')||[...document.querySelectorAll('[data-bio="tab"]')].find(x=>x.dataset.t===t)); b&&b.click(); },t); await p.waitForTimeout(t==='map'?2000:500); await p.evaluate(()=>window.scrollTo(0,0)); };
 for(const [t,a] of [['res',1366],['tab',1366],['cal',1366],['inf',1366],['map',1366],['res',390],['cal',390]]){ await tab(t,a); R[t+a]=await p.evaluate(()=>document.querySelector('#v-bio').innerText.replace(/\n/g,' | ')); await p.screenshot({path:SAL2+'/panel-'+t+'-'+a+'.png',fullPage:true}); }
 await tab('map',1366); await p.evaluate(()=>document.querySelector('[data-blm="modo"]').click()); await p.waitForTimeout(1500); await p.screenshot({path:SAL2+'/panel-map-ex.png'}); const ley=await p.evaluate(()=>(document.querySelector('.blm-ley-ex')||{}).innerText||'');
 const sgu=await p.evaluate(()=>window.__nucleo.sgUrl('sg/JJG-ARR-POE-001.pdf'));
 const kpi=await p.evaluate(()=>document.querySelector('.m26-kpis').innerText.replace(/\n/g,' | '));
 const E=await p.evaluate(()=>{ const N=window.__nucleo; return N.bioLevStats?null:null; });
 await p.evaluate(()=>window.scrollTo(0,0));
 // splash
 await p.evaluate(()=>{ const v=document.getElementById('arranque'); v.hidden=false; v.classList.remove('sale'); }); await p.waitForTimeout(1600); await p.screenshot({path:SAL2+'/arranque.png'});
 const navBio=await p.evaluate(()=>document.querySelectorAll('#nav [data-biotab]').length===10&&!document.querySelector('#v-bio .m26-tabs7'));
 await p.setViewportSize({width:1366,height:900}); await p.waitForTimeout(300);
 const limpio=await p.evaluate(()=>{ const v=document.getElementById('v-bio'); const sw=v.querySelector('.prog-switch'); return !v.querySelector('.leyenda-mp')&&(!sw||getComputedStyle(sw).display==='none'); });
 await p.evaluate(()=>{ document.getElementById('arranque').hidden=true; document.querySelector('#nav [data-biotab="par"]').click(); }); await p.waitForTimeout(500); await p.evaluate(()=>window.scrollTo(0,0)); await p.screenshot({path:SAL2+'/plv.png'});
 const plvTxt=await p.evaluate(()=>{ const t=document.querySelector('table.plv'); return t?t.innerText:''; });
 const grupos=await p.evaluate(()=>['Poró','Guama','Laurel negro','Naranja','Encino','Guaba','Cedro','Pino','Árbol desconocido','Masica','Marapolán','Varillo','Pino canis','Ciprés de montaña','Guaje','Carbón','Piojo'].map(n=>{ const G=window.__nucleo.grupoDeNombre(n); return n+':'+G.g+(G.conocido?'':'?')+'('+G.esp+')'; }).join(' '));
 console.log('grupos',grupos);
 const pan=await p.evaluate(async()=>{ document.getElementById('arranque').hidden=true; document.querySelector('#nav .nv-panel').click(); await new Promise(r=>setTimeout(r,600)); const v=document.getElementById('v-bio'); return (document.querySelector('#nav .nv-panel').getAttribute('aria-current')==='page'?'':'sin marcar · ')+(v&&!v.hidden?v.innerText.replace(/\n/g,' | '):'oculta'); });
 await p.evaluate(()=>window.scrollTo(0,0)); await p.screenshot({path:SAL2+'/panel-pan-1366.png',fullPage:true}); await p.setViewportSize({width:390,height:844}); await p.waitForTimeout(300); await p.screenshot({path:SAL2+'/panel-pan-390.png',fullPage:true}); await p.setViewportSize({width:1366,height:900}); await p.waitForTimeout(300);
 console.log('pan',pan.slice(0,300));
 const sgd=await p.evaluate(async()=>{ document.getElementById('arranque').hidden=true; const sinArc=!document.querySelector('#nav [data-vista="arc"]'); const b=document.querySelector('#nav [data-vista="sgd"]'); if(!b)return 'sin botón'; b.click(); await new Promise(r=>setTimeout(r,500)); const v=document.getElementById('v-sgd'); return (sinArc?'':'archivo visible · ')+(v&&!v.hidden?v.innerText.replace(/\n/g,' | '):'oculta'); });
 await p.screenshot({path:SAL2+'/sgd.png',fullPage:true}); console.log('sgd',sgd.slice(0,400));
 const dens=await p.evaluate(()=>{ const N=window.__nucleo; const e=N.especieDe?N.especieDe('Pino canis'):null; return e?String(e[3])+'|'+String(e[4]||''):''; });
 console.log('densidad pino canis', dens);
 const ok=((/^0\.\d+\|/.test(dens)&&/Global Wood Density Database v2/.test(dens)))&&/Poró:A\(/.test(grupos)&&/Guama:B\(/.test(grupos)&&/Laurel negro:D\(Cordia megalantha/.test(grupos)&&/Naranja:D\(/.test(grupos)&&/Encino:C\(/.test(grupos)&&/Guaba:B\(/.test(grupos)&&/Pino:F\(/.test(grupos)&&/desconocido:A\?/.test(grupos)&&/Masica:C\(Brosimum alicastrum/.test(grupos)&&/Pino canis:F\(Pinus maximinoi/.test(grupos)&&/Ciprés de montaña:F\(Podocarpus/.test(grupos)&&/Carbón:A\(Prosopis/.test(grupos)&&/t CO₂e\/ha/.test(plvTxt)&&/Total de las 9 parcelas cerradas/.test(plvTxt)&&/Estado del estudio/.test(pan)&&/Existencia por parcela/.test(pan)&&/Secciones del estudio/.test(pan)&&!/^sin marcar/.test(pan)&&/^Sistema de gestión/.test(sgd)&&/JJG-ARR-POE-004/.test(sgd)&&/JJG-ARR-POE-005/.test(sgd)&&/JJG-ARR-POE-006/.test(sgd)&&/JJG-ARR-LST-001/.test(sgd)&&!/JJG-ARR-POE-001/.test(sgd)&&!/ISO 14067:2018/.test(sgd)&&/Procedimientos operativos/.test(sgd)&&/Documentos vinculantes/.test(sgd)&&/ISO 14064-2:2019/.test(sgd)&&limpio&&/t CO₂e\/ha contabilizable/.test(kpi)&&/9 cerradas/.test(kpi)&&/A\. Ficha del estudio/.test(R.res1366)&&/B\. Avance de campo/.test(R.res1366)&&/C\. Resultados por estrato/.test(R.tab1366)&&/E\. Composición/.test(R.tab1366)&&/Musáceas/.test(R.tab1366)&&/D\. Calidad estadística/.test(R.cal1366)&&/F\. Control de calidad/.test(R.cal1366)&&/G\. Trazabilidad/.test(R.cal1366)&&/Parcela abierta/.test(R.cal1366)&&/6\.13 b/.test(R.inf1366)&&/t CO₂e\/ha/.test(ley)&&/\/arraigo-app\/sg\/JJG-ARR-POE-001\.pdf$/.test(sgu)&&!!navBio;
 console.log(JSON.stringify({kpi,ley,res:R.res1366.slice(0,900),cal:R.cal1366.slice(0,1500),tab:R.tab1366.slice(0,1200)}));
 console.log(ok?'OK: panel de la Medición 2026':'FALLA'); console.log('errores',errs.slice(0,5)); await b.close(); process.exit(ok?0:1); })();
