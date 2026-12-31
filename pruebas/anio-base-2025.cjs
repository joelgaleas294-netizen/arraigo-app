// Año base 2025 (15/12/2026): tabulación de las boletas de papel, revisión por otra persona, vínculo con la parcela de la
// Medición 2026 y remoción por pares de la misma parcela, con el límite inferior al 90 % como cifra contabilizable.
const {chromium}=require('playwright'); const fs=require('fs'); const os=require('os'); const R=require('path').join(__dirname,'..'); const html=fs.readFileSync(R+'/index.html','utf8'); const P='pry-bio';
const SAL=process.argv[2]||os.tmpdir();
const hoja=['Finca\tParcela\tSuperficie (m2)\tFecha\tEstrato\tPlaca\tEspecie\tDAP (cm)\tAltura (m)\tEstado\tIntervención\tLatitud\tLongitud\tAltitud (msnm)\tOrigen de la coordenada'];
for(let k=1;k<=3;k++) hoja.push(['Adelmo Paz · El Sapote, San Pedro, Copán','A07',900,'16/07/2025','Zona baja (hasta 1 100 msnm)','A'+k,'Guanijiquil',12+k*4,8,'Vivo','',14.59974,-88.83768,1076,'GPS'].join('\t'));
fs.writeFileSync(os.tmpdir()+'/ab25.tsv',hoja.join('\n'));
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const ctx=await b.newContext({viewport:{width:1366,height:900}}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e)));
 const F={id:P,codigo:'BIOCFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',tipo:'biomasa',bioEnAlcance:true,bioDe:'pry-h'}; const H={id:'pry-h',codigo:'CFC2026',empresa:'Cafes Finos',ciclo:'2026',pais:'HN',orgId:'o',estado:'activo',tipo:'huella'};
 const DB={[`proyectos/${P}`]:{proyecto:F},['proyectos/pry-h']:{proyecto:H}}; const subidos=[];
 await p.route(/arcgis|openstreetmap|googleapis|open-meteo/, r=>r.fulfill({status:404,body:''}));
 await p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname;
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.startsWith('/arraigo-app/vendor/')){ const f=R+path.replace('/arraigo-app',''); if(fs.existsSync(f))return r.fulfill({contentType:f.endsWith('.css')?'text/css':'text/javascript',body:fs.readFileSync(f)}); }
  if(path.endsWith('/api/db')){ const q=JSON.parse(r.request().postData()||'{}'); const get=x=>DB[x]?{ok:true,exists:true,data:DB[x]}:{ok:true,exists:false}; const list=(c)=>({ok:true,docs:Object.keys(DB).filter(k=>k.startsWith(c+'/')).map(k=>({id:k.split('/')[1],data:DB[k]}))});
   let o={ok:true}; if(q.op==='empresas')o={ok:true,empresas:[],superadmin:true,nombre:'Joel'}; else if(q.op==='get')o=get(q.ruta); else if(q.op==='list')o=list(q.col); else if(q.op==='varios')o={ok:true,respuestas:q.pedidos.map(x=>x.op==='get'?get(x.ruta):list(x.col))}; else if(q.op==='set'){ DB[q.ruta]=q.data; subidos.push(q.ruta); }
   return r.fulfill({contentType:'application/json',body:JSON.stringify(o)}); }
  if(path.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true}'});
  return r.fulfill({status:404,body:''}); });
 await p.addInitScript(([F,H])=>{ if(sessionStorage.getItem('x'))return; sessionStorage.setItem('x','1'); localStorage.setItem('arraigo-proyectos-v1',JSON.stringify({proy:[F,H],actual:F.id})); localStorage.setItem('programa-arraigo-tecnico','Ana López'); },[F,H]);
 await p.goto('http://localhost/arraigo-app/'); await p.waitForFunction(()=>document.getElementById('arranque').hidden,null,{timeout:15000}).catch(()=>{}); await p.waitForTimeout(2500);
 await p.evaluate(()=>window.__nucleo.ir('bio')); await p.waitForTimeout(400);
 await p.evaluate(()=>{ const b=[...document.querySelectorAll('[data-bio="tab"]')].find(x=>x.dataset.t==='car'); b&&b.click(); }); await p.waitForTimeout(300);
 await p.setInputFiles('#bio-archivo', os.tmpdir()+'/ab25.tsv'); await p.waitForTimeout(500);
 await p.evaluate(()=>document.querySelector('[data-bio="cargar"]').click()); await p.waitForTimeout(500);
 await p.evaluate(()=>{ const b=[...document.querySelectorAll('[data-bio="tab"]')].find(x=>x.dataset.t==='tab'); b&&b.click(); }); await p.waitForTimeout(300);
 await p.evaluate(()=>document.querySelector('[data-bio="lev-estudio"]').click()); await p.waitForTimeout(300);
 // 31/12/2026: el estudio pide el año de la medición
 await p.fill('#lev-anio','2026'); await p.click('#dialogo [data-dlg="si"]'); await p.waitForTimeout(800);
 // tres parcelas de la Medición 2026, cerradas, con los mismos árboles un poco más grandes, uno muerto y uno nuevo
 await p.evaluate(()=>{ const N=window.__nucleo, S=N.estado(); S.fincas=S.fincas||[];
  const f={id:'f-ab',productor:'María Elena Romero',aldea:'Las Flores',municipio:'Corquín',nombre:'María Elena Romero · Las Flores'}; S.fincas.push(f);
  const base=[['Guama',90,10],['Laurel',70,14],['Aguacate',55,9],['Cedro',110,15],['Madreado',40,7]];
  for(let k=1;k<=3;k++){ const q={id:'p26-'+k,fincaId:'f-ab',codigo:'M26-00'+k,bioLev:true,superficie:'900',fecha:'2026-06-20',visita:{inicio:'2026-06-20T08:00:00Z',cierre:'2026-06-20T12:00:00Z',lat:14.6,lng:-88.8},
    individuos:base.filter((x,i)=>!(k===2&&i===4)).map((x,i)=>{ const cap=Math.round(x[1]*(1.06+k*0.01)); return {placa:String(i+1),nombre:x[0],cap:String(cap),dap:String(Math.round(cap/Math.PI*10)/10),altura:String(x[2]+1),clase:'I0',caso:'normal',estrato:'sombra'}; })};
   if(k===3)q.individuos.push({placa:'6',nombre:'Guama',cap:'40',dap:'12.7',altura:'6',clase:'I0',caso:'normal',estrato:'sombra'});
   S.parcelas.push(q); }
  N.pintar&&N.pintar(); });
 await p.waitForTimeout(300);
 const navAb=await p.evaluate(()=>!!document.querySelector('[data-biotab="ab"]')&&!!document.querySelector('[data-biotab="rmd"]'));
 await p.evaluate(()=>document.querySelector('[data-biotab="ab"]').click()); await p.waitForTimeout(400);
 const vacia=await p.evaluate(()=>document.querySelector('#v-bio').innerText.includes('Todavía no hay boletas tabuladas'));
 await p.evaluate(()=>document.querySelector('[data-ab="nueva"]').click()); await p.waitForTimeout(400);
 const campo=async(id,v)=>{ await p.fill('#ab-'+id,v); await p.press('#ab-'+id,'Tab'); await p.waitForTimeout(120); };
 await campo('codigo','P-01'); await campo('boleta','B-118'); await campo('fecha','2025-06-10'); await campo('productor','María Elena Romero'); await campo('aldea','Las Flores'); await campo('municipio','Corquín');
 const sug=await p.evaluate(()=>!!document.querySelector('[data-ab="vincular"]'));
 await p.evaluate(()=>document.querySelector('[data-ab="vincular"]').click()); await p.waitForTimeout(300);
 const fila=async(i,nom,cap,alt)=>{ for(const [k,v] of [['nombre',nom],['medida',cap],['alt',alt]]){ const sel='[data-abt="'+k+'"][data-i="'+i+'"]'; await p.fill(sel,v); await p.press(sel,'Tab'); await p.waitForTimeout(80); } };
 const base=[['Guama','90','10'],['Laurel','70','14'],['Aguacate','55','9'],['Cedro','110','15'],['Madreado','40','7']];
 for(let i=0;i<5;i++) await fila(i,...base[i]);
 await fila(5,'Guama','4500','12'); // error de tabulación: un cero de más
 const aviso=await p.evaluate(()=>document.querySelector('#ab-l5').innerText);
 await fila(5,'Guama','45','12'); await p.evaluate(()=>{ const b=document.querySelector('[data-ab="quitar"][data-i="5"]'); b.click(); }); await p.waitForTimeout(150); await p.evaluate(()=>document.querySelector('[data-ab="quitar"][data-i="5"]').click()); await p.waitForTimeout(200);
 const tot=await p.evaluate(()=>document.querySelector('#ab-tot').innerText);
 await p.screenshot({path:SAL+'/ab25-boleta.png',fullPage:true});
 const ancho=await p.evaluate(()=>{ const t=document.querySelector('.ab-arb'); const c=t.closest('.tabla-scroll'); return {t:t.scrollWidth,c:c.clientWidth}; });
 await p.evaluate(()=>document.querySelector('[data-ab="tabulada"]').click()); await p.waitForTimeout(200);
 await p.evaluate(()=>document.querySelector('[data-ab="revisada"]').click()); await p.waitForTimeout(200);
 const mismo=await p.evaluate(()=>{ const q=window.__nucleo.estado().ab25[0]; return q.estado; });
 await p.evaluate(()=>{ window.__nucleo.usuarioPrueba('Jorge Estevez'); localStorage.setItem('programa-arraigo-tecnico','Jorge Estevez'); document.querySelector('[data-ab="revisada"]').click(); }); await p.waitForTimeout(200);
 const dbg=await p.evaluate(()=>({ses:typeof SES!=='undefined'?JSON.stringify(SES):'x',btn:!!document.querySelector('[data-ab="revisada"]'),txt:(document.querySelector('.toast,#msg')||{}).innerText||''})); console.log('dbg',JSON.stringify(dbg));
 const rev=await p.evaluate(()=>{ const q=window.__nucleo.estado().ab25[0]; return [q.estado,q.tabulador,q.revisor,q.vinc]; });
 // dos boletas más, revisadas y vinculadas
 await p.evaluate(()=>{ const N=window.__nucleo, S=N.estado(), q0=S.ab25[0];
  for(let k=2;k<=3;k++){ const q=JSON.parse(JSON.stringify(q0)); q.id='ab25-x'+k; q.codigo='P-0'+k; q.vinc='p26-'+k; q.individuos=q.individuos.map(t=>Object.assign({},t,{medida:String(Math.round(+t.medida*(0.97+k*0.01)))})); S.ab25.push(q); }
  N.pintar&&N.pintar(); });
 await p.evaluate(()=>document.querySelector('[data-ab="lista"]').click()); await p.waitForTimeout(300);
 const lista=await p.evaluate(()=>document.querySelector('#v-bio').innerText.replace(/\n/g,' | '));
 await p.screenshot({path:SAL+'/ab25-lista.png',fullPage:true});
 await p.evaluate(()=>document.querySelector('[data-biotab="rmd"]').click()); await p.waitForTimeout(400);
 const rmd=await p.evaluate(()=>document.querySelector('#v-bio').innerText.replace(/\n/g,' | '));
 await p.screenshot({path:SAL+'/ab25-remocion.png',fullPage:true});
 const cir=async(k,v)=>{ await p.fill('#cir-'+k,v); await p.press('#cir-'+k,'Tab'); await p.waitForTimeout(200); };
 await cir('ha','10'); await cir('neu','5'); await cir('terceros','2'); await cir('destino','Comprador de prueba');
 await p.evaluate(()=>document.querySelector('[data-cir-a="emitir"]').click()); await p.waitForTimeout(300);
 const CI=await p.evaluate(()=>{ const L=window.__nucleo.estado().perfil.remConst; const c=L&&L[0]; return c?{n:L.length,cod:c.codigo,neta:c.neta,cont:c.cont,aN:c.aN,libre:c.libre,pares:c.pares.length,doc:window.__nucleo.cirDoc(c)}:null; });
 const cirTxt=await p.evaluate(()=>document.querySelector('#v-bio').innerText.includes('Vigente'));
 fs.writeFileSync(SAL+'/cir.html',(CI&&CI.doc||'').replace(/<script>[\s\S]*?<\/script>/,'')); console.log('constancia',JSON.stringify(Object.assign({},CI,{doc:CI&&CI.doc.length})));
 const RM=await p.evaluate(()=>window.__nucleo.abRemocion()), ST=await p.evaluate(()=>window.__nucleo.abStats());
 const noEnS=await p.evaluate(()=>window.__nucleo.estado().parcelas.filter(x=>x.ab25).length===0);
 await p.waitForTimeout(3000); const sub=subidos.filter(x=>x.startsWith('parcelas/ab25-'));
 console.log(JSON.stringify({navAb,vacia,sug,aviso,tot,ancho,mismo,rev,RM,ST,noEnS,sub:sub.length},null,0));
 console.log(lista.slice(0,600)); console.log(rmd.slice(0,900));
 const ok=navAb&&vacia&&sug&&/confirme en la boleta/.test(aviso)&&/5 árboles completos/.test(tot)&&ancho.t<=ancho.c+2&&mismo==='tabulada'&&rev[0]==='revisada'&&rev[2]==='Jorge Estevez'&&rev[3]==='p26-1'&&
  RM.pares===3&&RM.validos===3&&RM.rem.every(x=>x>0)&&RM.cont!=null&&RM.cont>0&&RM.cont<RM.m&&ST.n===3&&noEnS&&RM.D[1].muertos===1&&RM.D[2].nuevos===1&&/Remoción contabilizable/.test(rmd)&&CI&&CI.n===1&&/^CIR-.+-01$/.test(CI.cod)&&Math.abs(CI.neta-CI.cont*10*0.8)<1e-6&&Math.abs(CI.libre-(CI.neta-7))<1e-6&&CI.pares===3&&/iso-cab/.test(CI.doc)&&/Registro de uso/.test(CI.doc)&&cirTxt&&errs.length===0;
 console.log(ok?'OK: año base 2025 tabulado, revisado y remedido':'FALLO', 'errores', JSON.stringify(errs));
 await b.close(); process.exit(ok?0:1); })();
