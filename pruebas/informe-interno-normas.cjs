// 14/12/2026: informe interno de control en los tres estudios, criterio por criterio de su norma: huella ISO 14067,
// inventario ISO 14064-1 (9.3.1) y biomasa ISO 14064-2 (6.13 b). Redacción editable, borradores con datos y guardado aparte.
const {chromium}=require('playwright'); const fs=require('fs'); const html=fs.readFileSync(require('path').join(__dirname,'..')+'/index.html','utf8');
function servir(p,DB){ return p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[x]))}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true,"archivos":[]}'});
  return r.fulfill({status:404,body:''}); }); }
async function abrir(b,F,norma,DB){ const p=await (await b.newContext({viewport:{width:1300,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await servir(p,DB); await p.addInitScript(([F,n])=>{ localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[F],actual:F.id})); if(n)localStorage.setItem('arraigo-norma-'+F.id,n); },[F,norma]);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(9000); return {p,errs}; }
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}), ch={};
 // inventario
 const A='pry-inv', FA={id:A,codigo:'CFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',_m:1};
 const DBA={[`proyectos/${A}`]:{proyecto:FA},[`beneficio/${A}`]:{proyecto_id:A,beneficio:{uLitros:true,valores:{diesel_org:'1000'},conversiones:{}}},[`gestion/${A}`]:{proyecto_id:A,prod:{produccion:'100',kg:'46'}},[`captura/registros__${A}`]:{proyecto_id:A,registros:[],capBase:{}}};
 let {p,errs}=await abrir(b,FA,'i14064',DBA);
 const nav=await p.evaluate(()=>document.getElementById('nav').textContent);
 await p.evaluate(()=>window.__nucleo.ir('ici')); await p.waitForTimeout(800);
 let t=await p.evaluate(()=>document.getElementById('v-ici').innerText);
 await p.click('#v-ici [data-ici="borradores"]'); await p.waitForTimeout(800);
 const ci=await p.evaluate(()=>window.__nucleo.iciCaso());
 await p.selectOption('#v-ici select[data-icicrit="la"]','parcial'); await p.waitForTimeout(500);
 const crit=await p.evaluate(()=>window.__nucleo.iciCaso().crit); console.log('CRIT',JSON.stringify(crit), await p.evaluate(()=>{ const x=document.querySelector('#v-ici select[data-icicrit="la"]'); return x?(x.value+' dis='+x.disabled):'sin select'; }));
 await p.fill('#v-ici textarea[data-icired="periodo"]','Texto propio del período.'); await p.press('#v-ici textarea[data-icired="periodo"]','Tab'); await p.waitForTimeout(600);
 const t2=await p.evaluate(()=>document.getElementById('v-ici').innerText+' '+[].map.call(document.querySelectorAll('#v-ici textarea'),x=>x.value).join(' '));
 // el índice lleva a la sección marcada, con su título visible debajo de la barra superior
 const saltos=[];
 for(const id of ['ici-s-periodo','ici-s-metodos','ici-s-dictamen','ici-v3errores','ici-s-introduccion']){
  await p.click('#v-ici .ici-nav a[href="#'+id+'"]'); await p.waitForTimeout(900);
  saltos.push(await p.evaluate((id)=>{ const el=document.getElementById(id), tb=document.querySelector('.topbar'); const top=el.getBoundingClientRect().top, bar=tb?tb.getBoundingClientRect().bottom:0; return {id, ok: top>=bar-2 && top<=bar+60, top:Math.round(top), bar:Math.round(bar)}; },id)); }
 console.log('SALTOS',JSON.stringify(saltos));
 ch.indice=saltos.every(x=>x.ok);
 await p.selectOption('#v-ici select[data-icirev="limitesInforme"]','obs'); await p.waitForTimeout(500);
 await p.fill('#v-ici textarea[data-icirev="limitesInforme"]','Falta la justificación escrita de la categoría 6.'); await p.press('#v-ici textarea[data-icirev="limitesInforme"]','Tab'); await p.waitForTimeout(500);
 const rev=await p.evaluate(()=>window.__nucleo.iciCaso().rev||null);
 await p.evaluate(()=>{ const e=document.getElementById('ici-s-limitesInforme'); if(e)e.scrollIntoView({block:'start'}); window.scrollBy(0,-110); }); await p.waitForTimeout(400); await p.screenshot({path:require('os').tmpdir()+'/27-seccion-profesional.png'});
 ch.revision=!!rev&&rev.limitesInforme&&rev.limitesInforme.estado==='obs'&&/categoría 6/.test(rev.limitesInforme.nota);
 const per=await p.evaluate(()=>{ const x=document.querySelector('#v-ici textarea[data-icired="periodo"]'); return x?x.value:''; });
 await p.evaluate(()=>{ const e=document.getElementById('ici-s-limitesInforme'); if(e)e.scrollIntoView({block:'start'}); }); await p.waitForTimeout(400); await p.evaluate(()=>window.scrollTo(0,0)); await p.waitForTimeout(300); await p.screenshot({path:require('os').tmpdir()+'/21-informe-interno-inventario.png'});
 // verificación ISO 14064-3 dentro del informe
 const navV=await p.evaluate(()=>document.querySelector('#v-ici .ici-nav').innerText);
 await p.click('#v-ici [data-v3act="proponer"]'); await p.waitForTimeout(600);
 const v0=await p.evaluate(()=>window.__nucleo.v3Caso());
 await p.selectOption('#v-ici select[data-v3="prueba.0.res"]','conforme'); await p.waitForTimeout(400);
 for(let i=1;i<v0.pruebas;i++){ await p.selectOption('#v-ici select[data-v3="prueba.'+i+'.res"]','conforme'); await p.waitForTimeout(250); }
 const v1=await p.evaluate(()=>window.__nucleo.v3Caso());
 await p.selectOption('#v-ici select[data-v3="prueba.0.res"]','error'); await p.waitForTimeout(400);
 await p.fill('#v-ici input[data-v3="prueba.0.err"]','5'); await p.press('#v-ici input[data-v3="prueba.0.err"]','Tab'); await p.waitForTimeout(500);
 const v2=await p.evaluate(()=>window.__nucleo.v3Caso());
 await p.selectOption('#v-ici select[data-v3="plan.nivel"]','razonable'); await p.waitForTimeout(400);
 await p.evaluate(()=>{ const e=document.getElementById('ici-v3pruebas'); if(e)e.scrollIntoView({block:'start'}); window.scrollBy(0,-100); }); await p.waitForTimeout(300);
 await p.screenshot({path:require('os').tmpdir()+'/25-verificacion-14064-3.png'}); await p.evaluate(()=>{ const e=document.getElementById('ici-v3errores'); if(e)e.scrollIntoView({block:'start'}); window.scrollBy(0,-100); }); await p.waitForTimeout(300); await p.screenshot({path:require('os').tmpdir()+'/26-opinion-14064-3.png'});
 console.log(JSON.stringify({v0:{p:v0.pruebas,a:v0.areas,sug:v0.sug},v1:{sug:v1.sug,est:v1.est},v2:{tMat:v2.tMat,sin:v2.sinCorr,mat:v2.material,sug:v2.sug}}));
 ch.v3=/Verificación ISO 14064-3/i.test(navV)&&v0.pruebas>0&&v0.sug==='abst'&&v1.sug==='sin'&&v1.est.pruebas==='ok'&&v2.sinCorr===5&&v2.material===(5>v2.tMat)&&(v2.material?v2.sug==='adversa':v2.sug==='con');
 // 14/12/2026: la neutralidad vive solo en su estudio; el inventario ya no muestra la pestaña ISO 14068-1
 ch.neu=!(await p.$('#v-ici [data-icivar]'));
 // la huella del mismo proyecto conserva su propio informe
 await p.evaluate(()=>{ localStorage.setItem('arraigo-norma-pry-inv','i14067'); window.__nucleo.ir('ici'); }); await p.waitForTimeout(800);
 const ch_=await p.evaluate(()=>window.__nucleo.iciCaso());
 console.log(JSON.stringify({a:/Informe interno de control/.test(nav),b:/Organización informante y responsable del informe/.test(t),c:/9\.3\.1/.test(t),d:/control operacional/.test(t2),e:/% completo/.test(t2)&&/Datos y tablas/i.test(t2)&&/Cumplimiento de la norma/.test(t2)&&/ISO 14068-1/.test(t2)&&crit.la&&crit.la.estado==='parcial'}));
 ch.inv=/Informe interno de control/.test(nav)&&/Organización informante y responsable del informe/.test(t)&&/9\.3\.1/.test(t)&&ci.tipo==='inv'&&ci.n===28&&ci.red===28&&/^INF-CI-INV-/.test(ci.codigo)&&/GEI-FOR-001$/.test(ci.formato)&&/control operacional/.test(t2)&&/% completo/.test(t2)&&/Cumplimiento de la norma/.test(t2)&&crit.la&&crit.la.estado==='parcial';
 ch.guarda=per==='Texto propio del período.';
 ch.huellaAparte=ch_.tipo==='huella'&&ch_.var_==='h67'&&ch_.n===33&&ch_.red===0&&ch_.inv===28;
 ch.errInv=!errs.length; if(errs.length)console.log(errs.slice(0,3));
 await p.context().close();
 // biomasa
 const B='pry-bio', FB={id:B,codigo:'BIOCFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',tipo:'biomasa',bioModo:'lev'};
 ({p,errs}=await abrir(b,FB,null,{[`proyectos/${B}`]:{proyecto:FB}}));
 const navB=await p.evaluate(()=>document.getElementById('nav').textContent);
 const boton=await p.$('#nav [data-vista="ici"]'); if(boton){ await boton.click(); await p.waitForTimeout(900); }
 t=await p.evaluate(()=>document.getElementById('v-ici')?document.getElementById('v-ici').innerText:'');
 const bv=await p.$('#v-ici [data-ici="borradores"]'); if(bv){ await bv.click(); await p.waitForTimeout(800); }
 const cb=await p.evaluate(()=>window.__nucleo.iciCaso());
 const t3=await p.evaluate(()=>document.getElementById('v-ici').innerText+' '+[].map.call(document.querySelectorAll('#v-ici textarea'),x=>x.value).join(' '));
 await p.screenshot({path:require('os').tmpdir()+'/22-informe-interno-biomasa.png'});
 console.log(JSON.stringify({a:!!boton,b:/Informe interno de control/.test(navB),c:/ISO 14064-2/.test(t),d:/Proponente del proyecto/.test(t),e:/remociones se informan aparte/.test(t3)}));
 ch.bio=!!boton&&/Informe interno de control/.test(navB)&&/ISO 14064-2/.test(t)&&/Proponente del proyecto/.test(t)&&cb.tipo==='bio'&&cb.n===26&&cb.red===26&&/^INF-CI-BIO-/.test(cb.codigo)&&/remociones se informan aparte/.test(t3);
 ch.errBio=!errs.length; if(errs.length)console.log(errs.slice(0,3));
 await b.close(); console.log(JSON.stringify({ci,ch_,cb})); console.log(JSON.stringify(ch));
 const ok=Object.values(ch).every(Boolean); console.log(ok?'OK: informe interno de control por norma en huella, inventario y biomasa':'FALLA'); process.exit(ok?0:1); })();
