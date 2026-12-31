// 14/12/2026: los sacos de yute exportados (reporte de exportaciones, por presentación) se consolidan en el renglón
// «Sacos de yute» de la categoría 4 (y big bag y bolsa hermética en kg); la cantidad propia (facturas o dato anotado) manda; sin doble conteo en la huella por presentación
const {chromium}=require('playwright'); const fs=require('fs'); const html=fs.readFileSync(require('path').join(__dirname,'..')+'/index.html','utf8');
const B='pry-y'; const fic=(id,cod,m)=>({id,codigo:cod,empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',_m:m});
const adj=n=>({adjuntos:[{id:'ev-'+n,tipo:'documento',nombre:'Reporte de exportaciones.xlsx',fecha:'2026-12-13'}]});
const pres=[{id:'saco69',nom:'Saco de yute de 69 kg',kg:69,uds:'60000',udsOrigen:'Reporte de exportaciones 2025',mat:[{m:'yute',kg:0.784,origen:'x'},{m:'pe',kg:0.15,origen:'x'}]},
 {id:'bigbag1t',nom:'Big bag de polipropileno de 1 t',kg:1000,uds:'700',mat:[{m:'pp',kg:3.0,origen:'x'}]}];
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const p=await (await b.newContext({viewport:{width:1300,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 const DB={[`proyectos/${B}`]:{proyecto:fic(B,'CFC2026',1000)},
  [`beneficio/${B}`]:{proyecto_id:B,beneficio:{uLitros:true,valores:{mar_teu_eu:'124',flete_puerto:'4030.12'},conversiones:{},evi:{mar_teu_eu:adj(1)}}},
  [`gestion/${B}`]:{proyecto_id:B,prod:{produccion:'106812',kg:'46',limites:'De la cuna al puerto de destino',pres}},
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
 const r=await p.evaluate(()=>window.__nucleo.yuteCaso()); const e=await p.evaluate(()=>window.__nucleo.empCaso());
 await p.evaluate(()=>{ const x=document.querySelector('[data-vista="ben"]'); if(x)x.click(); }); await p.waitForTimeout(2500);
 await p.evaluate(()=>document.querySelectorAll('#v-ben details').forEach(d=>d.open=true)); await p.waitForTimeout(300);
 const ben=await p.evaluate(()=>{ const i=document.querySelector('input[data-linea="yute"]'); return {txt:document.body.innerText, val:i&&i.value, dis:i&&i.disabled}; });
 await p.evaluate(()=>{ const x=document.querySelector('[data-vista="hcp"]'); if(x)x.click(); }); await p.waitForTimeout(2500);
 const hcp=await p.evaluate(()=>document.body.innerText);
 const ch={cant:r.q===60000, conv:Math.abs(r.cv-0.784)<1e-9, emis:Math.abs(r.t-r.esperada)<1e-9&&r.t>0, total:Math.abs(r.dif-r.t)<1e-6,
  manda:r.qManual===1000&&Math.abs(r.cvManual-0.9)<1e-9&&Math.abs(r.difManual-1000*0.9*r.t/(60000*0.784))<1e-6, sinUds:r.q0===0,
  sinDoble:Math.abs(r.base1-r.base2)<1e-12, resp:r.resp&&r.sinFact===0,
  pantalla:/Consolidado del reporte de exportaciones/.test(ben.txt)&&ben.dis===true&&/60000/.test(String(ben.val).replace(/\D/g,'')),
  bigbag:!!e.big_bag&&Math.abs(e.big_bag.q-2100)<1e-9&&e.big_bag.cv===1, hermetica:!!e.bolsa_hermetica&&Math.abs(e.bolsa_hermetica.q-9000)<1e-9,
  autorizado:e.big_bag.tAut>0&&Math.abs(e.big_bag.tAut-e.big_bag.esperadaAut)<1e-9&&e.bolsa_hermetica.tAut>0&&Math.abs(e.bolsa_hermetica.tAut-e.bolsa_hermetica.esperadaAut)<1e-9,
  pantallaBB:/Bolsas herméticas de exportación/.test(ben.txt)&&/9[.,]?000[.,]0 kg/.test(ben.txt),
  tarjeta:/Empaque consolidado en el inventario/.test(hcp)&&/47[ .,]?040 kg de yute/.test(hcp)&&/2[ .,]?100 kg de polipropileno/.test(hcp)};
 console.log(JSON.stringify(r)); console.log(JSON.stringify(e)); console.log(JSON.stringify(ch));
 const ok=Object.values(ch).every(Boolean)&&!errs.length;
 console.log(ok?'OK: los sacos de yute exportados se consolidan en la categoría 4, la cantidad propia manda y la huella por presentación no los duplica':'FALLA'); console.log('errores',errs.slice(0,3)); await b.close(); process.exit(ok?0:1); })();
