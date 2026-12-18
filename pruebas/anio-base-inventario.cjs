// 14/12/2026: inventario del año base (ciclo anterior) por categoría y por fuente, a mano y leído por la IA de un documento
const {chromium}=require('playwright'); const fs=require('fs'); const os=require('os'); const html=fs.readFileSync(require('path').join(__dirname,'..')+'/index.html','utf8');
const B='pry-ab'; const fic=(id,cod,m)=>({id,codigo:cod,empresa:'Cafes Finos',ciclo:'2025',pais:'HN',orgId:'o',estado:'activo',_m:m});
fs.writeFileSync(os.tmpdir()+'/inventario-2024.txt','Inventario de GEI 2024. Alcance 1: 2000 t CO2e (diésel 300, compostaje 1700). Alcance 2: 200 t. Transporte 150 t. Productos usados 300 t.');
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const p=await (await b.newContext({viewport:{width:1300,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 const DB={[`proyectos/${B}`]:{proyecto:fic(B,'CFC2026',1000)},[`beneficio/${B}`]:{proyecto_id:B,beneficio:{uLitros:true,valores:{diesel_org:'1000'},conversiones:{}}},[`gestion/${B}`]:{proyecto_id:B,prod:{produccion:'100',kg:'46'}},[`captura/registros__${B}`]:{proyecto_id:B,registros:[],capBase:{}}};
 let leido=null;
 await p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/leer-factura')){ if(r.request().method()==='GET')return r.fulfill({contentType:'application/json',body:'{"ok":true,"disponible":true}'});
   leido=JSON.parse(r.request().postData()||'{}');
   return r.fulfill({contentType:'application/json',body:JSON.stringify({ok:true,datos:{anio:'2024',categorias:{'1':'2000','2':'200','3':'150','4':'300'},fuentes:[{fuente:'Diésel',categoria:'1',tco2e:'300'},{fuente:'Compostaje',categoria:'1',tco2e:'1700'},{fuente:'Electricidad',categoria:'2',tco2e:'200'}],observacion:'alcance 3 repartido'}})}); }
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[x]))}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true,"archivos":[]}'});
  return r.fulfill({status:404,body:''}); });
 await p.addInitScript(([B,fb])=>{ localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[fb],actual:B})); localStorage.setItem('arraigo-norma-'+B,'i14064'); },[B,fic(B,'CFC2026',1000)]);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(9000);
 await p.evaluate(()=>window.__nucleo.ir('invab')); await p.waitForTimeout(800);
 // a mano
 await p.fill('#v-invab input[data-ab-cat="1"]','1500'); await p.press('#v-invab input[data-ab-cat="1"]','Tab'); await p.waitForTimeout(600);
 const m=await p.evaluate(()=>window.__nucleo.abDatos());
 // con la IA
 await p.setInputFiles('#v-invab input[data-ab-file]',os.tmpdir()+'/inventario-2024.txt'); await p.waitForTimeout(3000);
 const prev=await p.evaluate(()=>document.getElementById('v-invab').innerText);
 await p.click('#v-invab [data-ab-aplicar]'); await p.waitForTimeout(800);
 const ia=await p.evaluate(()=>window.__nucleo.abDatos());
 await p.screenshot({path:require('os').tmpdir()+'/16-anio-base.png',fullPage:true});
 const txt=await p.evaluate(()=>document.getElementById('v-invab').innerText);
 const ch={manual:m.cats['1']==='1500'&&m.origen==='manual', leyo:!!leido&&/inventario consolidado/.test(leido.instruccion||'')&&/Alcance 1/.test(leido.texto||''), vista:/Cifras leídas de «inventario-2024.txt»/.test(prev), ia:ia.origen==='ia'&&ia.cats['1']==='2000'&&ia.cats['4']==='300'&&ia.fuentes.length===3&&ia.anio==='2024'&&ia.doc==='inventario-2024.txt', pantalla:/Inventario del año base/i.test(txt)&&/Leídas por la IA de «inventario-2024.txt»/.test(txt)};
 console.log(JSON.stringify(ch)); const ok=Object.values(ch).every(Boolean)&&!errs.length; console.log(ok?'OK: año base por categoría y fuente, a mano y con la IA':'FALLA'); console.log('errores',errs.slice(0,3)); await b.close(); process.exit(ok?0:1); })();
