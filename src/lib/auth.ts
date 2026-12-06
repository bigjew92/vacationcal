import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { getDb, getSetting, schema } from '@/db';
import type { User } from '@/db/schema';
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  cookieSecure,
  signSession,
  verifySession,
} from './session-token';

export type SafeUser = Omit<User, 'passwordHash'>;

/**
 * Per-user session version. Bumping it (on password change/reset) invalidates
 * every existing cookie for that user. Stored in settings to avoid a schema change.
 */
export function sessionVersion(uid: number): number {
  return Number(getSetting(`session_ver:${uid}`) ?? '0');
}

export async function createSession(uid: number) {
  const token = await signSession({ uid, ver: sessionVersion(uid) });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: cookieSecure(),
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });
}

export async function destroySession() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

export async function getCurrentUser(): Promise<SafeUser | null> {
  const jar = await cookies();
  const session = await verifySession(jar.get(SESSION_COOKIE)?.value);
  if (!session) return null;
  const user = getDb().select().from(schema.users).where(eq(schema.users.id, session.uid)).get();
  if (!user || session.ver !== sessionVersion(user.id)) return null;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { passwordHash, ...safe } = user;
  return safe;
}

export async function requireUser(): Promise<SafeUser> {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  return user;
}

export async function requireAdmin(): Promise<SafeUser> {
  const user = await requireUser();
  if (user.role !== 'admin') throw new Error('Admins only.');
  return user;
}
