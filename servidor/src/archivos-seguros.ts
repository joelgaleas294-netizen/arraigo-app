// Defensa contra archivos maliciosos: la plataforma guarda documentos de trabajo (PDF, Office, imágenes, mapas, datos),
// nunca programas. Se rechazan por su extensión al subirlos y por su contenido real al entregarlos.
// Sin dependencias de servidor: lo usan también las pantallas antes de subir.

/** Extensiones de programas, instaladores y guiones que se ejecutan al abrirlos. */
export const EXT_PELIGROSAS = new Set([
  'exe', 'msi', 'msp', 'msix', 'appx', 'bat', 'cmd', 'com', 'scr', 'pif', 'cpl', 'dll', 'sys', 'drv', 'ocx',
  'ps1', 'psm1', 'vbs', 'vbe', 'js', 'jse', 'mjs', 'wsf', 'wsh', 'hta', 'lnk', 'url', 'reg', 'inf', 'scf',
  'jar', 'class', 'apk', 'aab', 'ipa', 'app', 'dmg', 'pkg', 'deb', 'rpm', 'sh', 'bash', 'zsh', 'run', 'bin', 'elf',
  'iso', 'img', 'vhd', 'vhdx', 'msc', 'gadget', 'application', 'chm', 'xll', 'xlam', 'ppam', 'sldm', 'docb',
]);

const extDe = (nombre: string) => (String(nombre ?? '').split(/[?#]/)[0].split('/').pop() ?? '').toLowerCase().split('.').slice(1);

/** ¿El nombre corresponde a un programa? Revisa la última extensión y los trucos de doble extensión con espacios. */
export function nombrePeligroso(nombre: string): boolean {
  const partes = extDe(nombre).map((x) => x.trim());
  const ultima = partes.at(-1) ?? '';
  return EXT_PELIGROSAS.has(ultima);
}

/** ¿El contenido es un programa ejecutable, aunque tenga nombre de documento? (Windows, Linux, macOS, Java) */
export function contenidoEjecutable(b: Uint8Array | null | undefined): boolean {
  if (!b || b.length < 4) return false;
  if (b[0] === 0x4d && b[1] === 0x5a) return true;                                   // MZ: .exe / .dll de Windows
  if (b[0] === 0x7f && b[1] === 0x45 && b[2] === 0x4c && b[3] === 0x46) return true; // ELF: Linux
  const m = ((b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3]) >>> 0;
  if ([0xfeedface, 0xfeedfacf, 0xcefaedfe, 0xcffaedfe].includes(m)) return true;      // Mach-O: macOS
  if (m === 0xcafebabe) return true;                                                  // Java .class / binario universal de macOS
  if (b[0] === 0x23 && b[1] === 0x21) return true;                                   // «#!»: guion de terminal
  return false;
}

export const MENSAJE_PELIGROSO = 'Por seguridad la plataforma no admite programas ni instaladores (.exe, .bat, .js, .apk y similares). Suba el documento en PDF, Office, imagen o datos.';
