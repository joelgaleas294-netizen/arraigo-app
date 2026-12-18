// 15/12/2026, pedido de Joel Galeas: la matriz de significancia (huella) es editable. Se arrastra una fuente a otra celda,
// se reclasifica en la tabla con su justificación y se reescribe la acción de una celda; todo queda en el perfil y en la bitácora.
const {chromium}=require('playwright'); const fs=require('fs'); const html=fs.readFileSync(require('path').join(__dirname,'..')+'/index.html','utf8');
function servir(p,DB){ return p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[x]))}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true,"archivos":[]}'});
  return r.fulfill({status:404,body:''}); }); }
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}), ch={};
 const A='pry-sig', FA={id:A,codigo:'CFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',_m:1};
 const DB={[`proyectos/${A}`]:{proyecto:FA},[`beneficio/${A}`]:{proyecto_id:A,beneficio:{uLitros:true,valores:{diesel_org:'1000',gasolina_org:'300'},conversiones:{}}},[`gestion/${A}`]:{proyecto_id:A,prod:{produccion:'100',kg:'46'}},[`captura/registros__${A}`]:{proyecto_id:A,registros:[],capBase:{}}};
 const p=await (await b.newContext({viewport:{width:1300,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await servir(p,DB); await p.addInitScript(([F])=>{ localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[F],actual:F.id})); },[FA]);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(9000);
 await p.evaluate(()=>window.__nucleo.ir('sigm')); await p.waitForTimeout(900);
 const id=await p.evaluate(()=>{ const c=document.querySelector('#v-sigm [data-sigid]'); return c?c.dataset.sigid:''; });
 ch.chips=!!id;
 // arrastrar la fuente a otra celda
 const ini=await p.evaluate(i=>document.querySelector(`#v-sigm [data-sigid="${i}"]`).closest('[data-sigcelda]').dataset.sigcelda,id), dest=ini!=='baja|alta'?'baja|alta':'alta|alta';
 await p.dragAndDrop(`#v-sigm [data-sigid="${id}"]`,`#v-sigm [data-sigcelda="${dest}"]`); await p.waitForTimeout(800);
 let celda=await p.evaluate(i=>{ const c=document.querySelector(`#v-sigm [data-sigid="${i}"]`); return c?c.closest('[data-sigcelda]').dataset.sigcelda:''; },id);
 ch.arrastre=celda===dest;
 // justificación en la tabla
 await p.fill(`#v-sigm textarea[data-sigaj="${id}"]`,'Factor por defecto sin documento de respaldo; se trata como prioritario.'); await p.press(`#v-sigm textarea[data-sigaj="${id}"]`,'Tab'); await p.waitForTimeout(500);
 // devolver la calidad a la calculada con la tabla
 await p.selectOption(`#v-sigm select[data-sigaj="${id}"][data-k="mag"]`,'media'); await p.waitForTimeout(800);
 celda=await p.evaluate(i=>{ const c=document.querySelector(`#v-sigm [data-sigid="${i}"]`); return c?c.closest('[data-sigcelda]').dataset.sigcelda:''; },id);
 ch.tabla=/^media\|/.test(celda);
 // acción de la celda
 await p.fill('#v-sigm [data-sigcons="alta|baja"]','Medir este ciclo con factura'); await p.press('#v-sigm [data-sigcons="alta|baja"]','Tab'); await p.waitForTimeout(500);
 const P=await p.evaluate(()=>window.__nucleo.perfil?window.__nucleo.perfil():null);
 const t=await p.evaluate(()=>document.getElementById('v-sigm').innerText);
 await p.evaluate(()=>{ const e=document.querySelector('#v-sigm .sx-matriz'); if(e)e.scrollIntoView({block:'start'}); }); await p.waitForTimeout(300);
 await p.screenshot({path:require('os').tmpdir()+'/28-matriz-editable.png'});
 const st=await p.evaluate(()=>{ try{ return JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>/arraigo-estado/.test(k))||'null')); }catch(e){ return null; } });
 const just=await p.evaluate(i=>{ const x=document.querySelector(`#v-sigm textarea[data-sigaj="${i}"]`); return x?x.value:''; },id);
 const cons=await p.evaluate(()=>{ const x=document.querySelector('#v-sigm [data-sigcons="alta|baja"]'); return x?x.value:''; });
 ch.guardado=/Factor por defecto/.test(just)&&cons==='Medir este ciclo con factura'&&/ajuste del responsable/.test(t);
 ch.errores=!errs.length; if(errs.length)console.log(errs.slice(0,3));
 await b.close(); console.log(JSON.stringify(ch)); const ok=Object.values(ch).every(Boolean); console.log(ok?'OK: matriz de significancia editable':'FALLA'); process.exit(ok?0:1); })();
