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
// 15/12/2026: en ISO 14064-1 las indirectas se declaran aguas arriba y aguas abajo, por categoría y subcategoría del anexo B.
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}), ch={};
 const A='pry-ag', FA={id:A,codigo:'CFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',_m:1};
 const DB={[`proyectos/${A}`]:{proyecto:FA},[`beneficio/${A}`]:{proyecto_id:A,beneficio:{uLitros:true,valores:{diesel_org:'1000',elec_org:'20000',km_nacional:'3000',km_personal:'5000',yute:'2000',residuos_terceros:'3000',producto_term:'100'},conversiones:{}}},[`gestion/${A}`]:{proyecto_id:A,prod:{produccion:'100',kg:'46'}},[`org/${A}`]:{perfil:{modoPais:"abierto",organizacion:"Cafes Finos",ciclo:"2026",pais:"HN"}}};
 const {p,errs}=await abrir(b,FA,'i14064',DB);
 await p.evaluate(()=>window.__nucleo.ir('invcat')); await p.waitForTimeout(900);
 const c0=await p.evaluate(()=>window.__nucleo.cadena());
 const txt=await p.evaluate(()=>document.getElementById('v-invcat')?document.getElementById('v-invcat').innerText:document.body.innerText);
 const sels=await p.evaluate(()=>[].map.call(document.querySelectorAll('select[data-invsub]'),s=>s.dataset.invsub+'='+s.value));
 // el responsable cambia la subcategoría del desplazamiento del personal a clientes y visitantes (aguas abajo)
 const k=sels.find(x=>x.startsWith('km_personal|3'));
 if(k){ await p.selectOption('select[data-invsub="'+k.split('=')[0]+'"]','d'); await p.waitForTimeout(600); }
 const c1=await p.evaluate(()=>window.__nucleo.cadena());
 await p.evaluate(()=>{ const e=document.querySelector('.inv-cad-k'); if(e)e.scrollIntoView({block:'start'}); window.scrollBy(0,-110); }); await p.waitForTimeout(300);
 await p.screenshot({path:require('os').tmpdir()+'/31-aguas-arriba-abajo.png'});
 const rep=await p.evaluate(()=>{ try{ return window.__nucleo.rep14064(); }catch(e){ return 'ERR '+e.message; } });
 console.log(JSON.stringify({c0,sels,c1:c1.subs}));
 const S0=c0.subs, tot=x=>Object.keys(S0).filter(k=>S0[k].sent===x).reduce((a,k)=>a+S0[k].t,0);
 ch.clasifica=S0['3b']&&S0['3b'].sent==='abajo'&&S0['3c']&&S0['3c'].sent==='arriba'&&S0['4a']&&S0['4a'].sent==='arriba'&&S0['4c']&&S0['5a']&&S0['5a'].sent==='abajo';
 ch.suma=Math.abs(tot('arriba')-(c0.arriba+c0.fueraA))<1e-6&&Math.abs(tot('abajo')-(c0.abajo+c0.fueraB))<1e-6;
 ch.pantalla=/Indirectas aguas arriba y aguas abajo/.test(txt)&&/Transporte y distribución de bienes aguas abajo/.test(txt)&&sels.length>=4;
 ch.cambio=!!k&&c1.subs['3d']&&c1.subs['3d'].sent==='abajo'&&!c1.subs['3c'];
 ch.informe=typeof rep==='string'&&/aguas arriba y aguas abajo, por categoría y subcategoría del anexo B/.test(rep);
 ch.sinErrores=!errs.length; if(errs.length)console.log(errs.slice(0,3));
 await b.close(); console.log(JSON.stringify(ch)); process.exit(Object.values(ch).every(Boolean)?0:1); })();
