// Corre todas las pruebas de ARRAIGO (18/12/2026, pedido de Joel Galeas): se usa antes de cada publicación y en GitHub
// (.github/workflows/pruebas.yml). Dos a la vez, cada una con su tiempo límite; al final, la lista de las que fallaron.
// Uso: node pruebas/correr-todas.cjs [filtro]. Con CHROME definido se usa ese navegador.
const { spawn } = require('child_process'); const fs = require('fs'); const path = require('path');
const dir = __dirname, filtro = process.argv[2] || '';
const lista = fs.readdirSync(dir).filter((f) => /\.(cjs|mjs)$/.test(f) && f !== 'correr-todas.cjs' && f.includes(filtro)).sort();
const LIMITE = +(process.env.LIMITE_PRUEBA || 240000), PAR = +(process.env.PRUEBAS_A_LA_VEZ || 2);
const res = []; let i = 0;
function una(f) { return new Promise((ok) => {
  const t0 = Date.now(); let out = '';
  const p = spawn(process.execPath, [path.join(dir, f)], { env: process.env, cwd: path.join(dir, '..') });
  p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d));
  const tm = setTimeout(() => { out += '\n[tiempo agotado]'; p.kill('SIGKILL'); }, LIMITE);
  p.on('close', (code) => { clearTimeout(tm); const r = { f, ok: code === 0, s: Math.round((Date.now() - t0) / 1000), cola: out.split('\n').filter(Boolean).slice(-4).map((x) => x.slice(-900)).join(' | ') };
    res.push(r); console.log((r.ok ? 'OK    ' : 'FALLA ') + f + ' (' + r.s + ' s)' + (r.ok ? '' : '\n      ' + r.cola)); ok(); });
}); }
async function hilo() { while (i < lista.length) await una(lista[i++]); }
(async () => {
  await Promise.all(Array.from({ length: PAR }, hilo));
  const mal = res.filter((r) => !r.ok);
  console.log('\n' + (res.length - mal.length) + ' de ' + res.length + ' pruebas correctas' + (mal.length ? '. Fallaron: ' + mal.map((r) => r.f).join(', ') : '.'));
  process.exit(mal.length ? 1 : 0);
})();
