// 15/12/2026 (pedido de Joel Galeas): la regla de categoría de producto queda declarada en el estudio de huella
// (ISO 14067:2018, 6.2 y 7.3 s): regla adoptada, referencia complementaria, justificación y desviaciones.
const {chromium}=require('playwright'); const fs=require('fs'); const html=fs.readFileSync(process.env.HTML||(__dirname+'/../index.html'),'utf8');
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const p=await b.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.route('**/*',r=>{ const u=new URL(r.request().url()); if(u.pathname==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html}); if(u.pathname.includes('/api/'))return r.fulfill({contentType:'application/json',body:'{"ok":true}'}); return r.fulfill({status:404,body:''}); });
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(4000);
 const r={};
 // 1) sin elegir nada: queda declarada la PCR 2025:03 con la INTE/RCP 01:2020 como complementaria
 let o=await p.evaluate(()=>{ const S=window.__nucleo.estado(); S.prod=S.prod||{}; delete S.prod.pcr; delete S.prod.pcr_id; delete S.prod.pcr_comp; return window.__nucleo.pcrEst(); });
 r.defecto=o.sel==='pcr2503'&&o.comp==='inte0120'&&/PCR 2025:03/.test(o.txt)&&/INTE\/RCP 01:2020/.test(o.txt)&&/6\.2/.test(o.txt)&&/asignación por masa no se usa/.test(o.txt)&&o.est==='cumple';
 r.campos=/Regla de categoría de producto adoptada/.test(o.html)&&/Referencia complementaria/.test(o.html)&&/Desviaciones/.test(o.html);
 // 2) la opción antigua «Se adoptó…» pasa a «otra» y falta el nombre hasta escribirlo
 o=await p.evaluate(()=>{ const S=window.__nucleo.estado(); S.prod.pcr='Se adoptó una regla de categoría de producto'; return window.__nucleo.pcrEst(); });
 r.migra=o.sel==='otra'&&o.est==='falta';
 o=await p.evaluate(()=>{ const S=window.__nucleo.estado(); S.prod.pcr_nombre='PCR X v2'; S.prod.pcr_operador='Programa Y'; return window.__nucleo.pcrEst(); });
 r.otra=/PCR X v2/.test(o.txt)&&/Programa Y/.test(o.txt)&&o.est==='cumple';
 // 3) ninguna: lo dice y justifica
 o=await p.evaluate(()=>{ const S=window.__nucleo.estado(); S.prod.pcr_id='ninguna'; return window.__nucleo.pcrEst(); });
 r.ninguna=/No se adoptó una regla/.test(o.txt)&&/ISO 14067/.test(o.txt);
 // 4) INTE como principal sin complementaria
 o=await p.evaluate(()=>{ const S=window.__nucleo.estado(); S.prod.pcr_id='inte0120'; S.prod.pcr_comp=''; return window.__nucleo.pcrEst(); });
 r.inte=/INTE\/RCP 01:2020/.test(o.txt)&&!/Referencia complementaria/.test(o.txt);
 r.sinErrores=!errs.length;
 console.log(JSON.stringify(r)); const ok=Object.values(r).every(Boolean);
 console.log(ok?'OK: regla de categoría de producto declarada':'FALLA', errs.slice(0,2)); await b.close(); process.exit(ok?0:1); })();
