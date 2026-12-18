// 16/12/2026: apartado «Ecuaciones alométricas usadas y su fuente» en Resultados y su Excel
const {chromium}=require('playwright'); const fs=require('fs'); const R=require('path').join(__dirname,'..'); const html=fs.readFileSync(R+'/index.html','utf8'); const P='pry-lev';
const F={id:P,codigo:'MEDICION-2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',tipo:'biomasa',bioModo:'lev',nombre:'Medición 2026',bioEnAlcance:true,_m:1};
const arb=(pl,nom,esp,cap,alt,rho)=>({placa:String(pl),nombre:nom,especie:esp,grupo:'B',rho,cap:String(cap),dap:String(Math.round(cap/Math.PI*10)/10),altura:String(alt),medidaCon:'circunferencia',caso:'normal',estrato:'',clase:'I2',fecha:'2026-12-12',medidor:'Prueba'});
const par=(k,trees)=>({id:'q'+k,fincaId:'f'+k,codigo:'M26-00'+k,bioLev:true,superficie:'900',individuos:trees,visita:{lat:14.6+k/1000,lng:-88.84,precision:3,altDem:1000,cierre:'2026-12-12T10:00:00Z',cierrePor:'Prueba'},fecha:'2026-12-12',medidor:'Prueba',_m:1});
const guamas=n=>Array.from({length:n},(_,i)=>arb(i+1,'Guama','Inga densiflora',60+i*3,7,0.5));
const DB={[`proyectos/${P}`]:{proyecto:F}};
const Q=[par(1,guamas(10)),par(2,guamas(12)),par(3,guamas(11)),par(4,guamas(9)),par(5,guamas(10)),
 par(8,[...Array.from({length:10},(_,i)=>arb(i,'pino','Pinus oocarpa',135+i*2,22,0.56)),...guamas(10).map((t,i)=>({...t,placa:String(10+i)}))])];
Q.forEach(q=>{ DB['parcelas/'+q.id]={parcela:q,proyecto_id:P,ciclo:'2026'}; DB['fincas/f'+q.id.slice(1)]={finca:{id:'f'+q.id.slice(1),nombre:'Productor '+q.id,productor:'Productor '+q.id},proyecto_id:P}; });
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const p=await (await b.newContext({viewport:{width:1300,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.route(/arcgis|openstreetmap|open-meteo|googleapis/, r=>r.fulfill({status:404,body:''}));
 await p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.startsWith('/arraigo-app/vendor/')){ const f=R+path.replace('/arraigo-app',''); if(fs.existsSync(f))return r.fulfill({contentType:f.endsWith('.css')?'text/css':'text/javascript',body:fs.readFileSync(f)}); }
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[x]))}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:JSON.parse(JSON.stringify(DB[k]))}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true}'});
  return r.fulfill({status:404,body:''}); });
 await p.addInitScript(([F])=>{ if(sessionStorage.getItem('x'))return; sessionStorage.setItem('x','1'); localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[F],actual:F.id})); },[F]);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForFunction(()=>document.getElementById('arranque').hidden,null,{timeout:15000}).catch(()=>{}); await p.waitForTimeout(4000);
 const nPar=await p.evaluate(()=>(window.__nucleo.estado().parcelas||[]).length);
 if(nPar<6){ await p.evaluate(Q=>{ const S=window.__nucleo.estado(); S.parcelas=Q; },Q); }
 await p.evaluate(()=>window.__nucleo.ir('bio')); await p.waitForTimeout(500);
 const irTab=async()=>{ await p.evaluate(()=>{ const x=[...document.querySelectorAll('[data-bio="tab"],[data-biotab]')].find(x=>(x.dataset.t||x.dataset.biotab)==='tab'); x&&x.click(); }); await p.waitForTimeout(600); };
 await irTab();
 const t=await p.evaluate(()=>{ const c=[...document.querySelectorAll('.tarjeta,section,div')].find(x=>/H\. Ecuaciones alométricas usadas y su fuente/.test(x.innerText||'')&&x.querySelector('table.m26-ecu')); return c?c.querySelector('table.m26-ecu').innerText:''; });
 await p.evaluate(()=>{ const x=document.querySelector('table.m26-ecu'); x&&x.scrollIntoView({block:'start'}); window.scrollBy(0,-120); }); await p.waitForTimeout(200);
 await p.screenshot({path:'/tmp/claude-0/-home-claude/50bc9491-bd0b-522c-bcdd-327e121031ae/scratchpad/ecu.png'});
 const ancho=await p.evaluate(()=>{ const x=document.querySelector('table.m26-ecu'); const caja=x&&x.closest('.tabla-caja'); return caja?{t:x.scrollWidth,c:caja.clientWidth}:null; });
 const [dl]=await Promise.all([p.waitForEvent('download',{timeout:15000}).catch(()=>null),p.evaluate(()=>document.querySelector('[data-bio="excel-ecu"]').click())]);
 let xls=''; if(dl){ xls='/tmp/claude-0/-home-claude/50bc9491-bd0b-522c-bcdd-327e121031ae/scratchpad/ecu.xlsx'; await dl.saveAs(xls); }
 const tabla=/Segura|Chave/.test(t)&&/Agroforestry|Chave/.test(t)&&/árboles en/.test(t)&&/% del total/.test(t);
 const cabe=ancho&&ancho.t<=ancho.c+2;
 /* 16/12/2026: el informe ISO 14064-2 también dice qué ecuación se usó */
 const inf=await p.evaluate(()=>{ const h=window.__nucleo.cuerpoReporte('biomasa'); const i=h.lastIndexOf('Ecuaciones alométricas usadas y su fuente'); return {sec:i>0, tabla:i>0&&/Expresión y coeficientes/.test(h.slice(i,i+4000))&&/Nivel [123]/.test(h.slice(i,i+6000))&&!/&lt;b&gt;/.test(h.slice(i,i+6000)), c9:/Ecuaciones alométricas usadas y su fuente/.test(h.slice(0,i))}; });
 const r={tabla,cabe,ancho,xls:!!xls,inf,errs:errs.slice(0,3),muestra:t.slice(0,300)}; console.log(JSON.stringify(r));
 const ok=tabla&&cabe&&!!xls&&inf.sec&&inf.tabla&&inf.c9&&!errs.length; console.log(ok?'OK: el apartado muestra cada ecuación con su fuente, rango y uso, y el Excel se descarga':'FALLA'); await b.close(); process.exit(ok?0:1); })();
