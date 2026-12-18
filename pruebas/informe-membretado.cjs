// 14/12/2026: el informe en pantalla sale con la hoja membretada de JJ Global (JJG-SGC-FOR-001)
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
 await p.evaluate(()=>window.__nucleo.ir('rep14')); await p.waitForTimeout(800);
 const btn=await p.$('[data-abrir-rep="informe14064"]'); if(btn)await btn.click(); await p.waitForTimeout(1500);
 const m=await p.evaluate(()=>{ const r=document.querySelector('#modal .reporte'); if(!r)return null; const cab=r.querySelector('.iso-cab'), pie=r.querySelector('.iso-pie');
  return {cab:!!cab&&r.firstElementChild&&(r.children[1]===cab||r.children[0]===cab), txtCab:cab?cab.innerText:'', pie:!!pie, logoCli:!!r.querySelector('.rep-logo'), ancho:cab?cab.getBoundingClientRect().width<=r.getBoundingClientRect().width+1:false}; });
 await p.screenshot({path:require('os').tmpdir()+'/20-informe-membretado.png'});
 const ch={hay:!!m&&m.cab&&m.pie, jj:!!m&&/JJ GLOBAL/.test(m.txtCab)&&/Programa ARRAIGO/.test(m.txtCab)&&/Código/.test(m.txtCab), sinLogoCliente:!!m&&!m.logoCli, cabe:!!m&&m.ancho};
 console.log(JSON.stringify(ch)); const ok=Object.values(ch).every(Boolean)&&!errs.length; console.log(ok?'OK: informe con la hoja membretada de JJ Global':'FALLA'); console.log('errores',errs.slice(0,3)); await b.close(); process.exit(ok?0:1); })();
