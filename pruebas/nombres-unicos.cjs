// Impide publicar si dos funciones o variables de nivel superior comparten nombre dentro del mismo bloque <script>
// (15/12/2026): la segunda reemplaza a la primera sin aviso, como pasó con abGuardar entre el año base del inventario y
// las boletas del año base 2025. Las repetidas en bloques <script> distintos se listan aparte con su motivo.
const fs=require('fs'); const html=fs.readFileSync(process.env.HTML||(__dirname+'/../index.html'),'utf8');
const bloques=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
// Repetidas que ya existían el 15/12/2026, anotadas en JJG-ARR-INF-001 (brecha 4) para corregirlas una por una.
// Toda repetición nueva hace fallar la prueba. Al corregir una, se quita de aquí.
const PERMITIDAS={ crc32:'dos cálculos equivalentes', equipoId:'dos claves de equipo: cambiarla altera la identidad del equipo',
 normTxt:'tres versiones; manda la última', sinTildes:'manda la versión que pasa a minúsculas, también en el texto del QR',
 vistaODS:'manda la vinculación de la huella con los ODS; la vista de objetivos declarables queda sin uso', CRC_T:1, ICO:1, MESES_N:1 };
let fallos=[], global={};
bloques.forEach((b,i)=>{ const vistos={};
 for(const m of b.matchAll(/^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(|^var\s+([A-Za-z_$][\w$]*)\s*=/gm)){ const n=m[1]||m[2];
  if(vistos[n]&&m[1]&&!PERMITIDAS[n])fallos.push('función «'+n+'» declarada dos veces en el bloque '+(i+1));
  vistos[n]=1; (global[n]=global[n]||new Set()).add(i); } });
const entre=Object.keys(global).filter(n=>global[n].size>1&&!PERMITIDAS[n]);
entre.forEach(n=>fallos.push('«'+n+'» repetida en bloques distintos: '+[...global[n]].map(x=>x+1).join(', ')));
if(fallos.length){ console.log('FALLA\n'+fallos.join('\n')); process.exit(1); }
console.log('OK: sin nombres repetidos ('+Object.keys(global).length+' nombres revisados)');
