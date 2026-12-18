// 14/12/2026: el año base del inventario se trae del estudio de ese año en ARRAIGO, si existe; si no, a mano o con la IA
const {chromium}=require('playwright'); const fs=require('fs'); const html=fs.readFileSync(require('path').join(__dirname,'..')+'/index.html','utf8');
const A='pry-26', B='pry-25'; const fic=(id,cod,ciclo,m)=>({id,codigo:cod,empresa:'Cafes Finos',ciclo,pais:'HN',orgId:'o',estado:'activo',_m:m});
async function caso(conResumen){
 const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const p=await (await b.newContext({viewport:{width:1300,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 const DB={[`proyectos/${A}`]:{proyecto:fic(A,'CFC2026','2026',1000)},[`proyectos/${B}`]:{proyecto:fic(B,'CFC2025','2025',900)},
  [`beneficio/${A}`]:{proyecto_id:A,beneficio:{uLitros:true,valores:{diesel_org:'1000'},conversiones:{}}},[`gestion/${A}`]:{proyecto_id:A,prod:{produccion:'100',kg:'46'}},[`captura/registros__${A}`]:{proyecto_id:A,registros:[],capBase:{}},
  [`beneficio/${B}`]:{proyecto_id:B,beneficio:{uLitros:true,valores:{diesel_org:'3000'},conversiones:{}}},[`gestion/${B}`]:{proyecto_id:B,prod:{produccion:'100',kg:'46'}},[`captura/registros__${B}`]:{proyecto_id:B,registros:[],capBase:{}}};
 if(conResumen)DB[`org/${B}`]={perfil:{invResumen:{cats:{1:'8.04',2:'0',3:'0',4:'0',5:'0',6:'0'},fuentes:[{et:'Diésel',cat:1,t:'8.04'}],total:8.04,anio:'2025',pry:B,codigo:'CFC2025',fecha:'2026-12-14'}}};
 await p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[x]))}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true,"archivos":[]}'});
  return r.fulfill({status:404,body:''}); });
 await p.addInitScript(([A,B,fa,fb])=>{ if(!sessionStorage.getItem('ini')){ sessionStorage.setItem('ini','1'); localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[fa,fb],actual:A})); localStorage.setItem('arraigo-norma-'+A,'i14064'); } },[A,B,fic(A,'CFC2026','2026',1000),fic(B,'CFC2025','2025',900)]);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(9000);
 const res=await p.evaluate(()=>window.__nucleo.invResumen());
 await p.evaluate(()=>window.__nucleo.ir('invab')); await p.waitForTimeout(1500);
 let txt=await p.evaluate(()=>document.getElementById('v-invab').innerText);
 const sel=await p.evaluate(()=>{ const s=document.getElementById('ab-pry'); return s?s.value:''; });
 let auto=/Cifras del estudio CFC2025/.test(txt);
 if(!auto){ await p.click('#v-invab [data-ab-traer]'); await p.waitForTimeout(16000); txt=await p.evaluate(()=>document.getElementById('v-invab')?document.getElementById('v-invab').innerText:''); }
 const enA=await p.evaluate(()=>JSON.parse(localStorage.getItem('arraigo-proyectos-v1')).actual);
 const vista=/Cifras del estudio CFC2025/.test(txt);
 if(vista){ await p.click('#v-invab [data-ab-aplicar]'); await p.waitForTimeout(800); }
 const ab=await p.evaluate(()=>window.__nucleo.abDatos());
 if(conResumen)await p.screenshot({path:require('os').tmpdir()+'/19-anio-base-de-estudio.png',fullPage:false});
 const txt2=await p.evaluate(()=>document.getElementById('v-invab').innerText);
 await b.close();
 return {res,sel,auto,vista,enA,ab,origen:/Tomadas del estudio CFC2025/.test(txt2),errs};
}
(async()=>{ const c1=await caso(true), c2=await caso(false);
 const sumF=c1.res.fuentes.reduce((a,x)=>a+(+x.t),0);
 const ch={
  resumen:c1.res.total>0&&Math.abs(sumF-c1.res.total)<0.02&&c1.res.anio==='2026',
  conResumen:c1.sel==='pry-25'&&c1.auto&&c1.ab.origen==='estudio'&&c1.ab.cats['1']==='8.04'&&c1.ab.pry==='pry-25'&&c1.origen,
  sinResumen:!c2.auto&&c2.vista&&c2.enA==='pry-26'&&c2.ab.origen==='estudio'&&(+c2.ab.cats['1'])>0&&Math.abs((+c2.ab.cats['1'])-3*c1.res.total)<0.05,
  errores:!c1.errs.length&&!c2.errs.length};
 console.log(JSON.stringify({c1:{...c1,res:c1.res.total},c2:{...c2,res:c2.res.total}}).slice(0,900)); console.log(JSON.stringify(ch));
 const ok=Object.values(ch).every(Boolean); console.log(ok?'OK: año base traído del estudio de ese año, con resumen guardado o abriéndolo':'FALLA'); process.exit(ok?0:1); })();
