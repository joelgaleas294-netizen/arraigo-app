// 15/12/2026 (pedido de Joel Galeas): la huella ISO 14067 se trabaja por etapas del ciclo de vida del producto, no por las
// categorías de ISO 14064-1. Captura, límite del sistema, tablero, panel, calculadora e informe interno por etapa; el
// inventario sigue por categorías.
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
function base(A){ const FA={id:A,codigo:'CV2026',empresa:'Demo',ciclo:'2026',pais:'Honduras',orgId:'o',estado:'activo',_m:1};
 const DB={[`proyectos/${A}`]:{proyecto:FA},[`beneficio/${A}`]:{proyecto_id:A,beneficio:{uLitros:true,valores:{diesel_org:'600',elec_org:'20000',diesel_gen:'200',producto_term:'1000',certificacion:'500'},conversiones:{}}},[`gestion/${A}`]:{proyecto_id:A,prod:{produccion:'100',kg:'46',limites:'De la cuna al puerto de destino'}}};
 return {FA,DB}; }
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const r={};
 const A='pry-cv'; let {FA,DB}=base(A);
 let {p,errs}=await abrir(b,FA,'',DB);
 Object.assign(r,await p.evaluate(()=>window.__nucleo.cicloVida()));
 await p.evaluate(()=>window.__nucleo.ir('ben')); await p.waitForTimeout(900);
 const ben=await p.evaluate(()=>{ const v=document.querySelector('#v-ben'); return {t:v?v.innerText:'',n:v?v.querySelectorAll('.cv-etapa').length:0}; });
 r.capturaEtapas=ben.n>=2&&/Beneficiado y procesamiento/.test(ben.t)&&!/Categoría 1[,.] /.test(ben.t);
 await p.screenshot({path:require('os').tmpdir()+'/40-huella-captura-etapas.png'});
 await p.evaluate(()=>window.__nucleo.ir('dsh')); await p.waitForTimeout(900);
 await p.evaluate(()=>document.querySelectorAll('#v-dsh details').forEach(d=>d.open=true)); await p.waitForTimeout(300);
 const dsh=await p.evaluate(()=>document.body.innerText);
 r.tablero=/Emisiones del sistema por etapa del ciclo de vida/.test(dsh)&&!/categoría ISO 14064-1/i.test(dsh);
 await p.screenshot({path:require('os').tmpdir()+'/41-huella-tablero-etapas.png'});
 await p.evaluate(()=>window.__nucleo.ir('cal')); await p.waitForTimeout(900);
 r.hojaTxt=await p.evaluate(()=>{ const v=document.querySelector('#v-cal'); return v?v.innerHTML.slice(0,300)+' … '+((v.querySelector('table.hoja thead')||{}).innerText||'')+' | '+((v.querySelector('label[for=hf-cat]')||{}).innerText||''):'sin vista'; });
 r.hoja=/ETAPA/i.test(r.hojaTxt); delete r.hojaTxt;
 r.erroresHuella=errs.slice(); await p.close();
 /* inventario: sigue por categorías */
 ({FA,DB}=base('pry-cv2')); ({p,errs}=await abrir(b,FA,'i14064',DB));
 await p.evaluate(()=>window.__nucleo.ir('ben')); await p.waitForTimeout(900);
 const inv=await p.evaluate(()=>{ const v=document.querySelector('#v-ben'); return {t:v?v.innerText:'',n:v?v.querySelectorAll('.cv-etapa').length:0}; });
 r.inventarioCategorias=/Categoría 1/.test(inv.t)&&inv.n===0;
 r.erroresInv=errs.slice();
 await b.close(); console.log(JSON.stringify(r,null,1));
 const ok=r.sinUso&&r.sinFuera&&r.cuadra&&r.prodTermFuera&&r.certFuera&&r.gen&&r.uso&&r.fuera&&r.porQue&&r.tumba&&r.capturaEtapas&&r.tablero&&r.hoja&&r.excel&&r.panel&&r.inventarioCategorias&&!r.erroresHuella.length&&!r.erroresInv.length;
 console.log(ok?'OK: la huella va por etapas del ciclo de vida y el inventario por categorías':'FALLA'); process.exit(ok?0:1); })();
