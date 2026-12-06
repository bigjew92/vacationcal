'use server';

import bcrypt from 'bcryptjs';
import { redirect } from 'next/navigation';
import { eq, sql } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { createSession, destroySession } from '@/lib/auth';
import { pickColor } from '@/lib/colors';
import { str, type ActionState } from '@/lib/action-state';

let dummy: Promise<string> | undefined;
const dummyHash = () => (dummy ??= bcrypt.hash('not-a-real-password', 12));

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function registerAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const name = str(fd, 'name', 80);
  const email = str(fd, 'email', 200).toLowerCase();
  const password = str(fd, 'password', 200);
  const code = str(fd, 'invite', 40).toUpperCase();

  if (!name) return { error: 'Please enter your name.' };
  if (!EMAIL_RE.test(email)) return { error: 'Please enter a valid email.' };
  if (password.length < 8) return { error: 'Password must be at least 8 characters.' };

  const hash = await bcrypt.hash(password, 12);
  const db = getDb();
  const now = Date.now();

  // Synchronous transaction: the "first user becomes admin" check and the
  // invite-code redemption are atomic.
  let result: { uid?: number; error?: string };
  try {
    result = db.transaction((tx) => {
      const count = tx.select({ n: sql<number>`count(*)` }).from(schema.users).get()!.n;
      const isFirst = count === 0;

      if (!isFirst) {
        if (!code) return { error: 'An invite code is required. Ask a family admin for one.' };
        const invite = tx.select().from(schema.inviteCodes).where(eq(schema.inviteCodes.code, code)).get();
        if (!invite || invite.usedAt || invite.expiresAt < now) {
          return { error: 'That invite code is invalid, expired, or already used.' };
        }
      }

      const existing = tx.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email)).get();
      if (existing) return { error: 'An account with that email already exists.' };

      const used = tx.select({ c: schema.users.colorHex }).from(schema.users).all().map((r) => r.c);
      const user = tx
        .insert(schema.users)
        .values({
          name,
          email,
          passwordHash: hash,
          role: isFirst ? 'admin' : 'member',
          colorHex: pickColor(used),
          createdAt: now,
        })
        .returning({ id: schema.users.id })
        .get();

      if (!isFirst) {
        tx.update(schema.inviteCodes)
          .set({ usedBy: user.id, usedAt: now })
          .where(eq(schema.inviteCodes.code, code))
          .run();
      }
      return { uid: user.id };
    });
  } catch (e) {
    console.error(e);
    return { error: 'Could not create account. Please try again.' };
  }

  if (result.error || !result.uid) return { error: result.error ?? 'Could not create account.' };
  await createSession(result.uid);
  redirect('/');
}

export async function loginAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const email = str(fd, 'email', 200).toLowerCase();
  const password = str(fd, 'password', 200);
  const user = getDb().select().from(schema.users).where(eq(schema.users.email, email)).get();

  // Always run a bcrypt compare so unknown emails take as long as wrong passwords.
  const ok = await bcrypt.compare(password, user?.passwordHash ?? (await dummyHash()));
  if (!user || !ok) {
    await new Promise((r) => setTimeout(r, 400));
    return { error: 'Incorrect email or password.' };
  }
  await createSession(user.id);
  redirect('/');
}

export async function logoutAction() {
  await destroySession();
  redirect('/login');
}
