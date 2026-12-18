// Unidades propias de la organización y flujograma armado con ellas (13/12/2026)
const {chromium}=require('playwright'); const fs=require('fs'); const html=fs.readFileSync(__dirname+'/../index.html','utf8'); const P='pry-cfc';
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const p=await (await b.newContext({viewport:{width:1400,height:1000}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 const DB={[`proyectos/${P}`]:{proyecto:{id:P,codigo:'CFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo'}},
  [`beneficio/${P}`]:{beneficio:{uLitros:true,valores:{diesel_org:'1000',aguas_mieles:'500'}},proyecto_id:P}};
 await p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[x]))}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true,"archivos":[]}'});
  return r.fulfill({status:404,body:''}); });
 await p.addInitScript(P=>{ localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[{id:P,codigo:'CFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo'}],actual:P})); },P);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(8000);
 const r={};
 await p.evaluate(()=>{ window.__nucleo.ir('fla'); });
 await p.waitForTimeout(500);
 r.inicial=await p.evaluate(()=>({cajas:document.querySelectorAll('.fla-svg g[data-fla-u]').length, total:window.__nucleo.sxTotal().total, sinTumba:!document.querySelector('.fla-svg g[data-fla-u="aguasabajo"]')}));
 // agregar una unidad propia en Beneficiado
 await p.click('[data-fla-nueva="org"]'); await p.waitForTimeout(300);
 await p.fill('#fla-ed input[data-fla-campo="n"]','Torrefactora de muestras'); await p.press('#fla-ed input[data-fla-campo="n"]','Tab');
 await p.selectOption('#fla-ed select[data-fla-af]','glp'); await p.waitForTimeout(300);
 await p.click('[data-fla-listo]'); await p.waitForTimeout(300);
 r.agregada=await p.evaluate(()=>{ var u=window.__nucleo.flaLista().filter(z=>z.propia)[0]; return {n:u&&u.n, lineas:u&&u.lineas.join(), enSvg:!!document.querySelector('.fla-svg g[data-fla-u="'+(u&&u.id)+'"]'), glpEnSecado:window.__nucleo.flaU('secado').lineas.indexOf('glp')>=0}; });
 // quitar el beneficio húmedo (sin dato) y el tratamiento de aguas mieles (con dato): pide confirmación
 const antes=await p.evaluate(()=>window.__nucleo.sxTotal().total);
 await p.click('[data-fla-quitar="aguas"]'); await p.waitForTimeout(300);
 r.confirmacion=await p.evaluate(()=>{ var c=document.querySelector('.fla-conf'); return c?c.textContent:''; });
 r.sigueAntesDeConfirmar=await p.evaluate(()=>!!window.__nucleo.flaU('aguas'));
 await p.click('[data-fla-siquitar="aguas"]'); await p.waitForTimeout(300);
 r.quitada=await p.evaluate(()=>({existe:!!window.__nucleo.flaU('aguas'), aviso:(document.querySelector('.fla-aviso')||{}).textContent||'', totalIgual:window.__nucleo.sxTotal().total, rest:!!document.querySelector('[data-fla-rest="aguas"]'), bit:window.__nucleo.estado().bitacora.slice(-1)[0].que}));
 r.totalAntes=antes;
 await p.click('[data-fla-rest="aguas"]'); await p.waitForTimeout(300);
 r.restaurada=await p.evaluate(()=>!!window.__nucleo.flaU('aguas')&&!document.querySelector('.fla-aviso'));
 await p.screenshot({path:require('os').tmpdir()+'/fla.png',fullPage:true});
 console.log(JSON.stringify(r,null,1));
 const ok=r.inicial.cajas>10&&r.inicial.sinTumba&&r.agregada.n==='Torrefactora de muestras'&&r.agregada.lineas==='glp'&&r.agregada.enSvg&&!r.agregada.glpEnSecado&&/no se borran/.test(r.confirmacion)&&r.sigueAntesDeConfirmar&&!r.quitada.existe&&/Aguas mieles/i.test(r.quitada.aviso)&&Math.abs(r.quitada.totalIgual-antes)<1e-9&&r.quitada.rest&&r.restaurada;
 console.log(ok?'OK: unidad agregada con su fuente, quitada con confirmación sin tocar datos, restaurada':'FALLA'); console.log('errores',errs.slice(0,3)); await b.close(); process.exit(ok?0:1); })();
