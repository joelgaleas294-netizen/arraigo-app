// Pantalla de usuarios con el servidor propio de ARRAIGO: JJ Global crea una empresa y un usuario de esa empresa, y el
// traslado muestra su resultado (25/12/2026). El servidor se prueba completo en servidor/pruebas.
const {chromium}=require('playwright'); const fs=require('fs'); const R=require('path').join(__dirname,'..'); const html=fs.readFileSync(R+'/index.html','utf8');
(async()=>{ const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 const yo={id:'jj',nombre:'Persona JJ',email:'jj@prueba.hn',rol:'jj',empresaId:null,activo:true}; const E=[{id:'e1',nombre:'Empresa Uno',siglas:'UNO'}], U=[yo], roles={jj:'Administrador de JJ Global (todo)',admin:'Administrador de la empresa (su empresa)',lector:'Lector (consulta)'}, pedidos=[]; const L=Array.from({length:45},(_,i)=>'arraigo/db/x/'+i+'.json');
 await p.route('**/arraigo-app/**', async r=>{ const path=new URL(r.request().url()).pathname, j=o=>r.fulfill({contentType:'application/json',body:JSON.stringify(o)});
  if(path==='/arraigo-app/')return r.fulfill({contentType:'text/html',body:html});
  if(path.startsWith('/arraigo-app/vendor/')){ const f=R+path.replace('/arraigo-app',''); if(fs.existsSync(f))return r.fulfill({contentType:f.endsWith('.css')?'text/css':'text/javascript',body:fs.readFileSync(f)}); }
  const q=JSON.parse((r.request().method()==='POST'&&r.request().postData())||'{}');
  if(path.endsWith('/api/usuarios')){ pedidos.push(q); if(q.op==='yo')return j({ok:true,yo,administra:true,roles,asignables:Object.keys(roles)}); if(q.op==='lista')return j({ok:true,usuarios:U,empresas:E,empresasPropias:true,roles,asignables:Object.keys(roles)});
   if(q.op==='empresa'){ E.push({id:'e2',nombre:q.nombre,siglas:q.siglas}); return j({ok:true,aviso:'Empresa creada en ARRAIGO.'}); } if(q.op==='crear'){ U.push({id:'u2',nombre:q.nombre,email:q.email,rol:q.rol,empresaId:q.empresaId,activo:true}); return j({ok:true,aviso:'Usuario creado'}); } }
  if(path.endsWith('/api/traslado')){ if(r.request().method()==='GET')return j({habilitado:true}); pedidos.push({tras:q.op}); if(q.op==='lista')return j({ok:true,claves:L}); if(q.op==='sobrantes')return j({ok:true,sobrantes:0});
   return j({ok:true,resultados:q.claves.map((c,i)=>({clave:c,estado:i%2?'igual':'copiado'}))}); }
  if(path.endsWith('/api/db'))return j(q.op==='empresas'?{ok:true,empresas:E,superadmin:true,nombre:'Persona JJ',rol:'jj'}:q.op==='list'?{ok:true,docs:[]}:q.op==='varios'?{ok:true,respuestas:q.pedidos.map(x=>x.op==='list'?{ok:true,docs:[]}:{ok:true,exists:false})}:{ok:true,exists:false,firmas:[]});
  if(path.includes('/api/'))return j({ok:true}); return r.fulfill({status:404,body:''}); });
 await p.goto('http://localhost/arraigo-app/'); await p.waitForTimeout(3500);
 await p.evaluate(()=>window.__nucleo.usuPrueba({empresas:[],superadmin:true,rol:'jj',nombre:'Persona JJ'})); await p.waitForSelector('#ne-nom',{timeout:15000});
 await p.fill('#ne-nom','Empresa Dos'); await p.fill('#ne-sig','DOS'); await p.click('[data-usu-form="empresa"] button[type=submit]'); await p.waitForFunction(()=>document.querySelectorAll('[data-emp-nom]').length===2);
 await p.fill('#nu-nom','Ana Prueba'); await p.fill('#nu-mail','ana@prueba.hn'); await p.selectOption('#nu-rol','admin'); await p.selectOption('#nu-emp','e2'); await p.fill('#nu-cl','clave-ficticia'); await p.fill('#nu-cl2','clave-ficticia'); await p.click('[data-usu-form="crear"] button[type=submit]');
 await p.waitForFunction(()=>/Ana Prueba/.test(document.getElementById('v-usu').innerText)); await p.waitForSelector('[data-usu="tras-copiar"]');
 await p.click('[data-usu="tras-copiar"]'); await p.waitForFunction(()=>/Todo\s+coincide:\s+45/.test((document.getElementById("tras-txt")||{}).innerText||""));
 const ancho=await p.evaluate(()=>{ const v=document.getElementById('v-usu'); return v.scrollWidth<=v.clientWidth+2; }), crea=pedidos.find(x=>x.op==='crear');
 await p.evaluate(()=>document.getElementById('tras-txt').scrollIntoView({block:'center'})); await p.waitForTimeout(300); await p.screenshot({path:require('os').tmpdir()+'/servidor-propio.png'});
 const visible=await p.isVisible('#tras-txt')&&await p.isVisible('#tras-res');
 const ok=visible&&ancho&&crea.empresaId==='e2'&&pedidos.some(x=>x.tras==='sobrantes')&&!errs.length;
 console.log(ok?'OK: empresas, usuarios y traslado del servidor propio':'FALLA',JSON.stringify({ancho,errs:errs.slice(0,3)})); await b.close(); process.exit(ok?0:1); })().catch(async e=>{ console.log('FALLA',e.stack.split('\n').filter(x=>/servidor-propio|Error|Timeout/.test(x)).join(' | ')); process.exit(1); });
