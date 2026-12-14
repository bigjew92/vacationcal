import { NextResponse, type NextRequest } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, recordAudit, schema } from '@/db';
import { createSession } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token')?.trim();
  const loginUrl = new URL('/login', req.url);
  if (!token) return NextResponse.redirect(loginUrl);

  const db = getDb();
  const now = Date.now();
  const row = db.select().from(schema.loginTokens).where(eq(schema.loginTokens.token, token)).get();
  if (!row || row.usedAt || row.expiresAt < now) {
    return NextResponse.redirect(loginUrl);
  }

  const user = db.select().from(schema.users).where(eq(schema.users.id, row.userId)).get();
  if (!user) return NextResponse.redirect(loginUrl);

  db.update(schema.loginTokens).set({ usedAt: now }).where(eq(schema.loginTokens.token, token)).run();
  await createSession(user.id);
  recordAudit(user.id, user.name, 'Signed in via magic link');

  return NextResponse.redirect(new URL('/', req.url));
}
