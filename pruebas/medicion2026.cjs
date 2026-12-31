// Medición 2026: estudio nuevo desde cero, parcelas con código automático, productor y ubicación, coordenada del centro
// al abrir la parcela, árboles con nombre común, circunferencia y altura; el estudio anterior queda archivado (10/12/2026)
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
 // cálculo por árbol en la parcela y Excel
 await p.evaluate(()=>{ const d=document.querySelector('.bio-calc'); if(d)d.open=true; }); await p.waitForTimeout(100);
 const calc=await p.evaluate(()=>{ const d=document.querySelector('.bio-calc'); return d?d.innerText.replace(/\n/g,' | '):''; });
 await p.evaluate(()=>{ const d=document.querySelector('.bio-calc'); d.scrollIntoView({block:'start'}); window.scrollBy(0,-70); }); await p.waitForTimeout(150); await p.screenshot({path:SAL+'/m26-calc.png'});
 await p.evaluate(()=>{ const d=document.querySelector('.bio-calc-m .bio-fxd'); d.open=true; d.scrollIntoView({block:'start'}); window.scrollBy(0,-160); }); await p.waitForTimeout(150); await p.screenshot({path:SAL+'/m26-fx-movil.png'});
 const fx=await p.evaluate(()=>document.querySelector('.bio-calc-m .bio-fx').innerText.replace(/\n/g,' | ')); console.log('fx',fx);

 await p.setViewportSize({width:1366,height:900}); await p.waitForTimeout(300); await p.evaluate(()=>{ const d=document.querySelector('.bio-calc'); d.scrollIntoView({block:'start'}); window.scrollBy(0,-80); }); await p.waitForTimeout(200); await p.screenshot({path:SAL+'/m26-calc-pc.png'}); await p.evaluate(()=>{ const d=document.querySelector('.bio-fxpc .bio-fxd'); d.open=true; document.querySelector('.bio-fxpc').scrollIntoView({block:'start'}); window.scrollBy(0,-120); }); await p.waitForTimeout(150); await p.screenshot({path:SAL+'/m26-fx-pc.png'}); await p.setViewportSize({width:390,height:844}); await p.waitForTimeout(200);
 const T=await p.evaluate(()=>{ const q=(window.__nucleo.estado().parcelas||[]).find(x=>x.bioLev); return window.__nucleo.bioParcelaCalc(q).T; });
 const xls=await p.evaluate(async()=>{ const pr=window.__nucleo.bioExcel(); await new Promise(r=>setTimeout(r,250)); document.querySelector('#dialogo [data-dlg="si"]').click(); const b=await pr; return b&&b[0]?Array.from(b[0]):null; }).catch(e=>'ERR '+e.message);
 if(Array.isArray(xls))fs.writeFileSync(SAL+'/m26-biomasa.xlsx',Buffer.from(xls));

 // 16/12/2026: exportación con selección (libro individual por parcela y contenido elegido)
 const xls2=await p.evaluate(async()=>{ const cod=(window.__nucleo.estado().parcelas||[]).find(x=>x.bioLev).codigo; const b=await window.__nucleo.bioExcelGenerar({ids:[cod],modo:'ind',inc:{portada:false,resumen:true,ubicacion:false,arboles:true,formulas:false,ecuaciones:false,parametros:false,estadistica:false}}); return b&&b[0]?Array.from(b[0]):null; }).catch(e=>'ERR '+e.message);
 const xls3=await p.evaluate(async()=>{ const cod=(window.__nucleo.estado().parcelas||[]).find(x=>x.bioLev).codigo; const b=await window.__nucleo.bioExcelGenerar({ids:[cod],modo:'uno',inc:{portada:true,resumen:true,ubicacion:true,arboles:false,formulas:true,ecuaciones:true,parametros:false,estadistica:false}}); return b&&b[0]?Array.from(b[0]):null; }).catch(e=>'ERR '+e.message);
 if(Array.isArray(xls2))fs.writeFileSync(SAL+'/m26-parcela.xlsx',Buffer.from(xls2)); if(Array.isArray(xls3))fs.writeFileSync(SAL+'/m26-resumen.xlsx',Buffer.from(xls3));
 const hojasDe=f=>{ try{ return require('child_process').execFileSync('python3',['-c','import zipfile,re,sys;z=zipfile.ZipFile(sys.argv[1]);w=z.read("xl/workbook.xml").decode();print("|".join(re.findall(r\'<sheet name="([^"]+)"\',w)));s=" ".join(z.read(n).decode("utf8","ignore") for n in z.namelist() if n.startswith("xl/")) ;print("PRODUCTOR" if "Productor" in s else "SINPRODUCTOR");print("REF" if re.search(r"<f>[^<]*!",z.read("xl/worksheets/sheet2.xml").decode()) else "SINREF")',f]).toString().trim().split('\n'); }catch(e){ return ['ERR '+e.message]; } };
 const H2=Array.isArray(xls2)?hojasDe(SAL+'/m26-parcela.xlsx'):[], H3=Array.isArray(xls3)?hojasDe(SAL+'/m26-resumen.xlsx'):[];
 console.log('H2',JSON.stringify(H2),'H3',JSON.stringify(H3));
 global.SELX=H2[0]&&/^Resumen\|M26-001\|Parámetros$/.test(H2[0])&&H2[1]==='SINPRODUCTOR'&&H3[0]&&/^ARRAIGO|Resumen\|Ecuaciones$/.test(H3[0])&&!/M26-001|Parámetros|Fórmulas/.test(H3[0])&&H3[1]==='PRODUCTOR'&&H3[2]==='SINREF';
 console.log('T',JSON.stringify(T)); console.log('calc',calc.slice(0,500)); console.log('xls',Array.isArray(xls)?xls.length:xls);
 // tablero, parcelas, mapa y ficha
 await p.evaluate(()=>document.querySelector('[data-bio="lev-volver"]').click()); await p.waitForTimeout(300);
 await p.evaluate(()=>{ const b=(document.querySelector('[data-biotab="'+'par'+'"]')||[...document.querySelectorAll('[data-bio="tab"]')].find(x=>x.dataset.t==='par')); b.click(); }); await p.waitForTimeout(300);
 const tabla=await p.evaluate(()=>document.querySelector('table.plv').innerText.replace(/\n/g,' | ')); await p.evaluate(()=>{ document.querySelector('table.plv').closest('.tarjeta').scrollIntoView({block:'start'}); window.scrollBy(0,-70); }); await p.waitForTimeout(150); await p.screenshot({path:SAL+'/m26-parcelas.png'}); await p.setViewportSize({width:1366,height:900}); await p.waitForTimeout(300); await p.evaluate(()=>{ document.querySelector('table.plv').closest('.tarjeta').scrollIntoView({block:'start'}); window.scrollBy(0,-80); }); await p.waitForTimeout(200); await p.screenshot({path:SAL+'/m26-parcelas-pc.png'}); await p.setViewportSize({width:390,height:844}); await p.waitForTimeout(200);
 await p.evaluate(()=>{ const b=(document.querySelector('[data-biotab="'+'tab'+'"]')||[...document.querySelectorAll('[data-bio="tab"]')].find(x=>x.dataset.t==='tab')); b.click(); }); await p.waitForTimeout(400);
 const tablero=await p.evaluate(()=>document.querySelector('.bt-grid').innerText.replace(/\n/g,' | '));
 await p.screenshot({path:SAL+'/m26-tablero.png'});
 await p.evaluate(()=>{ const b=(document.querySelector('[data-biotab="'+'map'+'"]')||[...document.querySelectorAll('[data-bio="tab"]')].find(x=>x.dataset.t==='map')); b.click(); }); await p.waitForTimeout(2000);
 await p.evaluate(()=>{ const t=[...document.querySelectorAll('.blm-et-p')][0]; t&&t.dispatchEvent(new MouseEvent('click',{bubbles:true})); }); await p.waitForTimeout(800);
 const ficha=await p.evaluate(()=>{ const f=document.getElementById('blm-ficha'); return f&&!f.hidden?f.innerText.replace(/\n/g,' | '):''; });
 await p.evaluate(()=>{ document.querySelector('#blm').scrollIntoView({block:'start'}); window.scrollBy(0,-70); }); await p.waitForTimeout(400); await p.screenshot({path:SAL+'/m26-ficha.png'});
 const archivado=await p.evaluate(()=>{ try{ return JSON.parse(localStorage.getItem('arraigo-proyectos-v1')).proy.find(x=>x.id==='pry-bio').estado; }catch(e){ return '?'; } });
 const ok=global.SELX&&global.ROJO.rojo&&global.ROJO.boton&&/no se puede registrar/.test(global.ROJO.txt)&&global.ROJO.ok314&&hayBoton&&est.modo==='lev'&&est.cod==='MEDICION-2026'&&est.parcelas===0&&par.cod==='M26-001'&&par.lat>14.6&&placa1==='1'&&placa2==='2'&&arb.length===3&&arb[0][3]==='94.2'&&arb[0][4]==='30'&&arb[2][2]===''&&!arb.some(t=>t[6])&&/María Elena Romero/.test(tabla)&&/Las Flores, Corquín/.test(tabla)&&/Cerrada/.test(tabla)&&/Parcelas cerradas \| 1 \/ 1/.test(tablero)&&/Productor \| María Elena Romero/.test(ficha)&&/Aldea \| Las Flores/.test(ficha)&&/Municipio \| Corquín, Copán/.test(ficha)&&archivado==='archivado';
 console.log(JSON.stringify({hayBoton,est,par,placa1,placa2,arb,tabla:tabla.slice(0,300),tablero:tablero.slice(0,300),ficha:ficha.slice(0,400),archivado}));
 console.log(ok?'OK: Medición 2026 desde cero':'FALLA'); console.log('errores',errs.slice(0,5)); await b.close(); process.exit(ok?0:1); })();
