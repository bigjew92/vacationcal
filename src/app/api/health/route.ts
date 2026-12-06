import { getDb } from '@/db';

export const dynamic = 'force-dynamic';

export function GET() {
  getDb().$client.prepare('SELECT 1').get();
  return Response.json({ ok: true });
}
