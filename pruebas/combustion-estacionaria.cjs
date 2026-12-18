// 15/12/2026 (pedido de Joel Galeas): el diésel y la gasolina de bombas y plantas generadoras son combustión
// estacionaria (IPCC 2006, vol. 2, cap. 2) y tienen su propio renglón y factor, distinto del de vehículos y maquinaria móvil.
const {chromium}=require('playwright'); const fs=require('fs'); const html=fs.readFileSync(__dirname+'/../index.html','utf8');
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const p=await b.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.route('**/*',r=>{ const u=new URL(r.request().url()); if(u.pathname==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html}); if(u.pathname.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true}'}); return r.fulfill({status:404,body:''}); });
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(4000);
 await p.evaluate(()=>{ const S=window.__nucleo.estado(); S.beneficio={uLitros:true,valores:{diesel_org:'1000',diesel_gen:'500',gasolina_gen:'200'},conversiones:{}}; S.prod=S.prod||{}; S.prod.produccion='100'; S.prod.kg='46'; });
 const o=await p.evaluate(()=>window.__nucleo.combEst()); console.log(JSON.stringify(o,null,0));
 const sug=Object.fromEntries(o.sug.map(x=>[x[0],x])), ren=Object.fromEntries(o.ren);
 const ok=o.gasolina_gen&&Math.abs(o.gasolina_gen.f-2.2955)<1e-4&&o.diesel_est_finca&&Math.abs(o.diesel_est_finca.f-2.6932)<1e-4&&o.gasolina_est_finca&&Math.abs(o.gasolina_est_finca.f-2.3024)<1e-4&&
  o.diesel_gen.f<o.diesel_org.f&&o.gasolina_gen.f<o.gasolina_org.f&&o.diesel_est_finca.f<o.diesel_finca.f&&o.gasolina_est_finca.f<o.gasolina_finca.f&&
  sug['Diesel planta generadora'][1]==='diesel_gen'&&sug['Gasolina para motobomba'][1]==='gasolina_gen'&&sug['Gasolina para motobomba'][2]==='gasolina_est_finca'&&
  sug['Diesel para bomba de riego'][2]==='diesel_est_finca'&&sug['Diesel de vehiculo'][1]==='diesel_org'&&sug['Gasolina regular'][1]==='gasolina_org'&&sug['Bomba de mochila'][1]!=='diesel_gen'&&
  ren['Diesel planta generadora']==='diesel_gen'&&ren['Gasolina motobomba']==='gasolina_est_finca'&&ren['Diesel']==='diesel_org'&&ren['Gasolina regular']==='gasolina_finca'&&o.gas.every(Boolean)&&o.tipos.join(',')==='diesel_gen:est,gasolina_gen:est,diesel_est_finca:est,diesel_org:mov,gasolina_finca:mov,montacargas:mov,refrigerante_org:fug,aguas_mieles:proc,lena_secado:est'&&/Combustión estacionaria/.test(o.inf67)&&/Gasolina de la planta generadora y de bombas/.test(o.inf67)&&/Combustión móvil/.test(o.inf67)&&!errs.length;
 console.log(ok?'OK: combustión estacionaria separada de la móvil':'FALLA', errs.slice(0,2)); await b.close(); process.exit(ok?0:1); })();
