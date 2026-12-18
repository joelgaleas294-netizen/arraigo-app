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
// 15/12/2026: bloque 1 de calidad del informe interno (todas las variantes): cifras citadas ligadas a su evidencia,
// muestreo al azar con error proyectado, fotografía al aprobar y conciliación de cifras.
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}), ch={};
 const A='pry-b1', FA={id:A,codigo:'CFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',_m:1};
 const regs=[]; for(let i=0;i<12;i++)regs.push({id:'reg-'+i,pry:A,fecha:'2026-0'+(1+i%9)+'-10',mes:1+i%9,cat:'org',linea:'diesel_org',cantidad:100,unidad:'L',estado:'vigente',proveedor:'Gasolinera '+i,numero:'F-'+(100+i),adjuntoId:''});
 for(const [norma,et] of [['i14064','inv'],['','huella']]){
  const DB={[`proyectos/${A}`]:{proyecto:FA},[`beneficio/${A}`]:{proyecto_id:A,beneficio:{uLitros:true,valores:{diesel_org:'1200'},conversiones:{}}},[`gestion/${A}`]:{proyecto_id:A,prod:{produccion:'100',kg:'46'}},[`captura/registros__${A}`]:{proyecto_id:A,registros:JSON.parse(JSON.stringify(regs)),capBase:{}}};
  const {p,errs}=await abrir(b,FA,norma,DB);
  await p.evaluate(()=>window.__nucleo.ir('ici')); await p.waitForTimeout(800);
  await p.click('#v-ici [data-ici="borradores"]'); await p.waitForTimeout(900);
  const c0=await p.evaluate(()=>window.__nucleo.b1Caso());
  const sec=await p.evaluate(()=>{ const t=[].find.call(document.querySelectorAll('#v-ici textarea[data-icired]'),x=>/\d\s*t CO₂e(?!\s*por)/.test(x.value)); return t?t.dataset.icired:''; });
  const tabla=await p.evaluate((s)=>{ const e=document.getElementById('ici-s-'+s); return e&&e.querySelector('.ici-cif')?e.querySelector('.ici-cif').innerText:''; },sec);
  await p.fill('#v-ici textarea[data-icired="'+sec+'"]','Cifra inventada de 999.99 t CO₂e para la prueba.'); await p.press('#v-ici textarea[data-icired="'+sec+'"]','Tab'); await p.waitForTimeout(700);
  const c1=await p.evaluate(()=>window.__nucleo.b1Caso());
  await p.click('#v-ici [data-v3act="proponer"]'); await p.waitForTimeout(700);
  const falta=await p.evaluate(()=>document.getElementById('v-ici').innerText);
  const c2=await p.evaluate(()=>window.__nucleo.b1Caso()); const pc=c2.selP.find(x=>x.tipo==='cotejo'&&x.con);
  let c3=null, c4=null;
  if(pc){ await p.click('#v-ici [data-v3act="muestra"][data-i="'+pc.i+'"]'); await p.waitForTimeout(700);
   const n=(await p.evaluate(()=>window.__nucleo.b1Caso())).selP[pc.i].sel;
   for(let k=0;k<n;k++){ const sel='#v-ici input[data-v3="mu.'+pc.i+'.'+k+'.doc"]'; await p.fill(sel,'100'); await p.press(sel,'Tab'); await p.waitForTimeout(350); }
   c3=(await p.evaluate(()=>window.__nucleo.b1Caso())).selP[pc.i];
   const sel='#v-ici input[data-v3="mu.'+pc.i+'.0.doc"]'; await p.fill(sel,'110'); await p.press(sel,'Tab'); await p.waitForTimeout(500);
   c4=(await p.evaluate(()=>window.__nucleo.b1Caso())).selP[pc.i];
   await p.evaluate((i)=>{ const e=document.querySelector('#v-ici [data-v3act="muestra"][data-i="'+i+'"]'); if(e)e.closest('.v3-pr').scrollIntoView({block:'start'}); window.scrollBy(0,-100); },pc.i); await p.waitForTimeout(300);
   await p.screenshot({path:require('os').tmpdir()+'/28-muestra-'+et+'.png'}); }
  const f0=await p.evaluate(()=>window.__nucleo.b1Foto(0)); const f1=await p.evaluate(()=>window.__nucleo.b1Foto(3)); await p.waitForTimeout(400);
  const aviso=await p.evaluate(()=>!!document.querySelector('#v-ici .ici-foto'));
  await p.evaluate(()=>window.scrollTo(0,0)); await p.screenshot({path:require('os').tmpdir()+'/29-foto-'+et+'.png'});
  console.log(et,JSON.stringify({val:c0.val,conc0:c0.conc.length,sec,tabla:tabla.slice(0,160),conc1:c1.conc,pc,c3,c4,f0,f1:!!f1}));
  ch[et+'Cifras']=c0.val>3&&!!sec&&/Corresponde a/i.test(tabla)&&c1.conc.some(x=>x.c.some(z=>z.x===999.99))&&/no coincide/i.test(falta);
  ch[et+'Muestra']=!!pc&&c3&&c3.sel>=2&&c3.sel<=12&&c3.N===12&&c3.res==='conforme'&&c4.res==='error'&&c4.err>0;
  ch[et+'Foto']=f0===null&&!!f1&&aviso;
  ch[et+'Err']=!errs.length; if(errs.length)console.log(errs.slice(0,3));
  await p.context().close(); }
 await b.close(); console.log(JSON.stringify(ch)); process.exit(Object.values(ch).every(Boolean)?0:1); })();
