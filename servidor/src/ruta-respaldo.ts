import { respaldarArraigo } from './arraigo-respaldo';
import { igualSeguro } from './secreto';

// Tarea programada semanal (vercel.json): respaldo completo de la base de ARRAIGO en su propio almacén.
export async function GET(req: Request) {
  const s = process.env.CRON_SECRET;
  if (!s || !igualSeguro(req.headers.get('authorization') ?? '', `Bearer ${s}`)) return new Response('No autorizado', { status: 401 });
  return Response.json({ ok: true, res: await respaldarArraigo() });
}
