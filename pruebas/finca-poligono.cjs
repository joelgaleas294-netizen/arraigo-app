// 16/12/2026, pedido de Joel Galeas: el mapa de la Medición 2026 muestra el polígono completo de cada finca para comprobar
// que el centro, las esquinas y los árboles de cada parcela quedan dentro; «Polígonos de fincas» elige qué fincas se ven,
// carga el polígono desde un archivo (KML, GeoJSON…) o lo dibuja sobre el mapa. Los puntos fuera van al control de calidad.
const {chromium}=require('playwright'); const fs=require('fs'); const path=require('path'); const RAIZ=require('path').join(__dirname,'..'); const html=fs.readFileSync(RAIZ+'/index.html','utf8');
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}), ch={};
 const P='pry-bio', F={id:P,codigo:'BIOCFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',tipo:'biomasa',bioModo:'lev',bioEnAlcance:true};
 const DB={[`proyectos/${P}`]:{proyecto:F}};
 const p=await (await b.newContext({viewport:{width:1400,height:950}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.route('**/*', async r=>{ const u=new URL(r.request().url()), pa=u.pathname;
  if(u.hostname!=='localhost')return r.fulfill({status:404,body:''});
  if(pa==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(pa.startsWith('/arraigo-app/vendor/')){ const f=path.join(RAIZ,pa.replace('/arraigo-app/','')); return fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:f.endsWith('.css')?'text/css':'application/javascript'}):r.fulfill({status:404,body:''}); }
  if(pa.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[x]))}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:false,rol:'admin',nombre:'Ana Admin',empresaId:'e1'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(pa.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true,"archivos":[]}'});
  return r.fulfill({status:404,body:''}); });
 await p.addInitScript(([F])=>{ localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[F],actual:F.id})); },[F]);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(8000);
 await p.evaluate(()=>{ try{ CONF.pospuesto='x'; }catch(e){} const S=window.__nucleo.estado(); S.fincas=S.fincas||[]; S.parcelas=S.parcelas||[];
  S.fincas.push({id:'f1',codigo:'Jose Hernandez · Llanito Redondo, Corquín',nombre:'Jose Hernandez · Llanito Redondo, Corquín',productor:'Jose Hernandez',aldea:'Llanito Redondo',municipio:'Corquín',departamento:'Copán'});
  S.parcelas.push({id:'q1',fincaId:'f1',codigo:'M26-006',bioLev:true,superficie:'900',medidor:'Jorge Luis Estevez',fecha:'2026-12-10',
   individuos:[{placa:'1',nombre:'Guama',especie:'Inga spp.',cap:'60',altura:'8',gps:{lat:14.60005,lng:-88.84005,precision:3}},
               {placa:'2',nombre:'Laurel',especie:'Cordia alliodora',cap:'80',altura:'12',gps:{lat:14.6009,lng:-88.8400,precision:3}}],
   visita:{inicio:'2026-12-10T10:00:00Z',lat:14.6,lng:-88.84,precision:4,cierre:'2026-12-10T12:00:00Z'}}); });
 await p.evaluate(()=>window.__nucleo.ir('bio')); await p.waitForTimeout(600);
 await p.evaluate(()=>{ const b=document.querySelector('[data-biotab="map"]'); b&&b.click(); }); await p.waitForTimeout(2500);
 ch.boton=!!(await p.$('#v-bio [data-blm="fin"]'));
 ch.mapa=await p.evaluate(()=>!!document.querySelector('#blm-mapa.leaflet-container'));
 await p.click('#v-bio [data-blm="fin"]'); await p.waitForTimeout(400);
 let t=await p.evaluate(()=>document.getElementById('blm-fin').innerText);
 ch.panelSin=/0 de 1 fincas con polígono/.test(t)&&/Sin polígono/.test(t);
 // Polígono de 60 × 60 m alrededor del centro: el árbol 2 (unos 100 m al norte) queda fuera
 const d=0.00027; const kml=`<?xml version="1.0"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><Placemark><name>Finca</name><Polygon><outerBoundaryIs><LinearRing><coordinates>${[[-88.84-d,14.6-d],[-88.84+d,14.6-d],[-88.84+d,14.6+d],[-88.84-d,14.6+d],[-88.84-d,14.6-d]].map(c=>c.join(',')+',0').join(' ')}</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark></Document></kml>`;
 fs.writeFileSync('/tmp/finca-prueba.kml',kml);
 await p.setInputFiles('#blm-fin input[data-bfp="arch"]','/tmp/finca-prueba.kml'); await p.waitForTimeout(700);
 const dlg=await p.evaluate(()=>document.getElementById('dialogo').innerText); ch.dialogo=/1 de 1 parcelas/.test(dlg);
 // La ventana de confirmación debe quedar encima del mapa (antes quedaba detrás y la pantalla se trababa)
 ch.dialogoEncima=await p.evaluate(()=>{ const bt=document.querySelector('[data-dlg="si"]'); const r=bt.getBoundingClientRect(); const e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2); return !!e&&!!e.closest('#dialogo'); });
 await p.click('[data-dlg="si"]'); await p.waitForTimeout(900);
 const pol=await p.evaluate(()=>window.__nucleo.estado().fincas.find(f=>f.id==='f1').poligono); ch.guardado=!!(pol&&pol.anillos[0].length===4&&pol.areaHa>0.3&&pol.areaHa<0.5&&pol.archivo==='finca-prueba.kml');
 t=await p.evaluate(()=>document.getElementById('blm-fin').innerText);
 ch.verifica=/1 de 2 árboles fuera \(2\)/.test(t)&&!!(await p.$('#blm-fin .bfp-f.mal'));
 ch.capa=await p.evaluate(()=>document.querySelectorAll('#blm-mapa path.leaflet-interactive[stroke="#ffd54a"]').length>=1);
 // Seleccionar «Ninguna» oculta el polígono; «Todas» lo vuelve a mostrar
 await p.selectOption('#bfp-ver','-'); await p.waitForTimeout(300);
 const sinPol=await p.evaluate(()=>document.querySelectorAll('#blm-mapa path[stroke="#ffd54a"]').length);
 await p.selectOption('#bfp-ver',''); await p.waitForTimeout(300);
 const conPol=await p.evaluate(()=>document.querySelectorAll('#blm-mapa path[stroke="#ffd54a"]').length);
 ch.seleccion=sinPol===0&&conPol>=1;
 await p.screenshot({path:require('os').tmpdir()+'/35-poligono-finca.png'});
 // Ficha de la parcela
 await p.click('#v-bio [data-blm="full"]'); await p.waitForTimeout(300);
 await p.setInputFiles('#blm-fin input[data-bfp="arch"]','/tmp/finca-prueba.kml'); await p.waitForTimeout(700);
 ch.encimaPantallaCompleta=await p.evaluate(()=>{ const bt=document.querySelector('[data-dlg="si"]'); if(!bt)return false; const r=bt.getBoundingClientRect(); const e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2); return !!e&&!!e.closest('#dialogo'); });
 await p.click('[data-dlg="si"]'); await p.waitForTimeout(500); await p.click('#v-bio [data-blm="full"]'); await p.waitForTimeout(300);
 await p.click('#blm-fin [data-blm="fin-cerrar"]'); await p.selectOption('#blm-ir','M26-006'); await p.waitForTimeout(500);
 const fi=await p.evaluate(()=>document.getElementById('blm-ficha').innerText); ch.ficha=/Hay puntos fuera/.test(fi)&&/1 de 2 árboles/.test(fi);
 await p.evaluate(()=>{ const b=document.querySelector('[data-biotab="cal"]'); b&&b.click(); }); await p.waitForTimeout(800);
 const al=await p.evaluate(()=>document.getElementById('v-bio').innerText); ch.alerta=/1 árbol fuera del polígono de la finca: 2/.test(al);
 await p.evaluate(()=>{ const b=document.querySelector('[data-biotab="map"]'); b&&b.click(); }); await p.waitForTimeout(1500);
 await p.click('#v-bio [data-blm="fin"]'); await p.waitForTimeout(300);
 // Control de calidad
  // Dibujar: tres toques en el mapa y guardar
 await p.click('#blm-fin [data-blm="dib"]'); await p.waitForTimeout(500);
 const bx=await p.$eval('#blm-mapa',e=>{ e.scrollIntoView({block:'center'}); const r=e.getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; });
 for(const [fx,fy] of [[.55,.2],[.9,.2],[.9,.8],[.55,.8]]){ await p.mouse.click(bx.x+bx.w*fx,bx.y+bx.h*fy); await p.waitForTimeout(250); }
 t=await p.evaluate(()=>document.getElementById('blm-fin').innerText); ch.dibPuntos=/4 puntos/.test(t);
 await p.click('#blm-fin [data-blm="dib-fin"]'); await p.waitForTimeout(600);
 const pol2=await p.evaluate(()=>window.__nucleo.estado().fincas.find(f=>f.id==='f1').poligono); ch.dibujado=pol2.anillos[0].length===4&&/dibujado/.test(pol2.fuente);
 const bit=await p.evaluate(()=>JSON.stringify(window.__nucleo.estado().bitacora||window.__nucleo.estado().perfil||'')); 
  ch.sinErrores=!errs.length; if(errs.length)console.log(errs.slice(0,3));
 await b.close(); console.log(JSON.stringify(ch)); const ok=Object.values(ch).every(Boolean); console.log(ok?'OK: polígono de la finca en el mapa y comprobación de puntos':'FALLA'); process.exit(ok?0:1); })();
