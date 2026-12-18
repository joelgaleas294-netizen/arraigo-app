const {chromium}=require('playwright'); const fs=require('fs'); const html=fs.readFileSync(require('path').join(__dirname,'..')+'/index.html','utf8'); const P='pry-bio';
const hoja=['Finca\tParcela\tSuperficie (m2)\tFecha\tEstrato\tPlaca\tEspecie\tDAP (cm)\tAltura (m)\tEstado\tIntervención\tSuperficie de la finca (ha)'];
const esp=['Inga punctata','Cordia alliodora','Guama','Laurel','Inga spp.','Aguacate'];
let n=1; for(const [f,ha] of [['El Aruco',12],['Las Mesas',8]]) for(const pa of ['P-01','P-02']) for(let k=0;k<12;k++){ hoja.push([f,pa,900,'12/03/2025','Piso medio',String(n++).padStart(4,'0'),esp[k%esp.length],(10+((k*7)%45)).toFixed(1),(6+k%9),'Vivo',['I0','I2','I3'][k%3],ha].join('\t')); }
fs.writeFileSync(require('os').tmpdir()+'/primera.tsv',hoja.join('\n'));
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const ctx=await b.newContext({viewport:{width:390,height:844}}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 const DB={[`proyectos/${P}`]:{proyecto:{id:P,codigo:'BIO2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',tipo:'biomasa',bioEnAlcance:true}}}; const sets=[];
 await p.route('**/arraigo-app/**', async r=>{ const u=new URL(r.request().url()), path=u.pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:DB[x]}:{ok:true,exists:false}; const list=c=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col))}; else if(q.op==='set'){ sets.push(q.ruta); DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true}'});
  return r.fulfill({status:404,body:''}); });
 await p.addInitScript(P=>{ localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[{id:P,codigo:'BIO2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',tipo:'biomasa',bioEnAlcance:true}],actual:P})); },P);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(4000);
 await p.evaluate(()=>window.__nucleo.ir('bio')); await p.waitForTimeout(600);


 await p.setInputFiles('#bio-archivo', require('os').tmpdir()+'/primera.tsv'); await p.waitForTimeout(800);
 console.log('vista previa:', await p.evaluate(()=>document.querySelector('.bio-prev')?.innerText.slice(0,200)));
 await p.evaluate(()=>document.querySelector('[data-bio="cargar"]').click()); await p.waitForTimeout(800);
 console.log('panel:', await p.evaluate(()=>document.querySelector('.bio-cifras')?.innerText.replace(/\n/g,' | ')));
 console.log('tier:', await p.evaluate(()=>document.querySelector('.bio-tier')?.innerText)); console.log('fila 1:', await p.evaluate(()=>document.querySelector('#v-bio tbody tr')?.innerText.replace(/\t/g,' · ')));
 await p.screenshot({path:require('os').tmpdir()+'/bio-panel-movil.png',fullPage:true});
 // remedir P-01 de El Aruco
 await p.evaluate(()=>document.querySelector('[data-bio="medir"]').click()); await p.waitForTimeout(400);
 for(let k=0;k<12;k++){
  const [ant,altA]=await p.evaluate(()=>{ const pl=(document.querySelector('.bio-placa')||{}).textContent.replace('Placa ','').trim(); for(const q of (window.__nucleo.estado().parcelas||[])){ const t=(q.individuos||[]).find(x=>String(x.placa)===pl); if(t)return [parseFloat(t.dapAnt)||0,parseFloat(t.altAnt)||8]; } return [0,8]; });
  if(k===1){ await p.evaluate(()=>document.querySelector('[data-bio="clase"][data-c="I3"]').click()); await p.waitForTimeout(100); }
  if(k===3){ await p.evaluate(()=>document.querySelector('[data-bio="guardar"][data-e="cortado"]').click()); await p.waitForTimeout(150); continue; }
  const nuevo=k===5?ant-2:ant+1.1;
  await p.fill('#bio-cap', String(Math.round(nuevo*Math.PI*10)/10).replace('.',',')); await p.fill('#bio-alt', String(altA).replace('.',','));
  await p.evaluate(()=>document.querySelector('[data-bio="guardar"][data-e="normal"]').click()); await p.waitForTimeout(150);
  if(k===5){ console.log('avisos:', await p.evaluate(()=>[...document.querySelectorAll('.bio-alerta')].map(x=>x.innerText.slice(0,120)))); }
  if(k===0) await p.screenshot({path:require('os').tmpdir()+'/bio-remedicion-movil.png',fullPage:true});
 }
 await p.evaluate(()=>document.querySelector('[data-bio="nuevo"]').click()); await p.waitForTimeout(200);
 await p.fill('#bio-n-placa','0900'); await p.fill('#bio-n-cap','19,5'); await p.fill('#bio-n-alt','4'); await p.evaluate(()=>document.querySelector('[data-bio="nuevo-ok"]').click()); await p.waitForTimeout(300);
 console.log('cabecera:', await p.evaluate(()=>document.querySelector('.bio-cab')?.innerText.replace(/\n/g,' | ')));
 await p.evaluate(()=>{ const b=(document.querySelector('[data-biotab="'+'res'+'"]')||[...document.querySelectorAll('[data-bio="tab"]')].find(x=>x.dataset.t==='res')); b.click(); }); await p.waitForTimeout(400);
 console.log('captura:', await p.evaluate(()=>[...document.querySelectorAll('#v-bio table.bio-cap')].map(t=>t.innerText.split(String.fromCharCode(10)).join(' | ')).join(' ### ').slice(0,1800)));
 console.log('remoción:', await p.evaluate(()=>({vista:document.querySelector('#v-bio')?.hidden, txt:document.querySelector('#v-bio')?.innerText.replace(/\n/g,' | ').slice(0,2600)})));
 await p.setViewportSize({width:1366,height:900}); await p.evaluate(()=>{ const b=(document.querySelector('[data-biotab="'+'par'+'"]')||[...document.querySelectorAll('[data-bio="tab"]')].find(x=>x.dataset.t==='par')); b.click(); }); await p.waitForTimeout(500);
 await p.screenshot({path:require('os').tmpdir()+'/bio-panel-escritorio.png'});
 await p.waitForTimeout(9000);
 console.log('guardado en servidor:', sets.filter(x=>/parcelas|fincas|perfil/.test(x)).slice(0,8));
 console.log('errores', errs.slice(0,5)); await b.close(); })();
