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
// 15/12/2026: JJG-ARR-POE-008 (identificación y selección de fuentes) en el sistema de gestión, y el informe declara cómo se hizo.
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}), ch={};
 const A='pry-sf', FA={id:A,codigo:'CFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',_m:1};
 for(const [norma,et] of [['i14064','inv'],['','huella']]){
  const DB={[`proyectos/${A}`]:{proyecto:FA},[`beneficio/${A}`]:{proyecto_id:A,beneficio:{uLitros:true,valores:{diesel_org:'1000',elec_org:'20000',km_nacional:'3000',yute:'2000',residuos_terceros:'3000',producto_term:'100'},conversiones:{}}},[`gestion/${A}`]:{proyecto_id:A,prod:{produccion:'100',kg:'46'}},[`org/${A}`]:{perfil:{modoPais:'abierto',organizacion:'Cafes Finos',ciclo:'2026',pais:'HN'}}};
  const {p,errs}=await abrir(b,FA,norma,DB);
  const fs=await p.evaluate(()=>window.__nucleo.fuSel());
  await p.evaluate(()=>window.__nucleo.ir('sgd')); await p.waitForTimeout(700);
  const sg=await p.evaluate(()=>document.getElementById('v-sgd')?document.getElementById('v-sgd').innerText:'');
  let rep='';
  if(et==='inv'){ rep=await p.evaluate(()=>window.__nucleo.rep14064());
   const m=rep.indexOf('Identificación y selección de las fuentes de emisión');
   await p.setContent('<html><body style="font-family:Times New Roman;max-width:900px;margin:20px auto">'+rep.slice(Math.max(0,m-40),rep.indexOf('9.3 · Emisiones por categoría',m))+'</body></html>');
   await p.screenshot({path:require('os').tmpdir()+'/32-seleccion-fuentes-informe.png',fullPage:true}); }
  console.log(et,fs.txt.slice(0,400));
  ch[et+'Texto']=/JJG-ARR-POE-008/.test(fs.txt)&&/flujograma/.test(fs.txt)&&/JJG-ARR-POE-007/.test(fs.txt)&&(et==='inv'?/categoría 1/.test(fs.txt)&&/anexo B/.test(fs.txt):/límite del sistema/.test(fs.txt));
  ch[et+'Poe']=/JJG-ARR-POE-008/.test(sg)&&/Identificación, clasificación y selección/.test(sg);
  if(et==='inv')ch.informe=/5\.2 · Identificación y selección de las fuentes de emisión/.test(rep)&&/Fuentes identificadas/.test(rep);
  ch[et+'Err']=!errs.length; if(errs.length)console.log(errs.slice(0,3));
  await p.context().close(); }
 await b.close(); console.log(JSON.stringify(ch)); process.exit(Object.values(ch).every(Boolean)?0:1); })();
