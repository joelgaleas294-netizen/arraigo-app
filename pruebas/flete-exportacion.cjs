// 13/12/2026: flete de exportación respaldado por documento (sin «sin factura») y huella por presentación con el mismo factor y distancia del inventario
const {chromium}=require('playwright'); const fs=require('fs'); const html=fs.readFileSync(require('path').join(__dirname,'..')+'/index.html','utf8');
const B='pry-b'; const fic=(id,cod,m)=>({id,codigo:cod,empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',_m:m});
const adj=n=>({adjuntos:[{id:'ev-'+n,tipo:'documento',nombre:'Reporte de exportaciones.xlsx',fecha:'2026-12-13'}]});
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const p=await (await b.newContext({viewport:{width:1300,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 const DB={[`proyectos/${B}`]:{proyecto:fic(B,'CFC2026',1000)},
  [`beneficio/${B}`]:{proyecto_id:B,beneficio:{uLitros:true,valores:{mar_teu_eu:'124',mar_teu_na:'77',flete_puerto:'4030.12'},conversiones:{mar_teu_na:'3000'},evi:{mar_teu_eu:adj(1),flete_puerto:adj(2)}}},
  [`gestion/${B}`]:{proyecto_id:B,prod:{produccion:'106812',kg:'46',limites:'De la cuna al puerto de destino'}},
  [`captura/registros__${B}`]:{proyecto_id:B,registros:[],capBase:{}}};
 await p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[x]))}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true,"archivos":[]}'});
  return r.fulfill({status:404,body:''}); });
 await p.addInitScript(([B,fb])=>{ localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[fb],actual:B})); },[B,fic(B,'CFC2026',1000)]);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(9000);
 await p.evaluate(()=>{ const x=document.querySelector('[data-vista="calc"]'); if(x)x.click(); }); await p.waitForTimeout(2500);
 const calc=await p.evaluate(()=>document.body.innerText);
 await p.evaluate(()=>{ const x=document.querySelector('[data-vista="hcp"]'); if(x)x.click(); }); await p.waitForTimeout(2500);
 const hcp=await p.evaluate(()=>document.body.textContent);
 const total=/216[.,]29/.test(calc), euSin=/contenedores de 20 pies \(TEU\) embarcados sin factura \(92/.test(calc), naSin=/77[.,]00 contenedores de 20 pies \(TEU\) embarcados sin factura/.test(calc), fpSin=/toneladas transportadas sin factura/.test(calc);
 const pista=/Europa 0[.,]00818/.test(hcp)&&/Estados Unidos 0[.,]00959/.test(hcp), km=/9,107|9 107|9107/.test(hcp);
 const r={total,euSin,naSin,fpSin,pista,km}; console.log(JSON.stringify(r));
 const ok=total&&!euSin&&naSin&&!fpSin&&pista&&km&&!errs.length;
 console.log(ok?'OK: flete con documento queda respaldado; el de Norteamérica sin documento sigue sin factura; la presentación usa 0.00818 y 0.00959 por t·km':'FALLA'); console.log('errores',errs.slice(0,3)); await b.close(); process.exit(ok?0:1); })();
