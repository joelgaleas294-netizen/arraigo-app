// 14/12/2026: módulo para justificar y aprobar la discrepancia de una parcela atípica de la Medición 2026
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
 const irCal=async()=>{ await p.evaluate(()=>{ const x=[...document.querySelectorAll('[data-bio="tab"],[data-biotab]')].find(x=>(x.dataset.t||x.dataset.biotab)==='cal'); x&&x.click(); }); await p.waitForTimeout(500); };
 await irCal();
 const t0=await p.evaluate(()=>document.querySelector('#v-bio').innerText);
 const hayModulo=/Discrepancias de campo por aprobar/.test(t0)&&/M26-008/.test(t0);
 await p.evaluate(()=>{ document.querySelector('[data-disc-just="q8"]').value='Corta'; document.querySelector('[data-bio="disc-aprobar"][data-id="q8"]').click(); }); await p.waitForTimeout(300);
 const noCorta=await p.evaluate(()=>!(window.__nucleo.estado().parcelas.find(q=>q.id==='q8').discrepancia));
 await p.evaluate(()=>{ document.querySelector('[data-disc-just="q8"]').value='Se verificó en campo que los diez pinos están dentro del radio de 16.93 m; es café bajo sombra de pino.'; document.querySelector('[data-bio="disc-aprobar"][data-id="q8"]').click(); }); await p.waitForTimeout(500);
 const d=await p.evaluate(()=>window.__nucleo.estado().parcelas.find(q=>q.id==='q8').discrepancia||{});
 await irCal(); const t1=await p.evaluate(()=>document.querySelector('#v-bio').innerText);
 const aprobada=d.estado==='aprobada'&&/aprobada por/.test(t1)&&/Aprobada con justificación/.test(t1)&&/Todas las discrepancias están aprobadas/.test(t1)&&/aprobada por Joel/.test(t1);
 await p.screenshot({path:'/tmp/claude-0/-home-claude/50bc9491-bd0b-522c-bcdd-327e121031ae/scratchpad/disc.png',fullPage:false});
 // si cambian los datos, la aprobación caduca
 await p.evaluate(()=>{ const q=window.__nucleo.estado().parcelas.find(q=>q.id==='q8'); q.individuos[0].cap='300'; q.individuos[0].dap='95.5'; });
 await p.evaluate(()=>window.__nucleo.ir('bio')); await p.waitForTimeout(300); await irCal();
 const t2=await p.evaluate(()=>document.querySelector('#v-bio').innerText); const caduca=/hay que aprobarla de nuevo/.test(t2);
 const r={nPar,hayModulo,noCorta,aprobada,caduca,errs:errs.slice(0,3)}; console.log(JSON.stringify(r));
 const ok=hayModulo&&noCorta&&aprobada&&caduca&&!errs.length; console.log(ok?'OK: la discrepancia se justifica, se aprueba, queda en verde y caduca si cambian los datos':'FALLA'); await b.close(); process.exit(ok?0:1); })();
