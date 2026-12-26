import { usuariosArraigo } from './arraigo-usuarios';
import { nuevoId } from './repo';
import { writeJSON } from './store';

// Avisos de ARRAIGO: quedan guardados y, si el correo está configurado (Gmail o Resend), se envían a la persona.
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
async function correo(para: string, asunto: string, texto: string) {
  const html = `<div style="font-family:Arial,sans-serif;max-width:600px"><h2 style="color:#15513a">${esc(asunto)}</h2><p>${esc(texto)}</p></div>`;
  const { GMAIL_USUARIO: g, GMAIL_CLAVE_APP: k, RESEND_API_KEY: r, NOTIF_REMITENTE: de } = process.env;
  if (g && k) {
    const nodemailer = (await import('nodemailer')).default;
    await nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: g, pass: k.replace(/\s+/g, '') } })
      .sendMail({ from: `"ARRAIGO" <${g}>`, to: para, subject: asunto, html });
  } else if (r) {
    await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${r}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: `ARRAIGO <${de || 'onboarding@resend.dev'}>`, to: [para], subject: asunto, html }) });
  }
}
export async function notificar(uids: string[], titulo: string, texto = '') {
  const us = await usuariosArraigo();
  for (const uid of new Set(uids)) {
    const u = us.find((x) => x.id === uid && x.activo); if (!u) continue;
    const id = nuevoId();
    await writeJSON(`sys/arraigo-avisos/${uid}/${id}.json`, { id, uid, titulo, texto, fecha: new Date().toISOString() });
    await correo(u.email, titulo, texto).catch(() => undefined);
  }
}
