// Une el servidor propio de ARRAIGO en un solo archivo (api/_servidor.mjs). Se corre después de cambiar algo en src/:
//   cd servidor && npm install && npm run verificar
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const aqui = path.dirname(fileURLToPath(import.meta.url));
export const opciones = {
  absWorkingDir: aqui, entryPoints: ['src/entrada.ts'], bundle: true, platform: 'node', target: 'node20', format: 'esm', minifySyntax: true, legalComments: 'none',
  banner: { js: "// Archivo generado por servidor/construir.mjs: no editar a mano; se cambia servidor/src y se vuelve a construir.\nimport { createRequire as __crearRequire } from 'node:module'; const require = __crearRequire(import.meta.url);" },
};
if (process.argv[1] === fileURLToPath(import.meta.url)) await build({ ...opciones, outfile: path.join(aqui, '../api/_servidor.mjs') });
