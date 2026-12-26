import { NextResponse, type NextRequest } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, recordAudit, schema } from '@/db';
import { createSession } from '@/lib/auth';

function publicUrl(req: NextRequest, pathname: string): URL {
  const rawHost = req.headers.get('x-forwarded-host') || req.headers.get('host');
  const rawProto = req.headers.get('x-forwarded-proto');
  if (rawHost) {
    const host = rawHost.split(',')[0].trim();
    const proto = rawProto ? rawProto.split(',')[0].trim() : host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https';
    return new URL(pathname, `${proto}://${host}`);
  }
  return new URL(pathname, req.url);
}

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token')?.trim();
  const loginUrl = publicUrl(req, '/login');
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

  return NextResponse.redirect(publicUrl(req, '/'));
}
