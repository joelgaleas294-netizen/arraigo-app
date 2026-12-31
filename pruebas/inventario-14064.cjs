// 14/12/2026: el estudio se elige en la barra superior como huella de producto (ISO 14067) o inventario de la
// organización (ISO 14064-1, control operacional): fincas sin control pasan a la categoría 4, la significancia de las
// categorías 3 a 6 decide qué se suma, la tarjeta y el informe salen con la norma correcta
const {chromium}=require('playwright'); const fs=require('fs'); const html=fs.readFileSync(require('path').join(__dirname,'..')+'/index.html','utf8');
const B='pry-i'; const fic=(id,cod,m)=>({id,codigo:cod,empresa:'Cafes Finos',ciclo:'2025',pais:'HN',orgId:'o',estado:'activo',_m:m});
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const p=await (await b.newContext({viewport:{width:1300,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 const DB={[`proyectos/${B}`]:{proyecto:fic(B,'CFC2026',1000)},
  [`beneficio/${B}`]:{proyecto_id:B,beneficio:{uLitros:true,valores:{},conversiones:{}}},
  [`gestion/${B}`]:{proyecto_id:B,prod:{produccion:'106812',kg:'46',limites:'De la cuna al puerto de destino'}},
  [`captura/registros__${B}`]:{proyecto_id:B,registros:[],capBase:{}}};
 await p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:JSON.parse(JSON.stringify(DB[x]))}:{ok:true,exists:false}; const list=(c,w)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')&&(!w||(DB[k]||{})[w.campo]===w.valor)).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col,q.where); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col,x.where))}; else if(q.op==='set'){ DB[q.ruta]=q.data; }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true,"archivos":[]}'});
  return r.fulfill({status:404,body:''}); });
 await p.addInitScript(([B,fb])=>{ localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[fb],actual:B})); },[B,fic(B,'CFC2026',1000)]);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(9000);
 const N=f=>p.evaluate(f);
 await N(()=>window.__nucleo.prepararInv()); await p.waitForTimeout(4000);
 const opts=await N(()=>{ const s=document.querySelector('#sel-prog-pry'); return s?[...s.options].map(o=>o.textContent+'='+o.value):[]; });
 const h0=await N(()=>window.__nucleo.invCaso());
 await p.selectOption('#sel-prog-pry',{label:'Inventario, ISO 14064-1'}); await p.waitForTimeout(2500);
 const i1=await N(()=>window.__nucleo.invCaso());
 const calc=await N(()=>document.body.innerText); const navInv=await N(()=>document.getElementById('nav').textContent); const pInv={}; for(const [k,v] of [['lim','invlim'],['ab','invab'],['cat','invcat'],['dsh','dsh']]){ await p.evaluate(v=>window.__nucleo.ir(v),v); await p.waitForTimeout(800); pInv[k]=await p.evaluate(v=>document.getElementById('v-'+v).innerText,v); if(k==='lim')await p.screenshot({path:require('os').tmpdir()+'/9-limites.png'}); if(k==='cat')await p.screenshot({path:require('os').tmpdir()+'/10-categorias.png'}); if(k==='dsh')await p.screenshot({path:require('os').tmpdir()+'/11-dashboard-inventario.png',fullPage:true}); } await N(()=>window.__nucleo.ir('inv')); await p.waitForTimeout(800); await p.screenshot({path:require('os').tmpdir()+'/8-panel-inventario.png'}); await N(()=>window.__nucleo.ir('invcat')); await p.waitForTimeout(800);
 const sel=await N(()=>document.querySelector('#sel-prog-pry').selectedOptions[0].textContent);
 // matriz de significancia: la categoría 4 (1,4 %, finca de productor) no es significativa; se incluye por decisión conservadora
 await N(()=>window.__nucleo.ir('invsig')); await p.waitForTimeout(1000);
 const sigTxt=await N(()=>document.getElementById('v-invsig').innerText); await p.screenshot({path:require('os').tmpdir()+'/12-matriz-significancia.png',fullPage:true});
 const sigF=await N(()=>window.__nucleo.sigCaso());
 await p.selectOption('#v-invsig select[data-sigforzar="4"]','Sí'); await p.waitForTimeout(1500);
 const i2=await N(()=>window.__nucleo.invCaso());
 // subir influencia y riesgo de la fuente de la finca la vuelve significativa por puntos
 const kF=sigF.filter(x=>x.cat===4)[0].key;
 await p.selectOption('#v-invsig select[data-sigf="'+kF+'"][data-c="inf"]','3'); await p.waitForTimeout(800);
 await p.selectOption('#v-invsig select[data-sigf="'+kF+'"][data-c="rie"]','3'); await p.waitForTimeout(800);
 const sigF2=await N(()=>window.__nucleo.sigCaso());
 for(let i=0;i<10;i++){ const quedan=await N(()=>{ const c=[...document.querySelectorAll('#v-invsig input[data-sigrev]')].find(x=>!x.checked); if(!c)return false; c.checked=true; c.dispatchEvent(new Event('change',{bubbles:true})); return true; }); if(!quedan)break; await p.waitForTimeout(500); }
 const rev=await N(()=>window.__nucleo.sigRev());
 await N(()=>window.__nucleo.ir('invcat')); await p.waitForTimeout(800);
 // informe
 await p.click('#v-invcat [data-abrir-rep="informe14064"]'); await p.waitForTimeout(2500);
 const rep=await N(()=>{ const m=document.getElementById("modal"); return (m?m.innerText:"")+(m&&m.hidden?" [OCULTO]":""); }); console.log("REP", /Total de emisiones informadas/.test(rep), /No, no significativa/.test(rep), (rep.match(/9.3[.,] Emisiones[^|]{0,900}/)||[""])[0].replace(/\n/g," | ").slice(0,900));
 await p.keyboard.press('Escape'); await p.waitForTimeout(500);
 // finca propia bajo control
 const cmp=await N(()=>window.__nucleo.compostCaso()); const coh=await N(()=>window.__nucleo.unidadAsociada()); const iA=await N(()=>window.__nucleo.invCaso());
 await N(()=>window.__nucleo.unidadFinca()); const i3=await N(()=>window.__nucleo.invCaso());
 // volver a la huella de producto
 await N(()=>{ const s=document.querySelector('#sel-prog-pry'); s.value=[...s.options].find(o=>/ISO 14067/.test(o.textContent)).value; s.dispatchEvent(new Event('change',{bubbles:true})); }); await p.waitForTimeout(2000);
 const h1=await N(()=>window.__nucleo.invCaso()); await N(()=>window.__nucleo.ir('rep')); await p.waitForTimeout(1500); const navHue=await N(()=>document.getElementById('nav').textContent); const arcSG=await (async()=>{ await p.selectOption('#sel-prog-pry',{label:'Inventario, ISO 14064-1'}); await p.waitForTimeout(1200); await N(()=>{ window.__nucleo.ir('arc'); }); await p.waitForTimeout(800); await N(()=>{ const b=document.querySelector('[data-drv="10"]')||document.querySelector('[data-drv="g:10"]'); b&&b.click(); }); await p.waitForTimeout(800); await p.screenshot({path:require('os').tmpdir()+'/13-archivos-sistema-gestion.png'}); return await N(()=>document.getElementById('v-arc').innerText); })();
 const sgHref=await N(()=>window.__nucleo.ir('arc')||1).then(()=>p.waitForTimeout(600)).then(()=>N(()=>Array.from(document.querySelectorAll('a[href*="JJG-ARR-POE-001"]')).map(a=>a.getAttribute('href'))));
 await p.selectOption('#sel-prog-pry',{label:'Huella de producto, ISO 14067'}); await p.waitForTimeout(1200); await N(()=>window.__nucleo.ir('rep')); await p.waitForTimeout(800);
 const repHue=await N(()=>[...document.querySelectorAll('#v-rep [data-rep]')].map(b=>b.dataset.rep)); await p.selectOption('#sel-prog-pry',{label:'Inventario, ISO 14064-1'}); await p.waitForTimeout(1500); await N(()=>window.__nucleo.ir('rep')); await p.waitForTimeout(1500); const repInv=await N(()=>({ops:[...document.querySelectorAll('#v-rep [data-rep]')].map(b=>b.dataset.rep),act:(document.querySelector('#v-rep .rep-op.activo')||{}).dataset, tit:document.querySelector('#v-rep h3').textContent})); await p.screenshot({path:require('os').tmpdir()+'/6-reportes-inventario.png'}); const repTxt=await N(()=>document.querySelector('#v-rep').innerText);
 const near=(a,b)=>Math.abs(a-b)<1e-9;
 const ch={opciones:opts.length===3&&/ISO 14067/.test(opts[0])&&/ISO 14064-1/.test(opts[1])&&/Neutralidad, ISO 14068/.test(opts[2]), /* 14/12/2026: se suma la neutralidad */
  huella:h0.modo==='i14067'&&!h0.esq&&h0.T[1]>0&&h0.T[4]===0,
  inventario:i1.modo==='i14064'&&i1.esq&&i1.cons==='control_operacional'&&near(i1.T[1]+i1.T[4],h0.T[1]+h0.T[4])&&i1.T[4]>0&&i1.fincasFuera===1&&near(i1.fuera,i1.T[4])&&near(i1.total,i1.bruto-i1.T[4]),
  seleccion:/ISO 14064-1/.test(sel), tarjeta:/Inventario de la organización, ISO 14064-1:2018/.test(pInv.cat)&&/Control operacional/.test(pInv.cat)&&/Panel del inventario/.test(calc),
  signif:near(i2.total,i2.bruto)&&near(i2.fuera,0)&&sigF.some(x=>x.cat===3&&x.sig&&x.p.mag===3)&&sigF.some(x=>x.cat===4&&!x.sig&&x.pts===10)&&sigF2.some(x=>x.cat===4&&x.sig&&x.pts===13)&&rev.rev===rev.n&&rev.n>0&&/Matriz de magnitud e influencia/i.test(sigTxt)&&/Criterios y escala/i.test(sigTxt),
  informe:/Flujograma de emisiones de la organización/i.test(rep)&&/ISO 14064-1:2018, inventario de gases/.test(rep)&&/Contenido obligatorio del informe, ISO 14064-1:2018, cláusula 9.3.1/i.test(rep)&&/Declaración de conformidad/i.test(rep)&&/cláusula 9 de ISO 14064-1:2018/.test(rep)&&!/ISO 14067:2018, cláusula 7/.test(rep)&&/Total de emisiones informadas/.test(rep)&&/5.2.4[.,] Evaluación de significancia de las emisiones indirectas/i.test(rep),
  fincaPropia:i3.fincasFuera===0&&near(i3.T[4],0)&&near(i3.T[1],h0.T[1]),
  reportesInv:repInv.ops[0]==='informe14064'&&repInv.ops.indexOf('declaracion')<0&&repInv.ops.indexOf('cfp-pres')<0&&repInv.act&&repInv.act.rep==='informe14064'&&/ISO 14064-1/.test(repInv.tit)&&/Emisiones directas por tipo de fuente \(categoría 1/.test(repTxt),
  reportesHuella:repHue.indexOf('informe14064')<0&&repHue.indexOf('declaracion')>=0,
  menuInv:/Flujograma de emisiones/.test(navInv)&&/Panel del inventario/.test(navInv)&&/Límites de la organización/.test(navInv)&&/Inventario por categoría/.test(navInv)&&/Informe ISO 14064-1/.test(navInv)&&!/Informe ISO 14067/.test(navInv)&&!/Parcelas permanentes/.test(navInv)&&!/Intensidad y significancia/.test(navInv)&&!/Huella del café oro/.test(calc)&&/Requisitos de la norma/i.test(calc),
  dashboard:/Inventario de la organización, ISO 14064-1/.test(pInv.dsh)&&/Emisiones por gas/i.test(pInv.dsh)&&/Pareto/i.test(pInv.dsh)&&!/Huella del café oro/i.test(pInv.dsh)&&/Panel de resultados/.test(navInv),
  compost:cmp.tc>0&&Math.abs(cmp.T[4]-(i2.T[4]+cmp.tc+cmp.tf))<1e-9&&Math.abs(cmp.T[1]-i2.T[1])<1e-9,
  asociada:iA.fincasFuera===1&&Math.abs(iA.T[4]-i2.T[4])<1e-9&&coh.some(x=>/finca de productor/.test(x)),
  pantallas:/Enfoque de consolidación/.test(pInv.lim)&&/Fichas de finca y su categoría/i.test(pInv.lim)&&/Año base del inventario/i.test(pInv.ab)&&/Fuentes de cada categoría/.test(pInv.cat)&&/Emisiones directas por tipo de fuente/.test(pInv.cat)&&/1\.2 Combustión móvil/.test(pInv.cat)&&/Diésel de vehículos/.test(pInv.cat),
  menuHuella:/Matriz de significancia/.test(navHue)&&/Informe ISO 14067/.test(navHue)&&!/Informe ISO 14064-1/.test(navHue)&&/Objetivo y alcance/.test(navHue),
  sg:/Archivos del Sistema de Gestión/i.test(arcSG)&&/JJG-ARR-POE-001/.test(arcSG)&&/Sustentos metodológicos/i.test(rep)&&sgHref.length>0&&sgHref.every(h=>h.charAt(0)==='/'),
  volver:h1.modo==='i14067'&&near(h1.T[1],h0.T[1])&&!h1.esq};
 console.log(JSON.stringify({h0,i1,i2,i3,repInv,repHue})); console.log(JSON.stringify(ch)); console.log("PINV",JSON.stringify(pInv.cat).slice(0,2500)); console.log("AB",/Año base del inventario/i.test(pInv.ab));
 const ok=Object.values(ch).every(Boolean)&&!errs.length;
 console.log(ok?'OK: huella de producto o inventario ISO 14064-1 con control operacional, significancia e informe':'FALLA: '+Object.keys(ch).filter(k=>!ch[k]).join(', ')); console.log('errores',errs.slice(0,3)); await b.close(); process.exit(ok?0:1); })();
